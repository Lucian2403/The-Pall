# Universal Combat Foundation — implementation notes

**Branch `feature/universal-combat-foundation`. Implements [universal-combat-foundation.md](universal-combat-foundation.md) (2026-12-24), which stays the controlling design. Warehouse Watch is not implemented.**

This note records where each approved section lives, which values are still balancing candidates, and the points the specification leaves open. It adds no mechanics.

## Where things live

| Area | Location |
| --- | --- |
| Shared definitions (reach matrix, aim zones, mastery, attributes, condition curves, protection, injury bands, abilities, anatomy, balancing candidates) | `platform/packages/game-core/src/combat/definitions.ts` |
| Pure formulas | `…/combat/formulas.ts` |
| State, legality, previews (shared by player, NPC, inspector) | `…/combat/rules.ts`, `types.ts` |
| Encounter engine, initiative, settlement | `…/combat/engine.ts` |
| Contextual NPC decisions (30 rules, 8 categories) | `…/combat/npc.ts` |
| Tooltips, inspector, ability section, equipment numbers | `…/combat/view.ts` |
| Shared API ↔ browser contracts (actions, events, round stories, views, route responses); the API annotates its responses with them and the web imports them type-only, so neither redeclares them | `…/combat/types.ts`, `view.ts`, `contract.ts` |
| Resolved events: `CombatEvent` is a discriminated union (one variant per kind and condition/reason/mode). The engine logs through it, and the narration adapter, sound cues, floating feedback and Battle Chronicle narrow on `kind` instead of casting. Fields added after the first saves (`weaponName`, `discharged`, `automatic`, `zoneLabel`, a bandage's `condition`) are optional, so older histories still type-check and read | `…/combat/types.ts` |
| Codex content (generated from the definitions) | `…/combat/codex.ts`, route `/codex` |
| Fixture items and practice opponents (development only) | `…/combat/templates.ts` |
| Persistence | migration `0041_universal_combat_foundation.sql`, `apps/api/src/universal-combat-store.ts`, `universal-combat-routes.ts` |
| Web | `UniversalCombatScene.svelte`, `CombatTooltip.svelte`, `CombatInspector.svelte`, `CombatLoadoutPanel.svelte`, `universal-combat-presentation.ts` (sound cues and floating feedback), `routes/characters/[id]/combat`, `routes/codex` |

The onboarding encounters (Flint, Owler, Dogman and their clinic continuations) still run on the preserved v0.5.1 engine and UI. Their outcomes, numbers and layout are unchanged. The foundation reuses the v0.5.1 Stamina/Fatigue model, Focused Stance, exhaustion gating, Momentum configuration, RNG and hit-location phrasing by importing them rather than copying them.

## Persistence

- Items: `pall_item_definitions.combat_profile` (JSONB) extends the existing item catalogue. Instances gain `loaded_ammo`, `loaded_ammo_type`, `malfunction`; `current_durability` becomes fractional.
- Wounds: `player_character_combat_wounds` (injuries and bleeding persist until treated).
- Encounter: `player_character_universal_combat` plus receipts. Every round commits weapons, armour, ammunition, Health and the encounter atomically; settlement writes Stamina, Composure and Fatigue through the existing condition service, resets Momentum and awards Arms experience once.
- Inventory: while a combat is active, Equip of a weapon into the primary slot submits the same Switch action; every other inventory change returns `combat_action_required`.

## Development harness

`POST /api/characters/:id/combat/dev/loadout` and `/dev/start` exist only when `developerToolsEnabled()` is true (local, non-production). They install `fixture_*` items and start a practice opponent from `NPC_TEMPLATES`. The route `/characters/:id/combat` shows the harness when no fight is active. Real consumers (Warehouse Watch) will call `startEncounter` from their own flows.

## Addendum A corrections (2026-12-28)

Implemented per [section 13A](universal-combat-foundation.md): withdrawal by distance, automatic-miss evasion with full resource use, cumulative 12 HP bleeding cap, ranged-only cover (−50 / −15 pp) with Enter/Leave Cover actions, malfunction blocks reload and ammo changes, one-bandage-one-wound, outcome-based Arms experience (two meaningful actions required, practice fights excluded) and the Home/Clinic defeat choice. Active combat, and a defeat whose recovery is pending, block employment and travel commands, Home rest and rent, and starting another fight; a fight cannot start during employment, rest or travel.

**Provisional values:** Near withdrawal chance 50%; the clinic reuses the existing 10 coin fee. (Arms experience amounts were recalibrated in Addendum B below.)

**Assumptions where Addendum A is silent**

- Specialisation credit is recorded per successful action in the settlement (see Addendum B).
- "Meaningful" damage means Health actually lost by the target; a Guard that mitigates counts for the guarder, an evasion for the mover.
- Clinic recovery treats injuries and bleeding and restores Health to maximum (existing clinic behaviour); it requires the fee, otherwise Home remains available. Reserves are not reset by either choice.
- Recovery changes the character's city location to Home or the Clinic.
- Practice is the development harness default. Unticking it starts a city encounter with both recovery options and experience.

## Addendum B corrections (2026-12-28)

Implemented per [section 13B](universal-combat-foundation.md).

- `leave_cover` is accepted by `parseAction` (API) and the `FoundationAction` model (web); an integration test drives enter and leave cover through the route.
- A committed ranged attack that misses automatically after an evasion rolls the normal malfunction chance from `previewAttack`. On a malfunction nothing is fired, so ammunition and durability are kept; Stamina, Momentum and the evader's +5 Momentum, meaningful action and Defense credit are unchanged.
- **Arms experience:** base 250 victory, 100 defeat, 50 withdrawal, 0 for insufficient participation, multiplied by `employmentLearningPercent(armsLevel, recommendedArms)` (the same curve employment uses, permanent 25% floor). `settlementOf(state,'player',armsLevel)` returns `baseXp`, `learningPercent`, `recommendedArms`, `armsLevel`, the display `armsXp` and the exact fraction `armsXpExact`; the store accumulates the exact fraction into the single Arms pool once, never for practice or fewer than two meaningful actions. The Arms level is read from the progression record at settlement, which equals the level at the start because no other XP can be earned during combat.
- **Recommended Arms level** is `recommendedArms` on the encounter (templates; default 5, `practice-hammer` 10; **provisional**).
- **Specialisation:** one Arms pool only. Credit for Melee, Pistols, Rifles and Defense is recorded in the settlement from successful actions, and only when participation is meaningful and the fight is not practice. Nothing writes a specialisation rank or per-specialisation experience: ranks keep advancing through their existing qualification requirements, and Major Skill levels give eligibility only.
- The Codex, the settlement panel (base × learning %, Arms level against recommended) and the Persistence section were updated.

**Provisional values:** 250 / 100 / 50 base experience; recommended Arms levels 5 and 10; Near withdrawal 50%.

**Experience compared with employment.** Employment pays about 100 experience per minute at equal level. A victory now pays 250 (about 2.5 employment-minutes) at the recommended level, 375 for a character five or more levels below, 187.5 ten above and 62.5 at the 25% floor. Defeat pays 40% of a victory and withdrawal 20%. Combat is a few minutes of play, so the reward is comparable to a short employment shift without a new experience system.

## Presentation restoration (2026-12-29)

The combat interface regressed during the first implementation; it now reuses the established v0.5.1 presentation. No rule, number or onboarding encounter changed.

- **Interface.** `UniversalCombatScene.svelte` follows `MillhandCombatScene.svelte`: the alley stage with the opponent portrait (existing Flint and Owler art; the practice opponents have none of their own), the framed parchment with the observable intention, the enemy condition card, the bottom-right hotbar with the existing action icons, Confirm and a Details toggle, and the Battle Chronicle beside the player's condition (`CombatRoundChronicle`). Technical numbers moved out of the main view: the hit chance and damage of the selected option sit beside its name, the full Action Inspector opens under **Details**, and tooltips carry costs and requirements. Condition details are collapsed under "More condition details"; the loaded count, spare ammunition, Malfunction and Bleeding stay visible because they drive decisions.
- **Actions.** Why Reload seemed missing: it lived inside a generic "Use" tile (a cross symbol) with Switch and Bandage, and appeared only while the firearm was already in hand. Reload, Clear Malfunction and Switch are now the **Reload** tile (ammunition art, loaded count badge, "Jam" when malfunctioned; labelled **Weapon** when no firearm is carried). They are shown whenever a firearm is carried, disabled with the rule's reason when they cannot be used. The **Bandage** tile holds the consumable. **Special** lists only learned, weapon-compatible abilities; one that is temporarily unavailable is disabled with its requirement stated. Weapon switching through the inventory ("Switch to this weapon") now refreshes the open fight immediately.
- **Narration.** Chronicle text comes from the existing round narrator (`combat-round-narration.ts`) through `universal-combat-narration.ts`, so wording, natural variation (history-aware "again", "another hit") and the truthfulness rules are unchanged. It is computed from the saved event history at read time (deterministic; earlier rounds never change; older saves still read). New plain lines cover reload, malfunction, clearing, binding a wound, stepping out of cover, injuries and an attack on the place a target has just left. Engine events gained `weaponName`, `discharged` and condition tags; no result changed. Two shared-narrator fixes: "You use X but miss" (was "misses") and bleeding damage is credited to the bleeder.
- **Artwork.** The seven supplied PNGs were converted to lossless WebP (pixel-identical, alpha preserved) in `static/items/` as `ItemEq_*.webp` and `ItemCons_Bandage.webp`, registered once in `ITEM_ART` (`inventory-types.ts`), which the existing inventory windows already read, and reused by the combat tiles.
- **Sound.** The five supplied MP3s are in `static/audio/the-pall/combat/` (`revolver-reload`, `bandage-apply`, `empty-revolver`, `gun-shot`, `revolver-clear-malfunction`), predecoded and played through `claimCombatSfx`/`playCombatSfx` in `pall-audio.ts` (global mute and volume apply). `universal-combat-presentation.ts` turns the events of **one newly saved turn** into cues in resolution order, for player and opponent alike: gunshot only for an actual firearm discharge (a malfunction fires nothing and is silent), reload, clear, bandage, and the existing hit, grunt, guard, reposition and fight-finished cues. Nothing plays on load, refresh or for a failed request. Confirming an empty firearm plays the click only and submits nothing, so no turn is spent.

## Character recovery (2026-12-29)

Implemented per [section 13C](universal-combat-foundation.md), reusing the existing condition runtime, Home Rest, coin storage and defeat recovery. No new tables or migrations.

- **Rules** live in `character/recovery.ts` (game-core): `minimumHealthToAct`, `healthEligibility`, `clinicTreatmentCost`, `restHealthGain`, `healthRestMs`. The API reads them through `character-health.ts`.
- **Home Rest Health.** `ConditionActivityRuntime` (the one Rest owner) adds Health while it reconciles a running Rest: one point per whole minute since the run began, none while a wound bleeds, capped at maximum. Gain is the difference of whole-minute counts, so it is exact however often the run is read; when Health changes the reconciliation instant is persisted with it in the same transaction. The Rest offer and the run length include the Health time (`offer.health` reports current, maximum and bleeding; the Home page says so when bleeding is the reason no Rest is offered). Home stabilisation after defeat is unchanged (1 Health, bleeding stopped, injuries kept).
- **Clinic.** `recoverFromDefeat(…,'clinic')` charges the shared price in one conditional `UPDATE … WHERE coins >= price`, restores Health, treats wounds and, through `ConditionSession.applyClinicTreatment`, sets Stamina and Composure to maximum and Fatigue to zero (Stress untouched). The saved encounter reports `recovery.clinic {cost, missingHealth, injuryCount}`; the browser sends the price it showed as `expectedCost` and a different price is refused (`price_changed`). A short purse returns 402 and changes nothing; Home stays free. Idempotency is the existing receipt table plus the pending-recovery guard.
- **Minimum Health.** Employment start (`employment_health_too_low`, with `health` in the employment snapshot, shown in `EmploymentPanel`) and combat start (`health_too_low`, with `health` on `GET /combat`, shown in the harness) use the same rule, `healthEligibility`: through `healthEligibilityOf` where nothing has read Health yet, or applied directly to the Health the same transaction already read (the fight's combatant row, the employment status snapshot). Travel, trading, dialogue, inventory and Rest never call it. Crafting does not exist yet; it should call the same check.
- **One read per step.** A status read loads the wounds once and passes them to the Health sample. Clinic treatment reads Health, wounds and condition once before (price and eligibility come from that one read) and once after (for the receipt); `GET …/clinic` reads them once, inside its transaction. Starting a fight reuses the condition the activity settlement has just reconciled instead of reconciling it again. `verify-universal-combat.integration.test.ts` counts these reads.
- **Note.** `max_health` is constrained to 50 by migration 0002, so integration tests use that maximum; scaling is covered by the pure unit tests.
- **Seek Treatment (standalone Clinic).** `clinic-treatment.ts` (`treatAtClinic`, `clinicOffer`) is the single treatment: defeat recovery and the new routes `GET /api/characters/:id/free-play/clinic` (quote) and `POST …/clinic/treat` (`{requestId, expectedCost}`) both call it. The route checks Clinic location, no combat, no running activity and something to treat; receipts in `player_character_tutorial_home_receipts` make a repeated request id idempotent; the charge is conditional on the purse (402 `insufficient_coins`, 409 `price_changed`/`nothing_to_treat`, state untouched). The UI is `ClinicTreatment.svelte`, rendered by `EmploymentPanel` in the Clinic scene; "Ask for work" is unchanged. Treating a character who is only short of Stamina/Fatigue (no missing Health, injuries or bleeding) is refused, since the approved price would be 0.
- **Clinic presentation.** `ClinicTreatment.svelte` owns the three states (initial / assessment / receipt; `EmploymentPanel` binds the state and passes the employment interaction in as a snippet, so it is simply not rendered during assessment). `clinic-assessment.ts` is the presentation-only logic (rows and receipt lines from saved values); the server returns `condition` on `GET …/clinic` and `before`/`after` on the treat response, so nothing is hardcoded. The shared look for transactional NPC interactions (heading, comparison table, fee band, receipt) is `pall-transaction-panel.css`, built on the existing activity-reading styles and button art. No new gameplay, pricing or eligibility.
- **Injuries & Wounds.** `activityStatus()` adds `wounds {injuries[{zone,severity}], bleeds[{zone,perRound}]}` (read by `readWounds` in `character-health.ts` from the existing `player_character_combat_wounds`; no new state). `woundsView` (game-core `character/wounds-view.ts`) derives labels, the existing impairment text from the anatomy and balancing definitions, and the capped bleed total. `CharacterHome.svelte` renders it in Free Play only. Treatment returns the cleared snapshot; another open Sheet picks it up on the next synchronisation (focus, deadline or load).
- **Coins sound.** `ClinicTreatment.svelte` calls the existing `playCoinTransactionSfx` after a confirmed response with a fee above zero, once per request id.
- **Live Health.** `activityStatus()` (and the Home route) add `health {current, maximum, nextAt}`; `nextAt` is the next Rest regeneration minute and is null when not resting, bleeding or full. `statusDeadline()` (game-core) feeds the existing `createActivitySync` with the earlier of the activity deadline and `nextAt`, so one refresh happens per regeneration minute. The HUD (`TutorialShell`) and Character Sheet prefer that Health over the value loaded with the page. The employment snapshot's `health` keeps its eligibility fields and gains `nextAt`.
- **Crafting.** There is no crafting activity in the code; `HEALTH_RESTRICTED_ACTIVITIES` and `assertMinimumHealth` are ready but unused, so the minimum-Health restriction is **not yet enforced for crafting** (employment and combat are).

## Deferred, not implemented

First Aid Pack, additional combat-specific equipment quality modifiers, and Danger Zone rescue and debt mechanics.

## Remaining balancing candidates

Reposition speed 8, Thrust bonus, action speeds, weapon wear rates, injury impairments, NPC rule weights, fixture items, and the baton reach row.

## Earlier implementation decisions that still stand

Reposition moves one distance step; Stamina is not a hard gate on attacks (existing exhaustion model, shared Fatigue gating); v0.5.1 "Openings" are not part of the foundation; injuries do not change the Health ceiling; rank 6 uses the rank V mastery row; quality tiers have no combat effect yet (deferred).

## Verification

- `npm run test:unit` — includes `combat-foundation-*.test.mjs` (formulas, engine, NPC, view, Codex).
- `node --env-file=.env --import tsx --test scripts/verify-universal-combat.integration.test.ts` with `STAGE6_TEST_DATABASE_URL` pointing at `pall_stage6_test` (disposable schema).
- `scripts/verify-stage6-postgres.integration.test.ts` still passes with the new migration in its schema list.
- `npm run verify:combat-presentation` — Chronicle narration (truthfulness, determinism, variation), sound cues (resolution order, no replay, no gunshot for a malfunction), artwork and sound registration.

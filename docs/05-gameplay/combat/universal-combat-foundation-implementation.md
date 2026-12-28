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
| Codex content (generated from the definitions) | `…/combat/codex.ts`, route `/codex` |
| Fixture items and practice opponents (development only) | `…/combat/templates.ts` |
| Persistence | migration `0041_universal_combat_foundation.sql`, `apps/api/src/universal-combat-store.ts`, `universal-combat-routes.ts` |
| Web | `UniversalCombatScene.svelte`, `CombatTooltip.svelte`, `CombatInspector.svelte`, `CombatLoadoutPanel.svelte`, `routes/characters/[id]/combat`, `routes/codex` |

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

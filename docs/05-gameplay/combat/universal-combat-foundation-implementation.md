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

**Provisional values:** Near withdrawal chance 50%; Arms experience 25 / 10 / 5 / 0; the clinic reuses the existing 10 coin fee.

**Assumptions where Addendum A is silent**

- Specialisation credit is recorded per successful action in the settlement; only Arms experience is stored, because the progression model has no per-specialisation experience and no new system was added.
- "Meaningful" damage means Health actually lost by the target; a Guard that mitigates counts for the guarder, an evasion for the mover.
- Clinic recovery treats injuries and bleeding and restores Health to maximum (existing clinic behaviour); it requires the fee, otherwise Home remains available. Reserves are not reset by either choice.
- Recovery changes the character's city location to Home or the Clinic.
- Practice is the development harness default. Unticking it starts a city encounter with both recovery options and experience.

**Experience compared with employment.** Employment grants about 100 experience per minute of work plus action experience (`employmentWorkloadXp`: duration seconds × 100 / 60, scaled by the learning curve). A 3–5 minute employment job therefore pays about 300–500; a fight of similar length pays 25 on victory, roughly one tenth. The approved provisional table was implemented unchanged; if progression should be comparable, the combat values (or a learning-curve scaling like employment's) need a design decision.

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

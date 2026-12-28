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

## Balancing candidates (not approved constants)

All are in `BALANCING_CANDIDATES` or the fixture data and are labelled in the UI and Codex.

- Reposition speed 8; Thrust speed +4; other action speeds (v0.5.1 values or nearest analogue); weapon speeds, damage, accuracy, capacity and every fixture item.
- Weapon wear rates (0.05 / 0.20 / 0.25 / 0.15 per 100 durability).
- Injury impairments (Arms −5/−10/−20 pp, Torso +5/+10/+20% Stamina, Head −1/−2/−3 speed).
- Bleeding cap per round (12) and cover penalty (reuses the v0.5.1 cover value, 40 pp).
- Arms experience per meaningful engagement (25).
- NPC rule point values (`NPC_RULES`); the four section 9 scenarios and the profile examples are tested as preferences, not guarantees.
- The baton reach row used by the fixture baton (no row is approved).

## Decisions taken where the specification is silent

1. Reposition moves one distance step per action. Withdraw succeeds only at Far (existing behaviour).
2. Cost timing on cancellation follows the existing contract: an attack cancelled because the target left reach still pays its Stamina and any Momentum, but makes no roll; an incapacitated actor does not act.
3. A move that makes the opposing committed attack illegal earns the +5 move Momentum for either side.
4. Stamina is not a hard gate on attacks (existing exhaustion model); Fatigue gating is shared.
5. v0.5.1 "Openings" and repeated-action vulnerabilities are not part of the foundation.
6. Injuries do not change the Health ceiling (no formula is approved). Bandages are an inventory stack; no bandage item is in the catalogue yet.
7. Rank 6 specializations use the rank V mastery row.
8. A defeated character keeps 0 Health. The universal flow refuses to start a fight at 0 Health; no clinic or recovery route exists for it yet.

## Open points that need a design decision

- Post-defeat handling for universal encounters (clinic route, minimum Health).
- Reload while malfunctioned (currently allowed; Clear Malfunction removes the affected cartridge).
- Quality tier effects on accuracy and damage (not approved, so ignored).
- Exact experience amounts and the meaningful-participation threshold.
- Outside-combat bleeding ticks and treatment mapping.

## Verification

- `npm run test:unit` — includes `combat-foundation-*.test.mjs` (formulas, engine, NPC, view, Codex).
- `node --env-file=.env --import tsx --test scripts/verify-universal-combat.integration.test.ts` with `STAGE6_TEST_DATABASE_URL` pointing at `pall_stage6_test` (disposable schema).
- `scripts/verify-stage6-postgres.integration.test.ts` still passes with the new migration in its schema list.

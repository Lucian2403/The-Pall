# Strip a Condemned Pump — Rust Yard repeatable employment v0.1

**Approved gameplay, 2026-12-16.** Fourth ordinary novice profession, implemented by the universal employment engine. This is not the Scrapper tutorial. Keep the tutorial titled **Strip a Condemned Pump**, unpaid and with zero ordinary XP, its two exterior plates, *The Last Dry Floor*, branching stages, Barnaby Rusk and story flags unchanged.

## Identity and access

- Stable family ID: `strip-condemned-pump`; employer: **Ignatius Smog**, `salvage-foreman`; workplace: **Rust Yard**.
- Major **Mechanics**, specialization **Industrial Machinery**, relevant attribute **DEX**, **Stamina**; novice, Major minimum 0/recommended 5, rank minimum 0; a Satisfactory or Excellent completion can award **Industrial Machinery I once**.
- Current city navigation has exactly sixteen POIs, without a separately marked Rust Yard. Ordinary Rust Yard employment is presented at the existing **Mechanical Yard** destination with the approved Scrapper-yard image, while the **same Ignatius portrait** continues to serve Pump Maintenance. This location mapping needs owner UI acceptance; do not add a speculative city pin, another NPC portrait or a separate engine.
- All parts and tools remain yard property; no salvage inventory is created. Work removes only marked, nonessential exterior plates and fittings, separates sound metal from scrap, and never touches operating/pressurised machinery.

## Immutable procedural contract

One profession has **seven ordinary contract titles**: Condemned Pump, Decommissioned Pump, Out-of-Service Pump, Scrapped Pump, Defective Pump, Unsafe Pump and Failed Pump. The title is rolled once by the authoritative generator and persists through acceptance, refresh, work and settlement. “Scrapped” denotes *marked for scrap*, not already dismantled. The onboarding tutorial title stays **Strip a Condemned Pump**.

| Workload | Base time | Base Stamina | Base wage |
| --- | ---: | ---: | ---: |
| Small | 180 s | 12 | 25 coins |
| Medium | 300 s | 18 | 30 coins |
| Large | 420 s | 24 | 35 coins |

| Yard-supplied equipment | Time multiplier | Resource multiplier | Availability |
| --- | ---: | ---: | --- |
| Basic yard tools | 100% | 100% | Always |
| Salvage toolkit | 80% | 75% | 40% of generated offers |

Equipment configurations are 60% Basic only and 40% Basic plus Toolkit. Four employer-known conditions: rusted fittings, loose mountings, mixed salvage and faded removal marks. The existing Standard, Urgent (125% deadline, 80% bonus threshold) and Careful (avoid significant salvage damage; no additional damage bonus) demand rules apply. Universal approaches, Major efficiency, fatigue, progress, deadlines, wages, rounding, practice XP, cooldowns and settlement are unchanged.

## Four authored board notices (exact text)

**Standard — Wanted at Rust Yard.**

An old pump needs stripping. Take off the marked plates and fittings, and put the good metal aside. Tools supplied.

**Rusted fittings — Work at Rust Yard.**

The bolts on an old pump are badly rusted. Need someone to take off the marked pieces without damaging the good metal. Tools supplied.

**Careful salvage — Hands wanted at Rust Yard.**

Some fittings from an old pump are worth keeping. Take off the marked pieces carefully. Sound metal goes in one pile, broken pieces in another.

**Urgent — Wanted at Rust Yard.**

A pump needs stripping without delay. Remove the marked plates and fittings, then sort the metal. Yard tools supplied.

Rusted requires the known rust condition. Careful requires a Careful demand and material already known for reuse. Urgent requires the real Urgent demand deadline. Standard is compatible with ordinary salvage. Notices cannot preview selected hidden incidents or fabricate appointments.

## Incidents

One incident at most; weights 55% none, four ordinary at 10% apiece, 5% Strange Markings. Selection is once at Start Work, at 10 productive seconds (or D/2 if D ≤ 10 s); only avoidable incident weights respond to condition, rank and approach, with suppressed weight returning to none.

| Incident | Class | Risky failure | Required correction |
| --- | --- | --- | --- |
| Slipping Plate | Avoidable | -10 percentage points usable work; Poor | Skilled failure only |
| Rusted Bolt | External | No permanent loss | Skilled and Risky failures, distinct authored narratives |
| Hidden Crack | External | -10 percentage points usable work; Poor | Skilled failure only |
| Unclear Removal Mark | External | -30 percentage points usable work; Failed | Skilled failure only; major damage cannot be reversed |

Profiles: Safe +45 s/2 Stamina/100%, Skilled +25 s/5 Stamina/75% base (Focus), Risky +5 s/10 Stamina/50% base (no Focus). Hazardous Slipping Plate and Rusted Bolt Risky actions cap at 95%. All basic actions remain rank-unlocked. Practice XP by incident, Safe/Skilled/Risky: Slipping Plate 25/50/25, Rusted Bolt 25/50/25, Hidden Crack 0/50/0, Unclear Removal Mark 0/50/0. Existing mandatory Safe correction +45 s/2 Stamina is guaranteed and grants no correction XP. The fully authored descriptions, action labels, narration and two Rusted Bolt corrections live in `platform/packages/game-core/src/jobs/reference/strip-condemned-pump.ts` without generated prose.

A pre-existing crack is not damage caused by the player. The wage loss follows submitting a cracked fitting as usable. Wrongly removing a fitting meant to remain causes irreversible Failed performance, even if work resumes.

The shared Strange Markings occurrence has the exact description: “You notice unfamiliar symbols scratched into the back of an old metal plate.” Examine +15 s/2 Composure, guaranteed; Ignore 0/0. No items, lore, flags or connection to the Scrapper tutorial's *The Last Dry Floor*.

## Recurring Ignatius dialogue

| Phase | Exact line |
| --- | --- |
| Report | That pump's marked for scrap. Take off what's on the work slip. Leave the rest. |
| Inspect / prepare | Tools are over there. Check the marks before you start. |
| Start | Right. Try not to ruin the good metal. |
| Excellent | Good pieces, all where they belong. There's a bit extra for that. |
| Satisfactory | That'll do. Here's what we agreed. |
| Poor | You've ruined some metal I could've used. I'll have to pay you less. |
| Failed | I can't take this as a finished job. I'll pay for what's still usable. |
| Abandoned | Leave the tools here, then. I'll get somebody else. |
| Urgent overrun | You were meant to finish sooner. It'll cost you some of the pay. |

His existing cough/fresh-air characterization and approved Scrapper opening remain untouched. The normal outcome lines deliberately do not repeat these details on every job.

## Shared verification and activation

Code: `platform/packages/game-core/test/strip-condemned-pump.test.mjs`, existing `job-definitions.test.mjs`, `employment-offers.test.mjs`, `job-generator.test.mjs`, `platform/scripts/verify-coal-employment.integration.test.ts`, `verify-coal-browser.mjs` and `verify-coal-incident-audit.ts`. Four initial offers occupy the first four board slots; the last two remain disabled.

**Schema:** additive `platform/db/migrations/0038_rust_yard_salvage.sql` following migration 0037. The standard `npm run employment:migrate -- --check` preflight / owner-authorized guarded activation applies. Use only isolated PostgreSQL for tests. No existing character saves or production data have been edited for this branch. PR #105 remains draft until all unit, migration, actual Chromium, production entropy and manual UI acceptance evidence passes.

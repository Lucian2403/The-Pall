# Steam Pump Maintenance — Procedural Job Family v0.1

**Status (2026-12-01):** Owner provisionally approved identity, reuse-only design constraint, procedural circumstances, preparation and incident catalogue. Detailed outcomes, performance objectives, resource tuning and E2E walkthrough remain pending. Documentation only; no framework implementation authorized.

## Identity and design constraint

Novice paid Mechanics / Pressure Systems employment at the Mechanical Yard under the Maintenance Foreman. Unlimited personal employment, employer-provided tools, no inventory ownership changes. Stamina is the primary resource; Composure may be relevant under existing character rules, with exact applicability deferred. Use [Coal Unloading](coal-unloading-v0-1.md) as the first reference family: reuse its approved lifecycle, interactions, timing, recovery and break rules, cancellation, offline work, performance categories, skill practice, incident selection and consequences. Change profession-specific content only. No new diagnostic subsystem, component simulation, pressure simulation, minigame, resource pool, or equipment-balancing subsystem. If a genuine framework gap arises, flag it for owner review rather than extending the framework automatically.

## Procedural circumstances

| Variable | Values |
| --- | --- |
| Workload | Small, medium, large |
| Pump condition | Pressure leak, blocked valve, loose connection, worn seal |
| Equipment | Basic tools, maintenance toolkit |
| Employer demand | Standard maintenance, urgent repair, careful servicing |

Pump condition defines the maintenance task, not the randomly triggered incident. Generate only compatible circumstances and retain accepted contract parameters. Inspect reported symptoms, readings and visible faults using the existing inspection/contextual choice mechanics; diagnosis informs the repair decision, not a separate puzzle. The player selects an available maintenance approach and tool option, confirms work, resolves any early mandatory incident and completes the required work. Evaluate actual pump functionality and contractual objectives. No numerical pressure or component state simulation is required.

| Working approach | Duration | Stamina | Risk |
| --- | ---: | ---: | --- |
| Careful | +25% | -20% | Lower |
| Standard | Base | Base | Normal |
| Rushed | -20% | +25% | Higher |

These are inherited initial tuning values, not final balance. Equipment efficiency and base workload values for this family remain to be defined using existing modifier mechanics.

## Ordinary incidents — approved catalogue

| Incident | Candidate contextual resolutions |
| --- | --- |
| Damaged tool | Repair, request replacement, use alternative tool |
| Stubborn valve | Loosen carefully, request assistance, force it |
| Unexpected pressure buildup | Release pressure, request assistance, continue at risk |
| Seized fitting | Lubricate, request assistance, apply force |
| Missing replacement seal | Request replacement, use compatible spare |
| Obstructed access | Clear obstruction, reposition, request assistance |
| Incorrect maintenance report | Reinspect pump, report discrepancy, accept responsibility |
| Persistent leak | Recheck connection, request assistance, accept reduced functionality |

All use existing consequence types (time, resources, performance, character condition) and resolution categories (guaranteed, skill-dependent, risky). Every novice incident has an accessible guaranteed safe solution. No new randomized incident on failed resolution. Exact eligibility, costs, outcome probabilities, supporting skills and fallback branches remain pending. Employer supplies required tools; any consumable handling remains to be specified without adding a new subsystem.

## Dark incident adaptations — approved concepts

| Shared incident family | Steam Pump context |
| --- | --- |
| Something in the Coal | Human remains beneath pump |
| The Hidden Letter | Letter behind pump housing |
| Black Cough | Maintenance worker collapses |
| A Dead Man's Wages | Deceased worker in maintenance records |
| Coal That Whispers | Unexplained whispers from pump |

Adaptations share incident family IDs for cooldown purposes; unique narrative content cannot repeat or bypass cooldown through another profession. Exact lore and follow-ups remain pending; offer no unimplemented follow-up. Base distribution 55% uneventful, 40% ordinary, 5% dark; one incident maximum per novice job. Same global cooldowns, competence effects and blocked-probability handling as Coal Unloading. Mandatory prompt before workload finishes and within the existing early interaction window; world time continues while work progress stops during blocking decisions or voluntary breaks.

## Remaining design

Define performance objectives and example resolution outcomes; confirm workload and tool efficiency tuning, relevant skill effects and consumable/Composure applicability; complete E2E walkthrough and compare both families before architecture review. Wages, skill growth and detailed Fatigue balancing remain deferred. No implementation or additional systems approved.

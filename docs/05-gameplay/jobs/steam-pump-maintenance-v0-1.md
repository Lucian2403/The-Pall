# Steam Pump Maintenance — Procedural Job Family v0.1

**Source precedence — 2026-12-09:** See [Master Development Handoff](master-development-handoff-v0-1.md). The later approved Framework workload/equipment, wages/objectives and novice incident sections and the Initial Incident Catalogue and Reference Job Content Review govern. Earlier deferred balance and example incident options are historical; preserve the three locked notice strings.

**Status (2026-12-01):** Owner provisionally approved identity, reuse-only design constraint, procedural circumstances, preparation and incident catalogue. Performance objectives and character influence approved; detailed outcome tuning and E2E walkthrough remain pending. Documentation only; no framework implementation authorized.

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

## Approved performance and character influence

Reuse the Coal Unloading objective-based evaluation and consequence categories. Excellent: restored functionality and bonus objective fulfilled. Satisfactory: contractual repair requirements fulfilled. Poor: operational with minor unresolved issues constituting a contractual shortfall. Failed: non-operational or seriously damaged. Abandoned: voluntary termination under shared rules. Pump functionality is a contextual contractual outcome, not a new persistent numerical statistic.

| Demand | Primary objective | Bonus objective |
| --- | --- | --- |
| Standard maintenance | Restore functionality | Finish ahead of schedule |
| Urgent repair | Restore functionality before deadline | Finish substantially earlier |
| Careful servicing | Restore functionality without additional damage | Resolve all specified defects |

Distinguish the bonus from the primary requirements so an unmet bonus alone never reduces satisfactory performance. Exact deadlines and failure boundaries are deferred.

| Factor | Effect |
| --- | --- |
| Mechanics | Improves duration and resource efficiency |
| Pressure Systems | Improves diagnosis and incident resolution |
| INT | Unlocks more demanding technical employment |
| Stamina | Physical working capacity |
| Fatigue | Increases risk of mistakes |
| Composure | Mental working capacity where applicable; no mandatory cost for every job |

Stubborn Valve example: loosen carefully or request assistance as guaranteed safe options; forcing the valve is a risky option with possible damage and defined additional repair as fallback. Pressure Systems and Industrial Machinery are relevant. Use shared time, resource, performance and condition consequences. Specific seconds, Stamina costs, success probabilities and injury magnitudes shown in design-chat examples are explicitly NOT approved balance values. Owner requested these be decided later. Retain existing approved shared initial tuning and Coal workload settings as playtest defaults only; do not infer Steam Pump numeric values from examples. No new system or runtime implementation authorized.

## Remaining design

Complete qualitative resolution outcomes; defer incident numerical costs and probabilities; confirm workload and tool efficiency tuning, exact skill modifiers and consumable/Composure applicability; complete E2E walkthrough and compare both families before architecture review. Wages, skill growth and job-specific condition modifiers remain deferred. Base Fatigue rules follow [Shared Character Condition and Recovery — J1](../../01-player/character-condition-and-recovery.md). No implementation or additional systems approved.

## Approved Job Board advertisement example (2026-12-01)

**Steam Pump Maintenance — Mechanical Yard / Maintenance Foreman**

- **Pressure leak:** One of the steam pumps is losing pressure. Need someone to find and fix the leak. Tools provided.
- **Blocked valve:** A valve on the steam pump is blocked. Need someone to clear it.
- **Careful servicing:** Need someone to check the steam pump and replace any worn seals.

All three wordings are owner-approved and locked. Select only a compatible notice with employer-known symptoms or faults and matching equipment and servicing requirements; hidden diagnoses remain for inspection. Follow the [shared Job Board advertisement standard](jobs-and-time.md#approved-job-board-advertisement-writing-standard-2026-12-01).

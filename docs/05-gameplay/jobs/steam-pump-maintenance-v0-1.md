# Steam Pump Maintenance — Procedural Job Family v0.1

**Source precedence — 2026-12-09:** See [Master Development Handoff](master-development-handoff-v0-1.md). The later approved Framework workload/equipment, wages/objectives and novice incident sections and the Initial Incident Catalogue and Reference Job Content Review govern. Earlier deferred balance and example incident options are historical; preserve the three locked notice strings.

**Status (2026-12-15):** Owner approved implementation of the shared novice Pump slice, equipment distribution and exact outcome narration. The later Framework and Initial Incident Catalogue govern mechanics; only the three ordinary incidents below and Strange Markings are active. Final visual/audio approval remains pending.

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

Equipment availability is drawn independently at genuine issuance: Basic tools only 60%; Basic tools plus Maintenance toolkit 40%. Basic tools duration/cost 100/100%; toolkit 80/75%. Workloads Small 240s/10 STA, Medium 360s/15 STA, Large 480s/20 STA. No personal inventory or consumables.

## Ordinary and dark incidents — active catalogue

Only Stubborn valve, Damaged tool and Unexpected pressure buildup are active, with the exact approved Safe/Skilled/Risky metadata in the Initial Incident Catalogue. No other proposed incidents or dark adaptations are enabled. Strange Markings: “You notice unfamiliar markings beneath the pump housing.” Shared 55/40/5 base distribution, one novice incident, existing competence factors, suppressed probability returned to none, and character-wide 2/5/30 qualifying-job cooldowns. Failed/Abandoned jobs do not count.

Before decisions show duration, cost, chance and consequences; after decisions show only natural contextual narration. All underlying accounting and receipts remain authoritative.

| Incident | Action | Result | Approved narration |
| --- | --- | --- | --- |
| Stubborn valve | Request assistance | Success | With some assistance, you manage to loosen the valve and get back to work. |
| Stubborn valve | Loosen valve | Success | You work the valve loose. It turns without much resistance now. |
| Stubborn valve | Loosen valve | Failure | Despite your efforts, the valve won't move. You'll need someone to help you with it. |
| Stubborn valve | Force valve | Success | It takes some force, but you manage to turn the valve without damaging it. |
| Stubborn valve | Force valve | Failure | You damage the valve trying to force it open. It'll need repairing before you can continue. |
| Stubborn valve | Repair valve | Success | The damaged valve has been repaired and is working properly again. |
| Damaged tool | Request replacement | Success | You get a replacement for the damaged tool and carry on with the repair. |
| Damaged tool | Repair tool | Success | You manage to repair the tool. It's fit to use again. |
| Damaged tool | Repair tool | Failure | The repair doesn't hold when you try using the tool again. You'll need a replacement. |
| Damaged tool | Continue using tool | Success | Despite its condition, the tool holds up while you work. |
| Damaged tool | Continue using tool | Failure | The tool breaks while you're using it. You'll have to get another one. |
| Unexpected pressure buildup | Release pressure slowly | Success | You gradually release the pressure until it's safe to carry on with the repair. |
| Unexpected pressure buildup | Adjust regulator | Success | You adjust the regulator and bring the pressure back to normal. |
| Unexpected pressure buildup | Adjust regulator | Failure | Adjusting the regulator hasn't brought the pressure down. You'll have to release it manually. |
| Unexpected pressure buildup | Continue repair under pressure | Success | You manage to carry on with the repair without causing any damage to the pump. |
| Unexpected pressure buildup | Continue repair under pressure | Failure | The pump has been damaged and is no longer working. You'll receive nothing for the job. |

Mandatory assistance after failed Loosen valve differs from Repair valve after failed Force valve. Each correction uses guaranteed Safe 45s/2 STA, no new incident or additional practice XP; other corrections reuse corresponding safe success copy. Irreversible pressure failure deducts 100 percentage points, Failed, zero wage, without reversing earned XP.

## Approved performance and character influence

Reuse the Coal Unloading objective-based evaluation and consequence categories. Excellent: restored functionality and bonus objective fulfilled. Satisfactory: contractual repair requirements fulfilled. Poor: operational with minor unresolved issues constituting a contractual shortfall. Failed: non-operational or seriously damaged. Abandoned: voluntary termination under shared rules. Pump functionality is a contextual contractual outcome, not a new persistent numerical statistic.

| Demand | Primary objective | Bonus objective |
| --- | --- | --- |
| Standard maintenance | Restore functionality | Finish ahead of schedule |
| Urgent repair | Restore functionality before deadline | Finish substantially earlier |
| Careful servicing | Restore functionality without additional damage | Resolve all specified defects |

Distinguish the bonus from the primary requirements so an unmet bonus alone never reduces satisfactory performance. Use the existing approved shared deadlines and performance wage rules: Standard bonus B, Urgent bonus 0.8B, deadline 1.25B, Poor through 1.5625B; Careful quality bonus if all specified defects resolved. No separate pressure state.

| Factor | Effect |
| --- | --- |
| Mechanics | Improves duration and resource efficiency |
| Pressure Systems | Improves diagnosis and incident resolution |
| INT | Unlocks more demanding technical employment |
| Stamina | Physical working capacity |
| Fatigue | Increases risk of mistakes |
| Composure | Mental working capacity where applicable; no mandatory cost for every job |

Pressure Systems I is granted on the first Satisfactory/Excellent qualifying Pump settlement. Mechanics receives the existing workload and practical-action XP. Stamina is the ordinary resource; only approved Strange Markings uses Composure.

## Activation and acceptance

Initial board slot 2; Coal remains slot 1 and Records remains unavailable. Direct offers independently retained per employer. Use the shared engine and exact authoritative contract snapshots, receipts, qualification and cooldown history. Final assets and runtime verification are tracked in the existing acceptance evidence and asset register.

## Approved Job Board advertisement example (2026-12-01)

**Steam Pump Maintenance — Mechanical Yard / Maintenance Foreman**

- **Pressure leak:** One of the steam pumps is losing pressure. Need someone to find and fix the leak. Tools provided.
- **Blocked valve:** A valve on the steam pump is blocked. Need someone to clear it.
- **Careful servicing:** Need someone to check the steam pump and replace any worn seals.

All three wordings are owner-approved and locked. Select only a compatible notice with employer-known symptoms or faults and matching equipment and servicing requirements; hidden diagnoses remain for inspection. Follow the [shared Job Board advertisement standard](jobs-and-time.md#approved-job-board-advertisement-writing-standard-2026-12-01).

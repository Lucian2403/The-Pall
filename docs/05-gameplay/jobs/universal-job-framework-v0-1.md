# Universal Job Framework v0.1

**Consolidation notice (2026-12-07):** Core employment design and initial numerical calibration are owner-approved through the dated decisions below. Later explicit approvals supersede conflicting older passages, including the original first-two-minute window, nine-incident catalogue, Hidden Letter release content and earlier unresolved generator/settlement statements. Use the [initial incident catalogue](initial-incident-catalogue-v0-1.md) and [readiness register](employment-implementation-readiness-v0-1.md) for consolidated metadata, source precedence and remaining launch blockers. Historical text is retained for traceability; it is not independent implementation authority. No new runtime work is authorized here.

**Status (2026-12-01):** Part 1 — Job Definition approved by owner. Generator (apart from the approved board availability rule), lifecycle transition details, interaction contracts, outcome resolution and technical architecture remain pending review. Design only; no runtime implementation authorized.

## 1. Job definition — approved

Separate the shared employment framework from the handcrafted, profession-specific job definition. A definition supplies content and parameters; the framework executes common rules. Ordinary employment only; preserve scripted onboarding and separate future player-owned industry scope.

| Parameter | Purpose |
| --- | --- |
| Identity | Name, workplace, employer |
| Descriptions | Approved Job Board text variants |
| Difficulty | Novice, Skilled, Advanced, Expert |
| Requirements | Skills, attributes, equipment where applicable |
| Workload | Amount of work and base productive duration |
| Initial condition | State of the object or task |
| Equipment | Available or required tools |
| Employer demand | Standard, urgent, careful, or other authored requirements |
| Resources | Stamina, Composure, materials, etc., when applicable |
| Working approaches | Available methods of performing the work |
| Interactions | Inspection, preparation and contextual decisions |
| Incidents | Compatible ordinary and dark incidents |
| Objectives | Primary and bonus requirements |
| Character influence | Relevant skills, attributes and conditions |
| Rewards | Wages and applicable skill progression |
| Consequences | Time, resources, performance, character condition |

Mandatory: identity and description, difficulty, workload, duration, primary objective. Contextual: resource consumption and working approaches. Optional where appropriate: equipment, bonus objective, initial condition variations, attribute requirements, incident catalogue. Other parameters describe applicable authored content and inherited rules; this is a conceptual definition, not a finalized storage/API schema. A profession need not vary all four procedural circumstances used by the reference jobs. Optional content must not bypass common employment rules.

### Reference jobs

| Parameter | Coal Unloading | Steam Pump Maintenance | Checking Delivery Records | Morning Dressings |
| --- | --- | --- | --- | --- |
| Major skill | Industry | Mechanics | Commerce | Medicine |
| Specialization | Hauling | Pressure Systems | Contracts | First Aid |
| Relevant attribute | STR | INT | INT | INT / DEX |
| Workload | Coal shipment | Repair work | Paperwork | Dressing round |
| Initial condition example | Damaged sacks | Pressure leak | Missing entries | Limited linen |
| Equipment example | Handcart | Toolkit | Ledger | Prepared dressings |
| Primary resource | Stamina | Stamina | Composure | Composure |
| Overexertion | Fatigue | Fatigue | Stress | Stress |
| Primary objective | Unload coal | Restore pump | Verify records | Complete assigned round |
| Failure example | Cargo loss | Unrepaired pump | Incorrect records | Correctable care errors |

These examples describe the approved conceptual foundations, not exact costs, skill thresholds, severity boundaries or finalized outcomes. See [Coal Unloading](coal-unloading-v0-1.md), [Steam Pump Maintenance](steam-pump-maintenance-v0-1.md), [Checking Delivery Records](checking-delivery-records-v0-1.md) and [Morning Dressings](morning-dressings-v0-1.md).

### Definition versus contract

A job definition describes the authored range of valid circumstances, content, rules and applicable outcomes. A generated contract is an individual opportunity with specific circumstances, objective terms, notice and wage. Example: a Coal Unloading offer may select medium workload, handcart, urgent demand and intact cargo. Preserve generated terms through acceptance and reloads; subsequent preparation and character decisions may modify projected costs and actual outcomes without rerolling the original circumstances. Follow the [locked advertisement writing standard](jobs-and-time.md#approved-job-board-advertisement-writing-standard-2026-12-01).

### Framework responsibility

Time and work progression, resource consumption and eligible recovery, breaks, offline progression, skill checks, incident selection/cooldowns, performance evaluation, reward settlement, cancellation and abandonment are shared. Do not create copies of these engines for each profession. Definitions provide relevant content, compatible conditions, choices and effects. No new gameplay system or dedicated minigame approved. Extend only for demonstrated requirements after owner review.

The existing Universal Activity Engine is the implementation foundation, not an already complete job framework. Refer to the [general job design baseline](job-system-design-v0-1.md) and [revised employment timing rules](jobs-and-time.md). The newer timing rule distinguishes elapsed world time and productive work progress; blocking decisions and breaks suspend the latter.

## 2. Procedural Job Generator — approved board availability rule (2026-12-01)

The ordinary Job Board should maintain six personal job offers in total, not six per profession. Across those six offers, represent four to six different skills/specializations; avoid concentrating offers in one Major Skill (the owner explicitly rejects a board with five jobs all belonging to Industry). The earlier proposal of three offers per job family is superseded. Completed offers are replaced with valid new offers while preserving board diversity; browser refresh does not reroll the board. This is a simultaneous-offer limit, not an employment cap.

The exact diversity-counting rule (Major Skills versus primary Major Skill/specialization combinations), maximum per Major Skill, and handling of insufficient eligible job families remain to be approved. The three current reference families alone cannot meet the minimum of four distinct primary skill/specialization combinations. Owner direction: reserve placeholders for additional job families covering distinct skills/specializations (at least one additional distinct combination, with further families to be defined in the near future). Placeholders are planning entries only, not playable jobs or approved profession identities, and do not count as valid live offers. Additional authored job coverage is required before the full six-offer board can satisfy the target; do not silently violate the rule. Exact replacement eligibility and timing remain open.

### Provisional owner-approved replacement rules (2026-12-01)

| Player action | Job Board behavior |
| --- | --- |
| Complete a job | Generate a new offer |
| Fail a job | Generate a new offer |
| Abandon work | Generate a new offer |
| Cancel before starting | Return the original offer unchanged |
| Refresh browser | No change |

Maintain the six-offer and skill-diversity requirements when replacing offers. Abandonment already forfeits wages and consumed resources/time; no additional reroll penalty is approved. Owner accepted these rules for now, subject to playtesting and later revision. Exact transition timing and treatment of accepted offers in the board count remain open.

### Direct employment — owner-approved discovery channel (2026-12-03)

Players may visit a workplace and ask the appropriate employer NPC for available work in its profession. Use the same job generator, eligible authored job definitions, contract model, execution, progression and settlement as Job Board employment, filtered by workplace/profession. No separate employment engine or Preferred Profession setting. The one-accepted-job restriction applies across both channels. Clinic/Medicine is an illustrative destination for future defined medical jobs, not approval of playable content. Exact direct-offer persistence, replacement and reroll prevention, relationship to the six personal board offers, and employer-specific eligibility/interaction details remain to be defined. No runtime implementation authorized.

## 3. Lifecycle — approved job acceptance (2026-12-01)

- Only one accepted job per character at a time.
- Acceptance reserves the generated contract and its original terms.
- Before starting, the character can travel, eat, rest and prepare. Acceptance must not occupy a timed activity slot in a way that prevents reporting to work.
- No contractual countdown begins until work starts.
- Cancellation before starting remains free and returns the original offer unchanged under the provisional replacement rules.
- Successful acceptance triggers a notification, a Journal entry and a small active job task on the Character page. Use existing presentation and Journal conventions; do not introduce a separate quest or task progression system. Exact wording, layout, task status transitions and notification deduplication are for later design/architecture review.

The remaining lifecycle transitions and the treatment of accepted offers in the six-offer count remain open. No runtime implementation authorized.

### Approved reporting principle (2026-12-01)

Arrival at the correct workplace automatically reconciles the accepted contract's reporting transition on the server, once per contract. Direct acceptance at the workplace follows the same rule. Present the existing employer dialogue without an intermediate Report for work action. This does not inspect, prepare or start productive work. Inspect the task where required, select applicable equipment and working approach, then explicitly confirm Start Work. Only then begin the productive work timer and workload resource consumption. Preserve the accepted contract and free pre-start cancellation. The acceptance notification, first-person Journal entry and Character page task follow the approved presentation conventions; the Coal Unloading example illustrates these, without requiring identical text across contracts. The following universal reporting sequence is owner-approved:

1. Arrive at workplace.
2. Report automatically and present the employer's dialogue; no additional confirmation.
3. Inspect the task, where required, by explicit player action.
4. Select equipment, if applicable.
5. Select working approach, where applicable.
6. Review duration, costs and objectives.
7. Explicitly confirm Start Work.

Keep repeatable employer dialogue brief. Every interaction must supply new information, a meaningful decision or a necessary action. Inspection and preparation must have a meaningful purpose; omit irrelevant steps according to authored requirements rather than require empty clicks. Reporting is location- and owner-validated, persistent and idempotent on refresh/reconnect. It does not advance inspection, preparation or productive work. Profession-specific dialogue, visual presentation and Character page task transitions remain subject to review.

### Approved active work states (2026-12-01)

| State | Productive work progress | Work resource consumption |
| --- | --- | --- |
| Working | Continues | Yes, where applicable |
| Awaiting decision | Paused | No |
| Resolving incident | Paused | Depends on committed action |
| Taking a break | Paused | No |
| Completed | Finished | No further work consumption |
| Abandoned | Terminated | No further work consumption |

World time and contractual deadlines continue during nonterminal states, including breaks and blocking decisions. Recovery follows [Shared Character Condition and Recovery — J1](../../01-player/character-condition-and-recovery.md) according to actual exertion. Completed denotes a settled work session, not necessarily satisfactory performance; abandoned remains a distinct outcome. These are conceptual work states, not a finalized persistence schema. Exact technical scheduling, transitions and settlement details remain pending. No new gameplay system or implementation authorized.

### Approved incident timing

Mandatory incidents appear within the first two minutes of actual productive work and before productive work finishes, including shortened jobs. Voluntary breaks pause incident scheduling; blocking decisions suspend productive progress. Incident resolution does not advance unrelated base workload. Once all mandatory decisions are resolved, remaining active work may finish offline without further mandatory interruptions. World time and deadlines continue. Preserve the reference families' existing incident selection, cooldown and recovery rules. Exact technical scheduling is an architecture question, not a new gameplay approval.

## Novice wages — provisional owner-approved balance (2026-12-03)

Use 25–35 coins as the initial base contractual wage range for ordinary novice jobs, before final performance adjustments. With the current 150-coin rent benchmark, five jobs at 30 coins or six at 25 coins cover rent; this is a calibration reference, not a guaranteed income schedule. Final family-specific workload definitions, higher-difficulty wages and wider economy balance remain pending; see approved workload, demand and performance settlement rules below. Do not treat existing visual-preview wages as approved economic data. No runtime implementation authorized.

## Workload and employer demand wages — provisional owner-approved balance (2026-12-03)

Ordinary novice base wages: Small workload 25 coins, Medium 30 coins, Large 35 coins. Apply the employer demand multiplier to this base: Standard ×1.00, Urgent ×1.15, Careful ×1.10. The resulting agreed contractual wage is fixed through acceptance and used as the basis for final performance settlement. The 25–35 range describes base wages before demand and performance adjustments, not an absolute payout ceiling. **Owner-approved contractual rounding (2026-12-03):** round the base workload wage multiplied by employer demand to the nearest whole coin (half coins upward) at generation, before displaying and persisting the offered contractual wage. Small: standard 25, urgent 29, careful 28; medium: 30, 35, 33; large: 35, 40, 39. Calculate final performance settlement from this fixed integer contractual wage and round the final result to the nearest whole coin, half upward. Satisfactory payment equals the advertised wage exactly; improved working efficiency does not reduce it. Higher difficulties and wider economic balancing remain deferred. No runtime implementation authorized.

## Performance-based wages — provisional owner-approved balance (2026-12-03)

Apply the following settlement multipliers to the agreed contractual wage:

| Performance | Payment |
| --- | ---: |
| Excellent | 110% |
| Satisfactory | 100% |
| Poor | 80% |
| Failed | 0–50% |
| Abandoned | 0% |

Excellent requires fulfillment of the primary and bonus objectives. Missing the bonus alone is not poor performance. Preserve the approved objective-based distinction between satisfactory, poor and failed outcomes. **Owner-approved failed-job settlement (2026-12-03):** pay half the value of usable work completed: contractual wage × 0.50 × usable-work fraction (0–1), with final payment rounded to the nearest whole coin (half coins round upward). Use usable accepted work, not elapsed time or nominal progress alone. Work rendered unusable pays zero. Voluntary abandonment always pays zero regardless of usable work. The family-specific measurement of usable work remains to be defined. Apply the same nearest-whole-coin rounding to final performance settlement. Values remain provisional pending broader economic balancing. No runtime implementation authorized.

## J2–J6 consolidated rules — owner approved (2026-12-03)

These decisions supplement and, where conflicting, supersede earlier provisional rules. Documentation only, not implementation authorization.

### J2 — Productive work

Calculate base adjusted productive workload duration at Start Work and hold it fixed; subsequent condition changes affect relevant action probabilities, not the original workload duration. Consume base workload resources proportionally to actual productive progress, independently of elapsed world time. Unlimited breaks permit eligible passive recovery; no travel during a break. Resume explicitly. Contract deadlines continue through breaks and incidents. Committed incident actions must resolve before abandonment; abandonment pays nothing and refunds no spent resources.

### J3 — Generation and discovery

Six personal board slots: two established, two developing and two exploratory profession listings. Maximum two per Major Skill; target four to six distinct primary Major Skill/specialization combinations across eligible authored offers. Generate only jobs for which the character meets the requirements; basic entry-level work does not require a prior specialization. During the staged initial release, reserve slots 1/2/3 for Coal/Pump/Records respectively: only explicitly activated families may issue offers. Coal and Pump are approved for activation, Records stays unavailable; slots 4–6 remain disabled. Once all three are active, use one playable offer from each and three non-playable placeholders; full distribution constraints apply when enough eligible content exists. Placeholders never count as playable offers or grant rewards. An accepted board offer remains reserved in its original slot; replace immediately upon completed, failed or abandoned settlement. Pre-start cancellation restores the original offer. Each employer may have one persistent direct offer outside the board, generated through the same rules filtered by workplace/profession. Refresh/revisit never rerolls offers. One accepted job across both channels. Exact classification/tie-breaking for established/developing/exploratory, and direct-offer replacement/selection details remain to be specified.

### J4 — Reporting and task display

Character-page task statuses: Accepted (report to employer), Preparing (inspect and prepare), Working, On break, Awaiting decision, Completed (outcome recorded). Preserve distinct failure and abandonment outcomes, free pre-start cancellation and common reporting lifecycle for board and direct employment.

### J5 — Incidents

Retain 55% uneventful, 40% ordinary, 5% dark base distribution and at most one incident per novice job. Apply careful/standard/rushed relative avoidable ordinary incident probability multipliers of 0.75/1.00/1.25 respectively. Unavoidable and dark incidents unaffected. Cooldowns count completed jobs settling after the triggering job, excluding failures and abandonment. Incomplete incident content cannot be generated; suppressed probability returns to uneventful work. Detailed individual incident effects and probability composition still require specification.

### J6 — Progression and settlement

Award workload XP from equivalent base workload completed, not extra elapsed time from slower approaches, breaks or deliberate delays. Award incident XP only for actual relevant practice. Failed/abandoned jobs retain XP earned through completed practice. Exactly-once payment and XP settlement. See approved wage rules above and [Skills and Progression](../../01-player/skills-progression.md) for shared progression and action modifiers. Exact intermediate XP thresholds, incident XP amounts and fractional accounting remain open.

### J7 — Reference families

Complete numerical workload/equipment balance, individual incident costs/chances/consequences, contract objectives, employer dialogue and end-to-end specifications for Coal Unloading, Steam Pump Maintenance and Checking Delivery Records. No additional playable job families or separate minigames authorized.

## Universal balance and initial reference workloads — provisional owner approval (2026-12-03)

- Use exponential interpolation between approved cumulative XP milestones; exact zero-level anchoring, integer level thresholds and interpolation boundary treatment require specification before implementation.
- Preserve fractional XP in authoritative accounting; display whole XP. Incident XP uses authored equivalent practice time. Divide XP across actually practised skills rather than duplicating it.
- Compose applicable ordinary incident probability modifiers multiplicatively; cap total ordinary probability at 80%. Dark probability remains 5% subject to eligibility and cooldowns. Keep unavoidable incident weights unaffected by skill/approach/condition modifiers and return suppressed or ineligible weight to uneventful work. Exact category/weight selection algorithm remains to be specified.
- Replace a direct employer offer after completion, failure or abandonment. Entry-level employment has no mandatory specialization rank.

| Workload | Coal Unloading | Steam Pump Maintenance | Checking Delivery Records |
| --- | --- | --- | --- |
| Small | 3 min / 15 Stamina | 4 min / 10 Stamina | 3 min / 15 Composure |
| Medium | 4 min / 20 Stamina | 6 min / 15 Stamina | 5 min / 25 Composure |
| Large | 6 min / 30 Stamina | 8 min / 20 Stamina | 7 min / 35 Composure |

These are base productive workload durations and total resource costs before modifiers. Steam Pump Maintenance may incur additional Composure costs through relevant incident actions. All new balance values are approved provisionally, subject to playtesting. Individual equipment modifiers, objective thresholds and incident definitions remain pending. No runtime implementation authorized.

## Reference equipment modifiers — provisional owner approval (2026-12-03)

| Family | Equipment | Productive duration multiplier | Base resource cost multiplier |
| --- | --- | ---: | ---: |
| Coal Unloading | Manual carrying | 1.00 | 1.00 |
| Coal Unloading | Wheelbarrow | 0.85 | 0.75 |
| Coal Unloading | Handcart | 0.75 | 0.60 |
| Steam Pump Maintenance | Basic tools | 1.00 | 1.00 |
| Steam Pump Maintenance | Maintenance toolkit | 0.80 | 0.75 |
| Checking Delivery Records | Basic records | 1.00 | 1.00 |
| Checking Delivery Records | Complete reference ledger | 0.80 | 0.80 |

Equipment is employer-provided, contract-dependent and job-local. Better equipment has no artificial disadvantages. Apply these modifiers multiplicatively with applicable base workload modifiers, not to unrelated incident costs. Coal values retain earlier approvals; Steam Pump and Delivery Records values are provisional playtest balance. No runtime implementation authorized.

## Contractual deadlines and objectives — provisional owner approval (2026-12-03)

Use the unmodified base workload duration B as the reference for contractual deadlines and time bonuses, independent of equipment, skill and approach modifiers. Measure elapsed world time from Start Work, including breaks, incident decisions and resolution.

| Employer demand | Primary objective | Bonus objective |
| --- | --- | --- |
| Standard | Complete work correctly | Finish within 1.00 × B |
| Urgent | Complete within 1.25 × B | Finish within 0.80 × B |
| Careful | Complete without additional damage or errors | Achieve the family-specific quality objective |

Standard and Careful have no hard time deadline. Example: medium Coal Unloading, B = 240 seconds; Standard bonus 240 seconds; Urgent deadline 300 seconds and bonus 192 seconds; Careful bonus zero additional coal loss. Distinguish primary and bonus requirements in the family-specific objective specification; missing a bonus alone is not poor performance. Exact family quality thresholds and treatment of deadline overruns remain pending. All deadline ratios are provisional playtest values. No runtime implementation authorized.

## Performance severity and urgent overruns — provisional owner approval (2026-12-03)

Evaluate actual contract objectives and authored violation severity, not a hidden aggregate performance score.

| Outcome | Coal Unloading | Steam Pump Maintenance | Checking Delivery Records |
| --- | --- | --- | --- |
| Excellent | Primary and bonus achieved | Primary and bonus achieved | Primary and bonus achieved |
| Satisfactory | Cargo delivered correctly | Pump operational | Records verified correctly |
| Poor | Minor avoidable cargo loss | Operational with minor contractual defects | Minor unresolved errors |
| Failed | Significant cargo loss or incomplete delivery | Non-operational or seriously damaged pump | Major errors or incomplete verification |
| Abandoned | Voluntarily stopped | Voluntarily stopped | Voluntarily stopped |

Apply all contract-specific primary requirements, including careful-handling requirements; absence of bonus achievement alone never reduces satisfactory performance. Pre-existing faults are not worker violations. For urgent contracts, evaluate normally through the deadline inclusive; elapsed time greater than the deadline but at most 125% of that deadline caps the outcome at Poor; greater than 125% forces Failed. This is a cap, never an upgrade of an independently worse outcome. Missing a deadline does not automatically terminate productive work. Usable work remains eligible for the approved failed-job payment formula; abandonment remains unpaid. Individual incident definitions assign minor/major violations without separate cargo-weight, component-condition or paperwork simulations. Values provisional for playtesting. No runtime implementation authorized.

## Incident action authoring profiles — provisional owner-adjusted balance (2026-12-03)

| Profile | Additional action duration | Immediate resource cost | Base success |
| --- | ---: | ---: | ---: |
| Safe | 45 seconds | 2 points | 100% |
| Skilled | 25 seconds | 5 points | 75% |
| Risky | 5 seconds | 10 points | 50% |

These are reusable default authoring values, not mandatory values for every action. Use Stamina or Composure according to actual exertion. Individual actions may override defaults where justified. Guaranteed actions remain guaranteed; applicable specialization, attribute and Focus modifiers and genuine hazard probability caps follow the approved shared action rules. Failed actions have authored consequences and fallback branches, not a fresh randomly generated incident. Values are provisional for playtesting. No runtime implementation authorized.

## Failed incident resolutions — owner approved (2026-12-03)

| Consequence severity | Authored result |
| --- | --- |
| Minor | Additional corrective action required |
| Moderate | Minor contractual violation or additional resource consumption |
| Severe | Major contractual violation or potential injury |

Failure resolves into an authored consequence, not another randomly selected incident. Where correction is possible, provide a guaranteed recovery option; previously consumed time and resources remain spent. The fallback must not introduce another chance-based failure chain. Distinguish consequence severity from final contractual performance; assess actual remaining violations and objectives at settlement. Exact family-specific outcomes and injury magnitudes remain pending. No runtime implementation authorized.

## Initial incident content scope — owner approved (2026-12-03)

| Coal Unloading | Steam Pump Maintenance | Checking Delivery Records |
| --- | --- | --- |
| Torn sack | Stubborn valve | Missing signature |
| Damaged handcart | Damaged tool | Duplicate invoice |
| Unstable cargo | Unexpected pressure buildup | Incorrect cargo quantity |
| The Hidden Letter | The Hidden Letter | The Hidden Letter |

Nine ordinary incident definitions and one shared dark incident family, The Hidden Letter (owner selected this instead of Black Cough), with workplace-specific context and dialogue. Retain the common dark family identity and character-wide cooldowns; unique narrative discoveries cannot repeat across adaptations. Exact narrative content, whether the letter variants share a unique discovery identity, resolution choices and optional follow-up remain pending. No unavailable follow-up may be offered. Other incident concepts, including Black Cough, remain in the content backlog and cannot be generated until fully defined. No runtime implementation authorized.

## Narrative-generating dark incident discovery — owner approved (2026-12-03)

For The Hidden Letter and analogous narrative-generating dark incidents, permanent unique-discovery exclusion begins upon meaningful discovery, not mere appearance. Opening and reading the letter unlocks its quest and permanently removes this discovery from the incident pool. Keeping it sealed also removes it from the pool, with later access through the retained letter. Handing it to the employer or ignoring it leaves the discovery eligible after the existing cooldowns (five completed jobs between dark incidents globally and thirty completed jobs before the same incident family can recur). Every trigger starts the applicable cooldown regardless of choice. Use a shared discovery identity across workplace variants, the existing 5% base dark category probability and no skill-based reduction. Do not add alternative NPC discovery branches merely to compensate for rejection. Letter contents, retained-item implementation and the actual quest entry/follow-up content remain to be authored; do not expose unavailable quests. This supersedes the older once-on-trigger rule specifically for narrative-generating discoveries. No runtime implementation authorized.

## J7.1 — Initial ordinary incident resolutions (owner approved 2026-12-03)

Use the approved Safe (45s, 2 resource, 100%), Skilled (25s, 5 resource, 75% base) and Risky (5s, 10 resource, 50% base) authoring profiles. Coal and pump actions use Stamina; records actions use Composure unless an explicitly authored exception applies.

| Family / incident | Safe | Skilled | Risky | Skilled failure | Risky failure |
| --- | --- | --- | --- | --- | --- |
| Coal / Torn sack | Repack coal | Patch sack | Continue carrying | Repacking required | Minor coal loss |
| Coal / Damaged handcart | Request replacement | Repair wheel | Continue using cart | Replacement required | Cart breaks; replacement required |
| Coal / Unstable cargo | Unload and restack | Secure cargo | Move unsecured load | Restacking required | Significant coal loss |
| Pump / Stubborn valve | Request assistance | Loosen valve | Force valve | Assistance required | Valve damaged; corrective repair required |
| Pump / Damaged tool | Request replacement | Repair tool | Continue using tool | Replacement required | Tool breaks; replacement required |
| Pump / Pressure buildup | Release pressure slowly | Adjust regulator | Continue repair under pressure | Manual pressure release required | Pump damage; major contractual violation |
| Records / Missing signature | Request confirmation | Verify supporting records | Approve unsigned document | Confirmation required | Minor contractual violation |
| Records / Duplicate invoice | Request clerk assistance | Cross-check invoices | Approve both invoices | Assistance required | Major accounting error |
| Records / Incorrect cargo quantity | Request recount | Reconcile delivery records | Accept recorded quantity | Recount required | Major reporting error |

Successful actions resolve the incident and preserve contractual performance. Guaranteed corrective actions use the Safe profile; previously consumed time/resources remain spent. Minor contractual violations cap performance at Poor; irreversible major violations yield Failed. Damaged handcart requires a handcart in use. All incidents obey compatibility, probability and cooldown rules. Initial batch excludes injury consequences. Dialogue, secondary skill associations and action-specific cost exceptions remain to be finalized. Numerical tuning provisional; no runtime implementation authorized.

## J7.2 — The Hidden Letter narrative scope (owner direction, 2026-12-03)

The Hidden Letter is the entry point to a substantial, story- and lore-driven overarching quest composed of many interconnected smaller quests, not a short standalone investigation. The player cannot complete the entire arc in one sitting: later constituent quests require higher Major Skill levels and specific specialization ranks, with some prerequisites determined by choices made in earlier constituent quests. Preserve meaningful progression and narrative consequences. The prior proposed short five-stage investigation, title, premise, 75-coin reward and associated details were not approved. Exact plot, lore, branching structure, prerequisites, rewards and release scope remain to be designed separately; do not generate an incident promising an unavailable quest entry. No runtime implementation authorized.

## J7.2 — Narrative separation and temporary dark incident (owner approved 2026-12-03)

Design The Hidden Letter as a separate major narrative milestone, with interconnected quests, skill-gated progression and choice-dependent future prerequisites. Do not delay the employment framework or disable the shared dark incident system while that story is being authored. Use a temporary placeholder dark incident in place of The Hidden Letter for the initial reference jobs, preserving the approved 5% base dark probability, compatibility and character-wide cooldown rules. The placeholder's concrete content and outcomes require owner review; no invented lore, unavailable quest links or premature permanent discovery flag for The Hidden Letter. No runtime implementation authorized.

## J7.2 — Temporary dark incident: Strange Markings (owner approved 2026-12-03)

Use one shared repeatable dark incident identity, Strange Markings, across the initial three reference families: unfamiliar markings on a coal sack (Coal Unloading), beneath the pump housing (Steam Pump Maintenance), or unfamiliar symbols in document margins (Checking Delivery Records). Examine markings: guaranteed brief observation, 15 seconds, immediate 2 Composure; ignore: zero time and resources, continue working. Neither action unlocks quests, grants additional rewards or sets permanent narrative discovery flags. Do not establish the markings' origin or other unapproved lore. Preserve 5% base dark category probability, existing eligibility and character-wide cooldown rules (five completed jobs between dark incidents; thirty before the same repeatable family). The Hidden Letter is deferred to its separate narrative milestone, not replaced permanently. No runtime implementation authorized.

## J7.3 — Routine player dialogue variants (owner approved 2026-12-03)

| Interaction | Variant 1 | Variant 2 | Variant 3 |
| --- | --- | --- | --- |
| Request work | Is there any work available? | Got any work for me? | Anything that needs doing? |
| Report for work | I'm here for the job. | I've come about the notice. | Reporting for work. |
| Inspect | Let me take a look. | Let's see what needs doing. | I'll check it first. |
| Start work | I'll get started. | Right, I'll get to work. | I've got what I need. |
| Take a break | I need a short break. | I'll rest for a moment. | Give me a minute. |
| Resume work | Back to work. | I'm ready to carry on. | Let's finish this. |
| Completion | The work is done. | I've finished the job. | That's everything taken care of. |
| Cancel before starting | I can't take this job. | I'll have to withdraw. | You'll need to find someone else. |
| Abandon work | I can't finish this. | I'm stopping here. | I won't be able to complete the job. |

Select randomly from context-compatible handcrafted variants; avoid the same variant in consecutive interactions of the same type. Persist the selected wording for the current interaction. All variants have identical mechanical meaning; employer-specific authored dialogue may override generic lines. Direct employment excludes references to the board notice. No runtime AI-generated dialogue.

Earlier proposed careful-contract quality objectives (distinct from dialogue approval) still require explicit confirmation, particularly the distinction between minor violations and satisfactory work. No runtime implementation authorized.

## J7.3 — Careful contract quality objectives (owner approved 2026-12-03)

| Family | Primary objective | Bonus objective |
| --- | --- | --- |
| Coal Unloading | Deliver cargo without significant loss | Zero additional cargo loss |
| Steam Pump Maintenance | Restore functionality without additional damage | Resolve all existing defects |
| Checking Delivery Records | Verify records without major errors | Resolve all existing discrepancies |

Minor contractual violations still cap performance at Poor; major irreversible violations yield Failed. A missed bonus alone does not reduce performance below Satisfactory. Do not attribute pre-existing defects or discrepancies to the worker. No runtime implementation authorized.

## J7.4 — Reference end-to-end walkthroughs (owner approved 2026-12-03)

These are deterministic illustrative acceptance fixtures, not evidence of executed tests. Assume zero skill efficiency bonus, no relevant initial condition penalty, immediate decisions, no breaks and all remaining contract objectives met.

| Fixture | Coal Unloading | Steam Pump Maintenance | Checking Delivery Records |
| --- | --- | --- | --- |
| Contract | Medium, Standard | Medium, Urgent | Large, Careful |
| Wage | 30 | 35 | 39 |
| Base duration/resource | 240s / 20 Stamina | 360s / 15 Stamina | 420s / 35 Composure |
| Equipment | Handcart | Maintenance toolkit | Complete reference ledger |
| Approach | Standard | Rushed | Careful |
| Adjusted productive duration/resource | 180s / 12 Stamina | 230.4s / 14.0625 Stamina | 420s / 22.4 Composure |
| Incident | Torn sack | Stubborn valve | Strange Markings |
| Action | Repack coal (Safe) | Force valve (Risky), forced failure followed by guaranteed corrective repair (Safe) | Examine markings |
| Additional duration/resource | 45s / 2 Stamina | 50s / 12 Stamina | 15s / 2 Composure |
| Total elapsed/resource expenditure | 225s / 14 Stamina | 280.4s / 26.0625 Stamina | 435s / 24.4 Composure |
| Outcome | Excellent | Excellent, damage fully corrected | Excellent, all discrepancies resolved |
| Final payment | 33 | 39 | 43 |

Urgent pump bonus deadline 288s; standard coal bonus deadline 240s. Resource expenditure is gross cost, not necessarily net reserve change after eligible passive recovery. Exact XP awards and technical rounding remain open. All fixtures follow acceptance, travel, reporting, preparation, explicit Start Work, early incident if selected, remaining productive workload, performance/wage/XP settlement and offer replacement. No runtime implementation authorized.

## Workload modifier composition — provisional owner approval (2026-12-05)

At Start Work, calculate adjusted productive duration as base duration × equipment duration multiplier × working-approach duration multiplier × applicable Major Skill efficiency multiplier × relevant condition duration multiplier(s). Calculate total base workload resource cost as base resource cost × equipment resource multiplier × approach resource multiplier × relevant Major Skill efficiency multiplier. Major Skill efficiency is 1 − min(0.30, 0.003 × max(0, raw Major Skill − minimum required Major Skill)). Relevant Fatigue for physical work or Stress for mental work increases duration by 0.4% per point, up to 40%, but does not directly increase resource cost. Retain fractional values internally; display rounding only. Freeze workload calculations at Start Work; consume the resulting total cost proportionally to productive progress. Incident actions have their own independently calculated effects and costs. Never apply the same penalty twice. Specialization ranks do not directly reduce base workload duration or cost. Mixed physical/mental workload condition composition and exact technical fixed-point/time representation remain to be specified if applicable.

Approved calculation examples (gross expenditure, no incident costs or breaks; minimum Major Skill 0):

| Family / preparation | Duration calculation | Resource calculation |
| --- | --- | --- |
| Medium Coal, handcart, Careful, Industry 20, Fatigue 25 | 240 × 0.75 × 1.25 × 0.94 × 1.10 = 232.65s | 20 × 0.60 × 0.80 × 0.94 = 9.024 Stamina |
| Large Pump, toolkit, Rushed, Mechanics 40, Fatigue 50 | 480 × 0.80 × 0.80 × 0.88 × 1.20 = 324.4032s | 20 × 0.75 × 1.25 × 0.88 = 16.5 Stamina |
| Medium Records, ledger, Careful, Commerce 30, Stress 40 | 300 × 0.80 × 1.25 × 0.91 × 1.16 = 316.68s | 25 × 0.80 × 0.80 × 0.91 = 14.56 Composure |

All values remain provisional for playtesting. These are calculation fixtures, not evidence of executed runtime tests. No runtime implementation authorized.

## Incident probability composition and alerts — owner approved (2026-12-05)

At Start Work, calculate incident probabilities once and select the incident once. Base category distribution remains 55% uneventful, 40% ordinary and 5% dark. Classify ordinary incident weights as avoidable or external; apply relevant specialization, approach and Fatigue/Stress risk multipliers multiplicatively only to avoidable weights. External weights and dark probability are unaffected by these modifiers. Cap combined ordinary probability at 80%, reducing avoidable probability first. Transfer incompatible, cooldown-blocked or otherwise suppressed probability to uneventful work rather than redistributing to other incidents or dark events. Refresh, reconnect and breaks cannot reroll the selected incident. Exact authored classifications, weights and selection boundary fixtures remain to be specified.

Illustrative approved calculation (not a fixed category split): base avoidable 20%, external 20%, Hauling II ×0.90, Careful approach ×0.75, Fatigue 25 ×1.10. Adjusted avoidable probability = 14.85%; external 20%; dark 5%; uneventful 60.15%.

Every incident, ordinary or dark, must produce a notification alert when it triggers (not when secretly selected at Start Work). Use the existing notification system. Exact presentation, sound behavior, offline delivery and deduplication semantics remain to be confirmed. No runtime implementation authorized.

## Incident notification behavior — owner approved (2026-12-05)

Use the existing notification system for every triggered ordinary or dark incident. When viewing the job, display the notification and incident interaction; elsewhere in the game, provide a notification linking to the pending interaction. When the player is in another browser tab, provide a browser notification subject to permission and browser support. Offline triggers retain a persistent notification available upon return. Keep unresolved notifications accessible and mark them resolved when the incident resolves. Emit one notification per triggered incident; refreshing or reconnecting must not duplicate it. Notification audio respects existing audio settings. Do not reveal dark classification in the notification. Dismissing a notification neither resolves the incident nor resumes productive work. Preserve the existing mandatory-interaction blocking and offline reconciliation rules. Browser permission denial must not prevent the in-game notification or the job interaction; do not imply closed-browser push delivery is supported. Exact UI integration and verification belong to the staged implementation handoff. No runtime implementation authorized.

## Initial ordinary incident weights and fourth Delivery Records incident — provisional owner approval (2026-12-05)

Allocate the base 40% ordinary incident probability equally across each family's authored initial ordinary incident definitions, before compatibility, cooldown and avoidable-risk modifiers. Coal Unloading: Torn sack (external), Damaged handcart (external), Unstable cargo (avoidable), each exactly 40% / 3. Steam Pump Maintenance: Stubborn valve (external), Damaged tool (external), Unexpected pressure buildup (avoidable), each exactly 40% / 3. Checking Delivery Records: Missing signature (external), Duplicate invoice (external), Incorrect cargo quantity (external), Incorrect ledger entry (avoidable), each 10%. The latter is a fourth ordinary incident, increasing the initial ordinary catalogue from nine to ten distinct definitions. Strange Markings retains its separate 5% dark base probability; uneventful work retains the remaining 55% before modifiers. Preserve suppressed-weight transfer to uneventful work, the one-incident maximum, existing cooldowns and mandatory notifications.

Incorrect ledger entry represents a mistake made during productive records work, rather than a pre-existing discrepancy. Relevant specialization Contracts; action resource Composure.

| Action | Profile | Failure consequence |
| --- | --- | --- |
| Recheck and correct the entry | Safe | None |
| Reconcile against the original document | Skilled | Guaranteed full recheck required |
| Submit without further verification | Risky | Minor contractual violation |

Use approved action profiles, action success modifiers, relevant practice XP rules and authored fallback semantics. Successful resolution avoids a contractual penalty. These are provisional playtest values. No runtime implementation authorized.

## Job Board distribution and direct employment — owner reaffirmation (2026-12-05)

Retain the preferred six-slot distribution of two established, two developing and two exploratory profession offers. The board is a diverse discovery channel, not an exhaustive profession selector. At any point in character progression, a player seeking work in a particular profession can instead visit the relevant employer and request a persistent eligible direct offer through the same generator. Direct employment does not bypass eligibility, authored content availability, offer persistence or the single accepted-job restriction. No preferred-profession selector is needed. The 2–2–2 target does not require fabricating jobs when a category has insufficient eligible content; preserve the approved initial three-family/placeholder arrangement. Exact classification thresholds, deterministic fallback/rotation order and replacement edge cases remain to be finalized. No runtime implementation authorized.

## Direct employer offer persistence and replacement — owner approved (2026-12-05)

Each employer maintains one persistent personal job offer per character, independent of the six Job Board slots. Generate only eligible authored work associated with that employer. Declining an offer, leaving and returning, refreshing or reconnecting does not reroll it. Completing, failing or abandoning a started direct job replaces that employer's offer; cancelling before Start Work restores the identical original offer and terms. The single accepted-job restriction applies across discovery channels. Direct employment uses the same lifecycle, wages, progression, incident selection, notifications and performance settlement as board employment; no separate engine or preferred-profession selector. Replacement and settlement must be atomic and idempotent. Retain the two-two-two preferred board distribution, maximum two per Major Skill, cross-category fallback when eligible content is insufficient, and priority for least recently represented professions. Exact category thresholds and deterministic fallback/tie-breaking details remain to be finalized. No runtime implementation authorized.

## Final Job Board profession classification — owner approved (2026-12-05)

Classify Major Skills using permanent raw levels, not display-only baselines: Established = level at least 15 and no more than 10 levels below the character's highest Major Skill; Developing = positive level not classified as Established; Exploratory = level 0. Recalculate classification when generating an offer, not on every skill increase; existing contracts remain unchanged.

Generation priorities: (1) eligible authored playable content only; (2) preferred two Established, two Developing and two Exploratory listings; (3) maximum two board listings per Major Skill; (4) prioritize professions least recently represented; (5) fill unavailable category slots from other categories; (6) preserve existing offers until normal replacement. Preserve the previously approved diversity target of four to six distinct Major Skill/specialization combinations when sufficient eligible content exists and the initial three playable family/three non-playable placeholder arrangement. Direct employer offers remain independent of the board distribution. Exact deterministic tie-breaking and candidate compatibility details belong to final specification review, not a new gameplay system. No runtime implementation authorized.

## Failed-job usable work calculation — owner approved (2026-12-07)

Maintain a normalized usable-work fraction in [0,1], initially following completed productive workload progress, with authored incident consequences reducing usable work when completed work is lost or rendered unusable. Coal Unloading measures cargo successfully delivered, Steam Pump Maintenance measures useful completed maintenance that survives the outcome, and Checking Delivery Records measures correctly verified records. No simulation of individual sacks, components or documents is required. A deadline-only failure does not itself reduce otherwise usable work. Failed settlement = fixed contractual wage × 0.50 × usable-work fraction, rounded half up to a whole coin. Abandoned work always pays zero. XP follows actual practice independently of usable work.

Approved illustrative fixtures: at a wage of 30, usable fractions 1, .5, 0 and .75 yield 15, 8, 0 and 11 coins. A large Careful Coal contract at 39 coins with 100% productive progress but 70% usable work after significant cargo loss yields 14 coins on Failed settlement; base workload XP remains 600 before learning/difficulty modifiers. The 30% loss is illustrative, not an approved universal or incident-specific deduction. Exact authored loss effects and their accounting over subsequent productive work remain to be defined. No runtime implementation authorized.

## Irreversible contractual loss and usable-work deductions — provisional owner approval (2026-12-07)

Calculate usable work as clamp(completed productive fraction − sum of irreversible usable-work deductions, 0, 1). Deductions are percentage points of the entire contracted workload, not percentages of progress at the time of the incident; preserve them through subsequent productive work. Fully corrected mistakes deduct zero and carry no residual performance penalty. Minor irreversible loss deducts 10 percentage points and caps performance at Poor; major irreversible loss deducts 30 percentage points and yields Failed; completely unusable work deducts 100 percentage points and yields Failed.

| Incident failure consequence | Deduction |
| --- | ---: |
| Torn sack — minor coal loss | 10 percentage points |
| Unstable cargo — significant coal loss | 30 percentage points |
| Pressure buildup — pump rendered non-operational | 100 percentage points |
| Missing signature — minor contractual violation | 10 percentage points |
| Duplicate invoice — major accounting error | 30 percentage points |
| Incorrect cargo quantity — major reporting error | 30 percentage points |
| Incorrect ledger entry — minor violation | 10 percentage points |

Successfully corrected equipment damage has no permanent deduction. Apply the authored consequence once, not once per retry or reconciliation. Deductions are abstract contractual measures, not physical simulations. Use the existing failed-payment formula; do not reduce earned practical XP by unusable-work deductions. These numerical defaults are provisional for playtesting. No runtime implementation authorized.

## Initial novice incident timing — owner approved (2026-12-07)

Replace the previous variable first-two-minute incident window with a fixed trigger at exactly 10 seconds of accumulated productive work for initial novice jobs. For adjusted productive duration D of 10 seconds or less, trigger at D/2, strictly before productive completion. Select the incident (or no incident) secretly once at Start Work using the existing approved probability, compatibility and cooldown rules. Persist the selection and trigger threshold; neither refresh, reconnect, break nor offline reconciliation rerolls it. Breaks suspend productive accumulation; offline work stops at the threshold if an incident was selected, awaiting player resolution. Every actual trigger produces the previously approved deduplicated notification. If no incident was selected, continue uninterrupted; after resolving the one selected incident, remaining productive work continues subject to normal lifecycle and explicit resume rules. No second mandatory novice incident. Existing deadline, resource expenditure, cooldown and XP rules are unchanged. Multiple incident windows in future higher-difficulty jobs are deferred, not authorized. Tests must cover D above, equal to and below 10 seconds, breaks spanning the threshold, offline crossing, no-incident jobs, duplicate reconciliation and trigger-before-completion. No runtime implementation authorized.

## Generator difficulty selection — owner approved (2026-12-07)

Among eligible authored jobs for a selected profession, prioritize jobs whose recommended Major Skill level is closest to the character's current raw Major Skill level. Minimum eligibility remains independent of recommended difficulty; a job above the current skill may be offered if all minimum requirements are met. Do not exclusively select the highest difficulty, artificially scale jobs, impose mandatory advancement, or remove easier eligible work. Easier work remains valid, especially when more closely matched content is unavailable. Direct employment remains independent of board distribution and subject to the same eligibility requirements. Preserve existing contracts and the approved initial three-family release. Illustrative Industry 42 examples with recommended levels 0, 15, 30, 40, 45 and 60 establish the proximity principle, not approval of additional job families or their requirements. Exact selection weights and tie-breaking remain to be specified. No runtime implementation authorized.

## Generator selection hierarchy — owner approved (2026-12-07)

Apply the following ordered selection criteria when generating a new contract: (1) mandatory eligibility requirements; (2) workplace and employer compatibility; (3) preferred 2–2–2 profession distribution; (4) maximum two board listings per Major Skill; (5) diversity of primary Major Skill/specialization combinations; (6) least recently represented profession; (7) closest recommended skill level to the character's raw Major Skill; (8) random selection among equally suitable candidates. Mandatory eligibility, compatibility and the maximum-per-Major constraint must not be bypassed to achieve the preferred category distribution. Use the approved cross-category fallback where eligible coverage is insufficient. Preserve existing offers, including reserved slots, rather than regenerating the entire board. Random selection occurs only at generation; persist the resulting contract. Direct employer generation bypasses criteria 3–6, retaining eligibility, workplace/employer compatibility, difficulty proximity and random tie-breaking. No eligible authored content means no offer, not invented work or bypassed requirements. Preserve the initial three-family/three-placeholder release exception. Test category deficits, cap conflicts, diversity, least-recent representation, equal-distance candidates, random tie persistence, direct-employer filtering, empty pools and reconnect behavior. No runtime implementation authorized.

## Novice incident action eligibility — owner approved (2026-12-07)

All three basic novice incident action profiles (Safe, Skilled, Risky) are available without a minimum specialization rank. Preserve applicable contextual compatibility and the approved resource/condition rules; do not introduce a specialization prerequisite for these basic actions. Competence modifies success probability under the existing additive rank, applicable attribute and Focus rules and probability bounds, rather than locking basic actions. Future advanced techniques may carry explicitly authored specialization or attribute requirements; no advanced content is authorized here.

Stubborn valve verification fixture, with neutral attributes and no applicable Focus penalty: Request assistance remains guaranteed 100% at ranks 0/I/III/VI; Loosen valve gives 75/80/90/100%; Force valve gives 50/55/65/80%. Preserve the hazardous-action cap and guaranteed-action exception. Test untrained availability, rank bonuses, unrelated specialization exclusion, and unchanged contextual restrictions. No runtime implementation authorized.

## Novice incident action attribute associations — owner approved (2026-12-07)

Each novice skill-dependent incident action has at most one applicable attribute. Add 3 percentage points per applicable attribute point above 5: bonus = 3 × max(0, attribute − 5) percentage points. Attributes at or below 5 grant no bonus and incur no additional penalty. No applicable attribute means zero attribute modifier. Guaranteed Safe actions are unaffected. Preserve relevant specialization bonuses, applicable Focus penalties and probability bounds.

| Incident | Skilled action attribute | Risky action attribute |
| --- | --- | --- |
| Torn sack | DEX | STR |
| Damaged handcart | DEX | None |
| Unstable cargo | DEX | STR |
| Stubborn valve | DEX | STR |
| Damaged tool | DEX | None |
| Unexpected pressure buildup | INT | DEX |
| Missing signature | INT | None |
| Duplicate invoice | INT | None |
| Incorrect cargo quantity | INT | None |
| Incorrect ledger entry | INT | None |

Fixture: Force valve, with no applicable Focus penalty: untrained STR3 = 50%; untrained STR8 = 59%; Pressure Systems III STR8 = 74%. Test attributes below/equal/above 5, unrelated high attributes, no-attribute actions, guaranteed actions and rank composition. This closes the novice below-baseline and multiple-attribute questions; do not extrapolate multiple-attribute rules to future advanced content. No runtime implementation authorized.

## Hazardous classification for novice Risky actions — owner approved (2026-12-07)

Hazardous is an action-level probability classification, not a separate incident category. For initial novice Risky actions use the following approved mapping:

| Incident | Hazardous Risky action | Success ceiling |
| --- | --- | ---: |
| Torn sack | No | 100% |
| Damaged handcart | Yes | 95% |
| Unstable cargo | Yes | 95% |
| Stubborn valve | Yes | 95% |
| Damaged tool | Yes | 95% |
| Unexpected pressure buildup | Yes | 95% |
| Missing signature | No | 100% |
| Duplicate invoice | No | 100% |
| Incorrect cargo quantity | No | 100% |
| Incorrect ledger entry | No | 100% |

Apply the ceiling after all applicable success modifiers, retaining the existing rule for stricter authored failure floors. Safe actions remain guaranteed. The owner's explicit approval covers Risky actions; the proposed hazardous classification of the Skilled pressure-regulator action remains unconfirmed. No new injury consequences, incident categories or incident probability modifiers are introduced. The alternative suggestion to defer all hazardous classifications to later content is not adopted for these Risky actions. No runtime implementation authorized.

## Final novice Skilled action probability ceiling — owner approved (2026-12-07)

All initial novice Skilled actions, including adjusting the pressure regulator, are ordinary skill-dependent actions with a maximum success probability of 100%. Safe actions remain guaranteed at 100%; ordinary Risky actions have a 100% ceiling; the five previously approved hazardous Risky actions have a 95% ceiling. Apply applicable modifiers before clamping. The earlier proposal to classify Skilled pressure-regulator adjustment as hazardous is superseded. Preserve the possibility of explicitly authored hazardous actions in future content without introducing new incident categories or injury mechanics. Test all initial Skilled actions at sufficiently high applicable bonuses, the five hazardous Risky actions at their ceiling, and guaranteed actions independently. No runtime implementation authorized.

## Initial incident Focus applicability — owner approved (2026-12-08)

All ten initial Skilled actions use Focus. Of the ten initial Risky actions, only Continue repair under pressure uses Focus. All Safe and guaranteed corrective actions are unaffected. Use the revised piecewise success penalty in Skills and Progression, with no duplicate condition penalty and no effect on incident generation. See [Initial incident catalogue](initial-incident-catalogue-v0-1.md). No runtime implementation authorized.

## Remaining design parts

2. Procedural job generation: valid circumstances, offer creation, persistence, replacement and incident-selection boundaries.
3. Lifecycle and state transitions.
4. Reusable interaction definitions.
5. Outcome resolution.

Architecture review and staged development prompt follow these approvals. Existing initial Coal tuning remains intact; exact incident costs, numerical balance, other family workload/equipment values, progression, wage scale, detailed outcome branches, and unresolved lifecycle/generator questions are not settled here.

## Coal closure amendment

The Start Work control itself confirms the reviewed estimate. Submit existing confirmed command immediately; retain exact duration/cost validation, revision/receipt checks and review on changed estimate. Abandonment confirmation remains. Routine employment exists only in Current; terminal rewards and qualification are immutable history independent of Origins/Chronicle. Play job-specific working SFX through the centralized effects configuration only on a server-confirmed working phase, with approximately 1.5-second initial delay, cancellation of pending playback on interruption, one loop per current run, and mute/volume/visibility handling. Pause during breaks/decisions/resolution, resume on productive work, stop at settlement/abandonment. Missing audio is silent. Other professions remain gated.

### Final owner acceptance amendment

Supersedes the earlier working-loop instruction: the Coal work-start effect is a one-shot immersive event, triggered only by a genuinely new successful Start Work command, not by scene or activity-state reconstruction. No replay on refresh, navigation, reconnect, receipt retry or productive resume. Current Scene resolves authoritative travel/location through implemented Home, Job Board and workplace routes; unknown/unavailable destinations or travel use City Map. Completed-introduction Character is a neutral management sheet, preserving identity, portrait, attributes, condition and progression; introductory notices/work orders and Personal notices remain onboarding-only. Journal remains independent.


### Contract equipment and incident presentation — owner-approved 2026-12-15

Draw authored weighted equipment configurations independently at genuine issuance. Choose compatible advertisements; retain existing immutable contracts. No employer inventory, reservation or durability subsystem. See Coal reference for its provisional 25/35/40 distribution. Before decisions display duration, cost, success probability and potential consequences. After decisions display contextual second-person narration, not accounting totals, loss percentages or bookkeeping. Retain all underlying receipts and calculations. Settlement displays approved employer dialogue, performance, wages, XP and qualification, without duplicate incident reports.


**2026-12-15 Pump activation amendment:** the shared employment lifecycle supports Coal and Pump, independent retained direct offers per employer, one accepted contract and one character-wide incident history. Pump equipment 60% basic / 40% basic plus toolkit; exact content and distinct guaranteed valve-repair correction are in [Steam Pump Maintenance](steam-pump-maintenance-v0-1.md). No parallel gameplay engine or additional profession is authorized.


## Employment registry architecture — owner-approved 2026-12-18

An ordinary profession remains an independently authored, strictly validated reference definition and immutable accepted contract. The manifest in `platform/packages/game-core/src/jobs/definitions.ts` owns stable IDs, employers, workplaces, enablement and append-only initial-family ordering. The shared six-slot Job Board, diversity, incident/cooldown rules, wages, XP, settlement and legacy disabled-slot adapter are unchanged.

One guarded structural migration, `0040_employment_registries.sql`, replaces the recurring profession and workplace `IN (...)` constraint edits with two PostgreSQL foreign-key-backed registries. All historical keys and workplaces remain valid indefinitely. Database membership alone never enables an offer. Local approved code identities may be synchronized on guarded development API startup; production registration is a separately authorized and privileged data operation. No runtime gameplay definitions are stored in the database. See [the complete operation and rollback procedure](../../../platform/docs/employment-registry-foundation.md).

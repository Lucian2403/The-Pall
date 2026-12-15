# Coal Unloading — Procedural Job Family v0.1

**Source precedence — 2026-12-09:** See [Master Development Handoff](../../05-gameplay/jobs/master-development-handoff-v0-1.md). The later approved Framework sections on workload/equipment, wages/objectives, incident weights and fixed novice timing, the Initial Incident Catalogue and Reference Job Content Review supersede conflicting historical timing, rank, injury, XP, incident and balance examples below. Preserve all five locked notice strings.

**Status (2026-11-30):** Procedural variables, preparation/work mechanics, incident rules, character influence and objective-based performance evaluation approved by the owner in design chat. Calculations/balancing, detailed outcomes and final E2E specification remain pending. Documentation only; not authorization to implement the framework.

## Identity and lifecycle

Novice paid Industry / Hauling work at the Depot, under the Depot Foreman. Unlimited repeatable personal employment opportunities, replenished server-side; browser refresh does not reroll offers. Accept, travel, inspect/prepare, confirm work, resolve early interactions, finish and receive wages/progression/consequences. One active job per character; integrate with the existing Universal Activity Engine. Generated contract parameters remain fixed after acceptance; subsequent choices may alter projected costs and outcomes. Employer supplies novice work equipment. Manual carrying, wheelbarrows and handcarts are job-local options, not player inventory items. Equipment incidents and repair/replacement are resolved within the job; no personal purchase, durability cost or retained equipment. Future jobs may require owned professional tools, subject to separate design.

## Approved procedural variables

| Variable | Values |
| --- | --- |
| Workload | Small, medium, large |
| Cargo condition | Intact, damaged, poorly secured |
| Equipment | Manual carrying, wheelbarrow, handcart |
| Employer demand | Standard delivery, urgent delivery, careful handling |

Workload affects duration, Stamina and pay; cargo condition affects complications and cargo loss; equipment affects effort and efficiency; employer demand affects performance and bonuses. Generate compatible combinations only. Exclude weather simulation, individual sack weights, route-planning simulation, equipment durability simulation, employer personalities and dynamic coal prices for v0.1.

## Approved preparation and work

Inspect the shipment, review available employer equipment and choose one working approach before confirmation:

| Approach | Duration | Stamina cost | Risk |
| --- | --- | --- | --- |
| Careful | Longer | Lower | Lower |
| Standard | Normal | Normal | Moderate |
| Rushed | Shorter | Higher | Higher |

Display expected duration, resource cost and risks before confirmation. Actual effects depend on workload, cargo, equipment and character competence; formulas and numerical values remain TBD. No individual sack management, repetitive manual loading, drag-and-drop, reflex tests or dedicated minigames. Use reusable contextual RPG interactions (inspect, prepare, choose, resolve). The same approach options can serve other physical jobs.

## Approved incident design

One incident at most per novice job; uneventful shifts are valid. Base distribution: 55% uneventful, 40% ordinary, 5% dark. Character competence may reduce ordinary complications; narrative discovery chance is not reduced by skill. Ineligible or cooldown-blocked incident probability goes to uneventful work, not another dark incident. Only compatible incidents are eligible. Mandatory prompts occur within the first two minutes; elapsed world time continues, but unresolved required interactions suspend work progress and block completion. Once mandatory interactions are resolved, work can finish offline.

Cooldowns are character-specific, measured in completed jobs across professions:
- Ordinary incident: 2 completed jobs for that incident.
- Any dark incident: 5 completed jobs before another dark incident.
- Same repeatable dark incident: 30 completed jobs.
- Unique narrative discovery: once per character, regardless of cooldown.
- Triggering the incident, not choosing to engage with it, is the basis of the cooldown. Exact persistence, selection and boundary implementation remains for the framework specification.

Dark incidents may be reused across compatible job families (e.g. Black Cough in hauling, mining, construction or refining). High-skilled characters can still encounter them when doing novice work. The same unique letter/quest must not recur; distinct narrative content can use the same incident family after its cooldown. No follow-up may be offered unless its content exists. Follow-ups are optional and occur after the current job. Initially prioritize one complete narrative branch as proof of concept; other dark incidents must resolve self-contained or remain unavailable.

### Ordinary incident catalogue

Approved catalogue and candidate contextual resolutions; exact costs, eligibility, risk and results remain TBD.

| Incident | Resolution options |
| --- | --- |
| Torn sack | Repack, collect spilled coal, accept cargo loss |
| Damaged handcart | Basic repair, request replacement, continue manually |
| Unstable cargo | Secure load, carry smaller loads, continue at increased risk |
| Obstructed passage | Clear obstruction, take longer route, request assistance |
| Slippery pavement | Spread sand, work carefully, continue at normal pace |
| Incorrect delivery quantity | Recount, report discrepancy, accept responsibility for shortage |
| Overfilled bunker | Rearrange stock, request other storage, wait for assistance |
| Unexpectedly heavy sack | Request assistance, divide contents, carry alone at increased risk |

Each incident must offer a novice-accessible reasonable solution. Avoid unavoidable arbitrary injury; communicate risks. Use shared interaction modules only.

### Dark incident candidate catalogue

The incident concepts and possibility of follow-up opportunities are agreed; precise narrative outcomes, lore, quest content and dialogue are NOT approved. These are not active content definitions.

| Incident | Situation | Candidate engagement/follow-up |
| --- | --- | --- |
| Something in the Coal | Human finger with worker's ring | Examine identification; possible missing-worker investigation |
| The Hungry Child | Child stealing coal for family | Help or question; possible aid delivery |
| Warm Ash | Unnaturally warm sack, scratching inside | Isolate/inspect; possible research sample |
| A Dead Man's Wages | Asked to sign for deceased worker | Question/refuse/cooperate; possible payroll investigation |
| The Hidden Letter | Concealed sealed letter | Open, keep sealed, surrender or leave; possible delivery/investigation |
| Black Cough | Worker collapses coughing black mucus | Assist, seek care or continue; possible clinic escort/investigation |
| The Stolen Shipment | Ownership marks scraped off cargo | Inspect/report/question or remain silent; possible supply investigation |
| Coal That Whispers | Unexplained voice from sack | Examine/report/ignore; possible Pall Research |

Outcomes can be immediate, unlock employment, or unlock discoveries. Not every dark incident requires a quest. Supernatural facts and exact lore remain subject to approval.

## Approved character influence

| Factor | Effect |
| --- | --- |
| Strength (STR) | Unlocks heavier/more demanding work; novice work remains accessible. |
| Industry (Major Skill, 0–100; current display baseline 1) | Reduces duration and Stamina cost. |
| Hauling (specialization ranks I–IV) | Reduces avoidable ordinary complications and unlocks better incident resolutions. |
| Stamina | Determines whether the character can sustain the workload. |
| Fatigue | Increases accident risk. |
| Hunger | Uses existing character-wide rules. |
| Relevant injuries | Reduce working capability. |

DEX, INT and RES have no direct Coal Unloading modifiers in v0.1. Ordinary city Thirst is maintained automatically. Do not introduce job-specific condition systems, separate Hauling XP bars, automatic wage bonuses solely for skill level, guaranteed success, or job-specific attribute growth formulas. Experienced characters still encounter external ordinary problems; skill does not prevent torn sacks or equipment faults from existing. The 5% base dark incident chance is unaffected by skill, subject to eligibility and cooldowns. Industry XP diminishes for work below the character's competence.

Hauling ranks are documented but their persistence/training rules are not yet implemented per the reviewed skill specification. Do not treat origin starting-rank previews as saved rank progression. Higher ranks improve existing resolution options; bespoke rank-exclusive interactions are optional, not mandatory per rank or incident. Repeated predictable employment diminishes Hauling learning potential; relevant practical training outside employment remains valid. See deferred progression notes in the Skills and Progression document. Exact thresholds, modifiers and XP calculation are pending.

## Approved performance evaluation

Use explicit contract objectives and actual outcomes rather than a hidden aggregate performance score. The primary objective and any bonus objective must be visible before acceptance.

| Outcome | Evaluation | Provisional wage multiplier |
| --- | --- | --- |
| Excellent | Contract fulfilled and stated bonus objective achieved | 110% |
| Satisfactory | Contract fulfilled, bonus not achieved or absent | 100% |
| Poor | Work completed with minor contractual violations or avoidable losses | 80% |
| Failed | Major violation or inability to complete essential work | 0–50%, depending on partial work and outcome |
| Abandoned | Player voluntarily stops running work | 0% |

Standard delivery: unload the shipment; candidate bonus is finishing ahead of schedule. Urgent delivery: meet the stated deadline; candidate bonus is finishing substantially earlier. Careful handling: remain within acceptable cargo loss; candidate bonus is zero additional loss. Exact deadlines, tolerances, severity boundaries, rounding and partial-pay calculation are balance decisions still pending.

An incident occurring does not itself penalize performance. Pre-existing damage/shortages are not attributed to the worker; successful incident handling preserves contractual performance unless actual objectives are missed. Missing a bonus alone is not poor work. Skills and equipment improve the ability to meet objectives, not the rating directly. Communicate risks and consequences before a choice. Balance time bonuses against effort and risk so rushing does not dominate every contract.

Illustrative examples (not approved numeric balance): a 20-coin urgent delivery completed intact before the bonus deadline pays 22; a torn sack resolved by collecting spillage, with all cargo delivered but bonus missed, pays 20; avoidable minor cargo loss beyond a careful-handling tolerance pays 16; an injury preventing completion after 40% of work may pay 8. The last example is not a universal partial-pay formula. Major versus minor violation thresholds still need definition.

## Approved incident resolution and cross-skill principles

Use four shared consequence categories: time, resources, contractual performance, and character condition. Show expected costs and risks before confirmation. Every novice incident has at least one safe accessible resolution; advanced skills are not mandatory. Time penalties extend nominal duration without pausing elapsed world time. Ranks improve existing options; risky choices may cause injury, cargo loss or reduced performance. No bespoke minigames.

The job determines the primary skill practised; actual selected actions may practise additional relevant skills. Do not award supporting skill progression for merely viewing an option or selecting an action without meaningful practice. Trivial actions diminish in educational value. No separate employment XP pool or automatic XP for every listed supporting skill.

Damaged Handcart reference example (skill associations approved; costs illustrative):

| Action | Relevant primary skill | Supporting skill | Illustrative cost/consequence |
| --- | --- | --- | --- |
| Inspect damage | Mechanics / Industrial Machinery | Scholarship / Engineering Theory | Better diagnosis and risk information |
| Repair wheel | Mechanics / Industrial Machinery | Industry / Hauling | +30 sec, 4 Stamina; novice-accessible skill-dependent resolution (see outcome model) |
| Request replacement | Commerce / Negotiation if meaningful negotiation occurs | — | +60 sec, no additional Stamina; safe |
| Continue manually | Industry / Hauling | — | +20 sec, 10 Stamina; overexertion risk |

Ordinary replacement requests need no Negotiation rank and do not automatically award Commerce XP. Repair is novice-accessible. Industrial Machinery may improve repair efficiency and reliability; Engineering Theory may improve diagnosis; Hauling may improve manual transport. Exact supporting modifiers, progression attribution and incident costs remain open.

## Approved incident outcome model

Resolution options fall into three categories: guaranteed (known consequences, not necessarily favorable), skill-dependent (uncertainty affected by relevant competence), and risky (explicitly accepted uncertainty with meaningful consequences). Every novice incident must retain an accessible guaranteed safe resolution. Safe guaranteed options deliver their stated result if available and their costs are met. Routine skill-dependent tasks may become guaranteed at sufficient competence; genuinely hazardous actions can retain risk even for experts. Display expected costs and outcome probability or risk before confirmation. A failed resolution produces a defined consequence or fallback, not a new randomly generated incident; preserve the one-incident limit. Exact probability curves, rounding, skill thresholds and condition modifiers remain pending.

Illustrative reference options (not final numerical balance):

| Incident | Guaranteed safe option | Skill-dependent or risky option | Other consequence / fallback |
| --- | --- | --- | --- |
| Damaged handcart | Request replacement (+60 sec) | Repair wheel (80%); manual carrying (90%) | Failed repair: replacement required; manual carrying: overexertion/injury risk |
| Torn sack | Collect spillage (+45 sec, 5 Stamina) | Repack (+20 sec, 2 Stamina, 85%) | Failed repack requires cleanup; leaving spillage guarantees cargo loss |
| Obstructed passage | Alternative route (+60 sec, 3 Stamina) or assistance (+40 sec) | Move crate alone (+15 sec, 8 Stamina, 80%) | Wasted effort, delay or minor injury |
| Slippery pavement | Spread sand (+30 sec, 2 Stamina) or careful pace (+45 sec) | Maintain pace (75%) | Fall, cargo loss or injury |
| Incorrect delivery quantity | Recount and report (+60 sec) | Examine manifest (+20 sec, 80%) | Failed examination requires recount; accepting responsibility may penalize performance |

Hauling and condition affect physical resolutions; Strength may affect moving obstructions. Commerce / Contracts and Scholarship / Investigation are relevant to manifest examination. Skill attribution requires meaningful practice, not simply selecting an option. Pre-existing shortages are not attributed to the player unless they knowingly assume responsibility; exact consequence logic is deferred. All sample costs, probabilities and specific skill associations remain illustrative until balancing and final content specification.

## Approved employment Stamina consumption

Use a hybrid model: base physical workload consumes Stamina progressively as work is performed; additional incident-resolution costs are applied immediately upon committing the action. Natural Stamina recovery is suspended during actual physical work and physical incident resolution, not during eligible inactivity within employment (see [Food and Survival Economy](../survival/food-survival.md)). Low Stamina alone does not prohibit starting or continuing work; communicate the foreseeable overexertion consequences before confirmation. Apply continuous and immediate exertion rules from [Shared Character Condition and Recovery — J1](../../01-player/character-condition-and-recovery.md); do not duplicate coefficients or charge the same exertion twice. Abandonment does not refund consumed Stamina. Online and offline work use identical authoritative rules.

Exact workload deduction scheduling, interaction-specific costs and injury consequences remain pending; the shared zero-reserve and accumulation rules are approved in J1. Continuous world time and the mandatory completion barrier are unchanged. Initial workload costs are 15/20/30 (see tuning below); incident costs remain provisional. No runtime implementation authorized.

## Approved work breaks and recovery

Follow the revised [employment timing model](jobs-and-time.md#employment-timing--approved-revision-2026-11-30). Allow voluntary Take a Break / Resume Work and passive recovery while a blocking incident awaits a decision. During these eligible inactive states, actual work progress and workload Stamina consumption stop, no work training accrues, all eligible conditions recover concurrently under the canonical J1 rates. Physical resolutions suspend physical-pair recovery. Food effects remain deferred. World time, deadlines and food-effect duration continue; a break extends elapsed completion time rather than satisfying the remaining workload. Resume from actual saved work progress. Online and offline rules are identical. No automatic completion through a pending decision or break. Exact transition rules and early-interaction scheduling during breaks remain framework-design questions.

## Approved equipment efficiency and deferred wages (2026-11-30)

Use fixed equipment modifiers relative to manual carrying, independent of workload.

| Employer equipment | Duration modifier | Stamina modifier |
| --- | ---: | ---: |
| Manual carrying | 0% | 0% |
| Wheelbarrow | -15% | -25% |
| Handcart | -25% | -40% |

Better equipment is intentionally more efficient; not all equipment options need to be equally competitive. The procedural contract determines available employer equipment; players select only among available options. Retain the existing compatible-incident catalogue and rules. Do not add workload-dependent equipment matrices, artificial handcart risk penalties, extra equipment-specific incident variants or a separate equipment-balancing subsystem. No personal inventory or ownership changes. Modifier values are approved initial tuning, subject to playtesting; composition with other modifiers and rounding remain open.

Defer absolute wages, economic profitability and final payment balancing until the wider economy (including food, treatment and equipment prices) is designed. Existing coin examples and performance wage multipliers are provisional illustrations, not final economic values. Continue designing the job using workload, productive duration, Stamina, objectives and outcomes without requiring a final coin scale.

## Approved initial workload and approach tuning (2026-11-30)

Baseline productive work duration and total Stamina cost, before equipment, approach, character and incident effects:

| Workload | Duration | Stamina |
| --- | ---: | ---: |
| Small | 180 sec | 15 |
| Medium | 240 sec | 20 |
| Large | 360 sec | 30 |

| Approach | Duration modifier | Stamina modifier |
| --- | ---: | ---: |
| Careful | +25% | -20% |
| Standard | 0% | 0% |
| Rushed | -20% | +25% |

These are initial playtest settings, not final economic balance. Preserve fixed equipment modifiers. Mandatory incidents, if generated, must appear within the first two minutes and before the actual workload finishes, including shortened jobs. Exact scheduling during breaks and modifier composition/rounding remain framework-design questions. Wages, skill growth and job-specific application of condition penalties remain deferred to their respective systems.

## Outstanding design

Modifier composition, incident costs, final wage balance, objective thresholds, severity boundaries and XP formulas; exact incident branches and follow-up content; cancellation details within the agreed universal rules; final E2E walkthrough and assets. All prior illustrative minutes, weights, wages, Stamina costs and XP values remain provisional.

See [Jobs and Time System](jobs-and-time.md) and [Skills and Progression](../../01-player/skills-progression.md).

## Approved Job Board advertisement example (2026-12-01)

**Coal Unloading — Depot / Foreman**

- **Standard:** Labourer wanted to unload coal and carry it to the bunker. Handcart provided.
- **Manual:** Labourer wanted to unload coal and carry it to the bunker. Hand carrying only.
- **Wheelbarrow:** Labourer wanted to unload coal and carry it to the bunker. Wheelbarrow provided.
- **Urgent:** Need someone to unload coal before the next shift.
- **Damaged cargo:** Some of the coal sacks are torn. Need someone to unload them without spilling more coal.

All five wordings are owner-approved and locked. Select only a compatible notice: handcart available, actual deadline before the next shift, or known torn sacks, respectively. Other circumstances require compatible handcrafted variants following the [shared Job Board advertisement standard](jobs-and-time.md#approved-job-board-advertisement-writing-standard-2026-12-01). Do not promise unavailable equipment or disclose hidden incidents.


## Owner-approved equipment availability and incident narration (2026-12-15)

New contracts draw independent equipment configurations at issuance: manual only 25%, manual + wheelbarrow 35%, all three 40% (provisional). Equipment and compatible notice remain immutable through all pre-start transitions, refresh and settlement. Existing contracts are unchanged. Wheelbarrow preparation: “There's a wheelbarrow you can use. Carry it by hand if you'd rather.” Manual-only uses the existing approved line; handcart wording remains unchanged.

Before a decision, show mechanics; after a decision, show consequences. These outcomes supersede technical reports; corrective completion uses the corresponding Safe success narration. No mechanical changes or invented consequences.

| Incident | Choice | Result | Approved narration |
| --- | --- | --- | --- |
| Torn sack | Repack coal | Success | You transfer the coal into another sack and continue carrying it to the bunker. |
| Torn sack | Patch sack | Success | You patch the torn section. The sack holds when you lift it again. |
| Torn sack | Patch sack | Failure | The patch comes loose as you lift the sack. You'll have to repack the coal. |
| Torn sack | Continue carrying | Success | Despite the tear, you manage to carry the sack without losing any more coal. |
| Torn sack | Continue carrying | Failure | Some of the coal spills along the way. There's no recovering it now, and you'll be paid less for the job. |
| Damaged handcart | Request replacement | Success | You get another handcart and transfer the load before returning to work. |
| Damaged handcart | Repair wheel | Success | You manage to repair the wheel. It turns freely when you move the cart. |
| Damaged handcart | Repair wheel | Failure | Even after the repair attempt, the wheel won't turn properly. You'll need another handcart. |
| Damaged handcart | Continue using cart | Success | The damaged wheel slows you down, but you manage to move the coal without further trouble. |
| Damaged handcart | Continue using cart | Failure | The wheel breaks while you're moving the load. You'll have to get another cart. |
| Unstable cargo | Unload and restack | Success | You unload the coal and arrange the sacks more securely before moving them again. |
| Unstable cargo | Secure cargo | Success | You secure the sacks without having to unload them. They remain in place as you move the load. |
| Unstable cargo | Secure cargo | Failure | The sacks shift again when you try to move them. You'll have to unload and restack the coal. |
| Unstable cargo | Move unsecured load | Success | The sacks shift a little, but you manage to move the load without losing any coal. |
| Unstable cargo | Move unsecured load | Failure | Several sacks fall and spill their contents. Too much coal has been lost to fulfil the agreement. |

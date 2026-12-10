# The Pall — Job System Design v0.1

**Source precedence — 2026-12-09:** See [Master Development Handoff](master-development-handoff-v0-1.md). The approved Master Handoff and later Framework/Skills clauses govern the initial three families, board/direct offers, exact timing, conditions, wages, progression and incidents. Earlier pending decisions, two-family gate and historical Activity Engine audit are not current implementation or gameplay authority.

**Owner direction recorded 2026-11-29. Status: approved design baseline; detailed mechanics, balance and identified conflicts remain open.** The owner's instruction is to document this design, not to implement it. The original submission described the rules as proposed except those previously agreed; recording the baseline does not imply approval of any additional inference, example, exception or technical proposal below.

**Supersession note (2026-12-01):** the [Universal Job Framework](universal-job-framework-v0-1.md), revised [Jobs and Time](jobs-and-time.md) and [canonical condition rules](../../01-player/character-condition-and-recovery.md) govern later approved employment timing and condition decisions. This document preserves the original baseline and historical review; its two-family gate and pending condition questions are superseded by the three-family architecture review and approved J1 plan. No job implementation authorized.

## Purpose

Establish the universal rules of employment before designing individual professions and implementing the framework. This document concerns ordinary employment in Free Play. Scripted onboarding remains governed by its approved scripts and one-time grants. Future player-owned industry and player-posted contracts retain their separate provisional design; their relationship to ordinary employment must not be inferred.

## 1. Job availability

- Employment opportunities are unlimited.
- Completed jobs are replaced by newly generated ones.
- Players do not compete for ordinary job vacancies.
- Refreshing the browser does not generate new jobs.
- Only one job may be active per character.

Future world events may affect employment availability.

## 2. Procedural generation

Every profession has handcrafted gameplay mechanics. The system generates the circumstances under which those mechanics are used.

For example, a Hauling job may vary in cargo, weight, equipment condition, workload, complications and employer requirements.

Randomization must influence how the player performs the job, not merely its description.

## 3. Job lifecycle

| Phase | Meaning |
| --- | --- |
| Discover | Find employment on the Job Board. |
| Accept | Review the contract and commit to the job. |
| Report | Travel to the workplace. |
| Prepare | Select equipment, supplies and working approach. |
| Work | Perform tasks and resolve incidents. |
| Continue | Remaining work progresses online or offline. |
| Complete | Receive wages, progression and consequences. |

## 4. Difficulty

Four difficulty categories:

| Difficulty | Intended experience |
| --- | --- |
| Novice | Accessible without previous experience |
| Skilled | Requires professional knowledge |
| Advanced | Requires experience and suitable equipment |
| Expert | Demanding work with substantial consequences |

Difficulty affects complexity, requirements, risks and compensation. Exact skill thresholds will be established separately.

## 5. Time and interaction

- Jobs consume real time.
- Mandatory interactions occur within the first two minutes.
- The timer continues during player decisions.
- Unresolved decisions prevent completion.
- After resolving mandatory interactions, the player can safely go offline.

Longer jobs should not necessarily require more screen time.

## 6. Resource consumption

Jobs may consume different resources depending on the nature of the work.

| Resource | Example |
| --- | --- |
| Stamina | Physical labour |
| Composure | Mentally demanding work |
| Hunger and Thirst | Sustained employment |
| Equipment durability | Tool usage |
| Materials | Manufacturing and repairs |
| Fuel | Machinery operation |

There is no universal employment cost. Each job defines its own requirements. The Thirst example does not itself settle the existing safe-city abstraction conflict (see review below).

## 7. Performance and consequences

Job outcomes depend on player decisions, skills, equipment and physical condition.

| Performance | Possible outcome |
| --- | --- |
| Excellent | Full wage and bonus |
| Satisfactory | Full wage |
| Poor | Reduced wage |
| Failed | Partial or no wage, possible consequences |

Failure should generally create complications rather than erase the player's entire effort.

## 8. Wages and progression

Wages should reflect workload, duration, difficulty and performance.

Skill XP should reflect what the character actually practised. Repeated novice work should gradually lose its educational value as the character becomes more experienced.

There should be no separate universal employment XP system.

## 9. Cancellation and abandonment

Owner-proposed rules, retained for the baseline; exact transitions and edge cases require approval:

| Situation | Consequence |
| --- | --- |
| Before starting work | Free cancellation |
| During work | Job abandonment |
| Abandoned job | No wage; consumed resources are not restored |
| Closing the browser | Activity continues normally |

Employer reputation penalties can be introduced later.

## 10. Reusable gameplay mechanics

Instead of creating a separate minigame for every profession, jobs should share interaction modules.

- Inspection and diagnosis.
- Resource allocation.
- Equipment selection.
- Task sequencing.
- Assembly and matching.
- Risk management.
- Negotiation.
- Incident response.

Each module can behave differently depending on the profession and circumstances.

## 11. Economic limitations

Avoid daily job limits, artificial cooldowns and arbitrary earning caps.

Employment should naturally be regulated through time, character condition, maintenance expenses, resource consumption and professional competence.

---

## 12. Reconciliation with existing design

This review identifies scope distinctions and open conflicts; it does not settle new gameplay rules. Earlier examples are not promoted to approved family designs.

| Existing source | Compatibility or tension | Disposition |
| --- | --- | --- |
| [Jobs and Time](jobs-and-time.md), continuous world time and early interaction window | Same real-time model, early engagement and blocked completion. Older long-job guidance permits a safe/default outcome for missed checkpoints; older early-window wording says “normally”; short jobs may be fully interactive. | Direct conflict if a missed mandatory decision auto-resolves or a mandatory prompt first appears after two minutes. v0.1 states the mandatory rules explicitly; flag old guidance, retain optional/automatic events as an open classification question. Short-job applicability and exact two-minute boundary semantics require family design. Travel examples remain travel guidance, not revised employment rules. |
| [Interaction generation](../interactions/interaction-generation.md) | Authored templates, valid contextual parameters, skill-dependent choices and deterministic server resolution agree with handcrafted procedural work. Routine work may have no incident. | Distinguish work tasks from incidents; a no-incident chance does not establish a no-work contract. Whether a job may have zero mandatory inputs remains open. Template repetition controls are not necessarily employment cooldowns; do not restrict job availability or adopt exact content quotas as a consequence of this document. |
| [Skills and progression](../../01-player/skills-progression.md) | Learning difficulty, ordinary XP and diminishing educational value agree. Existing specializations use ranks I–IV; difficulty categories are a separate concept. | No automatic rank/difficulty mapping, new subskill, XP formula, breakthrough requirement or grant. Scripted onboarding level grants and zero ordinary XP are unchanged. Earlier suggestion of later profession-specific mastery is not a universal employment XP system and is not approved here. |
| [Character system](../../01-player/character-system.md) and [Food and survival](../survival/food-survival.md) | Existing city Thirst is maintained automatically; hunger is relevant both inside and outside. v0.1 lists Hunger and Thirst as potential employment costs. | Potential conflict for ordinary city work. No active city Thirst drain is authorized by the example; applicability and any exceptions require owner approval. No new AP/Energy pool. |
| [Player-owned industry](../economy/player-owned-industry.md) | Future player-posted shifts have worker capacity, competition and wage escrow. Ordinary vacancies in v0.1 are noncompetitive. | Different intended scopes, not permission to implement either employment market. Player-posted contracts, capacity and escrow remain provisional and outside the initial slice. |
| [Crafting workflow](../crafting/crafting-workflow.md) | Early work decisions, elapsed time and recipe-specific inputs agree; crafting has its own quality terminology and reserve/consume rules. | Reuse mechanics where appropriate, but do not impose employment wages, difficulty, abandonment or performance categories on crafting. Input reservation/refund semantics for jobs remain open. |
| [Resource acquisition](../../03-resources/raw/resource-acquisition.md) | Contextual worksites, routine mastery and industry progression agree. Existing coal extraction, haulage and worksite examples are not the proposed Coal Unloading family. | Preserve distinct acquisition, employment and output ownership rules; no inferred coal/material grants. |
| [Market and trade](../economy/market-and-trade.md) | Future delivery/crafting contracts have deadlines, collateral and escrow. | Do not import those terms or settlement rules into ordinary jobs. No change to market design. |
| [First playable scope](../../00-vision/first-playable-scope.md) and [shared tutorial](../onboarding/shared-structure.md) | Paid city jobs are in the first slice; tutorial work is explicitly unpaid and grants no ordinary XP. | Preserve onboarding exception, map/region boundary and remaining economic balance questions. The two families are the next design gate, not an approved implementation roster beyond their names. |

## 13. Universal Activity Engine compatibility review

Evidence: merged PR #72; baseline main commit `bfe992f8a2f9a2366216fface7e492c0f22a13df`. See [activity engine](../../../platform/docs/activity-engine.md), [shared types](../../../platform/packages/game-core/src/activity.ts), [engine](../../../platform/apps/api/src/activity-engine.ts), [definitions](../../../platform/apps/api/src/activity-definitions.ts) and [existing activity storage](../../../platform/db/migrations/0027_activity_engine.sql).

| Requirement | Existing capability | Gap / constraint |
| --- | --- | --- |
| One active work session | One persisted activity slot per character; character row lock; travel exclusion. | An accepted job is not necessarily running work. Discover/Accept/Report/Prepare must not be conflated with the timed slot; travel to the workplace has to coexist with an accepted contract. Active-job boundary and other permitted actions need design. |
| Real time and offline continuation | Server timestamps, local shared clock, deadline/focus reconciliation, no continuous poll, atomic completion. | Current engine settles on an authorized request, not automatically at the nominal deadline while nobody is connected. Job effects and notifications cannot be assumed globally materialized at that instant; cross-player/economic visibility may need later requirements. |
| Mandatory early decisions | Pure `activityCanFinish(run, now, interactionPending)` supports a blocking boolean. | Production settlement calls it without a pending argument. There is no saved checkpoint state, scheduling, decisions, prompt delivery or readiness barrier. Not implemented. |
| Procedural circumstances | Definition registry separates duration, preparation and completion from timing. | Definitions currently have fixed duration/label/location and character-only hooks; no persisted generated payload, instance version or decision results. A job offer and its accepted terms need continuity across reload/restart. No generator architecture selected. |
| Per-job resources and consequences | Existing inventory, condition, location and mutation locks; atomic transaction. | No unified ordinary-job resource/skill ledger, equipment reservation, supplied-tool/fuel/material ownership or staged consumption contract. Home recovery currently reads/writes tutorial Home condition; do not assume all resources have a canonical Free Play write model. |
| Performance, pay and progression | Atomic completion hook, idempotent route receipts and notifications. | No ordinary-job wage/XP/outcome calculation or durable contract settlement ledger. Latest activity slot is overwritten by a subsequent run; not a history. |
| Cancel or abandon | Pre-start confirmation can be dismissed without starting. | No persisted cancellation/abandonment state, no resource finalization rule. The existing timestamp constraint requires completed_at >= ends_at; do not overload successful completion for abandonment. |
| HUD and interaction UI | Shared clock, action restrictions, completion notification threshold >10 seconds, activity layouts. | Need job-specific interaction/awaiting-decision presentation, distinction between elapsed 100% and completed, no extra per-tick requests; accepted job reporting is not the same as “currently working”. Existing thresholds remain unchanged. |

### Technical risks and constraints (review, not architecture approval)

- **Rerolls and content drift:** generated contract circumstances must not change on refresh, retry, reopen, reconnect or process restart. Accepted terms and decisions need reproducible versioned state; exact generation strategy and storage model deferred. Validate combinations so requirements can actually be satisfied.
- **Concurrency and idempotency:** two tabs, parallel acceptance/start/abandon/decision/completion, travel and inventory operations must not double-grant pay, consume twice or bypass restrictions. Preserve owner authentication, server-owned inputs, revisions, request receipts and transaction lock ordering. An accept/report state cannot simply occupy the current work slot and then forbid travel.
- **Offline and checkpoints:** distinguish scheduled appearance, first viewing and resolution. A reconnect after the nominal end must not skip an unresolved mandatory choice. The existing deadline retry mechanism would otherwise repeatedly query while waiting for user input. Job-family requirements must inform event scheduling and resumption; no worker, queue, polling or push architecture mandated here.
- **Economic integrity:** balance renewable NPC wages against actual resource sinks and recovery; consider reroll/cancel abuse, trivial-work farming, multi-character and automation abuse without inventing earning caps. Ensure integer/rounding policy, nonnegative balances, exactly-once pay and approved progression semantics before real rewards. No pricing/XP formula approved.
- **Mutable resources:** equipment can break, be transferred, be repaired or otherwise change between preparation and resolution. Need consistent authoritative condition, inventory ownership, capacity, durability, employer supplies and reservation/consumption semantics; balance rules remain open.
- **Compatibility and maintenance:** retain current modular monolith, shared timing/HUD/notification infrastructure, readable pure rules and authored content. Do not introduce job-specific copies of the engine or speculative abstractions. Scope of eventual migrations determined after design approval. Existing runs must survive releases without content-version changes altering results.
- **Testing:** deterministic family fixtures after approval, property/boundary tests for time and valid circumstances, two-tab/retry/restart/rollback tests, offline unresolved decisions, no premature rewards, abandonment without refund of consumed costs, no browser reroll and no NPC vacancy competition. Include mobile/low-twitch interaction tests and ensure completion alerts remain deduplicated. No job test fixtures or code created by this design PR.

## 14. Outstanding approval questions

These are deliberately unresolved:

- Offer count, replacement timing on failure/abandonment/cancellation, refresh cadence other than completion, eligibility visibility, filters and world-event behavior.
- When the one active job starts/ends, whether accepting restricts unrelated activities, reporting deadlines/no-shows, travel/return after abandonment, cost-free cancellation boundary and any pre-work commitments.
- Difficulty requirements, workload parameters, duration ranges, mandatory task versus incident distinction, number and timing of checkpoints, exact offline/late-event behavior, what happens if no mandatory decision exists or a decision takes beyond the nominal end.
- Each family's resources, costs and timing of consumption; supplied versus owned tools/materials, reservation/release, condition effects, Thirst in safe-city jobs, failed/abandoned partial work ownership and consequences.
- Performance calculation, wages/bonuses, skill/subskill attribution, diminishing XP and progression ledger, employer reputation, injuries and treatment; no numeric balance assumptions.
- Job-family-specific UI and interaction choices, meaningful variants, invalid combinations and edge cases. No generator algorithm, schema, framework API or worksite mapping approved.

## 15. Development gates

1. **Parallel track:** stabilise the already merged Universal Activity Engine independently (rest, shared clock, notification, inventory and travel regressions). No job functionality.
2. **Design gate A:** fully specify Coal Unloading, including its procedural circumstances, actual decisions, work sequence, requirements, resources, duration/checkpoints, outcomes, wages/XP, cancellation cases and approved narrative/UI. Owner approval required.
3. **Design gate B:** fully specify Steam Pump Maintenance to the same completeness; owner approval required.
4. **Architecture review gate:** compare both approved families, identify genuinely reusable modules and contracts, resolve outstanding decisions with owner approval, then propose final Job Framework, generator and persistence architecture. No implementation before separate approval.
5. **Deferred implementation:** Job Framework, procedural generator, database migrations, Job Board and the two families. Sequence and scope to be agreed after the review. No new gameplay rules or mechanisms authorized by this record.

The next deliverables are two complete job-family design specifications, not a Job Board prototype.

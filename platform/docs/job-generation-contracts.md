# J3.0 — Job generation and contract system (corrected technical review)

**Status:** Owner rejected the first J3.0 proposal and requested this correction. Gameplay is governed by the approved design snapshot, not this document's earlier draft or stale main. This PR is documentation only; no runtime changes, migrations, merge or new content authorized. J1/J2 remain accepted synthetic foundations, not certification of all employment requirements.

Design: `4d5091b713a080d071e37b677e48ac720091af4d`, branch `docs/skill-progression-v0-1`, cutoff 2026-12-08. Runtime: `1ab418815751b51b85e80f405ec4408d9cf8f384` (verified current main, PR #87 merge). See [source reconciliation and evidence](employment-source-reconciliation.md) for exact blob hashes, precedence, main differences and staged reconciliation; [J3 acceptance trace](job-generation-acceptance-trace.md) retains all original group IDs and expands applicable tests. [Master Handoff](https://github.com/Lucian2403/The-Pall/blob/4d5091b713a080d071e37b677e48ac720091af4d/docs/05-gameplay/jobs/master-development-handoff-v0-1.md) is normative. Read the exact pinned sources in full before each increment. Latest explicit owner approvals supersede older conflicts, not unrelated requirements. Provisional approved values are launch/playtest values, not open balancing.

## 1. Decision register — approved rules versus proposed technical details

| ID | Owner-approved gameplay (not reopened) | Technical review candidate / outstanding |
| --- | --- | --- |
| G01 | Six personal board slots; initial exactly one playable offer per named family plus three disabled placeholders; reserved accepted board slot | Slot schema and stable identities |
| G02 | Raw classification, preferred 2–2–2, fallback, hard max2 listings per Major, diversity4–6 when feasible, initial exception | Deficit measurement and deterministic tie handling below |
| G03 | Mandatory eligibility/compatibility, no offer if pool empty; no fabricated jobs or reroll retained offers | Explicit unavailable slot state, candidate validation and content availability |
| G04 | Approved ordered selection hierarchy, random only during generation and only among equally suitable candidates | History indexing, feasibility lookahead, exact tie/interval algorithm |
| G05 | Fixed persisted terms, wage, notice and original offer identity; no level-up/refresh reroll | Versioned immutable payload, schema and content-version retention |
| G06 | Direct employer offers independent of board, one per employer/character; one accepted across channels; reservation not timed; pre-start free cancellation | Shared source key, location/route integration; do not invent extra acceptance restrictions |
| G07 | Complete/Poor/Failed/Abandoned replace only originating offer atomically; free cancel restores exact offer; no extra abandonment penalty | Terminal identity, receipt and unavailable replacement transaction semantics |
| G08 | Notification, first-person Journal, Character task; approved dialogue and lifecycle; no countdown until explicit Start Work | Event/episode IDs, existing presentation adapters; no new prose without approval |
| G09 | One shared employment engine with board and direct offers; owner-safe persistence | Proposed table/constraint/receipt layout, migration, rewind and retention |
| G10 | Authoritative server state, locks, idempotency, time and randomness; one progression owner | Shared raw progression read, cutover sequencing, request hash/revision and transactional tests |
| G11 | Secret once-at-Start selection, exact novice trigger, 55/40/5, ten ordinary + Strange Markings, approved corrections/cooldowns/actions/XP | Exact time and probability representation, action/effect identity, integration gap closure at J5/J6 |

No new gameplay approval is requested for any left-column rule. Review only right-column implementation proposals. Genuine new owner decisions arise only if an unsupported content combination/text must be added (otherwise omit), an actual legacy item gate requires changed access semantics, or a future release/content retirement policy affects already promised terms. The exact general-risk label/estimate presentation algorithm is not locked numerical tuning; review at UI integration rather than assume preview values or expose aggregate success. No extra family, calibration adjustment or new restrictions proposed.

## 2. Authored definitions and immutable terms (GEN-01, GEN-05, REF-01/02, SET-01/04)

One common typed definition, compatibility validator and generator. Separate authored definition/version from compatible candidate, generated immutable contract and mutable preparation/execution. A definition mandates identity, description, difficulty, workload, duration, primary objective; contextual requirements, resource cost, equipment, approach, initial condition, bonus objective, employer demand, incident references, action and dialogue metadata where relevant. Candidates enumerate approved compatible combinations rather than unconstrained Cartesian products. Distinguish employer-visible circumstances from inspection-only facts. A generated contract fixes server ID, owner, source slot, definition version, employer/workplace, exact circumstances and equipment options, notice, minimum and recommended requirements, base duration/cost, fixed wage and objective/deadline terms. Preparation choices and later condition/skill snapshots do not overwrite these. Do not choose incident/outcome at offer generation. Full snapshot and version retained across restart/releases; do not remove referenced execution version without review.

Approved initial catalogue:

| Family | Major/spec | Employer and workplace | Base small / medium / large |
| --- | --- | --- | --- |
| Coal Unloading | Industry/Hauling (STR relevant) | Depot Foreman, Depot | 180s/15 STA; 240s/20 STA; 360s/30 STA |
| Steam Pump Maintenance | Mechanics/Pressure Systems (INT relevant) | Maintenance Foreman, Mechanical Yard | 240s/10 STA; 360s/15 STA; 480s/20 STA |
| Checking Delivery Records | Commerce/Contracts (INT relevant) | Delivery Clerk, Depot | 180s/15 COM; 300s/25 COM; 420s/35 COM |

Workload eligibility minimum raw Major0, recommended5, no prior specialization. Basic Safe/Skilled/Risky minimum0, recommendations0/5/5 (all difficulty multiplier1), no rank gate. Honor actual applicable mandatory attributes/equipment; no equipment/effective level substitute for permanent raw requirements. Normally minimum no more than5 below recommendation unless approved authored exception. Above-current recommended work is eligible if minimum met; no artificial scaling or mandatory advancement.

| Employer equipment | Duration | Workload cost |
| --- | ---: | ---: |
| Coal manual carrying | 1 | 1 |
| Coal wheelbarrow | .85 | .75 |
| Coal handcart | .75 | .60 |
| Pump basic tools | 1 | 1 |
| Pump maintenance toolkit | .80 | .75 |
| Records basic records | 1 | 1 |
| Records complete reference ledger | .80 | .80 |

| Approach | Duration | Cost | Avoidable ordinary risk |
| --- | ---: | ---: | ---: |
| Careful | 1.25 | .80 | .75 |
| Standard | 1 | 1 | 1 |
| Rushed | .80 | 1.25 | 1.25 |

Employer equipment job-local, no personal inventory ownership/durability, no artificial disadvantages. A promised tool must be in the offer's options, not necessarily chosen. At actual Start Work freeze duration = B × equipment duration × approach duration × E × relevant condition factor; cost = base cost × equipment cost × approach cost × E. E = 1−min(.30,.003×max(0,raw Major−minimum)); relevant Fatigue/Stress factor1+.004c max1.40. No rank efficiency or condition cost increase. Initial workloads use one relevant pair, no invented mixed formula. Preserve J1 continuous and immediate accounting. Exact approved fixtures Coal232.65s/9.024STA (medium handcart Careful Industry20 Fatigue25), Pump324.4032s/16.5STA (large toolkit Rushed Mechanics40 Fatigue50), Records316.68s/14.56COM (medium ledger Careful Commerce30 Stress40). Current integer-ms J2 cannot represent 324403.2ms exactly; do not silently round away the approved fixture. Stage technical review must select representation/remainder (including sub-ms D/2) compatible with J1 fixed-point and actual DB timestamps before real execution. No new numerical balance decision.

### Contract wage and objective terms (approved)

Base 25/30/35 coins × demand Standard1/Urgent1.15/Careful1.10, half-up at generation; immutable agreed wage.

| Workload | Standard | Urgent | Careful |
| --- | ---: | ---: | ---: |
| Small | 25 | 29 | 28 |
| Medium | 30 | 35 | 33 |
| Large | 35 | 40 | 39 |

Use unmodified B as deadline reference. Standard correct work, bonus elapsed≤B, no hard deadline. Urgent correct work within1.25B, bonus≤.80B; after deadline through1.25×deadline cap Poor, beyond force Failed, never improve independently worse outcome, never automatically terminate work. Careful no hard deadline:
- Coal deliver without significant loss; bonus zero additional loss.
- Pump restore functionality without additional damage; bonus all existing defects resolved.
- Records verify without major errors; bonus all existing discrepancies resolved.

Time starts only at Start Work, includes breaks/decisions/resolution. Evaluate actual authored objectives, residual violations, not hidden score. Excellent primary+bonus110%, Satisfactory primary100%, Poor minor residual cap80%, Failed incomplete essential/major irreversible pays wage×.5×usable, Abandoned0. Half-up final coin rounding. Usable=clamp(productive fraction−sum irreversible deductions,0,1); minor10pp, major30pp, unusable100pp; once per consequence, not percentage of current progress. Fully corrected damage zero residual; deadline-only failure no usable loss, pre-existing fault not worker violation, missing bonus alone not Poor. XP independent. 39×.5×.7→14; 30×.5×[1,.5,0,.75]→[15,8,0,11]. J3 fixes offered terms; J6 executes final settlement.

### Exact notice text and guards

| Family / variant | Locked notice | Compatibility |
| --- | --- | --- |
| Coal standard | Labourer wanted to unload coal and carry it to the bunker. Handcart provided. | Handcart available, any compatible demand |
| Coal urgent | Need someone to unload coal before the next shift. | Actual urgent contract and represented shift deadline |
| Coal damaged | Some of the coal sacks are torn. Need someone to unload them without spilling more coal. | Employer-known torn sacks |
| Pump leak | One of the steam pumps is losing pressure. Need someone to find and fix the leak. Tools provided. | Reported pressure leak, tools available; loose connection can be hidden cause |
| Pump valve | A valve on the steam pump is blocked. Need someone to clear it. | Known blockage |
| Pump careful | Need someone to check the steam pump and replace any worn seals. | Careful servicing, seal inspection/replacement in scope |
| Records standard | Clerk wanted to check delivery papers against the depot ledger. Report any mistakes. | Ledger comparison/reporting actual, compatible generic demand |
| Records incomplete | Some delivery papers have missing entries. Need someone to check and complete them. | Known missing entries |
| Records urgent | Need someone to check the remaining delivery papers before they are collected. | Actual urgent collection deadline |

Circumstance sets: Coal intact/damaged/poorly secured; Pump pressure leak/blocked valve/loose connection/worn seal; Records complete/incomplete/inconsistent. All three have S/M/L and standard/urgent/careful. Source guards constrain these sets; not every combination necessarily eligible. No shift or collection scheduling system just to make a notice true; if deadline cannot truthfully be represented, choose another compatible locked notice or omit candidate. No known fault automatically selects matching incident. No hidden diagnosis, future event, dark classification, unavailable equipment or runtime AI copy. Source R content batch includes 24 exact base employer lines, manual-only alternate and three late variants, 27 exact player lines in Framework, 10 ordinary and 3 dark descriptions, all30 action rows in I. These are approved, not missing content. J3.1 validator and fixtures must compare every row/string to pinned source; J4/J5/J7 runtime uses context guards (cart availability, direct excludes board notice, late vs defect line, actual pay, no new spoken consequence, apparent Records discrepancy unconfirmed when risky success possible). No unsupported combination allowed. Regional voice references are external, not in-world geography. See pinned source manifest; no need to reauthor these lines.

## 3. Generation and discovery (G01–G05, GEN-01–06)

### Approved selection rules

Initial board six personal persistent slots: exactly one offer each Coal, Pump, Records plus three disabled non-playable placeholders (no contract ID, pay, accept or playable count for placeholders). Never promote mock Carry Crates/Deliver a Message/District Survey. Real workplace availability remains an implementation dependency, not a fourth-family blocker. General board when sufficient content: preferred two Established, two Developing, two Exploratory; hard max two listings per Major, target4–6 distinct primary Major/spec pairs when authored eligible content permits. Cross-category fallback, no cap/eligibility bypass, preserve existing/reserved offers. No additional jobs required.

Classification at generation from all eight permanent raw Major levels; H=max levels. Established if L≥15 and H−L≤10; Developing if L>0 and not Established; Exploratory if L=0 (including H=0). Do not use display1 or route offset. Recalculate for generation only, not reroll current offers. Examples H50 L40 established/L39 developing; H25 L15 established/L14 developing. Above-current recommended eligible allowed, Industry42 prefers40 over45 if otherwise equal.

Ordered hierarchy (exact):
1. Mandatory eligibility.
2. Employer/workplace compatibility.
3. Preferred 2–2–2 distribution.
4. Hard maximum two listings per Major (never bypassed for preference).
5. Profession diversity.
6. Least recently represented profession.
7. Closest recommended level to raw Major.
8. Random among equally suitable candidates, persisted.

No eligible authored content means no offer. Offers stable on refresh, reconnect, process restart, decline, revisit, cancellation and raw level changes. No timer, expiry, player competition or repeat-count cap. Generate initial missing slots and replace only consumed slot under character lock.

### Proposed technical realization (R-08 review)

One versioned candidate enumerator and selector for both channels. Stable candidate IDs from authored definition/version + complete compatible circumstances/notice; stable profession key (primary Major/spec pair), canonical sort by stable IDs not object enumeration. All actual eligibility and employer compatibility and max2/Major are hard predicates before ranking. Preserve reserved slots and current offers; never reissue other slots to optimize distribution. Initial mode fills each family-designated slot from that family only, placeholders fixed disabled; same family-only replacement. If a necessary eligible candidate cannot be truthfully produced, report unavailable, never create fake contract. For general board, classify retained listings using current raw levels for the generation calculation only; do not mutate original terms or rewrite historical classification snapshot. Include reserved board slot in cap/diversity/counts. Count target deficit per category max(0,2−count). Prefer candidate that fills a positive deficit; where several categories qualify, prefer largest deficit; if no candidate in any deficient category, fallback across remaining categories. Within preferred category tier, maximize resulting distinct pair count (lookahead for still empty slots may exclude choices that would unnecessarily preclude a feasible preferred distribution/diversity; never override hard constraints or retained offers). No new weighted scoring; apply lexicographic priorities. Proposed stable last-represented history: monotonic per-character board generation ordinal, per pair last successful board issuance ordinal; never represented sorts before represented, then smallest ordinal. Update only for a committed newly issued board contract; cancel, accept, refresh, direct and rejected generation do not advance history. Use most recently issued ordinal for a pair with multiple current offers. Then minimum absolute raw−recommended. For exactly tied candidates, canonical stable sort and unbiased server random index (inject deterministic integer draw in tests; production crypto entropy, rejection sampling if necessary to avoid bias). Persist chosen tuple and history in the same transaction; no draw on reads or replay. No extra duplicate-tuple exclusion rule beyond approved constraints; repeated contract terms can occur at legitimate replacement. Initial family order/slot identity, ordinal, deficit tie and lookahead policy are technical proposals, not a change to selection hierarchy. Verify property cases and exhaustive small synthetic candidate sets; no future synthetic families available in live catalogue.

### Direct employer channel (GEN-06)

Each employer maintains one persistent personal offer per character independent of six board slots; Depot Foreman and Delivery Clerk distinct employers at same Depot. Use same definitions, candidates and contract engine. Mandatory eligibility and employer/workplace filtering, then recommended proximity, then persisted random tie. Bypass board distribution, cap, diversity and least-recent history (criteria3–6). Do not count direct offer in board stats or update board history. No separate preferred profession selector. Request/decline/leave/revisit/reload returns same offer until consumed; no eligible content yields no offer. No second job engine.

## 4. Contract lifecycle, receipts and storage (G06–G10)

Shared source key: board slot (character, board, slot1–6), or employer (character, direct, employer ID). Contract ID separate from source key and run ID; immutable generated terms, mutable status/revision. Offered → accepted → preparing → active → settled (outcome Excellent/Satisfactory/Poor/Failed/Abandoned). Reserve exact source until settlement. One accepted/preparing/active contract globally across both channels. Acceptance is not timed activity, no start/deadline/cost/pay/XP. Existing travel/rest/eat (where available)/preparation permissions remain; no new food. Actual physical discovery uses board arrival or relevant employer, and reporting/start verifies location and eligibility. Do not introduce blanket acceptance restriction based solely on another activity or a new cooldown. Exact route interaction and location guard reviewed at J4, with existing physical rules. Before explicit Start Work, free cancel restores exact same ID/version/terms/source, discards preparation only. Acceptance creates notification, first-person Journal and Character task in J4, status Accepted/Preparing/Working/On break/Awaiting decision/Completed (settled not synonymous with Satisfactory), distinct Failed/Abandoned outcome. Technical proposal event identities contract+acceptance episode, increment episode on genuine reaccept, same-key replay no new entry. Preserve recorded Journal history per existing conventions; do not invent quest framework. Report at workplace, talk, inspect, select available equipment/approach where applicable, review, explicitly start; no automatic arrival start.

Settlement (J6): terminal employment disposition, not J2 natural progress alone, releases exactly the originating offer; replace immediately and atomically with approved wages, XP, ranks, task/Journal and receipt. Other board/direct slots untouched. If genuinely no eligible compatible replacement, atomically record unavailable source (no fake contract) alongside settlement, retain historical terms/terminal ID, retry only when an authorized discovery/generation finds eligible content; not random retries while unchanged. This exceptional no-offer case preserves approved no-eligible rule, not extra penalty. Test rollback of entire settlement/replacement, duplicate request, different-key duplicate settlement, concurrent board/direct acceptance, historical replay after replacement; no rewards on acceptance, cancellation or placeholder. No real settlement in J3.

Technical schema proposal (names provisional; full-schema audit mandatory due to J2 receipt collision):
- `player_character_job_sources`: character+channel+source key, board slot or employer, current contract pointer or disabled/unavailable state, revision. Constraints distinguish channels, six board slots, one current direct source per employer/character, no contract for disabled placeholders.
- `player_character_job_contracts`: immutable terms/version, owner/source identity, contract ID, state/rev/acceptance episode, optional later run/terminal link. Composite FK/unique identity guards current source pointer; partial unique owner index for accepted/preparing/active. Terminal history separate from current offer; no new activity slot.
- `player_character_job_board_history`: owner ordinal + per pair last represented; never for direct.
- `player_character_job_contract_receipts`: owner/request UUID, canonical operation+source+contract+expected revisions+episode hash, committed response. No use of tutorial `player_character_work_receipts` or J2 `player_character_productive_work_receipts`. Stable settlement ID unique irrespective of request ID. Reserve actual activity run link for later execution, never start synthetic fixtures through generator.

Lock authenticated character first, validate completed Free Play and source, read receipts before any new effect, same-key same-hash historical response, changed hash reject, stale commands reject. One DB sample under lock for required reconciliation, follow existing condition/activity/travel lock order. No second scheduler or condition owner. Pure read no revision increment unless actual new generation. Commit fully resolved terms, source, history and receipt together, rollback on any error. Preserve read model ordering across stale receipt; no client seed/cost/time/wage/XP/outcome. Character delete cascades; Stage VIII dev rewind cleanup of ordinary employment must be deliberate and retain unrelated progression, tutorial receipts, condition/rent/Journal per existing policy; history retention policy reviewed before schema implementation. Additive local/test migrations, stopped writers, actual save audit, verified independent restore; no schema or production activation in this PR. Preserve current preview route and J2 local fixture isolation until release integration.

## 5. Shared authoritative progression prerequisite (G10, GEN-02/05, XP-01/07, SPEC-01/02)

Current main stores actual grants in `player_characters.major_skill_bonuses`; character creation and three implemented branch routes update JSON, rewind reverses grant. Display adapter `major-skill-display.ts` adds baseline1 and route offset; `CharacterSkills.svelte` derives three previews. Neither is authoritative rank data. See source reconciliation current-file audit. Do not use display/effective values; no temporary competing ledger.

Proposed minimal shared read contract, under authenticated owner lock: `readProgression(db, characterId): { revision: decimal string; rawMajor: Record<MajorSkillId, integer 0..100>; rank: Record<SpecializationId, integer 0..6> }`. All eight and 28 keys present; zero means no rank, not missing data. Existing authoritative attributes read from existing character model separately. Missing/inconsistent/migration-inactive record fails closed for actual generation/action; fixtures only explicit injected snapshots in pure tests. No public arbitrary progression write. J3 reads raw Major and authored requirements; J5 reads actual relevant rank/attributes, uses J1 condition to compute Focus at commitment. J6 uses same owner store and adds ordinary practice/settlement writes. Generation snapshots classification; Start Work snapshots raw levels for efficiency, probabilities and workload XP; incident commitment samples actual current applicable skill/rank/condition; subsequent gains no retroactive recalculation. No rank from UI.

Narrow prerequisite P3 (separate approval before persistent J3 generator/acceptance): canonical 8/28 catalogue and exact 101-entry common integer XP thresholds from approved file, no runtime interpolation, cap9m; store one authoritative cumulative fractional XP per Major and saved rank per spec, derive raw level from threshold, not separate competing level ledger. Proposed one owner-keyed versioned progression row with validated typed JSON or normalized rows (final schema and exact fraction representation reviewed in P3); revision guarded, no dual writable owner. Audit actual persisted raw grants 0..100, unknown/malformed keys report and stop; absent/0→0, 1→200, 3→1000, all other valid levels exact threshold. Preserve actual branch provenance, no inference from tutorial stage. Six origin grants: Millhand Craftsmanship3/Smithing I; Bellrunner Industry3/Hauling I; Squatter Fieldcraft3/Foraging I; Stitcher Medicine3/First Aid I; Scrapper Mechanics3/Industrial Machinery I; Inkbound Scholarship3/Investigation I. +1 different Major once at committed second-task branch; no ordinary tutorial XP or extra rank. Map from approved origin assignments, not previews. Ranks I0 II15 III30 IV50 V65 VI80; rank never auto-granted by Major level. Retire Scatterguns/Tracking/Disease/Negotiation, retain Navigation, visible First Aid, preserve serialized trauma identifiers, no automatic item gate conversion. Actual item/recipe gate inventory and approval of changed access checks required before changing such checks; no future systems.

Sequence: (P3.0) read-only source/data audit, schema/exact XP precision proposal, verify all writers and current grants; (P3.1) separately authorized additive migration and exact thresholds/ranks, backup/restore rehearsal, no activation on install; (P3.2) coordinated stopped-writer cutover, all six origin creation and existing committed branch/rewind paths use one store atomically with original receipts, legacy JSON frozen/provenance/read compatibility only (not two writable owners), actual raw UI including0, no offset/preview grants; validate all legacy saves, new creation, branch retries, rewind/deletion, restart and rollback before activating read dependency. Do not expose live generator until active authoritative read. J3.1–2 pure work may precede cutover with injected test data; J3.3/4 integration requires P3 before real owner state. J5 action read same contract. J6 full XP and Rank I qualification (only Satisfactory/Excellent Coal→Hauling/Pump→Pressure Systems/Records→Contracts, no duplicate) and settlement remains separate. Exact precision needs technical review (e.g. scaled integer/rational; cannot assume arbitrary fractional XP exact without analysis). No migration execution now.

## 6. Employment adapter requirements before playability (G11, ACT-02/05, INC-01–09, XP-04)

J2 synthetic foundation accepted; do not reopen unrelated rest/travel/condition. Current `work-timeline.ts:104` abandonment clears resolution immediately; `productive-work-accounting.ts:24` synthetic 60000ms checkpoint; `condition-activity-runtime.ts:263` registers single immediate effect by checkpoint. Those are not compliant employment execution. Track:
- ACT-05.01/.02 and INC-08.04: committed action remains through due boundary, consequence and earned original practice settle first. Proposed reject abandon while committed action pending (return current status, no queued effect); reconcile due action before evaluating a new abandonment, never clear resolution or refund. Natural completion vs abandon remains atomic. Mandatory correction blocks productive progress if failed original requires correction; no chance chain. An uncommitted choice is distinct from a committed action; do not silently waive mandatory correction to resume work. Any further abandon/correction ordering ambiguity review before implementation, not a new random incident.
- INC-01.01–.04: secretly select once at actual Start Work (including none); selected triggers exactly10 accumulated productive seconds, D≤10s then D/2, before completion. D8→4, D10→5, D11→10; break at9 leaves1, offline stops at threshold, one trigger/notification, no reroll, no classification disclosed. No synthetic60 or old120 window. Exact sub-ms threshold representation review.
- INC-08.01–.04 / XP-04.01–.03: separate persisted original/corrective action identity and result, same incident ID, guaranteed required Safe correction45s/2, retain original costs, apply residual loss once, correction zero extra XP. J2 single checkpoint effect cannot identify multiple committed actions; extend existing receipt/effect guard, do not duplicate owner. Failed Patch37.5 base XP + Repack correction0 vs direct Repack25; failed Force18.75+correction0. No extra random incident, injury or automatic penalty merely encountering one.
- ACT-02.01–.05 and CON-06: use complete approved modifier formula/three fixtures from §2, not synthetic single-condition duration alone. Start Work locks terms/skill/condition and action samples; exact gross cost/remainder review.

Approved incident catalogue:
| Family | Ordinary incident | Class | Base mass | Safe/Skilled/Risky XP | Risky failure deduction |
| --- | --- | --- | --- | --- | --- |
| Coal | Torn sack | External | 40%/3 | 25/50/0 | 10pp |
| Coal | Damaged handcart | External, handcart only | 40%/3 | 0/50/0 | 0 (correctable) |
| Coal | Unstable cargo | Avoidable | 40%/3 | 25/50/25 | 30pp |
| Pump | Stubborn valve | External | 40%/3 | 0/50/25 | 0 (correctable) |
| Pump | Damaged tool | External | 40%/3 | 0/50/0 | 0 (correctable) |
| Pump | Unexpected pressure buildup | Avoidable | 40%/3 | 25/50/25 | 100pp if non-operational |
| Records | Missing signature | External | 10% | 0/50/0 | 10pp |
| Records | Duplicate invoice | External | 10% | 0/50/0 | 30pp |
| Records | Incorrect cargo quantity | External | 10% | 0/50/0 | 30pp |
| Records | Incorrect ledger entry | Avoidable | 10% | 25/50/0 | 10pp |

55% none/40% ordinary/5% dark. Avoidable only rank factor1−.05r max30% reduction, approach .75/1/1.25 and relevant condition1+.004c; external/dark unaffected. Cap ordinary80%, reduce avoidable first, suppression to none, no resampling or redistribution. Approved example base avoidable20/external20, rankII/ Careful/Fatigue25 →14.85/20/5/60.15 (not fixed split). Cooldowns character-wide: same ordinary2 subsequent completed, any dark5, same repeatable dark30; triggering job and Failed/Abandoned subsequent excluded, trigger not engagement, selection alone no cooldown. Shared repeatable Strange Markings dark 5%, three contexts, examine15s/2COM guaranteed or ignore0/0, no XP/reward/quest/item/flag; Hidden Letter deferred. Exact probability interval and persisted counter design J5 technical review; no change approved weights.

All30 ordinary actions exact source I labels/outcomes, Safe45s2/100, Skilled25s5/75, Risky5s10/50; correct resource STA/COM, authored override only. Guaranteed correction Safe. Rank +5pp/rank, one authored attribute +3×max(0,A−5), Safe100 unaffected, Skilled cap100, five hazardous Risky (handcart, unstable cargo, valve, tool, pressure) cap95, remaining cap100. DEX Skilled first five except pressure INT; records Skilled INT. Risky STR for torn/unstable/valve, DEX pressure, otherwise None. Focus derived clamp(100−.30(100−COM)−.20F−.30Stress−.10(100−STA),0,100); penalty .5×(100−Focus) if≥20 else60−Focus; all10 Skilled, only Risky pressure, no Safe/corrections. No duplicate condition effect. Original practical success×1 failure×.75, nonpractice/pre-execution abort/correction/Strange0; all initial XP primary Major. Practice baseline100 XP per unmodified minute×productive fraction×difficulty×relative learning; permanent 25% floor at +20, not zero, no idle/repetition/daily cap. Full XP curve and settlement J6, pinned source. Trigger notification persistent once, link active job, audio settings, allowed tab browser notification, permission/closed browser limits, dismissal not resolution.

## 7. UI and sequence

Reuse Concept B `JobBoard.svelte`, `JobNoticeCard.svelte`, `job-board-preview.ts`, `CityOverview.svelte`, `TutorialShell.svelte`; existing physical visit and shared route. Board notice/difficulty/minimum requirements/fixed wage/estimated duration/general risk/workplace/travel distance, no aggregate success or hidden incident. Prep adjusted time/cost/known risk, action exact chance revalidated at commitment. Desktop/mobile accessible, no stub presented as employment. Existing mock labels and values not live. Depot and Mechanical Yard currently unavailable destinations; actual scene/employer adapters and J4/J5/J6/J7 release gates outstanding, not missing gameplay design. Do not claim J3 alone playable.

| Increment | Limited scope (separate owner authorization) |
| --- | --- |
| J3.0 | This correction, pinned sources/reconciliation and trace; no implementation |
| J3.1 | Pure authored definition/contract types and validator, exact three-family data, nine notices, approved objective/wage terms, reference metadata, invalid compatibility tests; no persistence/live routes |
| J3.2 | Pure selector initial exception/general hierarchy and direct offer, history/deficit/replacement property tests using injected authoritative-shaped test data |
| P3 | Separately approved shared progression read/cutover prerequisite described above; no ordinary XP settlement |
| J3.3 | Dormant source/contract/history/receipt storage, full-schema audit, migration/restore rehearsals, one accepted across channels |
| J3.4 | Owner-locked initial generation, acceptance/cancel and source-only replacement transaction simulations; J4/J6 actual side effects gated |
| J3.5 | Stable board/direct offer and Concept B integration acceptance on isolated environment, guarded preview/non-live until all downstream gates; no fake playable reward |
| J4/J5/J6/J7 | Employer/reporting, approved real execution/correction/incident integration, actual wages/XP/ranks/settlement, exact reference content/E2E. Close identified ACT/INC/XP gaps before playable release. |

Dependency: accepted J1/J2 → J3.1/J3.2; P3 → persistent J3/J5 → J4/J5 → J6 → J7 full release. No progression duplication. Preserve all 53 parent and 204 acceptance groups; expansion map linked, no blanket PASS. Existing J1/J2 CI evidence and owner acceptance are limited to actual synthetic foundation; Workshop deferred failure and unreproduced Bed Rest issue recorded. No runtime test execution in this doc PR. Exact source reconciliation and all new technical decisions require owner review; next proposed small implementation PR J3.1 only after approval of corrected spec and separate scope authorization. No merge or migration authorized.

## Coal closure implementation amendment

Routine employment is a single Current Journal projection; no narrative archive writes. Keep old rows unmodified and filter them in the read model. Each genuine acceptance uses its request UUID as a durable episode ID (legacy active acceptance uses contract ID); duplicate requests replay the committed public response, not a later offer. Additive 0035 preserves existing `lastResult` as a legacy historical row without inventing unavailable contract terms, rank detail or historical response. New settlements insert an immutable full contract/result/qualification row with unique owner+contract and owner+run identities in the same transaction as rewards, replacement and receipt. Hash-only legacy receipts prevent repeated effects but can only return current state because the earlier response was never stored. Dev rewind clears employment history with other employment state; normal subsequent jobs cannot overwrite it. Before inspection, disclose only conditions actually stated in the notice or previously inspected on the same retained contract. Inspection knowledge survives free cancellation/reacceptance separately from immutable terms, and is dropped only when that offer is consumed. All runs share the same first public scheduler wake-up, with secret checkpoint fields masked until discovery; hide action outcome and correction continuation until resolution is due. No additional timers or generation draws on retained-contract reads. Genuinely new issuance uses the approved independent equipment draw from each active family definition. See the 2026-12-15 Coal and Pump references. PR #100 replaces the single retained direct offer with an employer-keyed map, adapting legacy JSON on read without rewriting history or receipts. Additive 0036 extends the existing productive-work activity-key constraint and persists workplace notification destinations; no new state owner or timer.

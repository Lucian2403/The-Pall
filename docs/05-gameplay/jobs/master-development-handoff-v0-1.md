# The Pall — Master Development Handoff v0.1
**Design cutoff: 2026-12-08. Repository: Lucian2403/The-Pall. Approved design branch: docs/skill-progression-v0-1.**
 
## Copy-ready instruction to the development chat

Implement the approved employment and skill progression architecture for The Pall in controlled milestones J1–J7. This is an integrated architectural handoff, not permission to implement everything in one PR, merge without review, run a production migration, or design additional systems. The design chat owns gameplay decisions; the development chat owns source audit, technical specifications, implementation and demonstrable tests. Treat existing functionality as a dependency to preserve, not a reason to rewrite it.

### 1. First action: source reconciliation and implementation preflight

Read the following documents in full from the design branch, not just similarly named older versions on main. Resolve and record the exact Git commit and source blob hashes used. If Git access is unavailable, report the blocker rather than substituting memory or invented specifications.

| Required source (repository-relative path) | Authority |
| --- | --- |
| docs/05-gameplay/jobs/employment-implementation-readiness-v0-1.md | 53 parent requirements, R-01–R-15 blocker register, approval precedence |
| docs/05-gameplay/jobs/employment-acceptance-matrix-v0-1.md | 204 named acceptance groups, source/dependency mapping and verification gates |
| docs/01-player/character-condition-and-recovery.md | Canonical J1 gameplay |
| platform/docs/character-condition.md | Approved J1 technical specification, T01–T15, A1–A4 and J1.1–J1.5 |
| platform/docs/activity-engine.md | Existing Activity Engine integration baseline (verify current main) |
| docs/05-gameplay/jobs/universal-job-framework-v0-1.md | Approved employment rules and dated superseding decisions through Dec 8 |
| docs/01-player/skills-progression.md | Approved Major Skill, specialization, condition and XP rules through Dec 8 |
| docs/01-player/major-skill-xp-thresholds-v0-1.md | Authoritative 101-entry cumulative XP data |
| docs/01-player/progression-migration-audit-v0-1.md | Approved migration semantics and inspected legacy sources |
| docs/05-gameplay/jobs/initial-incident-catalogue-v0-1.md | All ten ordinary incidents, action metadata, losses and Focus flags |
| docs/05-gameplay/jobs/reference-job-content-review-v0-1.md | Approved compatibility, objective predicates, dialogue and descriptions |
| docs/05-gameplay/jobs/coal-unloading-v0-1.md | Coal family and exact locked notices |
| docs/05-gameplay/jobs/steam-pump-maintenance-v0-1.md | Pump family and exact locked notices |
| docs/05-gameplay/jobs/checking-delivery-records-v0-1.md | Records family and exact locked notices |
| docs/05-gameplay/jobs/jobs-and-time.md | Earlier shared standards, approved notice conventions; historical conflicts superseded |
| docs/05-gameplay/jobs/job-system-design-v0-1.md | Earlier design baseline, reconcile with subsequent approvals |
| docs/05-gameplay/interactions/dialogue-style-guide.md | Locked spoken and player-facing prose standards |
| docs/01-player/character-creation.md | Existing origin and tutorial grants |

Latest explicit owner-approved clauses supersede conflicting earlier passages, not unrelated rules. Provisional owner-approved numerical values are the launch/playtest values, not discretionary developer tuning. Historical examples and deferred designs are not new playable content. No runtime AI dialogue, additional profession, story arc, resource pool, minigame, economy system or injury mechanic may be inferred. Do not implement future crafting/expedition/combat rules merely because the skill documents mention them.

In particular:
- 10 productive seconds (or D/2 when D≤10s) replaces the earlier 20–120s/two-minute incident window.
- Ten ordinary incidents (3/3/4), plus Strange Markings, replace the older nine-incidents and Hidden Letter launch proposals.
- 25% minimum relative learning effectiveness at +20 or more replaces zero trivial-practice XP. Nonpractice and mandatory corrections remain zero.
- The piecewise Focus penalty and approved per-action flags replace old 0.3pp/point examples.
- The accepted threshold data and 9m cap replace historical 18m/3000-hour targets and runtime interpolation.
- Six ranks, 28 branches, the actual saved raw-level migration and six origin assignments replace old I–IV, 32-branch and preview/display-baseline assumptions.
- Approved usable-work deductions and wage formulas replace earlier illustrative partial-pay examples.
- Approved revised dialogue and compatible notice guards replace the draft dialogue. Preserve locked notices exactly.
- No general calibration changes before playtesting. Report genuine contradictions, unsupported content or technical choices for review; do not quietly repair them by inventing gameplay.

Inspect current main, working tree, relevant branches, merge commits, migrations, CI and actual test outcomes. Last design-chat evidence: PR #75 design, PR #76 J1.1 persistence reported closed/previously merged; PR #77 Job Board Concept B visual/navigation preview reported open. Those observations are not current CI certification or evidence of real acceptance/backend. Confirm actual latest status and whether the baseline has advanced. Verify existing Activity Engine, owner-lock order, idempotency receipts, Home, travel, condition, Journal, inventory, notification and onboarding integration. No duplicate activity scheduler, condition owner, progression owner or board route.

Initial response must contain the exact current baseline SHA, design SHA, PR/check status, implemented vs outstanding work, source-conflict list, dependency graph, risk/blocker list and proposed next *small* implementation PR. Read and expand the applicable matrix groups into concrete implementation-file and test-function mappings before coding. Do not open a PR or change runtime until the owner approves the next scope. If a prerequisite is already implemented, prove it through code and test evidence and do not rebuild it.

### 2. Non-negotiable architecture

Server owns time, state, random selection, eligibility, outcomes, resources, wages, XP and ranks. Reuse character-scoped locks, ownership checks, transactional receipts and revision semantics. Persistence survives refresh, reconnect, process restart, multiple tabs and legitimate offline elapsed time; clients are projections, never the authority. Use one authoritative clock sample per locked transaction; reconcile elapsed time deterministically, not according to request frequency. Keep actions and settlement idempotent, including atomic offer replacement and rollback. No uncontrolled timer loops, per-second network polling or hidden random rerolls.

Keep definitions (authored content) separate from generated immutable contract terms and mutable execution state. Use shared primitives and typed authored data, not three separate job engines. Do not assume all jobs use identical conditions, equipment, objectives, actions or resources. Integrate the existing shared Activity Engine rather than adding a competing scheduler. Preserve existing travel and rest mutual exclusion, tutorial reward exceptions, scene routing, combat, inventory, rent, account ownership, character deletion and development rewind.

Progression data is a dependency of generator/action calculations before final J6 settlement. Propose the minimum shared raw-skill/rank read contract and migration sequencing in preflight. No temporary fabricated levels, duplicated ledgers or client-authoritative stats. If an earlier stage requires a portion of progression infrastructure, explicitly request a narrow prerequisite scope; retain J6 as the full integration and settlement milestone.

### 3. Milestones and boundaries

#### J1 — Shared Character Condition and Recovery (CON-01–06, QA-01; all T01–T15/A1–A4)

Verify existing J1.1 persistence and migration; then implement only the approved outstanding increments: J1.2 pure deterministic calculations; J1.3 shared store/service and Activity Engine integration; J1.4 existing API/HUD/Home/Character and stop UI; J1.5 PostgreSQL, browser, migration and regression evidence. No employment features in J1.

Four independent bounded fractional conditions: Stamina, Composure, Fatigue, Stress (0–100). Preserve actual tutorial handoff; 90/80/0/0 only the approved missing-data fallback, not a reset. Passive recovery full-range times 30/30/50/50 min; Bed Rest 7/7/15/15 min. Concurrent independent recovery, cap without banking, no stacking. Physical exertion suppresses Stamina/Fatigue recovery; mental suppresses Composure/Stress; both suppress all. Ordinary city travel no expenditure and passive recovery of all. Free Play combat separate, tutorial combat unchanged. Stoppable Home Bed Rest, exact accumulated gains retained, auto-end when all recover, no-op when full, honor legacy rest commitments and shared notification/stop behavior.

Continuous overexertion per minute above20 none, (0,20] +2, zero +5; immediate action cost above20 no harmful increment, spend within low reserve +.25/point, beyond available +.50/point. Exact crossing, ending exactly20, no idle harm, no double continuous+immediate accounting for the same exertion. Zero reserve does not itself lock work, fail a job or cause injury. Use approved J1 fixed-point scale 1,260,000 units/point and one clock/cursor with exact remainder handling; review fractional job-cost schedules at J2. Fatigue/Stress relevant condition penalty .4% per point capped40%, duration and avoidable risk only; not base cost. Preserve condition severity labels and all approved J1 clauses. Actual database preflight/backup/rollback rehearsal in isolated local/test environment; no production migration. J2 blocked until relevant J1 release gates pass.

#### J2 — Activity Engine and productive work (ACT-01–05, CON-06, QA-01)

Extend existing activity persistence and deterministic timestamp projection to employment without altering unrelated features. States and transitions: Working advances productive time and proportional cost; Awaiting decision pauses workload/cost and allows eligible recovery; Resolving incident pauses workload and accounts for committed action; On break pauses and allows recovery, forbids travel, resumes only explicitly; completed/failed/abandoned terminal settlement as appropriate. Accepted/preparing is not productive work. Elapsed contract time starts only at Start Work and continues through decisions, resolutions and breaks. Offline unresolved mandatory choice blocks work; no auto-answer; once resolved, work may finish offline. Committed action must resolve before abandonment; no refunds.

At Start Work freeze adjusted duration, base total cost, workload XP sampling and incident probabilities/selection. Major efficiency = 1 − min(.30,.003×max(0,raw Major−minimum required)). Duration = base×equipment duration×approach duration×Major efficiency×relevant condition duration. Cost = base×equipment cost×approach cost×Major efficiency. Relevant Fatigue/Stress duration factor = 1+.004×condition, max1.40. Costs proportional to actual productive fraction, no accumulation from paused/idle/travel time. Incident costs separate. Keep exact fractions and cumulative remainder; document rounding and timestamp crossing; no float drift. Initial jobs do not require invented mixed workload composition.

Test the three modifier fixtures exactly (gross expenditure, not net condition change): Coal 232.65s/9.024 STA; Pump 324.4032s/16.5 STA; Records 316.68s/14.56 COM with their authored workload/equipment/approach/skill/condition inputs from the source. Include partial progress, offline stop, break/resume, concurrent commands, action costs, threshold/deadline boundaries, and existing rest/travel regressions.

#### J3 — Job Generator and Job Board (GEN-01–07, UI-01, QA-01)

Reuse approved Concept B physical Job Board navigation and parchment notice design; distinguish visual preview from backend. Six personal persistent slots. General preference 2 established, 2 developing, 2 exploratory. Established raw level≥15 and within10 of highest Major; developing positive not established; exploratory exactly0. Recalculate only at generation. Hard max2 board listings per Major, target4–6 distinct primary Major/spec combinations when authored content permits. Initial release exactly one playable offer per three approved families and three disabled placeholders; no fictitious playable contracts/rewards.

Selection hierarchy: mandatory eligibility; employer/workplace compatibility; preferred 2–2–2; max2/Major (hard constraint regardless of preference); diversity; least recently represented profession; closest recommended raw level; random among equal candidates, persist. Cross-category fallback when insufficient content; no eligibility/cap bypass or invented job. Propose exact stable history/tie/deficit implementation without adding balance rules. No reroll existing or reserved offers when character skill changes. Minimum eligibility separate from learning recommendation; raw mandatory, no equipment substitute, no artificial difficulty scaling. Novice minimum0, recommended workload5; all basic action minimum0 and no prior rank gate.

Direct employer offers: same engine, one persistent offer per employer/character, independent of board, filter employer/workplace and eligibility, use difficulty proximity and persisted random ties, bypass board distribution/diversity/history constraints. Decline/revisit/refresh/reconnect never rerolls. One accepted contract across channels; original board slot reserved; free pre-start cancellation restores exact contract; completed/failed/abandoned replaces relevant offer once atomically at settlement. No extra reroll penalty beyond approved consequences.

Board must show authored notice, difficulty, minimum requirements, fixed wage, estimated time, general risk, workplace/travel/distance. No aggregate job success probability or hidden incident details. Actual adjusted cost/time/known risk in prep, per-action chance at choice. Physical board visit and correct shared route; preserve desktop/mobile navigation and accessibility. Apply approved notice compatibility and no unsupported context generation.

#### J4 — Acceptance, preparation, employer interactions (LIFE-01–03, UI-01, GEN-06/07, REF-02, QA-01)

Acceptance is reservation, not work or deadline. Notify, add first-person Journal entry and Character task. Accepted character can travel, rest and prepare subject to existing systems; no new food mechanics. Report at actual workplace, speak to relevant employer, inspect, choose available employer-provided equipment/approach, review adjusted duration/cost/risks, explicitly Start Work. Skip irrelevant steps, no automatic start on arrival. Server validates ownership, workplace, state, exact terms and eligibility. Pre-start cancellation free and exact restoration. Shared lifecycle for board and direct employment.

Statuses Accepted, Preparing, Working, On break, Awaiting decision, Completed (settled; not synonymous with Satisfactory). Preserve distinct failure/abandonment outcome and actual rewards. Use exact approved 27 player dialogue variants, contextual selection, no consecutive same variant of interaction type, persist current selection, direct excludes board-notice reference, only approved employer overrides. Use exact revised employer dialogue in content batch, including 24 base lines and contextual late/manual variants. Voice references West Yorkshire, Birmingham/Black Country and working-class London; no invented in-world geography, caricature, synthetic dialect or new narrative. Context guards prevent false assertions about equipment, damage, deadlines or payment. UI owns numbers; dialogue does not grant rewards.

#### J5 — Incidents, choices, consequences and notifications (INC-01–09, ACT-05, REF-03/04, QA-01)

At Start Work calculate incident mass and select once in secret. Base55% none,40% ordinary,5% dark; at most one novice incident. Coal/pump ordinary weights exactly40%/3 each; Records10% each. Approved external/avoidable flags from exact ten-row catalogue; handcart damage only if handcart chosen. Only avoidable weights multiply relevant rank factor 1−.05×rank (max30% reduction), approach .75/1/1.25, relevant condition 1+.004×condition. External/dark unaffected. Combined ordinary cap80%, reduce avoidable first; incompatible/cooldown/suppressed mass goes to none, never redistribute. Normalize and document exact deterministic roll intervals/boundary handling. Approved probability fixture avoidable14.85%, external20%, dark5%, none60.15% (illustrative base split20/20, not actual fixed catalogue split).

Trigger at exactly10 productive seconds; if D≤10s trigger D/2; before completion, pause with breaks, offline stops at selected trigger. No reroll or extra novice incident after resolution. Cooldowns character-wide based on trigger, not engagement: same ordinary after2 subsequent completed jobs, any dark after5, same repeatable dark after30; exclude triggering job and Failed/Abandoned subsequent settlements. Preserve exact completed-job definition from Framework; test boundaries. Do not reveal classification or selection before trigger.

Use exact approved action metadata for all30 ordinary choices:
- Default Safe45s,2 resource,100%; Skilled25s,5 resource,75% base; Risky5s,10 resource,50% base. Relevant STA/COM and explicit authored overrides. No separate minigame.
- Add +5 percentage points per relevant rank, plus 3×max(0,applicable attribute−5) pp; at most one authored attribute, None no effect. No attribute below5 penalty. All basic choices rank-independent. Guaranteed choices 100%, all ordinary Skilled/Risky cap100%, five hazardous Risky cap95%, clamp after modifiers; stricter authored minimum failure risk if applicable.
- Focus = clamp(100−.30(100−Composure)−.20Fatigue−.30Stress−.10(100−Stamina),0,100). Applicable penalty .5×(100−Focus) pp for Focus≥20; 60−Focus below20. Every Skilled action uses Focus; only Risky Continue repair under pressure uses Focus; other nine Risky and guaranteed actions unaffected. No separate duration/cost/incident generation or duplicate condition modifier. Recalculate authoritative action chance on commitment; no retroactive change to committed action.
- Resolve original success/failure, authored guaranteed correction, retained elapsed/resource costs and residual severity/loss exactly as catalogue. Mandatory corrective actions always zero additional XP. No injury, extra random incident or chance chain. No automatic loss from simply encountering an incident.
- Exact approved incident descriptions and all outcome/context guards. Records apparent discrepancy must be unconfirmed where risky success is possible. Do not change a known false record into a true one by chance or add another random roll.

Every actual incident trigger creates one persistent in-game notification with link to active job; visible alert and permitted background browser notification, existing sound settings. Offline notification available on return, no duplicate on reconnect/refresh, dismissal does not resolve, resolved marked; browser permission/unsupported/closed-browser limits respected. No fabricated push service.

Strange Markings shared repeatable dark incident: three approved descriptions/context; Examine15s/2COM/guaranteed or Ignore0/0. No XP, item, reward, quest unlock, permanent narrative flag or explanation. Hidden Letter deferred, not playable.

#### J6 — Settlement, XP and specializations (SET-01–04, XP-01–07, SPEC-01–03, GEN-07, QA-01)

Fix advertised wage at generation: novice S25/M30/L35 × demand Standard1/Urgent1.15/Careful1.10, round half up (25/29/28; 30/35/33; 35/40/39). Skill/efficiency never lowers agreed wage. Evaluate explicit primary/bonus objectives and actual authored residual consequences, no hidden aggregate score. Excellent primary+bonus110%, Satisfactory primary100%, Poor minor violation cap80%, Failed major/incomplete essential work pays contract×.50×usable fraction, Abandoned0. Final coins round half up. Missing bonus alone not Poor; pre-existing defect not worker violation; corrected damage no residual penalty. Usable = clamp(productive fraction−sum irreversible deductions,0,1); 10/30/100 percentage-point deductions per approved incident table, persist across further work, once per consequence. Deadline-only failure no loss of usable fraction. XP independent of usable work.

Use base unmodified duration B: Standard bonus≤B; Urgent deadline≤1.25B, bonus≤.80B; after deadline but ≤1.25×deadline cap Poor; beyond force Failed, never improve independently worse outcome, no automatic termination. Careful no hard deadline, family objective pairs exactly approved. Settlement atomic with earned XP, rank, wage, task/Journal and offer replacement, exactly once. Example 39-coin failed contract with .7 usable pays14; base workload practice600 before multipliers. Test all outcomes, exact threshold boundaries and abandoned partial work.

Major Skill XP: eight canonical Major Skills, levels0–100, common accepted 101-entry integer threshold table, cumulative max9,000,000, auto-level and carry excess. Do not calculate runtime thresholds using interpolation. 100 XP per unmodified base productive minute; workload XP = base minutes×100×completed fraction×difficulty multiplier×relative learning. Recommended difficulty bands 0–14×1,15–29×1.25,30–49×1.5,50–64×2,65–79×2.5,80–89×3,90–100×3.5. Relative difference d=raw−recommended; d≤−5 150%, −3 130%, −1 110%,0 100%,+5 75%,+10 50%,d≥+20 25%; linear interpolation. Permanent floor for genuine eligible practice only. No time farming, daily cap, repetition penalty, decay, separate spec XP or Major breakthrough gate. Failed/abandoned retain earned practice. Travel, breaks, idle and nonpractice zero. Sample workload at Start Work; incident at action commitment. At cap no additional XP accumulation.

Initial novice minimum0; workload recommended5; Safe practical recommended0, Skilled/Risky practical5. All difficulty multiplier1. Exact ten-row action XP table (0/25/50); successful original practical action×1, failed×.75; nonpractical, pre-execution abort, mandatory correction and Strange Markings0. Direct repack25 vs failed patch37.5 plus correction0; failed force18.75 plus correction0 (base values before learning). All initial XP100% primary Major only; future authored multi-skill actual practice divides budget (75/25 or50/50 defaults), each skill's modifiers separately, not duplicated. Fractional XP authoritative; whole display. Example medium coal 600/400/300/200/100/100/100 XP at levels0/5/10/15/25/50/100 before cap. Starting0 with600 earns level2 and63 excess; no mid-activity retroactive change.

Migration: actual saved raw grant → threshold XP, absent/zero→0, stored1→200, stored3→1000; remove cosmetic displayed baseline1 and route+1 offset once authoritative ledger active. Preserve existing one-time +3 origin and +1 different Major at branch commitment, no ordinary tutorial XP or extra rank from route. All six origin Major and Rank I maps: Millhand Craftsmanship/Smithing; Bellrunner Industry/Hauling; Squatter Fieldcraft/Foraging; Stitcher Medicine/First Aid; Scrapper Mechanics/Industrial Machinery; Inkbound Scholarship/Investigation. Approved origin rank I grants independent of old UI previews. Audit current save data, transactional creation/branch grant/rewind, invalid/unknown grants, idempotent migration and deletion; no double owners or production migration. Keep old serialized tutorial keys (e.g. trauma) compatible unless explicit safe migration; change visible specialization label. Retire Scatterguns, Tracking, Disease, Negotiation; retain Navigation. No automatic deletion of related items/activities; enumerate actual old item gates and obtain approval for any required changed access checks, no blanket numeric-to-rank conversion.

Use exact 28-branch tree in current Skills document. Ranks I0,II15,III30,IV50,V65,VI80. Initial introductory qualifications: Coal→Hauling I, Pump→Pressure Systems I, Records→Contracts I only Satisfactory/Excellent, no duplicate rank. II/III/V/VI require previous rank and Major threshold before qualifying relevant authored activity, successful outcome, no repetition counter/extra quest or circular gate. Reaching level alone never grants rank. IV only dedicated interdisciplinary Breakthrough, previousIII and Major50, 2–3 supporting specs normally II/III, no mandatory IV+, 3–5 linked practical objectives, Pall where appropriate; individual content not part of launch. No unavailable qualification or invented breakthrough quests.

#### J7 — Three reference job families, content integration, full E2E (REF-01–05, QA-01 and all applicable previous IDs)

Use only these families and exact data in the source:
| Family | Primary Major/spec | Worksite/employer | S/M/L base workload and cost | Equipment duration/cost |
| --- | --- | --- | --- | --- |
| Coal Unloading | Industry/Hauling | Depot/Depot Foreman | 180s/15,240s/20,360s/30 STA | Manual1/1; wheelbarrow.85/.75; handcart.75/.60 |
| Steam Pump Maintenance | Mechanics/Pressure Systems | Mechanical Yard/Maintenance Foreman | 240s/10,360s/15,480s/20 STA | Basic1/1; toolkit.80/.75 |
| Checking Delivery Records | Commerce/Contracts | Depot/Delivery Clerk | 180s/15,300s/25,420s/35 COM | Basic1/1; complete ledger.80/.80 |

Approaches Careful duration1.25/cost.80/risk.75; Standard1/1/1; Rushed.80/1.25/1.25. Equipment employer-provided, job-local, no personal inventory or durability system. Circumstances and compatible equipment/notice guards from approved family/content documents. No invented combination or runtime text. Careful Coal primary deliver without significant loss/bonus zero additional loss; Pump restore functionality without additional damage/bonus all existing defects resolved; Records verify without major errors/bonus all existing discrepancies resolved. Preserve primary/bonus distinction and residual severity rules; no simulation of individual sacks, pump components, papers, or new task minigames.

Run approved deterministic full lifecycle fixtures (zero Major efficiency, no condition duration penalty, immediate choices, no break, all other objectives met; scripted forced outcomes in tests only):
- Medium standard Coal, handcart/standard: workload180s/12STA, Torn sack Safe repack45s/2STA →225s/14 gross, Excellent33.
- Medium urgent Pump, toolkit/rushed: workload230.4s/14.0625STA, Stubborn valve Risky forced failure5s/10 then guaranteed correction45s/2 →280.4s/26.0625 gross, Excellent39; urgent bonus288s.
- Large careful Records, ledger/careful: workload420s/22.4COM, Strange Markings Examine15s/2COM →435s/24.4 gross, Excellent43.
Include XP and rank fixtures with explicit starting levels/ranks and sampling, exact10s incident timing included within productive time (not added), notification, acceptance/travel/prep/Start Work, all settlement side effects, replacement and persistence. No runtime forced outcomes or testing-only job content exposed to player.

Verify exact 9 locked notices, 27 player lines, 24 base employer lines plus contextual variants, 10 ordinary descriptions/30 action rows, 3 dark descriptions, all numerical tables, all 101 XP thresholds, all six origin assignments, 28 branches, and all approved examples. Tests must cover every allowed and rejected action/context, success/failure/correction/loss, no incident, cooldown, deadline and reconnect, desktop/mobile.

### 4. Mandatory traceability and evidence

The acceptance matrix contains 53 parent requirements and 204 named acceptance groups, not a complete set of individual runtime test functions. No runtime tests are certified by the design chat. Expand each group against every applicable approved source clause, data row, exception and example. Include J1 T01–T15/A1–A4 in full. Add missing sub-IDs rather than dropping source rules. Mark stale illustrative examples superseded explicitly; never implement obsolete values. If the matrix and latest explicit source conflict, flag the conflict and apply the approved source; correct the trace entry with evidence. Do not claim exhaustive coverage until audited.

For each milestone submit a trace table: requirement/subtest ID | exact source clause/blob | implementation path and symbol | test path and name | fixture/expected value | command and actual result | commit/PR/CI evidence | status. Keep NOT RUN, PASS, FAIL, BLOCKED, DEFERRED distinct. Pure tests verify exact arithmetic and boundaries; real PostgreSQL integration verifies transactional locks, ownership, revisions, idempotency, restart, persistence, rollback and migrations; real browser desktop/mobile tests verify actual interactions/notifications, not just source text. Preserve existing tutorial, clinic, combat, inventory, travel, map, Home, rent, notification, Journal, UI, type/build and lifecycle regressions. Report unrelated existing failures separately with reproducible evidence. Never mark tests passed without execution, change assertions merely to green CI, or describe an unverified migration as safe.

Technical decisions still requiring explicit review in their stage: exact rational/fixed-point time/resource/XP representations and rounding/remainders; generator history and tie/deficit persistence; exact random interval and cooldown counter boundaries; shared progression read dependency timing; real legacy data and item-gate audit; compatible authored combination validation; baseline PR/CI verification. These are not a request for more general balancing. If no supported contract/content exists, keep it unavailable.

### 5. Approval and delivery gates

For each increment: (1) preflight and exact limited scope, (2) owner approval, (3) implementation on an appropriate separate development branch, (4) tests plus actual evidence and diff, (5) owner review and explicit merge authorization, (6) update traceability/remaining blockers, then obtain next-scope approval. Do not combine all seven milestones into one implementation PR. Never write runtime code on docs/skill-progression-v0-1 or modify main directly. Do not merge, deploy, migrate production or proceed to the next stage on the basis of architectural approval alone. Preserve design history. No unapproved changes to live saves, balance, user-visible text, art, or future systems.

Deferred: higher-level jobs/wages, exact II/III/V/VI qualifying content, individual Rank IV Breakthroughs, Hidden Letter interconnected narrative, combat/expedition-specific XP, food/hunger/thirst/injuries, crafting gate redesign, player-owned industry. Keep relevant guardrails; do not ship placeholder gameplay pretending these systems exist.

**Begin now with read-only preflight and a scoped proposal for the first unfinished milestone. Do not implement J2–J7 yet, or assume J1.1 still needs rebuilding. The first response must reconcile the actual current repository with the approved design and request approval for the next bounded increment.**

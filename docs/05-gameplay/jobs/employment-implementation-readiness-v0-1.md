# Employment implementation readiness — design audit and traceability register v0.1

**Status: draft review, 2026-12-05.** Core employment and associated progression decisions approved. This register indexes the approved design; it is not a runtime implementation, completed verification report, or authorization to merge/deploy. Each requirement must be expanded into precise implementation tasks and tests in its staged handoff. No test below is represented as having been run. Later owner approvals supersede conflicting earlier proposals, not unrelated rules.

## Source baseline

- [Universal Job Framework](universal-job-framework-v0-1.md), including final profession classification and all dated additions through 2026-12-05.
- [Skills and Progression](../../01-player/skills-progression.md), including the revised 28-specialization tree, XP rules, ordinary qualification and single Rank IV Breakthrough.
- [Character Condition and Recovery](../../01-player/character-condition-and-recovery.md) and [J1 technical plan](../../../platform/docs/character-condition.md).
- [Coal Unloading](coal-unloading-v0-1.md), [Steam Pump Maintenance](steam-pump-maintenance-v0-1.md), [Checking Delivery Records](checking-delivery-records-v0-1.md), [Jobs and Time](jobs-and-time.md), [Job System Design](job-system-design-v0-1.md), and [Dialogue Style](../interactions/dialogue-style-guide.md).
- Preserve scripted onboarding and existing runtime contracts. Inspect actual implementation and latest main/PR heads before issuing a development prompt. Do not treat approval as a test pass.

## Initial requirements traceability register

All entries below are unverified against runtime. IDs are proposed tracking identifiers, not new gameplay rules. The detailed source sections remain normative; this register must not replace their formulas, examples, exceptions or content tables.

| ID | Milestone | Requirement / source section | Required verification |
| --- | --- | --- | --- |
| CON-01 | J1 | Four independent bounded fractional conditions, actual tutorial handoff, preserve existing state in migration | Migration fixtures, bounds, existing save parity, origin handoff |
| CON-02 | J1 | Passive recovery 30/30/50/50 min; Bed Rest 7/7/15/15 min; concurrent independent recovery, no stacking | Exact rate and clamp tests; offline parity |
| CON-03 | J1 | Exertion-specific recovery suspension; city travel passive all, no reserve consumption | Physical, mental, mixed, idle, travel, breaks |
| CON-04 | J1 | Bed Rest stoppable at Home, auto-end at full recovery, no-op at full, legacy rest honored | Stop/resume/reconnect, completion and migration |
| CON-05 | J1 | Continuous overexertion +0/+2/+5 per minute above20/low/depleted; immediate +0/.25/.50 per point; no double charge, no idle harm, zero reserve not universal lock | Exact band crossing, split costs, depletion, replay, zero reserve |
| CON-06 | J1/J2 | Fatigue/Stress relevant duration and avoidable risk +0.4% per point, max +40%, no cost increase | Condition 0/20/25/50/100, no irrelevant or duplicate penalty |
| ACT-01 | J2 | One authoritative activity clock; productive work, waiting, resolution, break, terminal states | State transitions, concurrent commands, offline reconciliation |
| ACT-02 | J2 | Workload snapshot at Start Work; multiplicative equipment/approach/Major/condition duration; multiplicative equipment/approach/Major cost | Three approved worked fixtures; fractional accounting, bounds |
| ACT-03 | J2 | Gradual base cost by productive progress; immediate incident cost on commitment; no refunds or double exertion | Pause, depletion, partial work, duplicate requests |
| ACT-04 | J2 | Unlimited breaks, passive recovery, no travel during break, explicit resume; deadline keeps running | Break/reconnect/resume, deadline crossing, movement blocked |
| ACT-05 | J2 | Incident actions block base workload; committed action resolves before abandonment; no automatic resume after unresolved decision | Abandon during resolution, reconnect and repeated command |
| GEN-01 | J3 | Shared data-driven job definitions vs fixed generated contracts; compatible authored circumstances and description; no runtime-generated prose | Schema/validation fixtures, reject incompatible or missing content |
| GEN-02 | J3 | Six personal board slots, preferred 2/2/2 established/developing/exploratory; raw-level classification (>=15 within 10 of highest; trained otherwise; zero) | New and experienced character examples, exact threshold boundaries |
| GEN-03 | J3 | Maximum two per Major; four–six distinct primary combinations where content permits; least-recent representation; fallback | Scarce content, all-zero, all-trained, all-established, deterministic tie cases |
| GEN-04 | J3 | Initial one offer each for three reference families, three non-playable slots; other future families not playable | No fake rewards, no invalid acceptance |
| GEN-05 | J3 | Eligibility by raw skill, rank, attribute and equipment where authored; entry-level no rank requirement; distinguish minimum vs recommended | Ineligible attempts rejected server-side; rank0 entry |
| GEN-06 | J3/J4 | Persistent board and direct offers; no reroll refresh/decline/revisit; direct one per employer, independent board | Reconnect, decline, revisit, direct vs board |
| GEN-07 | J3/J6 | Reserved original slot; restore exact pre-start cancellation; replace after success/failure/abandon, atomic and idempotent | Race acceptance, cancellation identity, repeated settlement |
| UI-01 | J3/J4 | Board displays approved notice, difficulty, requirements, wage, estimated duration, general risk, workplace/travel; no aggregate success or hidden incident | Desktop/mobile, data parity, navigation, no spoilers |
| LIFE-01 | J4 | One accepted job across channels; acceptance not timed work; prep/travel/rest allowed; free pre-start cancellation; notification, first-person Journal, Character task | Competing acceptance, cancellation, no pre-start cost/deadline |
| LIFE-02 | J4 | Arrive, speak, inspect, equipment/approach as relevant, review, explicit start; skip irrelevant steps | Wrong workplace/start blocked, no automatic work, stable contract |
| LIFE-03 | J4 | Approved task status and outcome display; 27 handcrafted player dialogue variants, contextual selection/no consecutive repeat, stable current text | Each status, direct excludes board notice, reload same text |
| INC-01 | J5 | At most one incident novice; select once at start; mandatory trigger within first 120s productive work and before completion, breaks pause | Short work, offline cutoff, no reroll, no late prompt |
| INC-02 | J5 | 55/40/5 initial mass; avoidable only rank ×(1−.05r), approach .75/1/1.25, relevant condition ×(1+.004c); ordinary cap 80%, avoidable reduced first; blocked mass uneventful | Approved 14.85/20/5/60.15 example; exact sum and caps |
| INC-03 | J5/J7 | Coal/pump three ordinary each 40%/3; records four each 10%; authored classification, compatibility incl handcart; Strange Markings 5% | All ten ordinary definitions, incompatible/cooldown mass, no redistribution |
| INC-04 | J5 | Character-wide ordinary 2 completed jobs, dark global 5, same repeatable dark 30; count completed jobs after trigger, exclude failures/abandon; triggering starts cooldown | Boundary counts, cross-family dark identity, ignored incidents |
| INC-05 | J5 | Safe 45s/2/100%; Skilled 25s/5/75%; Risky 5s/10/50%; authored overrides | Profile fixtures, correct physical/mental pool, costs retained |
| INC-06 | J5 | Additive action chance: +5pp/rank; +3pp/relevant attribute point above5; relevant Focus −.3pp/missing point; ordinary clamp0–100, hazard0–95 or stricter, guaranteed100 | Approved 75% example, low/high cap, relevant vs irrelevant, server revalidation |
| INC-07 | J5 | Derived Focus 100−.30(100−COM)−.20F−.30Stress−.10(100−STA), clamped; only relevant precision actions; no double count | Focus72 fixture, guaranteed unaffected, no duration/cost/generation effect |
| INC-08 | J5 | Authored failure consequences, guaranteed correction where possible, no new random incident or chance chain, retained expenditure | Every failure/fallback, major/minor consequence, no injury in initial batch |
| INC-09 | J5 | Trigger notification once for every ordinary/dark incident; in-game link, permitted background browser notification, persistent offline, resolve state, dismissal not resolution, respect audio, no dark label | Tab, permissions denied, reload/offline, dismissal, dedup |
| SET-01 | J6 | Base wages 25/30/35, demand ×1/1.15/1.10, round half-up at generation | Nine wage combinations, fixed accepted wage |
| SET-02 | J6 | Excellent110%, Satisfactory100%, Poor80%, Failed wage×.5×usable fraction, Abandoned0; final half-up | Rounding 35×1.1→39; 30×.25→8; zero unusable, no duplicate coin |
| SET-03 | J6 | Actual objective-based rating; no aggregate score; pre-existing fault not violation; missing bonus alone not poor | All five outcomes, corrected failure vs irreversible violation |
| SET-04 | J6 | Standard bonus 100% base duration; Urgent deadline125%, bonus80%; overtime <=125% of deadline caps Poor, greater forces Failed; elapsed world time, no automatic termination | Inclusive boundaries, breaks, severe violations, continued work |
| XP-01 | J6 | Eight Major Skills, common 0–100 table, approved anchors and strictly increasing marginal XP; cap9m | All 101 thresholds and anchors, exact level boundaries, no overflow |
| XP-02 | J6 | 100 XP/base equivalent minute×productive fraction×difficulty multiplier×relative effectiveness | Approved workload examples; speed, partial failure/abandon, no idle XP |
| XP-03 | J6 | Recommended-level multipliers 1/1.25/1.5/2/2.5/3/3.5; relative curve anchors and linear interpolation; start sample | All band endpoints; no bonus from player level alone |
| XP-04 | J6 | Incident practical XP 25/50/25 or zero; failed .75, success/correction1, abort0; skill-specific difficulty | Handcart example, non-practical request, fallback, no risk-only XP |
| XP-05 | J6 | Multi-skill allocation 100%,75/25,50/50 or authored actual practice budget; independent multipliers | No duplicated base XP; independent levels, fractions |
| XP-06 | J6 | Automatic Major level advancement, fraction preservation, overflow carries up to100, no daily cap/inactivity/repetition penalty | Exact threshold, cap, partial work, no duplicate XP |
| XP-07 | J6 | Tutorial +3 origin and +1 second route explicit grants, zero ordinary XP during tutorial; reconcile existing positive grants and untrained display | All origin/route fixtures, migration, retry and reconnect |
| SPEC-01 | J6 | 28 canonical branches; retire Scatterguns/Tracking/Disease/Negotiation; Navigation retained; Trauma renamed First Aid | Catalogue, UI, identifiers, old reference audit, no invented conversion |
| SPEC-02 | J6 | Rank I qualifying introductory job or approved origin grant; only Satisfactory/Excellent; entry work no rank | Three jobs, all outcomes, once only, preview not persisted rank |
| SPEC-03 | J6/future | II/III/V/VI level15/30/65/80 and previous rank before relevant qualifying activity; no separate XP/repetition | Threshold, prior rank, missing content, no qualification on unrelated activity |
| SPEC-04 | Future content | Single interdisciplinary Rank IV at Major50/priorIII, 2–3 supporting II/III, no mandatory IV dependencies; 3–5 objectives; Pall where relevant | Dependency graph, practical objectives, no circular gate, no unavailable quest |
| REF-01 | J7 | Three family workload tables, exact equipment/approach multipliers, skill/resource associations | All workloads, equipment compatibility, no job-local equipment ownership |
| REF-02 | J7 | Three approved notice variants each, routine employer dialogue, approved careful primary and bonus objectives | Compatible text and objective conditions, no hidden fault disclosure |
| REF-03 | J7 | Ten approved ordinary incidents and action/failure tables; no injury, no extra authored catalogue entries without review | Every action, success/failure/correction, eligibility and consequences |
| REF-04 | J7 | Strange Markings shared repeatable dark placeholder, three contexts, examine15s/2COM or ignore0, no extra reward/quest/unique discovery | All three contexts, no unintended XP/reward or narrative flag |
| REF-05 | J7 | Three approved end-to-end fixtures, gross cost not net reserve change | Coal225s/14/33; pump280.4s/26.0625/39; records435s/24.4/43 |
| NAR-01 | Deferred | Hidden Letter separate major narrative arc; meaningful discovery exclusion; ignore/hand over repeat after cooldown; keep/read persist access | No unavailable story entry; future branching/rank-gate specification |
| QA-01 | All | Idempotent server-authoritative transactions; ownership/location/activity restrictions; exact tests and regression evidence per milestone | Real DB concurrency, restart, duplicate key, stale revision, offline, tutorial and UI regressions |

## Reconciliation and unresolved register

These are blockers for the affected implementation stages, not reasons to redesign the whole system. Resolve in the relevant staged spec before authorizing code.

| ID | Issue | Required closure |
| --- | --- | --- |
| R-01 | Historical headings and pending statements in both core documents and older family docs | Normalize active rules vs superseded history; no contradictory instructions in prompts |
| R-02 | Old 3000h/18m XP targets; unsmoothed representative later thresholds | Generate and verify actual 101 integer thresholds preserving approved anchors, strict marginal growth; do not use illustrations as locked values |
| R-03 | Existing raw-level grants, display-only level1, rank previews and old raw numeric specialization item gates | Explicit migration mapping from saved Major grants to XP; approved origin ranks only; resolve item gates individually, no invented numerical-to-rank conversion |
| R-04 | Removed specializations and Trauma rename | Audit existing combat, onboarding, equipment, item, trade and UI references; retain Navigation; decide actual replacement associations where required |
| R-05 | Job definition difficulty labels vs rank labels, recommended/minimum novice levels and action-specific practice metadata | Author exact requirements/recommended levels and relevant skill, specialization, attribute, precision/hazard flags per action; no skill grants from unavailable activities |
| R-06 | Failed payment uses usable work, not raw progress | Define per-family usable fraction, including irreversible damage/errors, partially useful work and deadline-only failure |
| R-07 | Careful objectives versus minor violations; all existing defects/discrepancies bonus | Specify actual authored objective predicates, retained/corrected violation flags and family outcome mapping |
| R-08 | Generator ties, category deficits and repeated current offers | Define deterministic candidate selection, history, fallback and eligibility changes without rerolls; reconcile six slots with initial three playable placeholders |
| R-09 | Contract circumstances and equipment availability | Enumerate compatible combinations and matching approved notices; no invented unapproved combinations |
| R-10 | Exact time/resource/XP representation and action exertion accounting | Adopt J1 fixed-point contract where applicable; specify integer time and rounding, no precision drift; settle any mixed physical/mental condition composition if needed |
| R-11 | Below-baseline and multiple-attribute action checks | Decide or constrain initial authored content so unapproved composition is not inferred |
| R-12 | Incident schedule, cooldown indexing and capped mass | Define deterministic timing and exact roll intervals; verify completed-job counter boundary and suppressed mass; no random redraw |
| R-13 | Full dialogue and action-specific outcomes | Author missing employer/incident dialogue, practice allocations, fallback predicates and compatible descriptions; do not promise unfinished content |
| R-14 | Future branches and systems | Individual Rank IV challenges, higher-rank qualifying activities, Hidden Letter, higher-level jobs/wages, food, expedition and combat-specific XP remain separate |
| R-15 | Runtime readiness | Re-read latest main, current Job Board and J1 PRs/tests. No assumptions of completion; resolve regression blockers and obtain approval per stage |

## Readiness delta — 2026-12-07

The following later owner approvals supersede stale entries in the initial register above. This is a design-status update, not runtime verification.

- R-02 / XP-01: accepted [101-entry XP table](../../01-player/major-skill-xp-thresholds-v0-1.md), all eleven anchors and 99 strict marginal increases verified arithmetically. Runtime boundary/migration tests pending.
- R-05 / XP-03/04/05/06: novice minimum 0; workload recommendation 5, practical Safe 0, Skilled/Risky 5; all use difficulty multiplier 1. Permanent learning floor 25% at relative +20 or higher replaces old zero at +30. Initial ten incident action practice amounts approved; 100% primary Major attribution. Mandatory corrections award zero XP even when the same direct Safe choice would grant XP. Original practical success 100%, failure 75%. Start Work and action commitment sampling approved.
- R-06 / SET-02/03: usable fraction = clamp(productive fraction − irreversible deductions, 0, 1); minor 10pp, major 30pp, unusable 100pp; approved per-incident table. Deadline-only failure preserves usable work. Corrections without residual damage do not deduct. Tests pending.
- R-08 / GEN-02/03/05/06/07: classification, eligibility, 2–2–2 preference, cap, diversity, least-recent representation, closest recommended level and persisted random ties approved. Direct bypasses board distribution criteria. Initial placeholders preserved. Exact candidate-history persistence and deficit implementation remain technical details.
- R-11 / INC-06: at most one applicable attribute per initial novice action; bonus 3 × max(0, attribute−5) pp; associations approved. All basic actions rank-independent. All Skilled ordinary cap100; five specified hazardous Risky cap95, others cap100; no new injuries.
- INC-06/07: replace linear 0.3pp Focus penalty with piecewise 0.5×(100−F) for F≥20, 60−F below20. Derived Focus unchanged. Ensure exact per-action applicability flags from the approved design discussion are captured in the final authored catalogue; do not silently apply Focus to every action.
- R-12 / INC-01: replace variable 120s window with fixed ten productive seconds, or half adjusted duration if D≤10s. Persist selection and threshold at Start Work; offline crossing stops at selected incident. Probability interval and cooldown boundary tests still required.
- Remaining launch closure: R-01 source precedence/reconciliation; R-03/04 real save and specialization-reference audit; R-07/09/13 compatible authored circumstances, objective predicates, precise action flags and coherent employer/incident text; R-10/R-12 technical precision, scheduling and roll/counter boundaries; R-15 latest runtime and PR verification. Expand all requirements into exhaustive staged tests. R-14 remains deliberately deferred.

No further general novice numerical balancing is proposed before playtesting; any newly discovered material ambiguity must be identified explicitly rather than resolved by inventing mechanics. A master handoff may contain the whole approved architecture but must retain milestone implementation and verification gates. This delta does not authorize a runtime change, PR merge, deployment or new playable content.

## Handoff protocol

1. Inspect current code and tests, confirm baseline commit and dependencies.
2. Consolidate the relevant approved rules and explicit exclusions into the milestone prompt, with formulas, data tables, examples, edge cases and source references.
3. Map each requirement ID and subrule to implementation files/tasks and named acceptance tests; identify dependencies and any unresolved blockers before authorizing that stage.
4. Require actual test output and commit/PR evidence, including real PostgreSQL integration, browser behavior, concurrency, retries, offline progression and existing tutorial regression as applicable.
5. Update the register with evidence and remaining gaps. Do not mark a requirement complete without verification; do not merge, deploy or proceed to the next stage without the agreed review gate.

This is the initial traceability register, not the final exhaustive subrule/test matrix. The next consolidation must expand it against every canonical rule and reconcile legacy documents; no runtime changes are made here.

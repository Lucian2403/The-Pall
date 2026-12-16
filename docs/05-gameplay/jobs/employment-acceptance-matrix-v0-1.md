# Employment implementation requirements and acceptance matrix v0.1

**2026-12-08 — design handoff checklist.** 53 parent requirements, 204 named acceptance groups. Not runtime results or permission to implement, merge or deploy. Each acceptance group must be expanded to concrete test cases and mapped to actual code paths in the development chat after inspection. Read the full authoritative source clauses, including exact data tables, strings and worked examples; the matrix is not a replacement for them. All groups start NOT RUN; arithmetic validation of the XP table is separate.

## Source and dependency register

- C: [Condition and Recovery](../../01-player/character-condition-and-recovery.md) + [J1 technical specification](../../../platform/docs/character-condition.md) (T01–T15, A1–A4 remain mandatory).
- F: [Universal Job Framework](universal-job-framework-v0-1.md), later dated approvals supersede old text.
- S: [Skills and Progression](../../01-player/skills-progression.md) + [101 XP thresholds](../../01-player/major-skill-xp-thresholds-v0-1.md) + [migration audit](../../01-player/progression-migration-audit-v0-1.md).
- I: [Initial Incident Catalogue](initial-incident-catalogue-v0-1.md), exact action tables and Focus flags.
- R: [Approved reference content batch](reference-job-content-review-v0-1.md) + [Coal](coal-unloading-v0-1.md), [Pump](steam-pump-maintenance-v0-1.md), [Records](checking-delivery-records-v0-1.md), [Jobs and Time](jobs-and-time.md), [Spoken Dialogue Standard](../interactions/dialogue-style-guide.md). Older conflicting numeric values/actions are historical only.
- [Parent register](employment-implementation-readiness-v0-1.md) provides design status and blocker tracking.

J1 prerequisite for J2; J2 for J3/J4/J5; J3 and J4 for real offer lifecycle, J5 requires J2 and J4; J6 integrates settlement/progression with J2–J5. J3/J5 require a shared read-only raw-skill/rank contract ahead of full J6 settlement (technical sequencing, not a new progression owner). J7 integrates all stages. Keep runtime changes gated per owner approval. Deferred requirements are guardrails, not instructions to implement future content.

## Acceptance groups

| Test ID | Milestone | Source | Required test / verification | Status |
| --- | --- | --- | --- | --- |
| CON-01.01 | J1 | C | Persist actual Stage VIII handoff, no 90/80 reset when values exist | NOT RUN |
| CON-01.02 | J1 | C | Initialize legacy missing state only per J1 migration | NOT RUN |
| CON-01.03 | J1 | C | Clamp all four to 0–100 and preserve fractions | NOT RUN |
| CON-01.04 | J1 | C | Single row per character; ownership and cascade deletion | NOT RUN |
| CON-02.01 | J1 | C | STA/COM passive full from 0 in 1800s; F/Stress from 100 in 3000s | NOT RUN |
| CON-02.02 | J1 | C | STA/COM bed full in 420s; F/Stress in 900s | NOT RUN |
| CON-02.03 | J1 | C | Recover all independently; one at target does not prevent others | NOT RUN |
| CON-02.04 | J1 | C | Split elapsed interval equals one interval; no passive+bed stacking; clamp overshoot | NOT RUN |
| CON-03.01 | J1 | C | Idle/shopping/dialogue recover all eligible pools | NOT RUN |
| CON-03.02 | J1 | C | Ordinary city travel no cost, passive all | NOT RUN |
| CON-03.03 | J1 | C | Physical suppresses STA/F only; mental suppresses COM/Stress only; combined suppresses all | NOT RUN |
| CON-03.04 | J1 | C | Tutorial unchanged; free play combat follows separate action rules; no passive recovery in combat | NOT RUN |
| CON-04.01 | J1 | C | Home-only rest starts; stop retains earned values | NOT RUN |
| CON-04.02 | J1 | C | All four at target no-op; automatic completion at last target | NOT RUN |
| CON-04.03 | J1 | C | Offline and online equivalence; preserve existing rest commitments | NOT RUN |
| CON-04.04 | J1 | C | Reuse stop UI/confirmation and existing completion notification policy | NOT RUN |
| CON-05.01 | J1 | C | Continuous reserve >20 no accumulation; (0,20] +2/min; zero +5/min | NOT RUN |
| CON-05.02 | J1 | C | Split elapsed over both thresholds; exactly20 low; exactly0 depleted | NOT RUN |
| CON-05.03 | J1 | C | Immediate cost above20 none; within low band .25/point; beyond available .5/point | NOT RUN |
| CON-05.04 | J1 | C | Cost ending exactly20 no penalty; reserve10 cost20 adds7.5 harm | NOT RUN |
| CON-05.05 | J1 | C | Split immediate expenditure same result, no double count; idle low reserve no harm | NOT RUN |
| CON-05.06 | J1 | C | Zero reserve does not impose automatic failure/injury/lock | NOT RUN |
| CON-06.01 | J1/J2 | C | Fatigue/Stress at 0/25/50/100 gives 1/1.1/1.2/1.4 multiplier | NOT RUN |
| CON-06.02 | J1/J2 | C | Only relevant duration and avoidable risk, never direct resource cost or external/dark weight | NOT RUN |
| CON-06.03 | J1/J2 | C | No duplicate penalty in precision action; mixed workload not invented for initial families | NOT RUN |
| ACT-01.01 | J2 | C/F/S | One server-owned shared activity lifecycle; existing travel/rest mutual exclusion | NOT RUN |
| ACT-01.02 | J2 | C/F/S | Transition Working/Awaiting decision/Resolving/On break/terminal using authoritative timestamps | NOT RUN |
| ACT-01.03 | J2 | C/F/S | Offline projection and reconciliation identical across polling rates | NOT RUN |
| ACT-01.04 | J2 | C/F/S | Replayed requests and concurrent actions cannot advance twice | NOT RUN |
| ACT-02.01 | J2 | C/F/S | Start Work snapshots raw skill, equipment, approach and conditions; no retroactive changes | NOT RUN |
| ACT-02.02 | J2 | C/F/S | Efficiency at minimum =1; difference20=.94; difference100=.70; no reduction below requirement | NOT RUN |
| ACT-02.03 | J2 | C/F/S | Coal medium handcart careful Industry20 Fatigue25 →232.65s/9.024 STA | NOT RUN |
| ACT-02.04 | J2 | C/F/S | Pump large toolkit rushed Mechanics40 Fatigue50 →324.4032s/16.5 STA | NOT RUN |
| ACT-02.05 | J2 | C/F/S | Records medium ledger careful Commerce30 Stress40 →316.68s/14.56 COM | NOT RUN |
| ACT-03.01 | J2 | C/F/S | Cost proportional to actual productive fraction; 0/25/50/100% and fractional boundaries | NOT RUN |
| ACT-03.02 | J2 | C/F/S | Break, travel and blocking decision accrue no base cost/workload XP | NOT RUN |
| ACT-03.03 | J2 | C/F/S | Incident immediate cost independent of base cost and no duplicate exertion | NOT RUN |
| ACT-03.04 | J2 | C/F/S | Gross expenditure differs from net reserve change; no refunds | NOT RUN |
| ACT-04.01 | J2 | C/F/S | Unlimited break, actual passive recovery, no travel | NOT RUN |
| ACT-04.02 | J2 | C/F/S | Resume explicit; no automatic resume offline | NOT RUN |
| ACT-04.03 | J2 | C/F/S | World deadline continues across break; no pre-start deadline | NOT RUN |
| ACT-05.01 | J2 | C/F/S | Committed resolution persists until due; no base progress while resolving | NOT RUN |
| ACT-05.02 | J2 | C/F/S | Abandon while committed action pending resolves action before terminal settlement | NOT RUN |
| ACT-05.03 | J2 | C/F/S | Unresolved incident blocks completion, no default answer/auto-resolve | NOT RUN |
| ACT-05.04 | J2 | C/F/S | Resolved incident then remaining work can finish offline | NOT RUN |
| GEN-01.01 | J3 | F/R/S | Definition mandatory identity/description/difficulty/workload/duration/primary objective; optional relevant fields | NOT RUN |
| GEN-01.02 | J3 | F/R/S | Persist generated terms and compatible authored circumstances separately from definition | NOT RUN |
| GEN-01.03 | J3 | F/R/S | No client-authoritative contract or runtime AI text; no fabricated content | NOT RUN |
| GEN-01.04 | J3 | F/R/S | Only three initial named families, employer/workplace correct, no duplicate framework | NOT RUN |
| GEN-02.01 | J3 | F/R/S | Raw level0 exploratory even if highest0; positive below15 developing | NOT RUN |
| GEN-02.02 | J3 | F/R/S | Highest50: 40 established,39 developing; 15 and highest25 qualifies,14 does not | NOT RUN |
| GEN-02.03 | J3 | F/R/S | Three categories target 2/2/2; all-trained no exploratory; all-established fallback | NOT RUN |
| GEN-02.04 | J3 | F/R/S | Recalculate on generation only; no level-up reroll | NOT RUN |
| GEN-03.01 | J3 | F/R/S | Eligibility and workplace compatibility mandatory before preference; max2/Major never bypassed | NOT RUN |
| GEN-03.02 | J3 | F/R/S | Diversity target4–6 combinations when available, least-recent profession then closest recommended | NOT RUN |
| GEN-03.03 | J3 | F/R/S | Fallback when preferred category empty; preserve existing offers including reserved | NOT RUN |
| GEN-03.04 | J3 | F/R/S | Equal suitability randomly selected only once, persist choice and history | NOT RUN |
| GEN-03.05 | J3 | F/R/S | Industry42 recommended40 beats45 when both eligible; above-current eligible allowed; no artificial scaling | NOT RUN |
| GEN-03.06 | J3 | F/R/S | No eligible pool means no offer; initial placeholder exception | NOT RUN |
| GEN-04.01 | J3 | F/R/S | Exactly one playable offer per initial family and three disabled placeholders | NOT RUN |
| GEN-04.02 | J3 | F/R/S | Placeholders cannot be accepted, show fake reward, or count as playable family | NOT RUN |
| GEN-04.03 | J3 | F/R/S | No six invented families; full board constraints only when enough content | NOT RUN |
| GEN-05.01 | J3 | F/R/S | Min raw0 novice and recommended5 workload; Safe0/Skilled5/Risky5 recommendations | NOT RUN |
| GEN-05.02 | J3 | F/R/S | Minimum distinct from recommendation; normal gap≤5 unless authored exception | NOT RUN |
| GEN-05.03 | J3 | F/R/S | Rank0 novice access; all authored mandatory attributes/equipment must still be met | NOT RUN |
| GEN-05.04 | J3 | F/R/S | Reject effective-only substituted rank/skill and inaccessible content | NOT RUN |
| GEN-06.01 | J3/J4 | F/R/S | Board refresh/reconnect preserves exact contract; direct one persistent offer per employer per character | NOT RUN |
| GEN-06.02 | J3/J4 | F/R/S | Decline or leave/revisit same direct offer; direct not board slot | NOT RUN |
| GEN-06.03 | J3/J4 | F/R/S | Direct uses eligibility, employer and recommended proximity only, not board criteria3–6 | NOT RUN |
| GEN-07.01 | J3/J6 | F/R/S | Accept reserves original slot, one accepted across board/direct, concurrent accept one winner | NOT RUN |
| GEN-07.02 | J3/J6 | F/R/S | Pre-start cancel restores exact id/terms; no time/cost/wage/XP | NOT RUN |
| GEN-07.03 | J3/J6 | F/R/S | Settlement replaces only relevant source slot/offer, success/Poor/Failed/Abandoned once | NOT RUN |
| GEN-07.04 | J3/J6 | F/R/S | Atomic settlement/replacement and replay after crash; no extra abandon penalty | NOT RUN |
| UI-01.01 | J3/J4 | F/R/S | Existing Concept B notice design, physical destination and shared route; sidebar when elsewhere selects map, arrival opens board | NOT RUN |
| UI-01.02 | J3/J4 | F/R/S | Desktop/mobile notice and inspect/accept accessible, no stub presented as real employment | NOT RUN |
| UI-01.03 | J3/J4 | F/R/S | Display difficulty/minimum requirements/wage/estimate/general risk/workplace/distance; no aggregate success% | NOT RUN |
| UI-01.04 | J3/J4 | F/R/S | Preparation displays adjusted costs/time/known risk; action exact chance before commitment, server revalidates | NOT RUN |
| UI-01.05 | J3/J4 | F/R/S | No hidden selected incident or dark flag disclosed | NOT RUN |
| LIFE-01.01 | J4 | F/R/S | Accept → notification, first-person Journal, Character task; no deadline/resource spend until Start Work | NOT RUN |
| LIFE-01.02 | J4 | F/R/S | Accepted can travel/rest/eat/prepare where existing systems permit, without new food system | NOT RUN |
| LIFE-01.03 | J4 | F/R/S | One accepted across sources; no second acceptance; pre-start cancellation no penalty | NOT RUN |
| LIFE-02.01 | J4 | F/R/S | Report at right workplace via NPC; inspect, choose compatible equipment/approach, review then Start Work | NOT RUN |
| LIFE-02.02 | J4 | F/R/S | Skip irrelevant interactions; no automatic start on arrival | NOT RUN |
| LIFE-02.03 | J4 | F/R/S | Server rejects wrong location/state/ineligible options, retains accepted terms | NOT RUN |
| LIFE-03.01 | J4 | F/R/S | Accepted/Preparing/Working/On break/Awaiting decision/Completed; failure and abandonment distinct | NOT RUN |
| LIFE-03.02 | J4 | F/R/S | Completed means settled, not necessarily satisfactory; Journal outcome and actual pay/XP | NOT RUN |
| LIFE-03.03 | J4 | F/R/S | All 27 approved player lines exact, filter direct 'notice' line, no consecutive same interaction variant | NOT RUN |
| LIFE-03.04 | J4 | F/R/S | Persist wording on reload; employer overrides only approved copy | NOT RUN |
| INC-01.01 | J5 | F/S/I | Select once at start, no incident continues uninterrupted | NOT RUN |
| INC-01.02 | J5 | F/S/I | D=8s trigger4; D=10s trigger5; D=11s trigger10; before completion | NOT RUN |
| INC-01.03 | J5 | F/S/I | Break at9s resumes with1s remaining; offline crossing stops at trigger; no reroll | NOT RUN |
| INC-01.04 | J5 | F/S/I | At most one mandatory incident; trigger notification once; no extra incident after resolution | NOT RUN |
| INC-02.01 | J5 | F/S/I | Base55/40/5; relative specialization factor at rank0/I/VI =1/.95/.70 | NOT RUN |
| INC-02.02 | J5 | F/S/I | Approach careful/standard/rushed factors .75/1/1.25, condition factor 1+.004c | NOT RUN |
| INC-02.03 | J5 | F/S/I | Multiply avoidable factors only; external/dark unchanged; suppressed mass returns to none | NOT RUN |
| INC-02.04 | J5 | F/S/I | Ordinary cap80 reduce avoidable first; all probabilities nonnegative and sum1 | NOT RUN |
| INC-02.05 | J5 | F/S/I | Approved example avoidable14.85 external20 dark5 none60.15; no redistribution | NOT RUN |
| INC-03.01 | J5/J7 | F/S/I | Coal/pump each exactly40/3 per ordinary; Records each10; catalogue all ten classification flags | NOT RUN |
| INC-03.02 | J5/J7 | F/S/I | Damaged handcart only if handcart selected; no resampling incompatible weight | NOT RUN |
| INC-03.03 | J5/J7 | F/S/I | Strange Markings shared5 before cooldown, no hidden letter or inactive incidents | NOT RUN |
| INC-04.01 | J5 | F/S/I | Same ordinary blocked before2 subsequent completed jobs, eligible at2 | NOT RUN |
| INC-04.02 | J5 | F/S/I | Dark global blocked before5, same repeatable blocked before30; both restrictions required | NOT RUN |
| INC-04.03 | J5 | F/S/I | Triggering job excluded; failed/abandoned subsequent jobs excluded; cross-profession counters | NOT RUN |
| INC-04.04 | J5 | F/S/I | Ignored incident counts as trigger; mere selection before trigger does not; replay no extra cooldown | NOT RUN |
| INC-05.01 | J5 | F/S/I | Safe45s/2/100, Skilled25s/5/75, Risky5s/10/50; correct STA/COM | NOT RUN |
| INC-05.02 | J5 | F/S/I | Action costs independent from equipment/approach workload modifiers, immediate at commitment | NOT RUN |
| INC-05.03 | J5 | F/S/I | Every approved correction Safe profile, retained failed action costs; Strange Markings override | NOT RUN |
| INC-06.01 | J5 | F/S/I | Rank0/I/III/VI stubborn valve fixture Safe100; Skilled75/80/90/100; Risky50/55/65/80 neutral/no penalty | NOT RUN |
| INC-06.02 | J5 | F/S/I | STR3/8 force valve untrained50/59; rankIII STR8=74; unrelated attrs no bonus | NOT RUN |
| INC-06.03 | J5 | F/S/I | Each action at most one attribute; below5 no penalty; no universal attribute duration/cost | NOT RUN |
| INC-06.04 | J5 | F/S/I | Clamp after bonuses, ordinary0–100 and five hazardous Risky0–95; guaranteed100 | NOT RUN |
| INC-06.05 | J5 | F/S/I | Action commitment samples current authoritative rank/attribute/condition; stale displayed chance revalidated | NOT RUN |
| INC-07.01 | J5 | F/S/I | STA80 COM50 F25 Stress20 yields Focus72 | NOT RUN |
| INC-07.02 | J5 | F/S/I | Focus 100/80/50/20/0 penalty0/10/25/40/60; continuous at20, clamp0–100 | NOT RUN |
| INC-07.03 | J5 | F/S/I | Regulator base75 rankII INT8 gives94/84/69/54/34 across same Focus anchors | NOT RUN |
| INC-07.04 | J5 | F/S/I | All ten Skilled yes; only pressure Risky yes; all other Risky, Safe, corrections no | NOT RUN |
| INC-07.05 | J5 | F/S/I | No additional duration/cost/incident probability modifier; no duplicate condition penalty | NOT RUN |
| INC-08.01 | J5 | F/S/I | All ten original Skilled failures lead authored guaranteed corrections; no random chain | NOT RUN |
| INC-08.02 | J5 | F/S/I | Risky equipment failures correctable retain prior costs, no permanent deduction when corrected | NOT RUN |
| INC-08.03 | J5 | F/S/I | Risky residual loss matches catalogue, no injury; corrected outcomes not automatically penalized | NOT RUN |
| INC-08.04 | J5 | F/S/I | Reject correction before failure, duplicate resolution, abandonment before committed action resolves | NOT RUN |
| INC-09.01 | J5 | F/S/I | Every trigger creates one persistent in-game notification; not at secret selection | NOT RUN |
| INC-09.02 | J5 | F/S/I | Link navigates to active job; visible game alert and allowed background tab notification | NOT RUN |
| INC-09.03 | J5 | F/S/I | Permission denied/unsupported browser still in-game; offline notification persists on return | NOT RUN |
| INC-09.04 | J5 | F/S/I | Dismissal not resolution; resolved marked; audio preference; no duplicate on reconnect | NOT RUN |
| INC-09.05 | J5 | F/S/I | Do not promise push while browser closed or expose dark category | NOT RUN |
| SET-01.01 | J6 | F/R/I | Nine base×demand wages S25/29/28 M30/35/33 L35/40/39 | NOT RUN |
| SET-01.02 | J6 | F/R/I | Half-up at generation; persisted wage unchanged by skill/equipment/time | NOT RUN |
| SET-01.03 | J6 | F/R/I | Rent150 calibration only, no new economy/rent system | NOT RUN |
| SET-02.01 | J6 | F/R/I | Final rating multipliers110/100/80%; Failed wage×.5×usable; Abandoned0 | NOT RUN |
| SET-02.02 | J6 | F/R/I | Wage30 usable1/.5/0/.75 →15/8/0/11; wage39 usable.7 →14 | NOT RUN |
| SET-02.03 | J6 | F/R/I | Usable clamp(progress−sum irreversible deductions,0,1); 10/30/100pp persist | NOT RUN |
| SET-02.04 | J6 | F/R/I | Deadline-only failure not a loss; corrected loss zero; half-up final, no duplicate settlement | NOT RUN |
| SET-02.05 | J6 | F/R/I | XP independent of usable work | NOT RUN |
| SET-03.01 | J6 | F/R/I | Excellent primary+bonus, Satisfactory primary only; minor caps Poor, major/incomplete essential Failed | NOT RUN |
| SET-03.02 | J6 | F/R/I | Pre-existing defect no worker penalty; fully corrected damage no residual penalty | NOT RUN |
| SET-03.03 | J6 | F/R/I | All three careful objective pairs; no score or arbitrary failure on missing bonus | NOT RUN |
| SET-03.04 | J6 | F/R/I | Abandon first, urgent cap last, never upgrade worse outcome | NOT RUN |
| SET-04.01 | J6 | F/R/I | Standard bonus at B inclusive, no hard deadline; Careful no time deadline | NOT RUN |
| SET-04.02 | J6 | F/R/I | Urgent at .8B bonus and 1.25B primary inclusive; >deadline≤1.25×deadline Poor cap; greater Failed | NOT RUN |
| SET-04.03 | J6 | F/R/I | Medium Coal B240 → bonus192 urgent deadline300, overrun cap375 inclusive | NOT RUN |
| SET-04.04 | J6 | F/R/I | World elapsed from Start Work includes decisions/breaks; no automatic termination | NOT RUN |
| XP-01.01 | J6 | S/F | All 101 integer thresholds exact from accepted file; all11 anchors, 100 positive increments and99 strict increases | NOT RUN |
| XP-01.02 | J6 | S/F | Test each threshold below/at/above, fractional XP retained, cap9m | NOT RUN |
| XP-01.03 | J6 | S/F | No runtime interpolation or stale 18m curve; same table across8 | NOT RUN |
| XP-02.01 | J6 | S/F | Base100 XP/min × unmodified productive workload × completed fraction × difficulty × relative effectiveness | NOT RUN |
| XP-02.02 | J6 | S/F | Equal recommended 4min400, half200; equipment/approach/conditions do not increase base workload | NOT RUN |
| XP-02.03 | J6 | S/F | Failed/abandon retain actual practice; no idle/travel/break XP | NOT RUN |
| XP-03.01 | J6 | S/F | Difficulty levels0–14×1,15–29×1.25,30–49×1.5,50–64×2,65–79×2.5,80–89×3,90–100×3.5 | NOT RUN |
| XP-03.02 | J6 | S/F | Relative d≤−5 150,−3 130,−1 110,0 100,+5 75,+10 50,+20+25%; interpolate linearly | NOT RUN |
| XP-03.03 | J6 | S/F | Test each endpoint, midpoint, d+30/+100 floor; zero nonpractice | NOT RUN |
| XP-03.04 | J6 | S/F | Medium coal levels0/5/10/15/25/50/100 calculated600/400/300/200/100/100/100 before cap | NOT RUN |
| XP-03.05 | J6 | S/F | Sample workload at start and action at commitment; no retroactive recompute | NOT RUN |
| XP-04.01 | J6 | S/F | Every approved Safe/Skilled/Risky base XP assignment; success1 failure.75 | NOT RUN |
| XP-04.02 | J6 | S/F | Patch success50, failure37.5; mandatory Repack0 vs direct25; failed Force18.75 + correction0 | NOT RUN |
| XP-04.03 | J6 | S/F | Nonpractical, aborted before execution, Strange Markings zero; no duplicate action/workload accounting | NOT RUN |
| XP-05.01 | J6 | S/F | All initial practical allocations 100% primary Major only, no secondary wheel repair XP | NOT RUN |
| XP-05.02 | J6 | S/F | Future authored 75/25 and50/50 base allocation sums to original budget; independent modifiers | NOT RUN |
| XP-05.03 | J6 | S/F | No independent specialization XP pool | NOT RUN |
| XP-06.01 | J6 | S/F | Automatic level advancement; 2250+400=2650 level5 with250 surplus; 600 at0→level2,63 surplus | NOT RUN |
| XP-06.02 | J6 | S/F | Cap9m, no repetition/daily/decay penalties, no major breakthrough gate | NOT RUN |
| XP-06.03 | J6 | S/F | Exactly-once fractional XP for completed practice even Failed/Abandoned; transaction with wages/ranks/offer | NOT RUN |
| XP-07.01 | J6 | S/F | All six origin +3 grants at creation and once-only +1 different Major at branch commitment | NOT RUN |
| XP-07.02 | J6 | S/F | Stored3→1000 XP,1→200, absent/zero→0; no display offset | NOT RUN |
| XP-07.03 | J6 | S/F | Remove cosmetic 1/100 and route2 display; preserve actual grants and provenance | NOT RUN |
| XP-07.04 | J6 | S/F | No tutorial ordinary XP/coins/extra loot; scripted fight unchanged; rewind reverses correct grant without duplicate | NOT RUN |
| XP-07.05 | J6 | S/F | Audit invalid/unknown legacy grants, migration replay, concurrent writes and deletion | NOT RUN |
| SPEC-01.01 | J6 | S/F | Exact canonical eight/28 catalogue; remove four named branches, retain Navigation, First Aid rename | NOT RUN |
| SPEC-01.02 | J6 | S/F | No deleted related equipment/activity or destructive internal branch rename; compatibility for trauma key | NOT RUN |
| SPEC-01.03 | J6 | S/F | Audit actual old numeric gates; do not map numeric levels to ranks without approval | NOT RUN |
| SPEC-02.01 | J6 | S/F | Six origin rank I map exactly; no extra rank for second task | NOT RUN |
| SPEC-02.02 | J6 | S/F | Coal Hauling I, pump Pressure Systems I, records Contracts I only Satisfactory/Excellent | NOT RUN |
| SPEC-02.03 | J6 | S/F | Poor/Failed/Abandoned never qualify; no duplicate or automatic rank based on major alone | NOT RUN |
| SPEC-03.01 | J6/future | S/F | I0, II15, III30, IV50, V65, VI80; prior rank and level before start | NOT RUN |
| SPEC-03.02 | J6/future | S/F | II/III/V/VI relevant successful authored activities, no separate grind/counter or circular gates | NOT RUN |
| SPEC-03.03 | J6/future | S/F | No unavailable content qualification; no automatic advancement from Major threshold alone | NOT RUN |
| SPEC-04.01 | Future content | S/F | Only IV dedicated breakthrough; Major50 and priorIII; 2–3 relevant support ranks II/III normally | NOT RUN |
| SPEC-04.02 | Future content | S/F | 3–5 linked practical objectives; no mandatory supportIV+; field where relevant, no universal expedition | NOT RUN |
| SPEC-04.03 | Future content | S/F | Named examples not locked content; defer individual quest/retry requirements; 28 maximum | NOT RUN |
| REF-01.01 | J7 | F/I/R/S | All 9 family workloads/time/resource pairs exactly; novice wage table independent | NOT RUN |
| REF-01.02 | J7 | F/I/R/S | All 7 equipment options and duration/cost factors; all3 approach factors | NOT RUN |
| REF-01.03 | J7 | F/I/R/S | Job-local employer equipment, no inventory ownership, durability or artificial disadvantages | NOT RUN |
| REF-01.04 | J7 | F/I/R/S | Three correct workplaces/employers/Major/spec; no new minigames | NOT RUN |
| REF-02.01 | J7 | F/I/R/S | All original nine and two approved Coal notice strings and contextual guards, no hidden fault or unavailable tool | NOT RUN |
| REF-02.02 | J7 | F/I/R/S | All 24 approved employer lines, context-specific late variants and approved manual-only/wheelbarrow alternatives, correct outcome/pay claims | NOT RUN |
| REF-02.03 | J7 | F/I/R/S | All 27 player dialogue variants plus approved voice direction; no AI-generated copy | NOT RUN |
| REF-02.04 | J7 | F/I/R/S | All three careful objective pairs; optional bonus not forced extra interactions | NOT RUN |
| REF-03.01 | J7 | F/I/R/S | All ten ordinary incident rows ×3 profiles with exact labels, description, skill, attribute, Focus, hazard and XP | NOT RUN |
| REF-03.02 | J7 | F/I/R/S | All 20 Skilled/Risky success/failure outcomes plus required corrections and irreversible deductions | NOT RUN |
| REF-03.03 | J7 | F/I/R/S | Every action current eligibility and displayed chance; no invented injury or undisclosed cost | NOT RUN |
| REF-03.04 | J7 | F/I/R/S | Records apparent discrepancy not confirmed impossible success; compatible context only | NOT RUN |
| REF-04.01 | J7 | F/I/R/S | Three exact Strange Markings descriptions, shared identity; Examine15s2COM, Ignore0/0 | NOT RUN |
| REF-04.02 | J7 | F/I/R/S | No XP/quest/item/extra reward/permanent flag; no unexplained new lore; ordinary work resumes | NOT RUN |
| REF-05.01 | J7 | F/I/R/S | Coal medium Standard handcart Standard:180s/12+45s/2 =225s/14, Excellent33 | NOT RUN |
| REF-05.02 | J7 | F/I/R/S | Pump medium Urgent toolkit Rushed:230.4s/14.0625+50s/12=280.4s/26.0625, Excellent39 | NOT RUN |
| REF-05.03 | J7 | F/I/R/S | Records large Careful ledger Careful:420s/22.4+15s/2=435s/24.4, Excellent43 | NOT RUN |
| REF-05.04 | J7 | F/I/R/S | Include 10s trigger within productive work (not additional duration), explicit prep, exact XP factors, notification, settlement, replacement | NOT RUN |
| NAR-01.01 | Deferred | F | Hidden Letter not playable in initial release; no fake quest entry | NOT RUN |
| NAR-01.02 | Deferred | F | Future read/keep meaningful discovery exclusion, ignore/hand over eligible after cooldown; shared identity | NOT RUN |
| NAR-01.03 | Deferred | F | Future multi-quest choice-dependent level/rank gates; no short invented plot or reward | NOT RUN |
| QA-01.01 | All | C/F/S/I/R | Latest main/head and dependency verification, no duplicate engine or condition owner | NOT RUN |
| QA-01.02 | All | C/F/S/I/R | Pure deterministic tests, real PostgreSQL concurrency, ownership, revision/replay, restart and migration tests | NOT RUN |
| QA-01.03 | All | C/F/S/I/R | Browser desktop/mobile, offline/hidden tab notification, tutorial/condition/inventory/map/home regressions | NOT RUN |
| QA-01.04 | All | C/F/S/I/R | Per-stage evidence paths/commands/output/commit/PR; do not mark passed on source assertions alone | NOT RUN |

## Evidence and release gates

For each test ID, the developer must supply actual test file/function, implementation files, dependency/fixture references, command and result, and commit/PR evidence. A row marked blocked must specify the unresolved source or technical choice. Parent requirements pass only when every applicable subtest passes; future-only entries remain deferred and must pass exclusion tests for the initial release. Never silently drop an owner-approved rule or example. If a source clause is not covered, add a trace ID rather than deleting or rewriting the design. Exact fixed-point/time representation, candidate history tie storage, live database preflight, and any actual legacy item access gate changes require technical review. No additional numerical calibration.

The final prompt must explicitly require source-to-test coverage review against the exact 101-row XP table, 28-branch catalogue, six origin maps, 11 notice strings (original nine plus two Coal additions), 27 player lines, 24 employer lines plus contextual variants, 10 ordinary incident descriptions plus 3 dark descriptions, all action rows, all J1 technical clauses and all approved worked examples. Full source clause review is required before claiming exhaustive coverage; these are acceptance groups rather than already implemented individual test functions.


## 2026-12-16 fourth-profession acceptance overlay — Rust Yard

The matrix above is the historical three-family design baseline. The owner later authorized a **fourth**, distinct novice ordinary profession: [Strip a Condemned Pump](strip-condemned-pump-v0-1.md). This overlay changes the initial board's active count to **four** in slots 1–4, retaining two disabled positions; it does **not** rewrite historical approval tables, increase the board beyond six slots, or add a second job engine. The original Scrapper introductory job keeps its separate unpaid/no-ordinary-XP exception and unique storyline.

| Overlay ID | Required evidence | Test entrypoint | Status |
| --- | --- | --- | --- |
| SAL-01 | Seven generated immutable titles, truthful condition and notices, 60/40 tools | `game-core/test/strip-condemned-pump.test.mjs` | CI PENDING |
| SAL-02 | Four incidents, 20 exact outcomes, two Rusted Bolt corrections, loss10/0/10/30, XP and caps | `game-core/test/strip-condemned-pump.test.mjs` | CI PENDING |
| SAL-03 | Shared generator/board slot 4 and independent retained direct offer at Ignatius | `game-core/test/employment-offers.test.mjs`, `verify-coal-employment.integration.test.ts` | CI PENDING |
| SAL-04 | 55/40/5 genuine RNG, distributed cooldown, 60/40 equipment, 120-lifecycle isolation | `platform/scripts/verify-coal-incident-audit.ts` | CI PENDING |
| SAL-05 | Desktop/390px Chromium, approved yard image and portrait, no interference with existing NPC | `platform/scripts/verify-coal-browser.mjs` | CI PENDING |
| SAL-06 | Additive migration 0038, rollback, idempotency, active-run compatibility, zero character edits | `platform/scripts/verify-coal-employment.integration.test.ts` | CI PENDING |
| SAL-07 | Legacy Coal, Pump, Records + Scrapper tutorial unchanged, no duplicate Industrial Machinery I | Existing full unit, integration, tutorial and frontend workflows | CI PENDING |

**Geographic integration requiring manual acceptance:** Rust Yard is currently an employment subscene of the existing **Mechanical Yard** city point, using its real travel destination. Its distinct environment is the approved Scrapper-yard image. This is not a newly placed city POI; no unapproved map or supplied art edits were made. Mark SAL-05/manual acceptance complete only after owner review of this arrangement.

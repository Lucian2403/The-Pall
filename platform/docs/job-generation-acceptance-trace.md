# Employment acceptance trace — J3.0 review overlay

Design SHA `4d5091b713a080d071e37b677e48ac720091af4d`; runtime base `1ab418815751b51b85e80f405ec4408d9cf8f384`. Source hashes and links in [reconciliation manifest](employment-source-reconciliation.md). Original [53-parent register](https://github.com/Lucian2403/The-Pall/blob/4d5091b713a080d071e37b677e48ac720091af4d/docs/05-gameplay/jobs/employment-implementation-readiness-v0-1.md) and [204-group matrix](https://github.com/Lucian2403/The-Pall/blob/4d5091b713a080d071e37b677e48ac720091af4d/docs/05-gameplay/jobs/employment-acceptance-matrix-v0-1.md) preserved verbatim below. Scripted check retrieved all rows at pinned SHA, counted 53 unique parents and 204 unique groups, every parent has groups. There are 33 GEN/UI groups, individually expanded here. Original NOT RUN statuses retained; J1/J2 foundation acceptance recorded separately with actual workflow links; not a blanket employment pass.

## Planned path and command keys (all proposed, NOT implemented or executed)

All paths relative to platform. Names are reviewable technical proposals, not claims that files or test functions already exist. Each named test will become individual named cases for all listed examples, data rows, negative/positive and boundary variants; before each implementation PR expand further to exact clause/blob and test function(s). No individual runtime coverage certified here.

| Key | Implementation target |
| --- | --- |
| D | packages/game-core/src/jobs/definitions.ts, reference-catalogue.ts (authored data, validation, eligibility, immutable terms) |
| G | packages/game-core/src/jobs/generator.ts (classify, select, history, deterministic injected draw) |
| Q | packages/game-core/src/character/progression.ts, apps/api/src/character-progression-store.ts, separately approved migration; existing character/branch/rewind routes and CharacterSkills |
| K | apps/api/src/job-contract-service.ts (owner-authorized command, source and snapshot validation) |
| P | apps/api/src/job-contract-store.ts and approved additive migrations (source/history/receipt/locking, no second engine) |
| B | existing apps/web/src/lib/JobBoard.svelte, JobNoticeCard.svelte, job-board-preview.ts, CityOverview.svelte, TutorialShell.svelte, CharacterSkills.svelte and later approved employer/prep adapters |
| E | existing packages/game-core/src/character/productive-work.ts, work-timeline.ts; apps/api/src/condition-activity-runtime.ts, productive-work-accounting.ts, productive-work-receipts.ts; proposed jobs/incident-rules.ts only for real content adapter, not separate scheduler |
| S | proposed apps/api/src/job-settlement.ts and shared progression owner, existing notification/Journal/character task adapters |

| Key | Planned test file and command (from platform, after build/install and disposable DB setup as needed) | Result |
| --- | --- | --- |
| D1 | packages/game-core/test/job-definitions.test.mjs — node --test packages/game-core/test/job-definitions.test.mjs | NOT RUN |
| G1 | packages/game-core/test/job-generator.test.mjs — node --test packages/game-core/test/job-generator.test.mjs | NOT RUN |
| Q1 | packages/game-core/test/progression.test.mjs; scripts/verify-progression-migration.integration.test.ts — node --test packages/game-core/test/progression.test.mjs; node --import tsx --test scripts/verify-progression-migration.integration.test.ts | NOT RUN; P3 blocked |
| P1 | scripts/verify-job-contracts.integration.test.ts — node --import tsx --test scripts/verify-job-contracts.integration.test.ts | NOT RUN |
| B1 | extend scripts/verify-city-map-browser.mjs / actual employer browser suite — use existing Free Play workflow browser command and record exact command at implementation | NOT RUN |
| E1 | packages/game-core/test/employment-work.test.mjs; scripts/verify-employment-work.integration.test.ts — node --test packages/game-core/test/employment-work.test.mjs; node --import tsx --test scripts/verify-employment-work.integration.test.ts | NOT RUN; actual employment adapter blocked |
| S1 | scripts/verify-job-settlement.integration.test.ts — node --import tsx --test scripts/verify-job-settlement.integration.test.ts | NOT RUN |

F = Framework blob 4ece02053032b9145dd24c39b3f2f835ad497128; S in source column = Skills blob a990eb223a0cd09e9033cfd0fd122778789cc160; I = Incident Catalogue blob 52e0ca934c277da315859f76eade48f6a314fbf8; R = Reference Content Review blob 39b827cc4d32f52e23f9a9c8f1452c6b452bd7e5 and exact three family files (manifest); H = Master Handoff blob 14bc332a3a5249137805d0c99ba118a6474a6e76; migration audit blob f9392ba1c94e4c5ebac52eb1ddf78305043d4e41; XP threshold blob 220c96d933dcf3fa590d39fc5b0f50fa129bde80. C = canonical condition and J1 plan as pinned manifest. In implementation target column S means settlement module above, not source abbreviation. All mapped test names are planned. Actual command/output/commit/PR/CI evidence = none for new groups until implementation, no fabricated PASS.

## J3 primary groups — expansion

| Original group | Exact source section | Proposed symbol(s) | Test file key | Planned named test (expand into subcases) | Fixture / expected behavior | Status |
| --- | --- | --- | --- | --- | --- | --- |
| GEN-01.01 | F §1; R A/D; S novice calibration | D.validateDefinition | D1 | `definitionFields` | reject each missing mandatory field; optional irrelevant fields omitted; reject invalid enums, unknown skill/employer, rank, min/recommended and nonpositive duration; no runtime fixture ID | NOT RUN |
| GEN-01.02 | F definition vs contract; F wages; R A | D.enumerateCandidates + K.snapshotContract + P.insertContract | D1/P1 | `immutableTerms` | table-drive nine workloads, seven equipment options, three demands and approaches; all9 wage cells; only compatible tuple/notice; snapshot equal after changed definition, raw level, prep, restart | NOT RUN |
| GEN-01.03 | F §1; R A; H §2 | D.validateCandidate + K.commandSchema | D1/P1 | `untrustedTerms` | reject arbitrary wage/duration/seed/notice/hidden incident/client owner; unsupported content omitted; no runtime prose | NOT RUN |
| GEN-01.04 | F J3/J7; H J3/J7 | D.initialCatalogue + G.initialBoard | D1/G1 | `threeFamilies` | assert exact three names, two worksites and three employers, Major/spec pairs, no mock or test family in release catalogue | NOT RUN |
| GEN-02.01 | F Final Job Board profession classification Dec5 | G.classifyMajor | G1 | `zeroAndPositive` | all eight raw zero; raw0 exploratory at H0 and H100; raw1/14 developing, never display offset | NOT RUN |
| GEN-02.02 | F Final Job Board profession classification Dec5 | G.classifyMajor | G1 | `classificationEdges` | H50 L40/39; H25 L15/14; H26 L15; raw15 at H15; exact inclusive thresholds | NOT RUN |
| GEN-02.03 | F J3; Distribution Dec5; hierarchy Dec7 | G.selectBoardCandidate | G1 | `categoryDeficits` | six feasible gives2/2/2; all-zero/all-trained/all-established/no developing; category cap conflict; largest-deficit ties reviewed; preserve retained and reserved; test cross-category fallback | NOT RUN |
| GEN-02.04 | F classification; S sampling | G.selectBoardCandidate + P.readBoard | G1/P1 | `noSkillReroll` | raw changes reclassify only for new selection; existing IDs/terms/history byte-equal; read does not draw or write | NOT RUN |
| GEN-03.01 | F hierarchy Dec7; S eligibility | G.selectBoardCandidate | G1 | `hardConstraints` | filter each mandatory eligibility and employer/workplace mismatch; max2 always, even if preferred category empty; no replacement violating cap | NOT RUN |
| GEN-03.02 | F hierarchy Dec7 | G.selectBoardCandidate | G1 | `priorityOrder` | target4–6 distinct pairs when feasible; distinguish same Major/different spec; compare more diverse vs older history vs closer recommendation; order is lexicographic; future fixture only | NOT RUN |
| GEN-03.03 | F distribution/classification/hierarchy Dec5/7 | G.selectBoardCandidate + P.replaceSource | G1/P1 | `preserveAndFallback` | scarce category, no diversity gain possible, reserved count; only vacant source changed; retained five exact across replacement; no reshuffle | NOT RUN |
| GEN-03.04 | F hierarchy Dec7; H J3 | G.chooseTie + P.issueBoardOffer | G1/P1 | `historyAndRandom` | never-issued first, oldest ordinal, equal-distance tie injected 0/last, stable candidate sort, unbiased bounds; history and choice commit together; rollback/replay/restart no reroll; direct not history | NOT RUN |
| GEN-03.05 | F Generator difficulty selection Dec7 | G.recommendedDistance | G1 | `difficultyProximity` | Industry42 rec40 before45; rec40/44 tie; above-current eligible allowed; closer ineligible rejected; easier valid fallback; no scaled requirements | NOT RUN |
| GEN-03.06 | F hierarchy and initial exception | G.selectBoardCandidate + P.issueBoardOffer | G1/P1 | `emptyPool` | empty or incompatible pool returns no offer; no writes/invalid fake offer; initial placeholder distinction; consumed source unavailable if no eligible replacement | NOT RUN |
| GEN-04.01 | F J3 consolidation; H J3 | G.initialBoard + P.initializeSources | G1/P1 | `initialThreePlusThree` | exact6 positions; 3 named offers, one each; reserved slot counted; three disabled; replace family source only; no fourth-family gate | NOT RUN |
| GEN-04.02 | F J3; UI-01 | K.acceptContract + B.JobBoard | P1/B1 | `disabledCannotAccept` | no ID/pay/XP/wage for placeholder; forged slot accept rejected; keyboard/mobile inaccessible accept; disabled clearly labeled | NOT RUN |
| GEN-04.03 | F J3; hierarchy Dec7 | D.initialCatalogue + G.initialBoard | D1/G1 | `noFiller` | reject mock crate/message/survey and any synthetic extra family in live config; general selector tested only with isolated eligible fixtures | NOT RUN |
| GEN-05.01 | S initial novice recommended Dec7; F novice action eligibility | D.validateRequirements + Q.readProgression | D1/Q1 | `noviceZero` | three jobs minimum0 recommend5; all30 actions minimum0; practical Safe0 Skilled/Risky5 multiplier1; no rank gate; no UI baseline | NOT RUN |
| GEN-05.02 | S Learning difficulty Dec2; F difficulty Dec7 | D.validateRequirements | D1 | `minVersusRecommended` | min0 rec5 eligible at0; gap5 normal; gap6 reject unless explicit approved exception; independently validate bounds | NOT RUN |
| GEN-05.03 | F Novice incident action eligibility; S Major/spec responsibilities | D.isEligible + Q.readProgression | D1/Q1 | `rankIndependent` | rank0 accepted; contextual handcart/action restrictions retained; applicable real attribute/equipment gate conjunctive; no invented novice threshold | NOT RUN |
| GEN-05.04 | S Major/spec responsibilities; Q migration audit | D.isEligible + Q.readProgression + K.acceptContract | D1/Q1/P1 | `rawOnly` | effective gear cannot substitute raw/rank; missing/inactive ledger fails closed; no client skill/rank; raw1 vs display2, absent0 vs display1 | NOT RUN |
| GEN-06.01 | F Direct persistence Dec5; H J3 | P.readBoard + P.getDirectOffer | P1 | `persistentDiscovery` | parallel first generation, process restart/new pool, reconnect, raw change; exact terms/notice/source; one per employer/owner; independent board | NOT RUN |
| GEN-06.02 | F Direct persistence Dec5 | P.getDirectOffer | P1 | `directNoReroll` | decline, leave/revisit, refresh no change; two Depot employers independent; same employer on two characters independent; no board count/history | NOT RUN |
| GEN-06.03 | F hierarchy Dec7 | G.selectDirectCandidate | G1/P1 | `directBypassesBoard` | board full/major saturated, missing category, least-recent priority ignored; enforce employer/workplace/mandatory gates then proximity and persisted tie; no offer empty | NOT RUN |
| GEN-07.01 | F J3/J4; Direct persistence; H J3 | K.acceptContract + P.lockOwner | P1 | `crossChannelRace` | two board, two direct, board vs direct concurrent accept exactly one; reserve original source; do not create activity/deadline; owner/stale revision guards | NOT RUN |
| GEN-07.02 | F replacement/J3/J4; H J3 | K.cancelContract | P1 | `exactCancellation` | accepted/preparing cancel restores original ID/version/wage/notice/objectives/source; no spend/XP/clock; clear prep; repeat/reaccept episode; reject post-start cancellation | NOT RUN |
| GEN-07.03 | F replacement/direct; H J6 | K.settleSource (simulated J3; real J6) | P1/S1 | `sourceOnlyReplacement` | all 5 outcomes (incl Poor); board vs direct; other offers exact; terminal ID retained; no eligible replacement atomic unavailable; real wages/XP gated | NOT RUN |
| GEN-07.04 | F Direct persistence; H §2/J6 | K.settleSource + P.writeReceipt | P1/S1 | `settlementAtomic` | rollback after generation/effect/receipt, crash/retry/restart; same request hash replay, changed hash reject, different request same terminal no duplicate; no added abandon penalty | NOT RUN |
| UI-01.01 | H J3; F presentation | B.CityOverview + B.JobBoard | B1 | `physicalBoardRoute` | existing Concept B sidebar selects map elsewhere, arrival opens board; no teleport/duplicate route; unavailable worksites do not create real offer execution | NOT RUN |
| UI-01.02 | H J3; F presentation | B.JobBoard + B.JobNoticeCard | B1 | `boardDesktopMobile` | desktop/390/320 keyboard/focus/inspect/accept, disabled placeholders, preview clearly non-live until activation, no overflow or fabricated reward | NOT RUN |
| UI-01.03 | S Action success composition Dec3; R A; H J3 | B.JobNoticeCard + K.publicContract | B1 | `noticeDataParity` | nine strings/guards, difficulty/minimum/wage/time/risk/workplace/distance, approved wage not mock, primary/bonus accessible, no aggregate probability | NOT RUN |
| UI-01.04 | S Action success composition; H J4/J5 | B prep/choice adapters + E.commitAction | B1/E1 | `prepAndChance` | J4/J5 gated: actual adjusted duration/cost/known risk, per-action chance current authoritative revalidation, guaranteed option, no pre-start cost | NOT RUN |
| UI-01.05 | F Incident timing; S presentation | K.publicContract + E.publicWorkStatus | P1/B1/E1 | `noSpoilers` | no hidden initial diagnosis/selected incident/dark flag in response or UI, actual trigger only, no client seed | NOT RUN |

## Cross-milestone dependencies and employment-specific gaps

These mappings retain original IDs; ranges refer to every included original group, not replacements or claims of exhaustive J4–J7 individual test expansion. Add sub-IDs in stage review, e.g. ACT-05.02.a committed-action reject, .b due settlement then abandon, .c duplicate/reconnect; INC-08.04.a original/correction distinct effect IDs, .b no premature correction, .c no early abandon; XP-04.02.a direct Repack25, .b failed Patch37.5+correction0, .c failed Force18.75+correction0. J1 T01–T15 and A1–A4 retained in full in pinned J1 plan; no removal or reopening. All applicable J1/J2 regressions required for release. The full 204 original rows remain below; groups outside this overlay are staged or explicitly deferred, not silently deleted.

| Original groups | Source clause | Proposed implementation / actual affected symbol | Test key | Planned name | Fixture/expected | Status |
| --- | --- | --- | --- | --- | --- | --- |
| ACT-02.01–.05 | F Workload modifier composition Dec5; S sampling Dec7 | E.commitEmploymentPlan (extends existing commitWorkPlan) | E1 | workloadSnapshotAndExactFixtures | min=1, surplus20=.94,100=.70; all three exact 232.65/9.024,324.4032/16.5,316.68/14.56; no sub-ms rounding drift, no rank/duplicate condition modifiers | BLOCKED: precision/adapter |
| ACT-05.01/.02 | F J2 consolidated; H J2 | existing work-timeline.transitionWork; runtime.controlProductiveWork/saveProductiveState | E1 | committedResolutionBeforeAbandon | reject clearing timed action, retain resource/time; pre/due/post boundary, receipt replay, reconnect, owner-lock race; settle consequence before abandon; no forced new random event | BLOCKED: actual employment adapter |
| ACT-05.03/.04 | F timing Dec7; H J2/J5 | existing work-timeline.advanceWork + E.reconcileIncident | E1 | decisionAndOfflineCompletion | unresolved pause never auto answers; resolved work offline parity; correction waiting blocks; no new timer | NOT RUN for employment |
| INC-01.01–.04 | F Initial novice timing Dec7; I shared rules | E.selectIncident + nextWorkBoundary | E1 | noviceTrigger | none uninterrupted, D8/10/11→4/5/10; fractional D/2, break at9, offline boundary, exactly one persisted selection/trigger/notice; no reroll | BLOCKED: actual trigger precision |
| INC-02.01–.05; INC-03.01–.03 | F probability Dec5; I table | E.incidentMass + D.validateIncidentCatalogue | D1/E1 | exactProbabilityCatalogue | all10 weights/class/compatibility; rank0/I/VI, approach, relevant condition, cap80 avoidable first; suppression none; example14.85/20/5/60.15; shared dark5, no Hidden Letter | NOT RUN |
| INC-04.01–.04 | F J5; I cooldown | E.cooldownEligibility + S.settlementCounter | E1/S1 | cooldownBoundary | before/at2/5/30, triggering job excluded, Failed/Abandoned excluded, cross-profession, ignored trigger vs secret selection, no duplicate | NOT RUN |
| INC-05.01–.03; INC-06.01–.05; INC-07.01–.05 | I metadata; F Dec7/8; S Focus Dec7 | D.validateActions + E.commitAction | D1/E1 | actionMetadataAndChance | all30 exact labels/resources/time/rank/attribute/Focus/hazard; safe100, five risky95, skilled100; neutral valve75/80/90/100 and50/55/65/80; STR3/8 50/59/74; Focus72 fixture, 94/84/69/54/34 regulator; current sample; no duplicate cost | NOT RUN |
| INC-08.01–.04 | I action/consequence table; R C | E.applyConsequence + E.commitCorrection; productive-work-receipts registerWorkEffect | E1 | correctionAndLoss | all10 Skilled failures, Risky equipment correction; all residual loss rows 10/30/100pp; original/correction IDs distinct; required correction before work resumes; reject premature/replayed action/abandon pending committed action; no injury or chance chain | BLOCKED: correction state/effect identity |
| INC-09.01–.05 | F notification Dec5 | E.triggerIncident + notification-store + B activity HUD | E1/B1 | incidentNotification | one per trigger, not selection; links, visible/offline, tab permission, denied/unsupported; dismissal not resolution, no dark flag/push promise | NOT RUN |
| XP-04.01–.03; XP-05.01 | I metadata; S Dec7 practical XP | D.validatePractice + E.commitAction + S.settlePractice | D1/E1/S1 | zeroCorrectionXP | all30 XP rows primary only; direct Repack25, Patch50/37.5 + correction0; Force18.75+0; nonpractice/preexecution abort/Strange0; distinct action/workload, receipt parity | BLOCKED: J6 settlement |
| XP-01.01–.03; XP-07.01–.05 | S threshold file; migration audit; H J6 | Q.thresholds/readProgression/migrate/grant/rewind; existing character and branch routes | Q1 | authoritativeRawMigration | exact101,11 anchors,100 positive/99 increasing, boundaries/fractions/cap9m; map all valid raw0..100; six origins and all implemented branch grants, missing/unknown/corrupt, retries, concurrency, restart, rewind/delete; old UI offset removed; preserve tutorial exceptions and unrelated saves | BLOCKED: P3 authorization and live-data audit |
| SPEC-01.01–.03; SPEC-02.01 | S Dec4/8; migration audit | Q.catalogue/readProgression + CharacterSkills + existing routes | Q1 | canonicalRanksAndLegacyRefs | 8/28, I–VI, six origin rankI maps, no extra route rank, raw absence0; retired branches no destructive item/story/key removal; enumerate item gates before changed access approval | BLOCKED: P3 |
| SPEC-02.02/.03 | S rankI Dec4; H J6 | S.settleQualification | S1 | introductoryRank | only Satisfactory/Excellent of named family, Poor/Failed/Abandoned no, exactly once, not auto threshold | NOT RUN |
| SET-01.01–.03; SET-04.01–.04 | F wages and objectives Dec3 | D.contractTerms + S.evaluateObjectives | D1/S1 | wagesAndDeadlines | all9 wage combinations half-up immutable; rent150 unchanged; B240 urgent192/300/375 exact boundaries; standard bonus B, careful no hard deadline, elapsed includes breaks; no auto termination | NOT RUN |
| SET-02.01–.05; SET-03.01–.04 | F Dec3/7; R A; I losses | S.evaluateObjectives/settlePayment | S1 | usableWorkAndPay | all5 outcomes; wage30 at1/.5/0/.75→15/8/0/11;39×.5×.7→14; irreversible persistent 10/30/100, corrected0, no penalty pre-existing/missing bonus/deadline-only usable loss; all careful pairs; XP independent | NOT RUN |
| REF-01.01–.04; REF-02.01–.04 | F workloads/equipment/approaches/dialogue; R batch; three family docs | D.initialCatalogue/validateNotice + B employer UI | D1/B1 | referenceDataExact | 9 workload pairs,7 equipment,3 approaches,3 identities;9 locked notices and each negative guard;24+4 employer lines and27 player lines verbatim/context; no new inventory/minigame or invented copy | NOT RUN |
| REF-03.01–.04; REF-04.01/.02 | I full table; R C | D.validateIncidentCatalogue + E.commitAction | D1/E1 | referenceIncidentRows | 10 descriptions/30 metadata rows, 20 original skill/risk branches plus corrections; exact strange3, Examine15s2COM/Ignore0; no XP/reward/quest; no impossible Records success, no injury | NOT RUN |
| REF-05.01–.04 | F J7.4; H J7 | E employment adapter + S settlement + K.replaceSource | S1 | referenceE2E | Coal225s14STA33; Pump280.4s26.0625STA39 including correction; Records435s24.4COM43; exact10 trigger included, explicit prep, XP/rank sampling, notification/settlement/replacement, forced outcomes test-only | NOT RUN |
| LIFE-01.01–.03; LIFE-02.01–.03; LIFE-03.01–.04 | F J4/27 dialogue; R B; H J4 | K.acceptContract + B employer/character task + E.startEmployment | P1/B1/E1 | sharedLifecycle | one accepted across channels, no pre-start cost/deadline; owner/location validation, no auto start; correct status and exact dialogue guards/no repeat/persist, direct excludes notice; notification/Journal/task actual exactly once later J4 | NOT RUN |
| QA-01.01–.04 | H §4/5; C J1 plan; readiness | existing owner locks/condition/activities and new D/G/Q/K/P/E/S/B | D1/G1/Q1/P1/B1/E1/S1 | releaseEvidence | baseline diff, full schema incl Millhand receipt table, isolated PG backup/restore, concurrent owner/revision/retry, mobile/desktop, offline/reconnect, existing J1/J2 and tutorial/clinic/combat/rent/inventory/Journal/map/notification suites, no per-tick polling; exact command/result/head link | NOT RUN for J3 |

## Canonical parent register (exact original rows; design requirements, not runtime results)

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
| GEN-05 | J3 | Raw eligibility separate from recommended level; novice minimum0, workload recommended5, Safe practical0, Skilled/Risky practical5; basic actions no rank gate; applicable authored contextual requirements | Ineligible attempts rejected server-side; level0/rank0, proximity, XP fixture and cap |
| GEN-06 | J3/J4 | Persistent board and direct offers; no reroll refresh/decline/revisit; direct one per employer, independent board | Reconnect, decline, revisit, direct vs board |
| GEN-07 | J3/J6 | Reserved original slot; restore exact pre-start cancellation; replace after success/failure/abandon, atomic and idempotent | Race acceptance, cancellation identity, repeated settlement |
| UI-01 | J3/J4 | Board displays approved notice, difficulty, requirements, wage, estimated duration, general risk, workplace/travel; no aggregate success or hidden incident | Desktop/mobile, data parity, navigation, no spoilers |
| LIFE-01 | J4 | One accepted job across channels; acceptance not timed work; prep/travel/rest allowed; free pre-start cancellation; notification, first-person Journal, Character task | Competing acceptance, cancellation, no pre-start cost/deadline |
| LIFE-02 | J4 | Arrive, speak, inspect, equipment/approach as relevant, review, explicit start; skip irrelevant steps | Wrong workplace/start blocked, no automatic work, stable contract |
| LIFE-03 | J4 | Approved task status and outcome display; 27 handcrafted player dialogue variants, contextual selection/no consecutive repeat, stable current text | Each status, direct excludes board notice, reload same text |
| INC-01 | J5 | At most one novice incident selected and persisted at Start Work; trigger at 10 productive seconds, or D/2 if adjusted duration D≤10s; breaks suspend productive progress, offline stops at selected incident | D below/equal/above10; breaks, offline crossing, no incident, retries and no redraw |
| INC-02 | J5 | 55/40/5 initial mass; avoidable only rank ×(1−.05r), approach .75/1/1.25, relevant condition ×(1+.004c); ordinary cap 80%, avoidable reduced first; blocked mass uneventful | Approved 14.85/20/5/60.15 example; exact sum and caps |
| INC-03 | J5/J7 | Coal/pump three ordinary each 40%/3; records four each 10%; authored classification, compatibility incl handcart; Strange Markings 5% | All ten ordinary definitions, incompatible/cooldown mass, no redistribution |
| INC-04 | J5 | Character-wide ordinary 2 completed jobs, dark global 5, same repeatable dark 30; count completed jobs after trigger, exclude failures/abandon; triggering starts cooldown | Boundary counts, cross-family dark identity, ignored incidents |
| INC-05 | J5 | Safe 45s/2/100%; Skilled 25s/5/75%; Risky 5s/10/50%; authored overrides | Profile fixtures, correct physical/mental pool, costs retained |
| INC-06 | J5 | Additive action chance: +5pp per relevant rank; at most one applicable attribute, +3×max(0,A−5)pp; applicable revised Focus penalty; Safe100%, ordinary Skilled/Risky cap100%, five specified hazardous Risky cap95% | All approved attribute mappings, rank0 availability, caps, server revalidation |
| INC-07 | J5 | Derived Focus clamp(100−.30(100−COM)−.20F−.30Stress−.10(100−STA),0,100); penalty .5×(100−Focus) at Focus≥20, 60−Focus below20; only authored precision actions, no double count | Both segments, fractional Focus, boundary20, guaranteed and unrelated actions unaffected |
| INC-08 | J5 | Authored failure consequences, guaranteed correction where possible, no new random incident or chance chain, retained expenditure | Every failure/fallback, major/minor consequence, no injury in initial batch |
| INC-09 | J5 | Trigger notification once for every ordinary/dark incident; in-game link, permitted background browser notification, persistent offline, resolve state, dismissal not resolution, respect audio, no dark label | Tab, permissions denied, reload/offline, dismissal, dedup |
| SET-01 | J6 | Base wages 25/30/35, demand ×1/1.15/1.10, round half-up at generation | Nine wage combinations, fixed accepted wage |
| SET-02 | J6 | Excellent110%, Satisfactory100%, Poor80%, Failed wage×.5×usable fraction, Abandoned0; half-up; usable fraction clamp(productive fraction−irreversible deductions,0,1), approved 10/30/100pp losses | Rounding, all approved loss fixtures, deadline-only failure, correction, replay |
| SET-03 | J6 | Actual objective-based rating; no aggregate score; pre-existing fault not violation; missing bonus alone not poor | All five outcomes, corrected failure vs irreversible violation |
| SET-04 | J6 | Standard bonus 100% base duration; Urgent deadline125%, bonus80%; overtime <=125% of deadline caps Poor, greater forces Failed; elapsed world time, no automatic termination | Inclusive boundaries, breaks, severe violations, continued work |
| XP-01 | J6 | Eight Major Skills, common 0–100 table, approved anchors and strictly increasing marginal XP; cap9m | All 101 thresholds and anchors, exact level boundaries, no overflow |
| XP-02 | J6 | 100 XP/base equivalent minute×productive fraction×difficulty multiplier×relative effectiveness | Approved workload examples; speed, partial failure/abandon, no idle XP |
| XP-03 | J6 | Recommended-level difficulty multiplier bands 1/1.25/1.5/2/2.5/3/3.5; relative effectiveness 150/130/110/100/75/50/25% at −5/−3/−1/0/+5/+10/+20; 25% floor for eligible genuine practice; linear interpolation; workload sample at Start Work and incident sample at commitment | Every knot, fractional interpolation, floor, no XP for non-practice, snapshot immutability |
| XP-04 | J6 | Approved ten-incident practical XP table (0/25/50); original successful action ×1, failed ×.75; mandatory corrections/non-practice/aborted-before-execution/Strange Markings zero | All profiles and outcomes; failed Patch + mandatory Repack =37.5 base XP, direct Repack25, no duplicate XP |
| XP-05 | J6 | Initial three families award all workload and incident practice XP to primary Major only; future genuinely interdisciplinary practice may split 75/25 or 50/50 | No duplicate practice budget, primary-only novice awards, fractional accounting |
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

## Canonical acceptance groups (exact original rows, original status)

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
| REF-02.01 | J7 | F/I/R/S | All nine locked notice strings and contextual guards, no hidden fault or unavailable tool | NOT RUN |
| REF-02.02 | J7 | F/I/R/S | All 24 approved employer lines, context-specific late variants and manual-only alternate, correct outcome/pay claims | NOT RUN |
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

Original matrix evidence and release gates remain authoritative. Preserve actual existing verification evidence separately; new implementation stages must record per individual test exact source blob/section, code symbol, fixture, command/output, commit/PR/CI and status (NOT RUN/PASS/FAIL/BLOCKED/DEFERRED). This overlay is a design review mapping, not test execution. No runtime changes or migration.

# Coal Unloading — closure evidence (14 December 2026)

PR [#95](https://github.com/Lucian2403/The-Pall/pull/95), tested implementation head `7f503bc98fcb0d3bca353a2485f5a84d000c1dc1`; main/base `33a4ca78ccdf4624580fec622335896dcd0a5b60` verified against the repository ref. The evidence-only commit does not modify runtime/test sources. No deployment, production migration, merge, Pump or Records activation. Do not equate passing the Coal vertical slice with exhausting the full multi-family design matrix.

## 1. Executed verification

| Workflow on tested head | Result |
| --- | --- |
| [Verify Free Play entry, run 49251726441, job 151523211920](https://github.com/Lucian2403/The-Pall/actions/runs/49251726441/job/151523211920) | **PASS**: 13 contracts, 164 game-core, 9 condition view, 2 activity sync, 14 Free Play contracts, 20 Stage VIII, 11 character sheet, API/Svelte types, production web build, desktop/mobile city map, J1.3/J2.2/J2.3/4/J1.5/P3, 74 real PostgreSQL regressions, one combined Coal PostgreSQL + real Chromium test. |
| [HUD and audio 49251726350, job 151523212315](https://github.com/Lucian2403/The-Pall/actions/runs/49251726350/job/151523212315) | **PASS workflow**, executable audio/slider and real Chromium controls passed. Exact Stage I Millhand canonical copy now passes (12 nodes), as do other five origin graphs. **FAIL informational standalone canonical remainder**: Guther skip source assertion at verify-approved-intro-copy.mjs:160, actual 0 vs expected 2; matches literal class="work-skip" rather than existing class="work-skip secondary-choice". Same markup on main; two Guther and two Claudia controls exist. Not changed or weakened here; later canonical assertions after this failure were not executed. |
| [Frontend types 49251726242](https://github.com/Lucian2403/The-Pall/actions/runs/49251726242), [inventory 49251726240](https://github.com/Lucian2403/The-Pall/actions/runs/49251726240), [Millhand Stage 5 49251726275](https://github.com/Lucian2403/The-Pall/actions/runs/49251726275) | **PASS** each workflow. |
| [Workshop 49251726268](https://github.com/Lucian2403/The-Pall/actions/runs/49251726268) | **FAIL — previously deferred, separate** Bellrunner Stage 5 Dogman approved dialogue drift, verify-bellrunner-stage5.test.ts:114: "Dogman steps into the way. You turn toward the open street, but Dogman moves to block it. A work cart stands nearby." No Workshop changes or assertion weakening. |

Earlier intermediate failures retained in CI: b170fb80 exact cost expectation used floating multiplication and source HUD cleanup assertion; corrected exact integer and shared cleanup. eb688a2 fixture omitted required journal content_version; corrected fixture. c36256e2/6693ecbd/9f968f18 physical click/keyboard activation in Chromium did not start work; server cases had passed. Final test uses CDP explicit user activation on the existing DOM button; real audio elements and server responses are unmocked. Final run passed.

## 2. Closure-specific trace

All runtime files below are relative to platform/. H/B/A/R/P3 are defined in the command index.

| Requested correction | Implementation boundary | Direct executed evidence / remaining limitation |
| --- | --- | --- |
| 1 Journal | apps/api/src/personal-journal-routes.ts filters legacy routine records BEFORE pagination; notification-store.ts creates one active projection; employment-service.ts/employment-store.ts no routine archive writes; apps/web/src/lib/PersonalJournal.svelte Current/Origins/Chronicle | H "PASS concurrent acceptance, exact cancellation, historical replay, new episode notifications and current-only Journal"; "PASS Journal interleaved legacy filtering before pagination, exact prose and owner isolation"; B "PASS browser Journal Current, Origins chapters, reserved Chronicle, terminal removal"; R existing character isolation and rewind; H terminal/cancel checks. Historical routine rows unchanged. Chronicle empty, no speculative feature. |
| 2 Contract history/receipts | db/migrations/0035_employment_closure.sql, employment-store.ts settlement INSERT in owner-locked transaction, employment-service.ts receipt before mutation; productive-work-receipts.ts developer rewind cleanup | H injected history constraint forces reward/offer/state rollback; retry settles once; full prior row deep-equal after second settlement; concurrent identical start/choice return original public snapshots; conflicting UUID payload and stranger fail; pre-/post-closure physical pg_dump/pg_restore equality of saved rows. Existing 0034 retains only lastResult and hashes; migration preserves these, cannot reconstruct overwritten old contracts/old response payloads, marks legacy rather than inventing. New settlements retain exact full terms and qualification. |
| 3 Hidden information | employment-service.ts publicOffer/choiceProjection, condition-activity-runtime.ts public work projection + activity status, productive-work-accounting.ts developer fixture exclusion | H explicit damaged known/unknown notices, accepted/reported hidden until inspected, discovery survives cancel/reaccept; selected and no-incident first public checkpoint identical; /activity and /city same mask; committed incident continuation and outcome hidden until due. Actual underlying secret selection stored server-side. No API claim for all possible future-family conditions. |
| 4 Acceptance episode | employment-service.ts uses request UUID episode, episode-specific notification ID, exact cancel; 0035 seeds legacy in-flight episode | H simultaneous distinct accept commands one 200/one 409, original exact offer restored, historical accept replay unchanged, genuine second episode distinct and two notifications; no wage/XP change on cancel. |
| 5 Stage I | apps/web/src/lib/approved-stage-one.ts Millhand setting had obsolete prose; replaced exactly with approved docs/05-gameplay/onboarding/millhand/opening-dialogue.md text ("Steel rings at the far benches… His thumb leaves a dark mark along the edge."). No approved Markdown changed, canonical assertions untouched. scripts/verify-audio-browser.mjs uses Chromium's published DevToolsActivePort rather than fixed assumed port. | A explicit "PASS: Millhand Stage 1 retains approved dialogue and optional routes (12 nodes)"; HUD/audio workflow green. Separate informational Guther assertion and deferred Workshop failure above remain. |
| 6 Acceptance coverage | H plus E/C/W/P/D1/G/Eo and shared regressions; full per-ID reconciliation below | Actual results, not extrapolation. Residual partial/untested groups below are not closed. |
| 7 Work audio | apps/web/src/lib/pall-audio.ts workEffects registry, one confirmed-run loop, 1500ms timer, .8×SFX slider; TutorialShell projects authoritative working state; supplied static/audio/the-pall/work/coal-unloading.mp3 | A executable "PASS job SFX delay, deduplication, pause/resume, volume, mute, visibility and missing-file silence"; B "PASS real browser: no Start Work confirmation, delay cancelled by break, resume, mute and incident silence" (real media loaded and played, actual live incident pauses). Asset original Git blob 5703b2ac68139938ffca66b224465ad435940d97; 102444 bytes, 2.53s mono 44.1kHz, mean −27.9 dBFS peak −3.1 dBFS, .8 gain. Human listening/mix balance, simultaneously visible separate browser windows and uninterrupted initial-start/abandonment media timing not independently tested in Chromium; runtime owner tests cover state stop/delay. Browser autoplay requires gesture; no background/closed-browser playback promise. |
| 8 Start Work | apps/web/src/lib/EmploymentPanel.svelte submits reviewed duration/resource/confirmed command on click; changed-worse quote returns to Review; existing server revision/receipt/quote validation intact; Abandon confirm unchanged | H invalid worse quote 409 and valid exact quote starts; B window.confirmCalls.length=0 when actual start committed. No explicit browser case inducing server changed-worse quote followed by re-review; code path retained, server refusal tested. |

### Migration and review boundary

Additive transactional 0035 follows 0034; both use existing guarded employment migration CLI. No migration run on owner database. CI rehearsal used disposable schemas/restore databases, rejected production/remote/query-overrides/missing confirmation, tested fresh/upgrade rollback, repeated activation and physical backup/restore. Existing production/dev backups must be independently verified before any owner activation. Local only: stop all writers, backup; from platform run `npm ci`, `npm run employment:migrate -- --check`, then `npm run employment:migrate -- --activate --writers-stopped-backup-verified`. No automatic migration/deployment. Existing 0034 deployments receive 0035 without regenerating offers or resetting progression/condition. Historical legacy gaps are explicitly recorded, not inferred.

## 3. Command and implementation index

All commands run from platform in CI; tests below are not equivalent to source-only checks. Link to final run in section 1 for complete exact TAP names, counts and outputs.

- **C**: `npm run test:unit`, packages/game-core/test/character-condition.test.mjs, tests named CON-* (condition.ts).
- **W**: same command, productive-work.test.mjs, J2.1 P02/P04/P05/P06/P07/P11 (character/productive-work.ts, work-timeline.ts).
- **E**: same command, employment-rules.test.mjs, exact named tests "ACT / REF approved Coal workload fixture and frozen condition/efficiency factors", "INC exact weights, suppressed mass and half-open boundaries", "INC external weights unaffected; avoidable factors and cap" (actual cap overflow NOT exercised), "INC action metadata, Focus, attributes, failure and guaranteed correction flags", "XP approved novice exact sampling and practice floors", "SET all outcomes, usable fraction and exact deadline boundaries", "Coal exact reference efficiency and medium safe-resolution settlement fixture" (jobs/employment-rules.ts).
- **Eo**: same command, employment-offers.test.mjs: "GEN / LIFE physical board, persisted slot identity and exact free cancellation"; "LIFE direct and board share one accepted contract, retained independent offers"; "LIFE reporting, inspection, equipment validation, explicit start and source-specific replacement" (jobs/employment-offers.ts).
- **D1**: same command, job-definitions.test.mjs: exact definition and required fields; all wages/objective terms; all nine locked notices; each notice truthful circumstances; reject unsupported inputs; immutable snapshots; exact ten ordinary/thirty action rows; 27 player/24 employer lines; J3.1.1 reference equality (jobs/definitions.ts, reference-catalogue.ts, contract-validation.ts).
- **G**: same command, job-generator.test.mjs: GEN-* inclusive raw classification, eligibility, 2–2–2, fallback, history/proximity, sorted draw, retained/reserved, pure source replacement, direct per employer, exhaustive small-pool oracle, initial exception (jobs generator and validation).
- **P**: same command, progression.test.mjs: exact 101 thresholds and boundaries, fractions/cap, six origin grants and raw values, malformed data, reversible tutorial +1 (character/progression.ts).
- **J13**: `node --import tsx --test scripts/verify-j1-3-condition-service.integration.test.ts`; additive migration, storage constraints, offline parity, rest transitions, exact fractional harm, transaction guard, context suspension (condition-activity-runtime.ts / condition store).
- **J2.2/J2.3/J2.4**: `node --import tsx --test scripts/verify-j2-2-work-persistence.integration.test.ts` and `... verify-j2-3-work-accounting.integration.test.ts`; real PostgreSQL slot, owner, revision, duplicate start/resolve, rollback, offline and terminal precedence (productive-work-store.ts/accounting.ts/receipts.ts, condition-activity-runtime.ts).
- **J15/P3**: `node --import tsx --test scripts/verify-j1-5-migration-rehearsal.integration.test.ts` and `... verify-progression-migration.integration.test.ts`; actual physical CI backup, restore, additive and repeated cutover, P3 nine branch paths/rewind/deletion.
- **R**: `node --import tsx --test scripts/verify-stage6-postgres.integration.test.ts` 74/74; `npm run verify:free-play-entry`, `verify:stage-eight`, `verify:character-home`, city-map browser and independent inventory workflow; existing API/UI code, condition display and activity-sync regressions.
- **H/B**: `COAL_BROWSER=1 node --import tsx --test scripts/verify-coal-employment.integration.test.ts`, one integrated test named "Coal migration, authenticated HTTP lifecycle, correction, offline settlement and browser"; real Fastify/PostgreSQL, injected owner session and clock/entropy (test-only), `scripts/verify-coal-browser.mjs` actual Chromium and shared preparation fixture. H performs server commands and SQL fixture assertions; B uses the real application. Exact PASS log markers in section 2. No source-only substitution.
- **A**: HUD workflow `node scripts/verify-audio-runtime.mjs`, `npm run verify:canonical-copy` (informational remainder failed; exact Stage I passed), `scripts/verify-audio-browser.mjs` real media/settings; central pall-audio.ts. No external audio, all source assets unchanged other than supplied new clip.

## 4. All 204 acceptance groups

Source: [employment-acceptance-matrix-v0-1.md](../../docs/05-gameplay/jobs/employment-acceptance-matrix-v0-1.md). The source requirements remain intact. **PASS** = concrete executed evidence for the stated group within approved Coal scope (pure checks are identified where applicable). **PARTIAL** = some explicit tests executed, but at least one named case absent. **UNTESTED** = no matching direct fixture. **DEFERRED** = future family/rank/narrative content outside authorization, not a runtime pass. Counts: PARTIAL 66, PASS 120, DEFERRED 17, UNTESTED 1. Workflow failure status remains distinct in section 1; no parent requirement is promoted solely because a related test or workflow passed.

| Test ID | Result | Exact evidence or unverified portion |
| --- | --- | --- |
| CON-01.01 | PARTIAL | J13 migration and Stage VIII regressions preserve saved condition; no dedicated Coal handoff test of all four arbitrary legacy reserves. |
| CON-01.02 | PASS | J15 committed cutover/restore and J13 migration preserve existing state; Stage VIII missing-condition legacy rest case. |
| CON-01.03 | PASS | C: condition_bounds_and_fractions; J13 fractional harm and invalid storage. |
| CON-01.04 | PARTIAL | J13 constraints and J2.2 ownership/deletion passed; explicit condition-row cascade not separately asserted in Coal. |
| CON-02.01 | PASS | C: passive_full_recovery, bed_rest_full_recovery, independent_recovery, split_interval_equivalence/no_stacked_recovery; J13 offline parity. |
| CON-02.02 | PASS | C: passive_full_recovery, bed_rest_full_recovery, independent_recovery, split_interval_equivalence/no_stacked_recovery; J13 offline parity. |
| CON-02.03 | PASS | C: passive_full_recovery, bed_rest_full_recovery, independent_recovery, split_interval_equivalence/no_stacked_recovery; J13 offline parity. |
| CON-02.04 | PASS | C: passive_full_recovery, bed_rest_full_recovery, independent_recovery, split_interval_equivalence/no_stacked_recovery; J13 offline parity. |
| CON-03.01 | PARTIAL | C: idle_and_travel_recovery (passive context only); not separate shopping/dialogue UI interactions. |
| CON-03.02 | PASS | C: idle_and_travel_recovery; R: ordinary and debug travel only award actual elapsed passive recovery. |
| CON-03.03 | PASS | C: physical_mental_combined_contexts; J13 physical/mental suppression; J2.3 mental/combined parity. |
| CON-03.04 | PARTIAL | Existing tutorial/Stage VIII regressions green; distinct live free-play combat recovery not exercised. |
| CON-04.01 | PASS | C partial_rest_retains_gains/full_condition_no_rest/slowest_condition_sets_deadline; R rest HTTP cases and J13 partial rest. |
| CON-04.02 | PASS | C partial_rest_retains_gains/full_condition_no_rest/slowest_condition_sets_deadline; R rest HTTP cases and J13 partial rest. |
| CON-04.03 | PASS | J13 legacy freeze and promised restoration; persisted passive/offline equivalence; J15 cutover restore. |
| CON-04.04 | PARTIAL | R rest status/stop and existing browser controls passed; not a dedicated Coal rest-completion audio notification test. |
| CON-05.01 | PASS | C normal_low_depleted_rates, crossing_twenty_and_zero, normal_low_excess_expenditure, split_cost_equivalence, idle_no_overexertion; J13 fractional harm. |
| CON-05.02 | PASS | C normal_low_depleted_rates, crossing_twenty_and_zero, normal_low_excess_expenditure, split_cost_equivalence, idle_no_overexertion; J13 fractional harm. |
| CON-05.03 | PASS | C normal_low_depleted_rates, crossing_twenty_and_zero, normal_low_excess_expenditure, split_cost_equivalence, idle_no_overexertion; J13 fractional harm. |
| CON-05.04 | PASS | C normal_low_depleted_rates, crossing_twenty_and_zero, normal_low_excess_expenditure, split_cost_equivalence, idle_no_overexertion; J13 fractional harm. |
| CON-05.05 | PASS | C normal_low_depleted_rates, crossing_twenty_and_zero, normal_low_excess_expenditure, split_cost_equivalence, idle_no_overexertion; J13 fractional harm. |
| CON-05.06 | PARTIAL | C depleted_reserve_accounting/exact_saturation; J2.1 discarded unmet cost; actual zero-reserve Coal finish not separately tested. |
| CON-06.01 | PASS | C continuous_condition_multiplier; E exact 232.65s fixture. |
| CON-06.02 | PASS | C single_relevant_modifier, E workload fixture and external/avoidable weights; W freeze single-condition duration. |
| CON-06.03 | PARTIAL | W no combined stacking; E action metadata/Focus; precision-specific full penalty audit not a separate assertion. |
| ACT-01.01 | PASS | J2.3 owner lock/shared rest/travel exclusion; J2.4 shared dispatch; H active Coal travel refused. |
| ACT-01.02 | PASS | H real start/break/resume/decision/resolution/correction/terminal; W offline checkpoint state transitions. |
| ACT-01.03 | PASS | W independent per-ms oracle/split requests; J2.4 offline parity; H shared /activity settles offline. |
| ACT-01.04 | PASS | H parallel acceptance (one 200/one 409), concurrent exact start and choice receipt replay; J2.3 duplicate effects and rollback. |
| ACT-02.01 | PARTIAL | E frozen condition/efficiency fixture; H reviewed equipment/approach and exact plan persisted; changing each input mid-run not independently tested. |
| ACT-02.02 | PARTIAL | E exact level20 .94 result; minimum 0 case; difference100 .70 and below-requirement full boundary sweep absent. |
| ACT-02.03 | PASS | E Coal exact reference efficiency fixture: 232650ms, 9024/1000 STA. |
| ACT-02.04 | DEFERRED | Pump/Records runtime expressly gated; no claim from Coal. |
| ACT-02.05 | DEFERRED | Pump/Records runtime expressly gated; no claim from Coal. |
| ACT-03.01 | PASS | W approved Coal base workloads, nondivisible debit and per-ms oracle; exact resource debit including fractions. |
| ACT-03.02 | PASS | W offline checkpoint waiting and break recovery; H progress frozen at 4000ms during break and exact workload XP. |
| ACT-03.03 | PASS | W timed immediate incident costs exactly once; H failed skilled plus mandatory correction and three work effects. |
| ACT-03.04 | PASS | W nondivisible debit/discarded unmet cost; J2.4 confirmed abandonment retains expenditure; H abandonment unpaid. |
| ACT-04.01 | PASS | J2.4 work/break/resume chronology and paused restrictions; W break recovery; H world deadline test includes break. |
| ACT-04.02 | PASS | H explicit resume, no progress across elapsed break; B reload while paused and explicit resume. |
| ACT-04.03 | PASS | H urgent medium elapsed 301s/376s through break, Poor/Failed; prestart quote/start and no earlier productive work. |
| ACT-05.01 | PASS | H resolving incident before due, pending outcome hidden; W immediate/timed resolution and bounded projection. |
| ACT-05.02 | PASS | H abandonment during committed action rejected (409) until resolution; approved framework requires committed action resolves first; no automatic abandon. |
| ACT-05.03 | PASS | W offline mandatory checkpoint stops, waiting never resumes; H exact 10s decision and correction. |
| ACT-05.04 | PASS | H advance corrected resolution + remaining workload; shared /activity settles, exact payment/XP. |
| GEN-01.01 | PASS | D1 exact approved definition, candidate validation, immutable snapshot and three-family reference catalogue; H only Coal activated, no runtime authored AI. |
| GEN-01.02 | PASS | D1 exact approved definition, candidate validation, immutable snapshot and three-family reference catalogue; H only Coal activated, no runtime authored AI. |
| GEN-01.03 | PASS | D1 exact approved definition, candidate validation, immutable snapshot and three-family reference catalogue; H only Coal activated, no runtime authored AI. |
| GEN-01.04 | PASS | D1 exact approved definition, candidate validation, immutable snapshot and three-family reference catalogue; H only Coal activated, no runtime authored AI. |
| GEN-02.01 | PASS | G classification inclusive thresholds, feasible 2–2–2, fallback, retained/reserved across level changes and empty catalogue (pure selector scope). |
| GEN-02.02 | PASS | G classification inclusive thresholds, feasible 2–2–2, fallback, retained/reserved across level changes and empty catalogue (pure selector scope). |
| GEN-02.03 | PASS | G classification inclusive thresholds, feasible 2–2–2, fallback, retained/reserved across level changes and empty catalogue (pure selector scope). |
| GEN-02.04 | PASS | G classification inclusive thresholds, feasible 2–2–2, fallback, retained/reserved across level changes and empty catalogue (pure selector scope). |
| GEN-03.01 | PASS | G eligibility/workplace, feasible distribution, category fallback, strict history/proximity priority, sorted one draw, exhaustive small-pool oracle and no-history-advance empty pool (pure). |
| GEN-03.02 | PASS | G eligibility/workplace, feasible distribution, category fallback, strict history/proximity priority, sorted one draw, exhaustive small-pool oracle and no-history-advance empty pool (pure). |
| GEN-03.03 | PASS | G eligibility/workplace, feasible distribution, category fallback, strict history/proximity priority, sorted one draw, exhaustive small-pool oracle and no-history-advance empty pool (pure). |
| GEN-03.04 | PASS | G eligibility/workplace, feasible distribution, category fallback, strict history/proximity priority, sorted one draw, exhaustive small-pool oracle and no-history-advance empty pool (pure). |
| GEN-03.05 | PASS | G eligibility/workplace, feasible distribution, category fallback, strict history/proximity priority, sorted one draw, exhaustive small-pool oracle and no-history-advance empty pool (pure). |
| GEN-03.06 | PASS | G eligibility/workplace, feasible distribution, category fallback, strict history/proximity priority, sorted one draw, exhaustive small-pool oracle and no-history-advance empty pool (pure). |
| GEN-04.01 | PARTIAL | G initial three-family exception tested in pure model; H actual staged rollout is one Coal offer only, other two intentionally gated. |
| GEN-04.02 | PASS | G initial mode never promotes generic fixtures, three disabled positions pure; H only one offered Coal slot, no next families. |
| GEN-04.03 | PASS | G initial mode never promotes generic fixtures, three disabled positions pure; H only one offered Coal slot, no next families. |
| GEN-05.01 | PASS | D1 exact novice min0/recommended5/rank0/profile recommendations and incompatible equipment/inputs; G rejects effective-only and invalid progression. |
| GEN-05.02 | PASS | D1 exact novice min0/recommended5/rank0/profile recommendations and incompatible equipment/inputs; G rejects effective-only and invalid progression. |
| GEN-05.03 | PASS | D1 exact novice min0/recommended5/rank0/profile recommendations and incompatible equipment/inputs; G rejects effective-only and invalid progression. |
| GEN-05.04 | PASS | D1 exact novice min0/recommended5/rank0/profile recommendations and incompatible equipment/inputs; G rejects effective-only and invalid progression. |
| GEN-06.01 | PASS | G direct per-employer independent pure generation and retained board; H same direct through decline/leave/revisit, hidden independent replacement. |
| GEN-06.02 | PASS | G direct per-employer independent pure generation and retained board; H same direct through decline/leave/revisit, hidden independent replacement. |
| GEN-06.03 | PASS | G direct per-employer independent pure generation and retained board; H same direct through decline/leave/revisit, hidden independent replacement. |
| GEN-07.01 | PASS | H concurrent accept, reserved original, cancel exact same offer/coins/progression, independent board/direct; Eo shared one accepted. |
| GEN-07.02 | PASS | H concurrent accept, reserved original, cancel exact same offer/coins/progression, independent board/direct; Eo shared one accepted. |
| GEN-07.03 | PASS | H source-specific replacement, no-incident and corrected settlement, Poor/Failed/Abandon; injected history constraint forces whole rollback and retry; exact historical receipts. This is transaction-failure recovery, not a forced OS crash. |
| GEN-07.04 | PASS | H source-specific replacement, no-incident and corrected settlement, Poor/Failed/Abandon; injected history constraint forces whole rollback and retry; exact historical receipts. This is transaction-failure recovery, not a forced OS crash. |
| UI-01.01 | PASS | B actual map/board/Depot, actionable notice, desktop/mobile 390px, icon and frame checks. |
| UI-01.02 | PASS | B actual map/board/Depot, actionable notice, desktop/mobile 390px, icon and frame checks. |
| UI-01.03 | PARTIAL | B primary objective, supplied icons and accepted requirements not repeated; source structure and known-condition API checks, not each displayed field across every notice. |
| UI-01.04 | PARTIAL | B actual preview/time/STA; H stale worse quote rejected, incident action costs/choice. Every chance across all ranks/attributes not exercised live. |
| UI-01.05 | PASS | H hidden condition/known notice + inspection/cancel retention, both selected/no-incident masked, /activity and /city same checkpoint, resolving outcome hidden. |
| LIFE-01.01 | PASS | H new episode notification, Current projection, no productive activity on acceptance/report; B Current Journal. |
| LIFE-01.02 | PARTIAL | H accepted timed travel, free cancel; prestart rest/eating in accepted state not separately exercised (no new food system). |
| LIFE-01.03 | PASS | Eo and H single accepted, exact free cancellation, owner/location report, inspect/prepare/start; B correct physical path, no redundant confirm. |
| LIFE-02.01 | PASS | Eo and H single accepted, exact free cancellation, owner/location report, inspect/prepare/start; B correct physical path, no redundant confirm. |
| LIFE-02.02 | PASS | Eo and H single accepted, exact free cancellation, owner/location report, inspect/prepare/start; B correct physical path, no redundant confirm. |
| LIFE-02.03 | PARTIAL | Eo wrong location/equipment and H wrong report/inspect, stale offer, unauthorized/revision; full live ineligibility/approach sweep not run. |
| LIFE-03.01 | PASS | H all required phases and explicit failure/abandonment; B work/break/decision/settlement. |
| LIFE-03.02 | PASS | H wages/XP/immutable history; user closure supersedes old archived Journal outcome clause: remove Current on terminal, no ordinary archive; B terminal removal. |
| LIFE-03.03 | PARTIAL | D1 all 27/24 exact approved lines; H report variant persists and direct request differs consecutively. Not every live interaction variant/override reloaded. |
| LIFE-03.04 | PARTIAL | D1 all 27/24 exact approved lines; H report variant persists and direct request differs consecutively. Not every live interaction variant/override reloaded. |
| INC-01.01 | PASS | E exact selection weights/no incident; H 4s break + 6s resume triggers once, repeated status and correction/offline completion; no-incident direct continues. |
| INC-01.02 | PARTIAL | E actual Coal D>10s exact trigger10; 8s/10s/11s synthetic boundary fixture not executed (real Coal never that short). |
| INC-01.03 | PASS | E exact selection weights/no incident; H 4s break + 6s resume triggers once, repeated status and correction/offline completion; no-incident direct continues. |
| INC-01.04 | PASS | E exact selection weights/no incident; H 4s break + 6s resume triggers once, repeated status and correction/offline completion; no-incident direct continues. |
| INC-02.01 | PARTIAL | E exact base55/40/5 and rankII careful F25 multiplier; D1 authored factors. Full rank0/I/VI and all approach/condition combinations not asserted. |
| INC-02.02 | PARTIAL | E exact base55/40/5 and rankII careful F25 multiplier; D1 authored factors. Full rank0/I/VI and all approach/condition combinations not asserted. |
| INC-02.03 | PASS | E external weights unaffected and suppression to none, handcart compatibility and cooldown tests. |
| INC-02.04 | PARTIAL | E nonnegative exact mass and total for base/modified fixtures; despite test name 'cap', no fixture actually exceeds ordinary80. Cap priority untested. |
| INC-02.05 | UNTESTED | No executed exact 14.85/20/5/60.15 worked fixture. |
| INC-03.01 | PASS | D1 exact ten ordinary rows and classification/weights metadata; E Coal 40/3 entries; reference-only Pump/Records. |
| INC-03.02 | PASS | E manual incompatible cart weight0, eligible dark5 and cooldown suppression; B Coal Strange Markings; no Hidden Letter activation. |
| INC-03.03 | PASS | E manual incompatible cart weight0, eligible dark5 and cooldown suppression; B Coal Strange Markings; no Hidden Letter activation. |
| INC-04.01 | PARTIAL | E ordinary blocked at1 eligible at2; dark blocked at1 and eligible when both 5/30 satisfied. Separate 4/5 and 29/30 boundary isolation and live cooldown sequences absent. |
| INC-04.02 | PARTIAL | E ordinary blocked at1 eligible at2; dark blocked at1 and eligible when both 5/30 satisfied. Separate 4/5 and 29/30 boundary isolation and live cooldown sequences absent. |
| INC-04.03 | PARTIAL | H terminal paths and one trigger; E ordinal boundary fixture. No sequence proving failed/abandoned exclusion and ignored versus untriggered selection over repeated jobs; cross-profession deferred. |
| INC-04.04 | PARTIAL | H terminal paths and one trigger; E ordinal boundary fixture. No sequence proving failed/abandoned exclusion and ignored versus untriggered selection over repeated jobs; cross-profession deferred. |
| INC-05.01 | PASS | D1 exact 30 action rows/profile and resource metadata; H actual skilled/correction; B Strange15/2. |
| INC-05.02 | PARTIAL | W immediate effect once, H failed skilled costs retained and correction; no live sweep of every approach/equipment modifier or all ordinary correction profiles. |
| INC-05.03 | PARTIAL | W immediate effect once, H failed skilled costs retained and correction; no live sweep of every approach/equipment modifier or all ordinary correction profiles. |
| INC-06.01 | DEFERRED | Worked stubborn-valve fixtures are Pump-specific; no Pump implementation authorized. |
| INC-06.02 | DEFERRED | Worked stubborn-valve fixtures are Pump-specific; no Pump implementation authorized. |
| INC-06.03 | PARTIAL | D1 action metadata and E Safe100, Skilled75/25, Risky50/80, hazardous95; exact lower/upper/attribute sweep not run. |
| INC-06.04 | PARTIAL | D1 action metadata and E Safe100, Skilled75/25, Risky50/80, hazardous95; exact lower/upper/attribute sweep not run. |
| INC-06.05 | PARTIAL | H real server commitment and stale revision/receipt guards; not a live changed displayed chance fixture. |
| INC-07.01 | PARTIAL | E Focus full/depleted endpoints for Skilled; exact STA80/COM50/F25/Stress20 and middle penalty anchors not independently executed. |
| INC-07.02 | PARTIAL | E Focus full/depleted endpoints for Skilled; exact STA80/COM50/F25/Stress20 and middle penalty anchors not independently executed. |
| INC-07.03 | DEFERRED | Regulator fixture is Pump-specific. |
| INC-07.04 | PASS | D1 exact Focus flags for all ten Skilled, pressure Risky only, Safe/corrections excluded. |
| INC-07.05 | PARTIAL | E exact action costs/probability functions and W no duplicate harm; full Focus cross-modifier matrix not separately asserted. |
| INC-08.01 | PARTIAL | D1 exact authored outcomes; E torn/cart/unstable loss and correction flags; H live torn Skilled failure + guaranteed correction only. All live Coal risky failures/corrections not executed. |
| INC-08.02 | PARTIAL | D1 exact authored outcomes; E torn/cart/unstable loss and correction flags; H live torn Skilled failure + guaranteed correction only. All live Coal risky failures/corrections not executed. |
| INC-08.03 | PARTIAL | D1 exact authored outcomes; E torn/cart/unstable loss and correction flags; H live torn Skilled failure + guaranteed correction only. All live Coal risky failures/corrections not executed. |
| INC-08.04 | PARTIAL | H duplicate choice replay, abandonment during resolution rejected, correction after failure; early-correction rejection not separately asserted. |
| INC-09.01 | PASS | H one persistent incident notification at actual 10s trigger; initial snapshot hidden and no incident. |
| INC-09.02 | PARTIAL | H persisted decision and one notice, B reconnect/decision; notification link navigation, permission granted/denied, hidden-tab delivery and dismissal/resolution combinations not directly exercised by Coal test. |
| INC-09.03 | PARTIAL | H persisted decision and one notice, B reconnect/decision; notification link navigation, permission granted/denied, hidden-tab delivery and dismissal/resolution combinations not directly exercised by Coal test. |
| INC-09.04 | PARTIAL | H persisted decision and one notice, B reconnect/decision; notification link navigation, permission granted/denied, hidden-tab delivery and dismissal/resolution combinations not directly exercised by Coal test. |
| INC-09.05 | PASS | H no pre-trigger/dark selection leak; approved framework explicitly limits notifications to supported open browser, no closed-browser push added. |
| SET-01.01 | PASS | D1 all nine wages (25/29/28,30/35/33,35/40/39) and immutable snapshot, H contract exact cancel/history. |
| SET-01.02 | PASS | D1 all nine wages (25/29/28,30/35/33,35/40/39) and immutable snapshot, H contract exact cancel/history. |
| SET-01.03 | PASS | D1 base wages; R initial rent one debit and unchanged home semantics, no new economy. |
| SET-02.01 | PASS | E five performance ratings/settlement formula; H actual corrected and direct, Poor28/Failed18, abandonment0. |
| SET-02.02 | PARTIAL | E failed half-progress8, residual30pp wage30→11, wage39→14, loss10pp Poor24; exact usable0/1/.75 and cumulative clamp full sweep not run. |
| SET-02.03 | PARTIAL | E failed half-progress8, residual30pp wage30→11, wage39→14, loss10pp Poor24; exact usable0/1/.75 and cumulative clamp full sweep not run. |
| SET-02.04 | PASS | H failed deadline wage18 retains usable fraction, corrected settlement exact, history-write rollback and repeat status; E half-up fixtures. |
| SET-02.05 | PARTIAL | H exact workload+action XP and partial abandonment; failed-usable fraction variation with identical productive work not explicitly compared. |
| SET-03.01 | PASS | E exact all outcome fixtures: standard225 Excellent, 240001 Satisfactory, minor/major and incomplete, urgent caps. |
| SET-03.02 | PARTIAL | E careful pre-existing torn and no additional loss Excellent; H corrected job retains actual earned XP/pay; all pre-existing faults not independently settled live. |
| SET-03.03 | PASS | D1 all three careful objective pairs exact reference metadata; E Coal careful no time cap; other families runtime deferred. |
| SET-03.04 | PARTIAL | E abandonment first and urgent cap boundary; no explicit worse independent outcome combined with overdue case. |
| SET-04.01 | PASS | D1 objectiveTerms all demands; E exact 192/300/300001/375/375001ms-scaled boundary outcomes and careful900s; H 301/376 seconds. |
| SET-04.02 | PASS | D1 objectiveTerms all demands; E exact 192/300/300001/375/375001ms-scaled boundary outcomes and careful900s; H 301/376 seconds. |
| SET-04.03 | PASS | D1 objectiveTerms all demands; E exact 192/300/300001/375/375001ms-scaled boundary outcomes and careful900s; H 301/376 seconds. |
| SET-04.04 | PASS | H break and committed incident elapsed through settlement; no auto termination at overdue break, resumed and settled. |
| XP-01.01 | PASS | P approved 101-row doc exact equality, 100 strict marginal increments, below/at/above all levels, exact fractional carry and 9m cap across eight Majors. |
| XP-01.02 | PASS | P approved 101-row doc exact equality, 100 strict marginal increments, below/at/above all levels, exact fractional carry and 9m cap across eight Majors. |
| XP-01.03 | PASS | P approved 101-row doc exact equality, 100 strict marginal increments, below/at/above all levels, exact fractional carry and 9m cap across eight Majors. |
| XP-02.01 | PASS | E 4min equivalent600/400/300/200/100 floor, half200; base unchanged by 180s adjusted plan; H workload+action exact ledger. |
| XP-02.02 | PASS | E 4min equivalent600/400/300/200/100 floor, half200; base unchanged by 180s adjusted plan; H workload+action exact ledger. |
| XP-02.03 | PARTIAL | H exact completed/corrected workload and abandonment positive partial practice, Failed paid; explicit numerical failed and abandoned XP formula for each phase absent. |
| XP-03.01 | DEFERRED | Non-novice difficulty execution not authorized; only novice ×1 exercised. |
| XP-03.02 | PARTIAL | E approved novice anchors raw0/5/10/15/25/50/100, +20 floor; intermediate d−3/−1 and d+30/midpoint sweep not executed. |
| XP-03.03 | PARTIAL | E approved novice anchors raw0/5/10/15/25/50/100, +20 floor; intermediate d−3/−1 and d+30/midpoint sweep not executed. |
| XP-03.04 | PASS | E exact [600,400,300,200,100,100,100] fixture. |
| XP-03.05 | PARTIAL | H persisted start and commitment XP values; no deliberate raw-level mutation between the two samples. |
| XP-04.01 | PARTIAL | D1 all action metadata, E direct safe25, failed patch37.5, risky0; all success/failure numerical allocations not independently run. |
| XP-04.02 | PARTIAL | E failed patch37.5/direct safe25; H correction adds no extra action XP; Force is Pump-specific and unrun, patch success50 metadata only. |
| XP-04.03 | PARTIAL | E nonpractice0 and H repeated choice no duplicate, B Strange; no exact zero-XP assertion for actual Strange/abort-before-execution separate from test scope. |
| XP-05.01 | PARTIAL | H exact Industry ledger and no independent specialization XP; wheel repair runtime not exercised. |
| XP-05.02 | DEFERRED | Future authored split allocations not approved for this slice. |
| XP-05.03 | PASS | P canonical persisted rank (not XP) map; H qualification independent of XP. |
| XP-06.01 | PARTIAL | P 2250+400=2650 raw5, fractional threshold/cap; E 600 XP fixture, explicit 63 surplus display not asserted. |
| XP-06.02 | PASS | P cap and exact fractions; H independent repeated job payment and unchanged progression mechanism. No new repetition/decay gate. |
| XP-06.03 | PASS | H duplicate historical receipts, history write rollback, one wage/XP update, failed/abandoned history and source replacement. |
| XP-07.01 | PASS | P exact six origin grants and all stored values, reversible once-only +1; P3 real creation/nine branch paths and concurrent replay. |
| XP-07.02 | PASS | P exact six origin grants and all stored values, reversible once-only +1; P3 real creation/nine branch paths and concurrent replay. |
| XP-07.03 | PARTIAL | P actual raw values and R character sheet assertions; full rendered old-save provenance display sweep not run. |
| XP-07.04 | PARTIAL | P3 real tutorial grants, rewind and no duplicate; R combat/tutorial regressions, not a dedicated across-all-origins no-extra-loot assertion. |
| XP-07.05 | PASS | P malformed grants/ranks fail closed; P3 real migration rollback/replay/rewind/deletion and parallel route commands. |
| SPEC-01.01 | PASS | P exact eight/28 catalogue, First Aid no Trauma; D1 canonical progression identities. |
| SPEC-01.02 | PARTIAL | P legacy compatibility/catalogue and existing inventory tests; no complete legacy item/branch-access audit in closure. |
| SPEC-01.03 | PARTIAL | P legacy compatibility/catalogue and existing inventory tests; no complete legacy item/branch-access audit in closure. |
| SPEC-02.01 | PASS | P all six origin specialization rank I; P3 real migration and nine branches preserve ranks. |
| SPEC-02.02 | PASS | H Coal successful direct/board qualification and rank I; Pump/Records runtime deferred. |
| SPEC-02.03 | PARTIAL | H Poor/Failed new characters rank0 and successful Hauling I; abandonment of already-qualified character records zero pay; explicit rank0 abandonment + high Major no auto rank not separate fixture. |
| SPEC-03.01 | PARTIAL | P exact threshold [0,0,15,30,50,65,80] data; rank II–VI gating execution deferred. |
| SPEC-03.02 | DEFERRED | Future higher-rank authored content/breakthroughs not authorized, no new qualification systems. |
| SPEC-03.03 | DEFERRED | Future higher-rank authored content/breakthroughs not authorized, no new qualification systems. |
| SPEC-04.01 | DEFERRED | Future higher-rank authored content/breakthroughs not authorized, no new qualification systems. |
| SPEC-04.02 | DEFERRED | Future higher-rank authored content/breakthroughs not authorized, no new qualification systems. |
| SPEC-04.03 | DEFERRED | Future higher-rank authored content/breakthroughs not authorized, no new qualification systems. |
| REF-01.01 | PASS | D1 exact nine workload triples and seven equipment/three approach factors. Other-family data only. |
| REF-01.02 | PASS | D1 exact nine workload triples and seven equipment/three approach factors. Other-family data only. |
| REF-01.03 | PARTIAL | B employer equipment preview/selection, Eo local options; not a dedicated inventory before/after equipment ownership assertion. |
| REF-01.04 | PASS | D1 exact three workplace/employer/Major/spec pairs, B only Coal scene uses existing layout; no additional minigames. |
| REF-02.01 | PASS | D1 all nine exact notice texts and guards; H hidden conditions and disclosed notice tested. |
| REF-02.02 | PARTIAL | D1 exact 24 employer/27 player lines and approved contextual variants, H actual dialogue persistence/no consecutive request repeat. All live context/outcome/pay lines not exercised. |
| REF-02.03 | PARTIAL | D1 exact 24 employer/27 player lines and approved contextual variants, H actual dialogue persistence/no consecutive request repeat. All live context/outcome/pay lines not exercised. |
| REF-02.04 | PASS | D1 exact three careful objective pairs; B optional bonus displayed without extra interactions. |
| REF-03.01 | PASS | D1 exact ten incidents/30 action rows, source descriptions, metadata, flags and base XP. |
| REF-03.02 | PARTIAL | D1 authored data, E Coal outcomes/cost/chance, H torn skilled/correction, B dark choice; complete live action/eligibility sweep absent. |
| REF-03.03 | PARTIAL | D1 authored data, E Coal outcomes/cost/chance, H torn skilled/correction, B dark choice; complete live action/eligibility sweep absent. |
| REF-03.04 | DEFERRED | Records-specific context; no activation. |
| REF-04.01 | PASS | D1 three exact Strange Markings descriptions and shared identity/action data; B actual Examine15s/2COM choice. |
| REF-04.02 | PARTIAL | B actual Strange resolution then ordinary settlement; no exact before/after XP/quest/item/flag comparison for this particular choice. |
| REF-05.01 | PASS | E exact 180s/12 +45s/2 =225s/14, wage33 Excellent, raw0 600+25XP pure fixture. |
| REF-05.02 | DEFERRED | Pump/Records worked execution examples not authorized in closure. |
| REF-05.03 | DEFERRED | Pump/Records worked execution examples not authorized in closure. |
| REF-05.04 | PASS | H exact 10s counted in productive plan, explicit preparation, exact XP arithmetic/notice/settlement/source replacement. |
| NAR-01.01 | PASS | D1 authored dark catalogue only Strange Markings and H/B only that runtime; no Hidden Letter/fake quest added. |
| NAR-01.02 | DEFERRED | Future meaningful discovery/quest narrative not authorized; Chronicle empty. |
| NAR-01.03 | DEFERRED | Future meaningful discovery/quest narrative not authorized; Chronicle empty. |
| QA-01.01 | PASS | Verified PR base and main both 33a4ca78ccdf4624580fec622335896dcd0a5b60; shared J1/J2/P3 checks run; single shared Activity/Condition runtime used. |
| QA-01.02 | PASS | H parallel requests, owner, exact replay, rollback, physical backup/restore; J13/J2/J15/P3 regressions. No forced process-kill claim. |
| QA-01.03 | PARTIAL | B actual desktop/390px, reload/incident/settlement, R 74 and inventory/map/HUD/type/build green. Hidden-tab browser notification untested; Workshop failed, optional Guther source assertion fails separately. |
| QA-01.04 | PASS | This record links all 204 source groups to executed evidence or explicit limitations. |

## 5. Merge decision

The requested eight implementation changes are present and the focused Coal lifecycle, persistence, backup/restore and real browser workflow pass. The full acceptance register is not exhausted: the partial/untested entries above are open evidence gaps, especially rare ordinary action paths, cooldown sequences, short-duration/Focus/cap fixtures, permission/hidden-tab notification paths and manual audio mix. The separately deferred Workshop failure remains, and the informational Guther source assertion is still red after the Stage I copy correction. No claim that every applicable design requirement is closed. No merge approval requested on incomplete evidence; explicit owner approval remains mandatory. Other professions remain gated.

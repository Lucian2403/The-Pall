# Coal Unloading — closure evidence (15 December 2026 update)

PR [#95](https://github.com/Lucian2403/The-Pall/pull/95), tested implementation head `7f503bc98fcb0d3bca353a2485f5a84d000c1dc1`; main/base `33a4ca78ccdf4624580fec622335896dcd0a5b60` verified against the repository ref. The evidence-only commit does not modify runtime/test sources. No deployment, production migration, merge, Pump or Records activation. Do not equate passing the Coal vertical slice with exhausting the full multi-family design matrix.

## Stabilization update — 15 December 2026

Stacked [PR #97](https://github.com/Lucian2403/The-Pall/pull/97) → [PR #95](https://github.com/Lucian2403/The-Pall/pull/95) → main. Both remain drafts, unmerged. All database tests used disposable isolated CI databases, never the owner character or local/production data.

- **RNG**: [production incident audit 49489717585](https://github.com/Lucian2403/The-Pall/actions/runs/49489717585/job/152353116240), tested `6b3f816f72d7d2be13fd9f5678a86c6f1d4c4255`: PASS production drawBelow(randomBytes rejection sampling), 360000 selections, independent per-incident oracle and exact cooldown boundaries; PASS 120 consecutive API/persistence lifecycles, actual random selection, replay, checkpoints at 9999/10000ms, breaks, offline blocking, resolution, settlement and cooldown ordinals; PASS real Chromium two production-random incidents, automatic checkpoint, refresh, navigation and network interruption. Earlier [audit 49342795423](https://github.com/Lucian2403/The-Pall/actions/runs/49342795423), [stabilization audit 49488836776](https://github.com/Lucian2403/The-Pall/actions/runs/49488836776) and [expanded audit 49489362864](https://github.com/Lucian2403/The-Pall/actions/runs/49489362864) also passed. Deterministic supplemental outcome fixtures are explicitly separate from real RNG.
- **BOUNDARY**: [Free Play 49488836896](https://github.com/Lucian2403/The-Pall/actions/runs/49488836896), tested `58d9dd145aa57cd0f83129b4108abc721fd8db32`, passed expanded game-core employment rule fixtures, including exact shortened-work checkpoint, efficiency, cap overflow, worked probability example, independent dark boundaries, Focus, interpolation and usable wages.
- **OUTCOME**: [Free Play 49489362881](https://github.com/Lucian2403/The-Pall/actions/runs/49489362881/job/152351912172), tested `a17a771ccad82783ae972cc52b1739250201c931`, PASS 18 isolated API/PostgreSQL paths: all 15 ordinary profile/outcome branches, four corrections, both dark choices, pretrigger abandonment, early correction refusal, exact costs/XP/settlement and notification read does not resolve. Pure all-ten authored action metadata tested; Pump/Records runtime not enabled.
- **HIDDEN**: [Free Play 49489717489](https://github.com/Lucian2403/The-Pall/actions/runs/49489717489/job/152353115674), tested `6b3f816f72d7d2be13fd9f5678a86c6f1d4c4255`: PASS native notification in real hidden Chromium tab with granted permission, one event, persisted link opens mandatory incident; repeat OUTCOME, 74 PostgreSQL, pre/post closure backup/restore, local capability/security and real wallet zero→1234→refresh→actual wages. Scheduler tests include granted/denied permission and no hidden rest polling. The genuine defect was hidden-tab deadline suppression even with approved permission. Shared scheduler now allows only active employment deadline/confirmation with granted permission; no idle polling, no closed browser or frozen OS delivery guarantee, no probability/mechanics change.
- **Wallet**: original browser fixture omitted the actual rewind capability registration. Added real guarded route and existing clinic fixture, explicit local environment, owner/foreign/anonymous/prod/nonloopback assertions. No production authorization changes. Real persisted wallet and earned wage assertions passed.
- **Narrative**: two Dogman narration beats reconciled to later owner-approved second-person standard (22 October); original spoken dialogue unchanged. Exact arrival assertion added. Guther class token assertions now verify both actual controls, original line and callback. Canonical-copy gate is blocking in HUD workflow; [HUD 49489717675](https://github.com/Lucian2403/The-Pall/actions/runs/49489717675) passed.
- **Workshop**: historical Dogman and Guther failures resolved. Subsequent obsolete Stitcher and inline rewind guard assertions corrected against actual shared authorization, with direct guard behavior matrix and existing API checks. [Workshop 49489717466](https://github.com/Lucian2403/The-Pall/actions/runs/49489717466) passed those gates but stopped at another Stage VI assertion of the superseded inline guard. `7c990a4e70d9e04ea21f36f2812c41bc60e2eace` changes only that test, retaining all health/restoration and earlier-progress checks. [Workshop 49490114365](https://github.com/Lucian2403/The-Pall/actions/runs/49490114365) is the rerun.
- **Other workflows** on `6b3f816f72d7d2be13fd9f5678a86c6f1d4c4255`: [inventory 49489717500](https://github.com/Lucian2403/The-Pall/actions/runs/49489717500), [frontend 49489717616](https://github.com/Lucian2403/The-Pall/actions/runs/49489717616), [Millhand V 49489717478](https://github.com/Lucian2403/The-Pall/actions/runs/49489717478), all PASS. Production build within Free Play/HUD passed. Final Stage VI test-only revision reruns [Free Play 49490114261](https://github.com/Lucian2403/The-Pall/actions/runs/49490114261), [RNG 49490114273](https://github.com/Lucian2403/The-Pall/actions/runs/49490114273), [HUD 49490114149](https://github.com/Lucian2403/The-Pall/actions/runs/49490114149), [types 49490114711](https://github.com/Lucian2403/The-Pall/actions/runs/49490114711), [Millhand V 49490114824](https://github.com/Lucian2403/The-Pall/actions/runs/49490114824); completion not yet certified in this record.

**Matrix reconciliation:** 146 PASS, 41 PARTIAL, 17 DEFERRED, 0 UNTESTED, total 204. 26 groups promoted strictly on executed evidence. Sections 1–3 below retain original 14 December evidence for audit history; current results above supersede its failure descriptions. Section 4 is updated in place. Remaining PARTIAL rows record missing independent fixtures, not automatic defects. Genuine remaining Coal verification includes zero-reserve actual completion, full chance/attribute/rank displayed sweep, accepted prestart rest, variant reload, explicit unrelated ledger/inventory/Health comparisons and permission/dismissal combinations. Cross-family counters, actual Pump/Records execution, higher-rank qualifications and future narrative stay outside Coal scope. General shared legacy/UI/combat verification remains separately described per row. No unsupported claim of exhaustive closure.

## 1. Executed verification (historical baseline, 14 December)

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

Source: [employment-acceptance-matrix-v0-1.md](../../docs/05-gameplay/jobs/employment-acceptance-matrix-v0-1.md). The source requirements remain intact. **PASS** = concrete executed evidence for the stated group within approved Coal scope (pure checks are identified where applicable). **PARTIAL** = some explicit tests executed, but at least one named case absent. **UNTESTED** = no matching direct fixture. **DEFERRED** = future family/rank/narrative content outside authorization, not a runtime pass. Original baseline: PASS 120, PARTIAL 66, DEFERRED 17, UNTESTED 1. Updated counts: PASS 146, PARTIAL 41, DEFERRED 17, UNTESTED 0. Workflow failure status remains distinct in section 1; no parent requirement is promoted solely because a related test or workflow passed.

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
| ACT-02.02 | PASS | BOUNDARY exact raw0/20/100 and below-minimum efficiency fixtures; unchanged Coal coefficients. |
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
| INC-01.02 | PASS | BOUNDARY synthetic 8/10/11s workloads trigger at 4/5/10s respectively; actual Coal production uses the ten-second checkpoint. RNG verifies 9999/10000ms. |
| INC-01.03 | PASS | E exact selection weights/no incident; H 4s break + 6s resume triggers once, repeated status and correction/offline completion; no-incident direct continues. |
| INC-01.04 | PASS | E exact selection weights/no incident; H 4s break + 6s resume triggers once, repeated status and correction/offline completion; no-incident direct continues. |
| INC-02.01 | PASS | RNG 360000 actual cryptographic selections per run, all approach/equipment/history cells, independent exact per-incident oracle; BOUNDARY worked probability fixture. |
| INC-02.02 | PASS | RNG all approach/equipment/history cells and independent exact oracle, ranks 0/I/III/VI and condition factors; BOUNDARY exact approved example. |
| INC-02.03 | PASS | E external weights unaffected and suppression to none, handcart compatibility and cooldown tests. |
| INC-02.04 | PASS | BOUNDARY actual cap overflow: external35 retained, avoidable45, dark5, none15; exact mass and nonnegative weights. |
| INC-02.05 | PASS | BOUNDARY exact authored 14.85/20/5/60.15 probability example. |
| INC-03.01 | PASS | D1 exact ten ordinary rows and classification/weights metadata; E Coal 40/3 entries; reference-only Pump/Records. |
| INC-03.02 | PASS | E manual incompatible cart weight0, eligible dark5 and cooldown suppression; B Coal Strange Markings; no Hidden Letter activation. |
| INC-03.03 | PASS | E manual incompatible cart weight0, eligible dark5 and cooldown suppression; B Coal Strange Markings; no Hidden Letter activation. |
| INC-04.01 | PASS | RNG independent per-incident oracle, exact cooldown boundaries and 120 consecutive real API lifecycles per run; ordinary blocked before two eligible completions. |
| INC-04.02 | PASS | BOUNDARY independent dark global4/5 and same29/30 tests; RNG actual persisted cooldown histories. |
| INC-04.03 | PARTIAL | RNG consecutive real settlements/cooldown ordinals and OUTCOME failed/abandoned exclusion cover Coal; cross-profession persistence is not exercised until a second family is authorized. |
| INC-04.04 | PASS | OUTCOME exact pretrigger abandonment produces no trigger history, Ignore records trigger; RNG repeated lifecycles and replay. |
| INC-05.01 | PASS | D1 exact 30 action rows/profile and resource metadata; H actual skilled/correction; B Strange15/2. |
| INC-05.02 | PASS | OUTCOME every Coal action branch, sampled equipment/approaches, exact immediate costs; W one effect; pure authored action cost independent of workload. |
| INC-05.03 | PASS | OUTCOME all four Coal mandatory corrections, cumulative receipts/costs and no duplicate charges or new random roll. |
| INC-06.01 | DEFERRED | Worked stubborn-valve fixtures are Pump-specific; no Pump implementation authorized. |
| INC-06.02 | DEFERRED | Worked stubborn-valve fixtures are Pump-specific; no Pump implementation authorized. |
| INC-06.03 | PASS | BOUNDARY and supplemental all-ten authored incident metadata/action tests; attribute isolation, caps and exact costs; other families data only. |
| INC-06.04 | PARTIAL | BOUNDARY verifies profile caps, lower valid-condition bounds and guaranteed safe outcomes. Literal Focus zero is not reachable with valid reserves under approved formula; no artificial modification of inputs to claim live proof. |
| INC-06.05 | PARTIAL | H real server commitment and stale revision/receipt guards; not a live changed displayed chance fixture. |
| INC-07.01 | PASS | BOUNDARY exact STA80/COM50/F25/Stress20 Focus72 and corresponding penalty fixture. |
| INC-07.02 | PARTIAL | BOUNDARY Focus100/80/72/50/20/10 exact valid inputs, caps; Focus0 is unreachable from valid condition bounds (minimum10); not all adjacent fractional continuity points tested. |
| INC-07.03 | DEFERRED | Regulator fixture is Pump-specific. |
| INC-07.04 | PASS | D1 exact Focus flags for all ten Skilled, pressure Risky only, Safe/corrections excluded. |
| INC-07.05 | PARTIAL | E exact action costs/probability functions and W no duplicate harm; full Focus cross-modifier matrix not separately asserted. |
| INC-08.01 | PASS | OUTCOME all 15 Coal ordinary profile/outcome paths, three Skilled corrections plus cart Risky correction; D1/supplemental tests all-ten authored definitions pure only. |
| INC-08.02 | PASS | OUTCOME actual cart Risky failure correction, no additional roll, exact receipt and costs; other families remain gated. |
| INC-08.03 | PARTIAL | OUTCOME Coal risky outcomes and 10/30pp loss/correction are live-tested; no separate every-path Health comparison; Pump 100pp runtime deferred. |
| INC-08.04 | PASS | OUTCOME early correction refusal, abandonment during resolution refused, exact choice replay, all four actual corrections. |
| INC-09.01 | PASS | H one persistent incident notification at actual 10s trigger; initial snapshot hidden and no incident. |
| INC-09.02 | PASS | HIDDEN native permission-granted real hidden Chromium tab receives one incident event; persisted notification link opens mandatory decision; RNG reconnect/refresh verified. |
| INC-09.03 | PARTIAL | HIDDEN native granted and scheduler denied cases pass; RNG offline persistence/reconnect; actual denied/unsupported browser notification delivery not separately swept. |
| INC-09.04 | PARTIAL | OUTCOME marking notification read does not resolve decision; HIDDEN one event, persisted link; RNG replay/reconnect; A audio preference. Full dismissed-toast/native-permission combination sweep absent. |
| INC-09.05 | PASS | H no pre-trigger/dark selection leak; approved framework explicitly limits notifications to supported open browser, no closed-browser push added. |
| SET-01.01 | PASS | D1 all nine wages (25/29/28,30/35/33,35/40/39) and immutable snapshot, H contract exact cancel/history. |
| SET-01.02 | PASS | D1 all nine wages (25/29/28,30/35/33,35/40/39) and immutable snapshot, H contract exact cancel/history. |
| SET-01.03 | PASS | D1 base wages; R initial rent one debit and unchanged home semantics, no new economy. |
| SET-02.01 | PASS | E five performance ratings/settlement formula; H actual corrected and direct, Poor28/Failed18, abandonment0. |
| SET-02.02 | PASS | BOUNDARY exact failed usable-wage fixture at 0/.5/.75/1 (0/8/11/15 for wage30) and precedence; OUTCOME actual risky losses. |
| SET-02.03 | PARTIAL | BOUNDARY exact zero and usable wage cases; OUTCOME Coal10/30pp live; actual Pump100pp persistence is deferred. |
| SET-02.04 | PASS | H failed deadline wage18 retains usable fraction, corrected settlement exact, history-write rollback and repeat status; E half-up fixtures. |
| SET-02.05 | PASS | OUTCOME actual loss and success branches assert identical workload-credit formula for performed work plus exact action credit, independent of usable fraction. |
| SET-03.01 | PASS | E exact all outcome fixtures: standard225 Excellent, 240001 Satisfactory, minor/major and incomplete, urgent caps. |
| SET-03.02 | PARTIAL | E careful pre-existing torn and no additional loss Excellent; H corrected job retains actual earned XP/pay; all pre-existing faults not independently settled live. |
| SET-03.03 | PASS | D1 all three careful objective pairs exact reference metadata; E Coal careful no time cap; other families runtime deferred. |
| SET-03.04 | PASS | BOUNDARY abandonment precedence and worse outcome with overdue deadline; H actual Poor/Failed deadline cases. |
| SET-04.01 | PASS | D1 objectiveTerms all demands; E exact 192/300/300001/375/375001ms-scaled boundary outcomes and careful900s; H 301/376 seconds. |
| SET-04.02 | PASS | D1 objectiveTerms all demands; E exact 192/300/300001/375/375001ms-scaled boundary outcomes and careful900s; H 301/376 seconds. |
| SET-04.03 | PASS | D1 objectiveTerms all demands; E exact 192/300/300001/375/375001ms-scaled boundary outcomes and careful900s; H 301/376 seconds. |
| SET-04.04 | PASS | H break and committed incident elapsed through settlement; no auto termination at overdue break, resumed and settled. |
| XP-01.01 | PASS | P approved 101-row doc exact equality, 100 strict marginal increments, below/at/above all levels, exact fractional carry and 9m cap across eight Majors. |
| XP-01.02 | PASS | P approved 101-row doc exact equality, 100 strict marginal increments, below/at/above all levels, exact fractional carry and 9m cap across eight Majors. |
| XP-01.03 | PASS | P approved 101-row doc exact equality, 100 strict marginal increments, below/at/above all levels, exact fractional carry and 9m cap across eight Majors. |
| XP-02.01 | PASS | E 4min equivalent600/400/300/200/100 floor, half200; base unchanged by 180s adjusted plan; H workload+action exact ledger. |
| XP-02.02 | PASS | E 4min equivalent600/400/300/200/100 floor, half200; base unchanged by 180s adjusted plan; H workload+action exact ledger. |
| XP-02.03 | PASS | OUTCOME exact performed workload XP plus action credit for all outcomes, pretrigger9999ms abandonment; RNG breaks/settlement replay. |
| XP-03.01 | DEFERRED | Non-novice difficulty execution not authorized; only novice ×1 exercised. |
| XP-03.02 | PASS | BOUNDARY all novice anchors and floor, intermediate integer difference interpolation fixtures. |
| XP-03.03 | PARTIAL | BOUNDARY all integer anchors, sampled interpolation and learning floors; not every fractional midpoint/nonpractice combination executed. |
| XP-03.04 | PASS | E exact [600,400,300,200,100,100,100] fixture. |
| XP-03.05 | PARTIAL | H persisted start and commitment XP values; no deliberate raw-level mutation between the two samples. |
| XP-04.01 | PASS | Supplemental pure all 30 authored action rows and success/failure XP; OUTCOME all 15 Coal ordinary paths; future-family runtime not activated. |
| XP-04.02 | PASS | OUTCOME actual Coal Patch success/failure, zero additional correction XP, Safe costs; pure all-action test verifies authored Pump Force XP too; future-family runtime deferred. |
| XP-04.03 | PASS | OUTCOME exact zero action XP for both dark choices, pretrigger abandonment credits only performed work, replay no duplicate; pure nonpractice rows. |
| XP-05.01 | PARTIAL | OUTCOME wheel repair tested with exact Industry/Hauling credit; no separate all-unrelated-ledger comparison after settlement. |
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
| REF-02.01 | PASS | D1 original nine exact notice texts and guards; H hidden conditions and disclosed notice tested. PR #98 adds two approved Coal notices, exact-copy and compatibility tests plus actual generation evidence below. |
| REF-02.02 | PARTIAL | D1 exact 24 employer/27 player lines and approved contextual variants, H actual dialogue persistence/no consecutive request repeat. All live context/outcome/pay lines not exercised. |
| REF-02.03 | PARTIAL | D1 exact 24 employer/27 player lines and approved contextual variants, H actual dialogue persistence/no consecutive request repeat. All live context/outcome/pay lines not exercised. |
| REF-02.04 | PASS | D1 exact three careful objective pairs; B optional bonus displayed without extra interactions. |
| REF-03.01 | PASS | D1 exact ten incidents/30 action rows, source descriptions, metadata, flags and base XP. |
| REF-03.02 | PASS | OUTCOME all 15 Coal ordinary profile/outcome branches, four corrections and both dark choices; D1 and supplemental all-ten authored data pure only. |
| REF-03.03 | PARTIAL | OUTCOME all Coal action profiles execute; BOUNDARY chance fixtures; displayed chance at every rank/condition combination not live-tested. |
| REF-03.04 | DEFERRED | Records-specific context; no activation. |
| REF-04.01 | PASS | D1 three exact Strange Markings descriptions and shared identity/action data; B actual Examine15s/2COM choice. |
| REF-04.02 | PARTIAL | OUTCOME both Strange Markings choices assert zero action XP, no mid-action coins/journal/XP mutation and correct resume; dedicated before/after inventory/quest/flag comparison absent. |
| REF-05.01 | PASS | E exact 180s/12 +45s/2 =225s/14, wage33 Excellent, raw0 600+25XP pure fixture. |
| REF-05.02 | DEFERRED | Pump/Records worked execution examples not authorized in closure. |
| REF-05.03 | DEFERRED | Pump/Records worked execution examples not authorized in closure. |
| REF-05.04 | PASS | H exact 10s counted in productive plan, explicit preparation, exact XP arithmetic/notice/settlement/source replacement. |
| NAR-01.01 | PASS | D1 authored dark catalogue only Strange Markings and H/B only that runtime; no Hidden Letter/fake quest added. |
| NAR-01.02 | DEFERRED | Future meaningful discovery/quest narrative not authorized; Chronicle empty. |
| NAR-01.03 | DEFERRED | Future meaningful discovery/quest narrative not authorized; Chronicle empty. |
| QA-01.01 | PASS | Verified PR base and main both 33a4ca78ccdf4624580fec622335896dcd0a5b60; shared J1/J2/P3 checks run; single shared Activity/Condition runtime used. |
| QA-01.02 | PASS | H parallel requests, owner, exact replay, rollback, physical backup/restore; J13/J2/J15/P3 regressions. No forced process-kill claim. |
| QA-01.03 | PARTIAL | HIDDEN real background native notification/link, desktop/390px and reload, all six non-Workshop workflows pass on 6b3f816. Workshop progressed past Dogman/Guther/Stitcher/rewind, then stale Stage VI inline-guard source assertion; corrected in 7c990a4, rerun not yet observed complete. |
| QA-01.04 | PASS | This record links all 204 source groups to executed evidence or explicit limitations. |

## 5. Merge decision

The Coal wallet, RNG, incident outcome paths, persistence/migration/physical restore, hidden permission-granted notification and checkpoint recovery now have executed evidence. See the stabilization update for exact revisions and current workflow status. The full matrix remains partially verified; no assertion of complete cross-family or every-case coverage. Workshop must complete its full regression before recommending merge. Explicit owner approval remains mandatory; PR #97 must integrate into PR #95 before PR #95 into main. No deployment, owner database activation or profession expansion is authorized.


## 6. PR #98 — procedural Coal equipment and approved incident narration

**Scope and revisions:** [PR #98](https://github.com/Lucian2403/The-Pall/pull/98), base main `72f3087dda23ba987c1e60368af7d514b7f98a5f`; tested revision `974357437a68539ebfd2e9f6add4b5b6659ae929` (runtime last changed in `c3285f2bbf7ef0a3b4fba7af27b64b9adbb70390`). Prior closure decisions above are historical. This amendment does not activate other professions, modify owner records or change the database schema.

### Implementation and audit

- The family definition owns weighted equipment configurations (25% manual, 35% manual + wheelbarrow, 40% all three) and the two additional exact approved notices. The reference issuer draws equipment independently after candidate selection, using the existing production integer RNG. Every configuration must have a compatible notice; invalid configuration sets fail rather than silently renormalizing. Board, direct and replacement issuance share this path. Explicit historical fixtures remain supported; stored offers are not rerolled or rewritten.
- Existing equipment efficiency, costs, incident selection, correction accounting, cooldown, qualification, wages, progression and settlement remain authoritative. The preparation view shows available equipment and omits the selector for a sole option. Existing dialogue and approved wheelbarrow variant follow the selected equipment availability.
- All fifteen approved ordinary outcome strings are authored in the Coal reference definition. Post-decision UI renders narrative consequences only; the old accounting markup, formatter imports and settlement repetition are removed. Before-decision duration, cost, chance and failure preview remain. Corrective success uses the corresponding authored safe narration without additional roll/practice. Dark action content and persisted accounting/history/receipts remain unchanged. A read adapter supplies canonical narration for old immutable snapshots without rewriting them or altering exact receipt replay.
- The diff review found no additional Activity/Condition engine, parallel generator, duplicate outcome component, schema migration, production data edits or unrelated tutorial changes. The permanent README protocol now explicitly requires removal of obsolete code and concise reporting. The old baseline fixture remains independent; its original metadata is compared after excluding only owner-approved additions, with separate exact checks for those additions. No broad promotion of the historical 204-group matrix is implied.
- Initial CI found an obsolete manual-only notice expectation and a colliding legacy fixture identifier; both test harness issues were corrected and rerun. A connector branch-reference update failed; the active draft branch was created at the verified descendant, with one PR only.

### Executed evidence

| Workflow | Result on tested revision |
|---|---|
| [Coal production RNG audit](https://github.com/Lucian2403/The-Pall/actions/runs/49532592628) | PASS |
| [Free Play entry](https://github.com/Lucian2403/The-Pall/actions/runs/49532592538) | PASS |
| [Inventory windows](https://github.com/Lucian2403/The-Pall/actions/runs/49532592542) | PASS |
| [HUD and audio](https://github.com/Lucian2403/The-Pall/actions/runs/49532592547) | PASS |
| [Frontend types](https://github.com/Lucian2403/The-Pall/actions/runs/49532592555) | PASS |
| [Millhand Stage V / build](https://github.com/Lucian2403/The-Pall/actions/runs/49532592607) | PASS |
| [Workshop UI](https://github.com/Lucian2403/The-Pall/actions/runs/49532592536) | FAIL — unchanged completed-clinic Stage VII label assertion, `verify-millhand-scenes-browser.mjs:541`. Also failed on the preceding runtime revision. Not separately reproduced against main; no unrelated onboarding fix attempted. |

Production audit: 100,000 actual issuer draws per channel, with independent oracle and exact notice compatibility on every issued contract.

| Channel | Manual | Manual + wheelbarrow | All three |
|---|---:|---:|---:|
| Expected | 25% | 35% | 40% |
| Board | 24,843 (24.843%) | 35,067 (35.067%) | 40,090 (40.090%) |
| Direct | 25,105 (25.105%) | 35,059 (35.059%) | 39,836 (39.836%) |

All categories pass the agreed ±0.5 percentage-point tolerance (approximately 3.2 standard deviations for the 40% category at n=100,000). Each workload, demand and condition stratum passes its six-sigma test. Deterministic tests exercise weighted boundaries, candidate duplicate normalization and order/notice variations, both channels and independent replacement. Actual board lifecycles cover all three configurations. The 120 consecutive direct API lifecycles cover all configurations, persistence, selection validity, replay, cancellation/reacceptance, checkpoint recovery, cooldowns and settlement; 27 ordinary/dark incidents were selected, 10 breaks tested, 112 qualifying completions. A further 360,000 production incident draws pass the unchanged probability oracle.

Free Play runs the exact authored copy and original metadata checks, 174 core tests, all 15 ordinary profile/outcome branches, four corrections, both dark choices, pre-trigger abandonment, early correction refusal, exact costs/XP/settlement, immutable history, rollback, historical receipt replay and physical PostgreSQL backup/restore. All records are isolated test fixtures. Real Chromium covers all three generated configurations, including mobile/manual-only, preparation and settlement; naturally selected ordinary incidents verify narrative text after refresh/navigation, absence of technical outcome labels, and automatic recovery from a transient checkpoint failure. Free Play additionally verifies the native hidden-tab notification and wallet/wage persistence. API coverage of every outcome is not a claim that all fifteen outcomes were separately played in Chromium; there is no separate post-resolution network-disconnect test beyond refresh/navigation and the checkpoint recovery test.

**Release decision:** targeted implementation verified; six workflows green, Workshop red. Not merge-ready. Draft stays unmerged pending resolution or explicit owner decision. No deployment, owner character/database writes or new profession activation.


## Steam Pump Maintenance and universal employment — PR #100, 2026-12-15

Owner accepted and merged PR #98. This milestone starts from main `7a211d156fcd18fdb6d7a8414d78e3dffa21f762`. [Draft PR #100](https://github.com/Lucian2403/The-Pall/pull/100); implementation and test revision `ede86f0fcf97194dd06303571201da4f84513290`. The following evidence supersedes the prior release decision only for this milestone.

### Architecture and scope audit

- Both professions use the same authored reference contract generator, Activity Engine, persisted lifecycle, preparation, RNG, incident resolution, qualification, progression, objective settlement, notifications, workplace presentation and audio ownership. Coal-specific lifecycle functions and obsolete aliases were replaced, rather than wrapped. Procedural circumstances, compatible notices, equipment weights and narrative outcomes are authored by the family definition. The API uses contract identity and workplace, not Coal defaults for new employment. The unused EmploymentArtwork component was removed.
- Board slot 1 remains Coal; slot 2 is Pump; Records is unavailable. Direct offers are independent per employer. Legacy single-direct-offer state is read compatibly without rerolling stored contracts; historical activity keys, receipts, settlement and notification fallbacks remain supported. Source-specific replacement and original Coal rules are retained.
- Pump uses the approved 60/40 equipment distribution, existing 100/100 and 80/75 duration/stamina modifiers, 15 exact ordinary outcome texts and distinct guaranteed damaged-valve repair narration. Failed loosening leads to assistance; failed forcing leads to repair. Corrections use Safe costs and zero additional practice XP. Irreversible pressure failure produces Failed, zero wages, and no deduction of earned practice XP. Decision previews retain mechanics; results are narrative only. Strange Markings remains unchanged.
- The shared qualifying-job ordinal enforces same-ordinary 2, any-dark 5 and same-repeatable-dark 30 boundaries. Failed/Abandoned do not advance it. Pressure Systems I uses existing qualification machinery.
- Additive `0036_universal_employment.sql` extends the existing activity-key constraint and records workplace on notifications. The guarded local migration CLI is required for old local schemas. Fresh/upgrade rollback, backup/restore, preserved legacy records and rejection of production/remote/unconfirmed invocations were tested on disposable PostgreSQL only. No owner character/local database, deployment or production migration was performed.
- Reviewed scope against the starting revision: no parallel engine, parallel generator, new gameplay subsystem, unrelated onboarding correction or Records activation. Approved family-specific authored content and legacy compatibility remain intentional. The historical broader acceptance matrix is not promoted wholesale.

### Executed evidence

| Workflow on implementation revision | Result |
|---|---|
| [Production RNG and real API/Chromium](https://github.com/Lucian2403/The-Pall/actions/runs/49581488992) | PASS |
| [Free Play and PostgreSQL regression](https://github.com/Lucian2403/The-Pall/actions/runs/49581490377) | PASS |
| [Frontend types](https://github.com/Lucian2403/The-Pall/actions/runs/49581489073) | PASS |
| [HUD/audio](https://github.com/Lucian2403/The-Pall/actions/runs/49581488957) | PASS |
| [Millhand Stage V/build](https://github.com/Lucian2403/The-Pall/actions/runs/49581489106) | PASS |
| [Independent inventory windows](https://github.com/Lucian2403/The-Pall/actions/runs/49581488987) | PASS |
| [Workshop UI](https://github.com/Lucian2403/The-Pall/actions/runs/49581489035) | FAIL — unchanged Stage VII label assertion; separately corrected in PR #99 |

Production equipment draws (100,000 per family/channel, independent oracle, ±0.5 percentage-point overall tolerance and six-sigma conditional strata):

| Profession/channel | First configuration | Second configuration | Third configuration |
|---|---:|---:|---:|
| Coal board | 24,784 | 35,102 | 40,114 |
| Coal direct | 25,262 | 34,736 | 40,002 |
| Pump board | 60,064 | 39,936 | — |
| Pump direct | 60,058 | 39,942 | — |

All distributions and condition/workload/demand independence checks pass. Production incident RNG: 360,000 Coal + 240,000 Pump draws, exact independent probability oracle and cooldown boundaries. Actual API/persistence: 120 consecutive direct lifecycles per family, including real random selection, replay, cancellation, breaks, offline blocking, checkpoints at 9999/10000ms, resolution, settlement and cooldown ordinals. All three Coal and both Pump board configurations complete cancellation, refresh, validation, work, settlement and replacement. Real Chromium covers Depot and Mechanical Yard, all generated equipment configurations, board/direct navigation, ordinary narration, refresh and recovery after a transient network interruption.

Free Play passes 18 isolated action paths per profession: all 15 ordinary outcomes, mandatory corrections, both dark choices and abandonment. Exact authored text, costs, XP, settlement, notification-read non-resolution, immutable history and replay are asserted. Real same-character alternating employment exercises independent employers, retained legacy direct offer, qualification, ordinary/dark cooldown ordinals, Failed/Abandoned exclusions and workplace notification destinations. The independent probability oracle tests the five-job dark boundary; the active repeatable dark incident is also constrained by its 30-job boundary. Full Coal browser regression passes at 390px. API coverage of all outcomes does not mean every one of those branches was independently played in Chromium. No manual owner visual/audio acceptance is claimed.

During development, stale page-title state and an old single-card browser expectation were corrected; both live board cards now receive the exact independent icon assertion. Latest implementation rerun passes the full Free Play workflow and RNG audit.

### Separate Workshop investigation

[Draft PR #99](https://github.com/Lucian2403/The-Pall/pull/99), `5e4d7ecf04665d3d26c8db59d299f7891a35d34b`, [actual Chromium workflow PASS](https://github.com/Lucian2403/The-Pall/actions/runs/49578492566). The reproduction logged an empty rendered label before opening Admin and `Stage 7 · Bellrunner` after waiting for the authorized controls and opening the disclosure. The observed cause is the collapsed disclosure, not a demonstrated missing asynchronous capability. The test waits for authorization and opens the disclosure before retaining the exact label/rewind assertions. No onboarding runtime edits, no test weakening and no Workshop correction in the Pump branch.

### Missing assets and release decision

See [Pump asset register](coal-unloading-assets.md#steam-pump-maintenance--outstanding-owner-assets-2026-12-15) for the Mechanical Yard environment, Maintenance Foreman, four optional incident illustrations, ambience and work cue, with formats, dimensions and registry paths. Neutral labelled development placeholders only; no permanent Coal artwork reuse. Final visual and audio acceptance is outstanding.

Six of seven workflows are green on the tested implementation. Workshop is green independently in PR #99, but remains red on the Pump branch by design until the separate correction is integrated. PR #100 is functionally verified, draft, not ready for unconditional merge: separate Workshop integration, local upgrade when owner authorizes it, and final asset acceptance remain. No PR was merged.

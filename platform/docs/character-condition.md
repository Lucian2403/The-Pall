# J1.0 — Shared Character Condition: final technical specification

**2026-12-01 · Gameplay approved; technical plan submitted for final owner approval. No runtime, schema or merge authorized.** Architecture and roadmap approved in principle. Current design: PR #75 head d8441e6fbf1bd0a5f3258da65dbdc1d5aaec3e50; runtime audit: main 56d37a66d1f55f1d074d845d51284e927b25ff1c. [Canonical gameplay rules](../../docs/01-player/character-condition-and-recovery.md) are the sole numerical authority; this plan describes implementation, not a second set of formulas.

## Scope and reconciliation

J1 owns four Free Play conditions, migration, deterministic recovery/exertion primitives, stoppable gradual bed rest, integration and tests. No Job Framework, generator, Focus, food gameplay/effects, XP, expedition or Free Play combat. Tutorial combat and clinic stay unchanged. The earlier J1 proposal's suspended city travel, provisional recovery rates and fixed 30-second new rest are superseded. Jobs-and-time's obsolete food example and family documents' open base-condition questions are reconciled by links to the canonical rules. Existing main's job-system-design review and roadmap are historical; reconcile with PR #75 at approved merge, not by rewriting unrelated history on this branch.

## Source audit

| Runtime | Existing constraint / required change |
| --- | --- |
| shared-home-state.ts, tutorial-home-routes.ts | Home JSON currently owns condition; tutorial rest is instant; completed rest starts a fixed run. Move Free Play authority at Stage VIII completion, retain tutorial snapshot and route compatibility. |
| activity-engine.ts, activity-definitions.ts, 0027 | Fixed duration and completion hook; DB requires completed_at >= ends_at. Dynamic Bed Rest needs a computed deadline and explicit early-stop outcome, not falsely marking it completed. |
| city-travel.ts | Travel timestamps available; ordinary city travel is passive now, so no resource debit or recovery suspension. |
| notification-store.ts, free-play-routes.ts | Status reads Stamina directly from Home. Assemble condition via shared service; notification persistence stays generic. |
| character-routes.ts, TutorialShell, CharacterHome | Character detail lacks authoritative condition; fallback values and partial HUD data need replacement for completed characters. |
| Home reconcileHome | Existing equality guard ignores independent condition changes. Compare condition revision; don't remount scene or restart clock on identical data. |
| inventory-routes.ts, rewind routes | Existing owner lock/activity gates retained; integrate shared reconciliation before physical mutations; rewind/delete policy below. |
| existing command receipts | Replays may return historical response snapshots. Preserve receipt idempotence; stale samples must not reset display or be treated as fresh. |

## Storage and migration

One proposed player_character_condition row per completed character: character_id PK/FK (cascade on deletion), four authoritative fixed-point values, reconciled_at UTC timestamp, revision. No duplicate live condition in Home, no general condition history table. Existing character row is transaction lock; condition/activity/travel/inventory rows acquired only inside that lock, in consistent order. All readers that reconcile take the same owner lock. Historical tutorial state, clinic and combat remain separate. No condition initialization during character creation or incomplete tutorial.

Controlled cutover: backup; stop old gameplay writers; validate completed Stage VIII/Home pairs, actual saved values, activity and journey records; report invalid/missing complete Home rows before proceeding; settle legacy rests already due using their existing contract; additive transactional backfill from latest valid committed Home values; set accounting cursor to cutover time. For legacy missing condition fields in otherwise valid Home use the existing homeCondition fallback only (90/80/0/0) and report affected saves; malformed present values should be flagged rather than silently normalized. Preserve fractional legacy values to approved storage precision, report any conversion loss. No retroactive passive recovery. No reset on retries, reruns or reconnect. New Stage VIII completion creates the row once in the same transaction as completion and Journal; no overwrite if replayed. Pre-existing active legacy rests retain their original deadline and full restoration, not enhanced partial recovery; settle exactly once then account approved passive recovery from their actual end. Prefer draining/settling old active rests before cutover if practical; otherwise explicitly distinguish legacy run policy from new runs. Existing travel continues with saved timestamps and passive recovery from cutover. Do not reset rent, notifications, coins, Health, inventory, skills, Journal, clinic or travel. Schema readiness must fail clearly rather than silently fall back to a second writable source. Old-app rollback after new writes requires consistent database restore or tested reverse migration, not ongoing dual writes.

## Deterministic accounting

Use integer elapsed milliseconds from one DB clock sample after acquiring the character lock, monotonically clamp against the persisted cursor. Proposed fixed-point scale: 1,260,000 units/point, enough for exact per-millisecond increments for every approved base recovery and continuous accumulation rate, and exact quarter/half coefficients for whole-point action costs. Integer values in [0,126,000,000]; preserve exact rational remainder for non-integral expenditure conversions if required by future input granularity, rather than truncating per request; arbitrary job cost schedules/fractional boundary crossing are J2 integration work. Use bounded safe integer calculations or bigint for intermediate products, clamp intervals at saturation, no floating point accumulation; define one conversion/serialization routine. Explicitly test legacy fractional conversion and document rounding. Proposed fractional band interpretation: above 20 normal, 0 < reserve <= 20 low, exactly 0 depleted. Continuous exertion charges time only in each actual band; immediate costs allocate spend across the bands and commit once. Do not charge both mechanisms for the same exertion. Preserve split-request equivalence including across caps; discard excess recovery, never bank it. J1 tests synthetic exertion intervals/committed costs without creating playable jobs. Future workload schedules must supply actual band segments, not infer rates from endpoint values.

Reconcile chronology, not just latest status: reconcile up to state boundary, apply transition, continue through remaining elapsed time. Use existing activity state to derive Bed Rest versus passive; city travel is passive and read-only UI never changes eligibility. Physical/mental contexts are simple explicit inputs to pure rules, not page names. J1 has no general job state machine. Condition mutation, cursor and revision commit with activity effects and applicable receipts in one transaction. Resource-dependent commands validate after reconciliation; rejected actions do not apply their costs. Handle rollback and retry deterministically. No periodic DB writes or background process; at most one persisted update per reconciliation transaction when needed, no idle writes after saturation unless a transition needs a cursor advance. A full/capped interval must still be discarded before the next spend.

## Bed Rest lifecycle

New rest uses the existing activity slot with a server-derived expected end from the maximum remaining recovery time across all four conditions (round up to the next representable millisecond), not a fixed timer or a second engine. Persist effective start/deadline; recovery is earned on [start,end), and any elapsed time after natural completion uses passive accounting. The natural completion marker and notification remain atomic; actual effective end is the scheduled boundary, reconciliation time may be later. Initial proposal: if already fully recovered, do not create a zero-duration activity; explain that no rest is needed. Confirm using the existing >=15s policy with an authoritative duration offer; recompute at actual start under lock (no client duration trust), stale offer must not silently create a longer commitment. Existing >10s notification threshold applies to natural completion; early-stop messaging remains approval item below.

Add a narrow authenticated Stop Rest command through Home (or its existing shared activity adapter), only for the current new-rest run ID, using revision/request ID and existing idempotency pattern. Allow it while rest blocks other mutations. Under lock reconcile to now, naturally complete if deadline already passed; otherwise keep earned recovery, mark run stopped at now, release slot and resume passive accounting. Proposed additive stopped_at terminal marker (mutually exclusive with completed_at, >= started_at), extend shared active check and replace-on-terminal guard. Existing completed_at >= ends_at constraint stays for natural completion; do not shorten ends_at just to pretend an early stop was successful. Stop cannot abandon future jobs, reset resources, affect other characters, or stop a newer run from stale UI. Distinguish stopped vs completed in responses and progress panels. No general cancellation API or new resource cost. Existing read-only browsing and physical mutation restrictions remain. UI shows live projected condition and estimated remaining time only from the shared sample; no promise of full restoration after stopping.

## API and presentation

Reuse Home, city and free-play/activity snapshots, plus authenticated single-character detail; do not make character list a recovery mutation endpoint or lock all account characters on every list view. Expose a common condition snapshot (values, revision, server accounting time/context) and keep old Stamina projection temporarily derived only from it. Character detail reconciliation under owner lock; avoid duplicate Home/character startup reconciliation where feasible, not another timer. Existing status composition should consume shared condition, not query tutorial JSON. Use one authoritative sample with existing monotonic activity clock and deadline scheduler. No per-resource timers or continuous polling. Recommend locally projecting eligible recovery from server sample (display only), capped at natural deadline/context boundary; reconcile on existing page entry, focus, action, deadline and failure recovery. Never use projected numbers for action validation. Order updates by character ID, condition revision and sample time; reject historical receipt snapshots as fresh samples, request authoritative state if necessary. Don't reanchor unchanged snapshots or remount Journal/room; separate condition display updates from Home revision. Character page shows all four; existing HUD placement retained rather than new layout. Update rest copy/confirmation/notification together using existing literal writing standard; no unapproved narrative text.

## Decisions

T01–T15 are resolved as technical recommendations submitted together for approval, not previously granted independent approvals.

| ID | Revised disposition |
| --- | --- |
| T01 | One dedicated condition row; owner lock. |
| T02 | Stage VIII completion atomic handoff; preserve tutorial. |
| T03 | Backfill latest committed valid Home condition. |
| T04 | Existing fallback for missing legacy fields only; report and stop on inconsistent or malformed saves. |
| T05 | Cutover cursor, no retroactive new recovery. |
| T06 | Preserve legacy fixed-rest promise; drain or explicitly distinguish old runs. |
| T07 | Lazy chronological reconciliation; no worker. |
| T08 | Fixed-point proposal above; approve fractional bands and conversion policy. |
| T09 | One DB timestamp per locked reconciliation; monotonic cursor. |
| T10 | Existing response contracts, no independent polling endpoint. |
| T11 | Defer food implementation entirely; no speculative effect schema or food rate code. |
| T12 | Proposed dev-only rewind discards Free Play condition with activity/travel, then reinitializes on legitimate tutorial completion; preserve rent, Journal history per existing policy and unrelated progression. |
| T13 | Preserve tutorial combat/clinic; future Free Play combat handoff deferred. |
| T14 | Controlled additive migration, validation, backup, rollback plan. |
| T15 | Shared-clock presentation-only projection, existing HUD/Character page layout; server remains authoritative. |

Final approval items (no inferred rules): A1 fractional reserve band interpretation (T08), and fixed-point nearest rounding for legacy values not representable (report differences; do not round ordinary accrued recovery); A2 development rewind reset (T12); A3 Bed Rest UX: no-op at full condition, confirmation based on computed duration using existing threshold, no completion alert for manual Stop Rest (natural completion retains existing threshold), allow Stop Rest from any page showing active status via shared authenticated command even though start requires Home; A4 local projection (T15). The remainder of T01–T15 can be approved together with the plan. UI wording and exact J2 job modifier composition remain deferred, not inferred. No full job behavior required to approve J1.

## Implementation sequence and acceptance gates

| Stage | Deliverable / acceptance |
| --- | --- |
| J1.0 | Approve this plan and A1–A4; reconcile PR #75 with main and merge only with separate authorization. |
| J1.1 | Additive migration, preflight report and handoff; no new condition owner until coordinated runtime cutover. Verify idempotent backfill and preserved legacy state. |
| J1.2 | Pure condition/recovery functions and exact accounting tests; no gameplay features. |
| J1.3 | Shared store/service; existing Activity Engine integration including computed rest deadline, stop and legacy completion; city travel passive; owner lock and receipt checks. |
| J1.4 | Existing API snapshots, HUD/Home/Character page, shared clock and approved stop UI. No stale projections or flicker. |
| J1.5 | Real PostgreSQL and browser regression, migration rehearsal and code review; deploy only coherent end-to-end increment. |

Use small readable functions and existing transaction patterns: game-core character/condition.ts and recovery.ts (split only if useful), API character-condition-store.ts and character-condition-service.ts; extend existing engine/route modules. No event bus, generic resource hierarchy, second clock, per-profession store or new infrastructure. One source for approved numerical constants in code, mapped to canonical doc; one pure modifier function only, not job implementation.

## Regression plan

- Pure: exact full and partial durations, independent physical/mental and combined contexts, caps/no banked recovery, zero elapsed, backward clock, split intervals and high-frequency vs one offline request; exact threshold boundaries including fractional/zero, band-crossing elapsed segments, immediate multi-band cost, split actions, no duplicate accumulation, cap and single-condition penalty/risk multiplier. No unapproved combined penalties.
- Migration/integration: legacy missing fields, malformed/inconsistent saves reported, fractional preservation, all three playable origins, incomplete tutorials untouched, existing condition not overwritten, cutover cursor, active/due legacy rest, travel and character deletion; transaction rollback, restart, replay, parallel tabs, authorization and stale run ID. New rest from partially depleted state, early stop retains exact gains, natural completion at slowest condition, offline return after end, full-state handling, stop/completion race, restart, no double notification, no duplicate slot, existing physical restrictions; no travel debit and same passive accounting before/during/after ordinary travel. Developer rewind under approved policy.
- Browser: Home/HUD/Character values agree; switch notice/kitchen/map/Journal/storage during rest without countdown reset or flicker; stop from approved controls; no idle/per-second fetches; focus/reconnect and stale receipt handling; server-confirmed terminal states, notification threshold, mobile controls and accessible keyboard focus. Preserve existing inventory, rent, travel, Journal, combat, clinic, onboarding and notification suites. Extend verify-stage-eight, verify-free-play-entry, verify-stage6-postgres.integration, verify-city-map-browser and existing type/build/inventory checks; use isolated fixtures rather than changing approved tutorial expectations. Record unrelated CI failures independently.

Release gate: actual database migration rehearsal (including rollback), all relevant automated suites and owner browser acceptance; no duplicated live condition source; request-frequency-independent recovery and exertion; legacy rest honored, tutorial behavior unchanged, no job runtime. J2 remains blocked until J1 complete. No migrations or code have been authored by this documentation change.

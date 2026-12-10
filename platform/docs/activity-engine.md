# Universal activity engine — first increment

**Source precedence — 2026-12-09:** See [Master Development Handoff](../../docs/05-gameplay/jobs/master-development-handoff-v0-1.md). The accepted J1/J2 foundations and the Master Handoff govern the present architecture. See productive-work-engine.md and job-generation-contracts.md for subsequent runtime evidence and employment-specific integration gaps. Historical fixed-rest and no-checkpoint descriptions remain historical.

## J1.0 specification — approved (2026-12-01)
The sections below describe the existing runtime, not the new Free Play rules. See [canonical condition rules](../../docs/01-player/character-condition-and-recovery.md) and [J1 technical plan](character-condition.md). J1 will move Free Play condition out of Home JSON, enable gradual stoppable Bed Rest and retain ordinary city travel as passive recovery. The existing fixed-end rest, full-restore completion hook and no-running-cancellation statements are historical implementation descriptions; legacy commitments remain honored at cutover. No general job cancellation, productive work or job framework is introduced. J2 remains separate. J1.1 is separately authorized; no production migration or later increment.

## Rules
The existing jobs-and-time design remains authoritative. No universal AP/Energy pool. Real elapsed time is independent of the browser; required interactions will block completion, not pause elapsed time. This increment implements the timed lifecycle, not the future interaction-module or job reward systems.

## Separation
- `packages/game-core/src/activity.ts`: shared read model and pure timing helpers.
- `apps/api/src/activity-definitions.ts`: activity catalogue. A definition supplies the server-owned duration, preparation and completion. It does not handle HTTP, clocks or persistence.
- `apps/api/src/activity-engine.ts`: starts and reconciles one running activity per character. The owning route must hold the character row lock, validate authorization and use its revision/idempotency receipts. Completion effects and the completion timestamp commit in the same transaction.
- `0027_activity_engine.sql`: latest activity, timestamps and unique character slot. This is not a full activity history.
- Existing Home API is the first adapter. Its completed-stage rest command starts `home.rest`; its GET settles due work. City requests also reconcile elapsed activity and refuse new travel during a running activity.

## First activity
Free Play bed rest: provisional 30 seconds. No costs. Restores Stamina and Composure to 100 and clears Fatigue and Stress using the existing Home transition only at completion. No Health healing, injury treatment, money, XP, equipment or journal mutation. Tutorial bed rest remains instant, as before. Repeated starts and rent payment are refused during an active rest. Reading the journal and ordinary inventory rules remain unchanged. Developer Stage VIII rewind discards that character's activity, not rent or other progression.

The countdown is a presentation of server timestamps. Closing the browser does not pause the activity. The next authorized Home or city read reconciles it exactly once; there is no background scheduler. A timer reaching zero is not an authoritative completion.

## Installation and extension
Run `npm run home:migrate` from platform. Existing characters need no reset. Future activities should register a new definition and an authorized adapter rather than duplicate the engine. Add persisted interaction state and its explicit resolution contract when the first interactive job is designed. No jobs, recipe rules, cancellation policy, universal resource economy, or generic public start-anything API are introduced here. Existing travel stays on its own established engine, mutually exclusive with running activities.

## Deadline synchronization and confirmation
The browser displays local countdowns inside ActivityProgress without making network requests. Home and city use one reusable deadline scheduler: initial load, confirmed start, one reconciliation near the end, and refresh on focus/visibility. Failed completion requests retry at five-second intervals while an activity remains active. There is no idle polling; a separate tab's changes are reconciled on focus or the next authoritative action. Identical Home snapshots do not replace reactive scene data. Journal and rewind queries are keyed to their actual character/stage dependencies. The first adapter uses a shared confirmation policy of 15 seconds or longer; future adapters must reuse it; the displayed duration comes from the server's activity definition. Cancelling before confirmation makes no start request. This is not cancellation of an already-running activity.
 The browser fixture exercises cancel, confirm, no intermediate requests, journal/room identity, one deadline GET and no idle polling.

## Activity restrictions, HUD and notifications
The shared policy names physical mutations (travel, inventory transfer/equip, rent and start). Read-only map, POI, journal, character and inventory access remain available. Home chest inspection requires physical presence, even with an existing context token. Inventory mutations recheck the current activity under the owner lock. Rest blocks all physical mutations; future definitions may specify their own policy. The inventory UI is conservative if either item mutation is blocked.

Home and city pass their existing status snapshots to the shared HUD; other completed-character pages use the same deadline synchronizer against GET /free-play/activity. All activity indicators use one local presentation clock. Completion notifications are inserted in the same transaction as activity completion, keyed by run ID. The centrally configured policy is strictly greater than 10 seconds. The existing bell shows the latest 50 notifications and total unread count; mark-all-read persists. A non-blocking toast and short original sound use the existing SFX settings; the browser suppresses repeat toasts locally. Offline completions reconcile on the next authorized read and appear in the inbox. No continuous polling or background worker. Apply migration 0028 using npm run home:migrate.
### Stable activity clock samples
A server snapshot is paired with a monotonic receipt timestamp by the page which accepts it. Home, the city map and the shared HUD pass this sample to each progress component. Mounting or replacing a dialogue never creates a new time reference. The shared presentation store only supplies monotonic ticks. Reconciliation may replace the sample when a fresh server snapshot is accepted, including unchanged gameplay snapshots. No new network request or database change is needed.

## Employment design boundary — 2026-11-29
The [Job System Design v0.1](../../docs/05-gameplay/jobs/job-system-design-v0-1.md) reviews this engine against the proposed employment lifecycle and records its missing dependencies. Existing rest, persistence, countdown, restrictions and notifications are to be stabilised independently. The pure completion helper accepts an interaction-pending flag, but the current persisted engine does not use a saved interaction state. Do not treat it as implemented checkpoint support. This is the historical employment boundary. The three reference families now inform the approved-in-principle roadmap; J1.1 is a separate condition-persistence increment, not job implementation.

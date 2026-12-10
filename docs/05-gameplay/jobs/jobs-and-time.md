# Jobs and Time System

**Source precedence — 2026-12-09:** See [Master Development Handoff](master-development-handoff-v0-1.md). For initial novice employment the Framework's Dec 7 exact 10 productive seconds (D/2 when D≤10s) supersedes the historical two-minute job window. Travel rules are not revised by implication. Approved notice standard and separate productive/elapsed time remain.

**Current employment baseline:** see [Job System Design v0.1](job-system-design-v0-1.md) (owner direction, 2026-11-29). This document retains earlier time/interaction guidance, travel examples and illustrative profession examples. Where employment guidance conflicts with v0.1, see its reconciliation and open-question register; do not implement conflicting examples as rules. The three reference families and [Universal Job Framework](universal-job-framework-v0-1.md) inform the approved-in-principle architecture; Job Framework work remains separately gated. J1.1 condition persistence is the current authorized increment.

## Core rule

The Pall has no universal Action Point / Energy system.

Actions consume context-specific resources such as:
- Stamina
- Composure
- Hunger
- Thirst
- tools, fuel, ammunition, ingredients or equipment durability

Most meaningful actions also consume real time.

## Job duration

Most personal actions should resolve in seconds to tens of minutes. Typical examples: pistol repair ~10 seconds, research sample ~2 minutes, construction shift ~20 minutes.

Time is part of the cost, but the player should not normally:
1. click a job;
2. wait;
3. collect a reward.

Jobs should be interactive work sessions.

## Reusable job structure

A job is built from reusable phases:

1. **Accept / Prepare**
   - choose tools or equipment;
   - choose supplies;
   - choose work approach;
   - see expected duration and risks.

2. **Work Phase**
   - consumes time and resources;
   - may contain one or more interaction modules;
   - may create incidents or opportunities.

3. **Checkpoint / Incident**
   - player makes a decision;
   - skill, attribute, equipment and condition alter available choices and outcomes;
   - failure should usually create cost or complication rather than a binary 'job failed'.

4. **Resolution**
   - pay, materials, reputation, skill progress, injuries, discoveries or follow-up opportunities.

## Interaction modules

Do not create a unique minigame for every job. Jobs should combine a library of reusable modules.

Examples:
- precision/timing window;
- resource allocation;
- route or sequence choice;
- risk/reward choice;
- matching/assembly;
- inspection and anomaly spotting;
- dialogue/negotiation;
- tool selection;
- prioritization under a time or resource limit;
- incident response;
- simple puzzle;
- skill check with contextual choices.

These should be mobile-friendly and low-twitch. The game is a persistent browser MMO, not an arcade game.

## Short jobs

Jobs around 1–5 minutes may be fully interactive from start to finish.

Example: unloading a damaged coal cart:
- inspect cargo;
- decide how much to move per trip;
- react to a broken wheel;
- choose whether to finish quickly or safely.

## Medium jobs

Jobs around 1–10 minutes should include several short phases or at least one meaningful interaction.

Illustrative workflow example, not yet a canonical named Phase One job: repairing a public steam pump:
- diagnose fault;
- select parts;
- begin repair;
- encounter pressure instability;
- choose shutdown, bypass or risky live repair.

## Longer jobs

Jobs around 10–30 minutes should be semi-active rather than passive waiting.

Example: a construction shift may last around 20 minutes, with setup choices and one or two incidents/checkpoints.

Earlier guidance: missing a checkpoint should not normally destroy the job; a safe/default outcome could resolve automatically, usually less efficiently than active intervention. **Reconciliation flag:** this cannot be used to auto-resolve an unresolved mandatory decision under v0.1. Optional/default-event classification remains open; see the [design review](job-system-design-v0-1.md#12-reconciliation-with-existing-design).

Travel should generally be short enough to preserve momentum. A typical route may take around 3–5 minutes and should usually guarantee at least one encounter or meaningful event, so travel itself becomes gameplay rather than dead time.

## Design goal

A job should answer:
- What am I doing?
- What can go wrong?
- What decision do I make?
- What does my character/build change about this?
- Why might I choose a different approach next time?

If the only interesting answer is 'wait for the timer', the job is not finished design.

## Examples by profession

### Hauling
Weight planning, route choice, equipment wear, accidents, load balance.

### Construction
Material choice, sequence, tool quality, structural mistakes, injury risk.

### Research
Hypothesis selection, sample allocation, anomaly interpretation, Composure management.

### Medicine
Diagnosis, treatment choice, supply use, procedure risk.

### Workshop
Machine setup, tolerances, component quality, fuel/noise trade-offs.

### Guard work
Observation, suspicious events, questioning, escalation choices.

## Progression

Jobs can provide:
- money;
- reputation;
- skill XP;
- small attribute-growth opportunities;
- materials;
- discoveries;
- contacts;
- unlocks;
- injuries or conditions.

Jobs themselves do not need a separate universal Job XP system unless a later profession-specific mastery design justifies it.

## Locked direction

- No universal AP/Energy bar.
- Time is a real cost.
- Jobs are interactive, not simple timers.
- Long jobs remain compatible with asynchronous browser play.
- Reusable interaction modules keep the system feasible for a solo developer.


## Continuous world time during interaction

World time never pauses when an encounter, incident, dialogue, puzzle or job interaction appears. Actual employment work progress is a separate measure and pauses during breaks and unresolved blocking interactions. Travel examples below retain their earlier scope pending expedition design.

### Travel example

A route has a base travel time of 3 minutes.

- The player departs.
- An encounter appears after 20 seconds.
- The travel timer continues running while the player reads and resolves the encounter.
- If the player resolves it quickly, the remaining route continues normally.
- If the encounter takes longer than the original 3-minute route time, arrival is blocked until the encounter is resolved.

Therefore, 3 minutes is a base travel duration, not a guaranteed completion time.

The actual journey may take 3 minutes, 5 minutes, or longer depending on encounters and player decisions.

### Employment timing — approved revision (2026-11-30)

This owner-approved revision supersedes the earlier continuous job-progress timer guidance, including the timer wording in section 5 of [Job System Design v0.1](job-system-design-v0-1.md). It does not revise travel or other activity families by implication.

Distinguish elapsed world time, actual work progress and character recovery. World time, contractual deadlines and food-effect durations always continue. Workload progress advances only during actual work; it is suspended while a blocking incident awaits a decision or the player takes a break. Physical incident resolution consumes time and resources without crediting unrelated base workload. Remaining work resumes from its saved progress, not from elapsed time. Completion requires the workload and mandatory decisions to be resolved.

Provide a reusable **Take a Break / Resume Work** action. During eligible inactivity (including awaiting a non-exertional incident decision and voluntary breaks), allow passive recovery according to [Shared Character Condition and Recovery — J1](../../01-player/character-condition-and-recovery.md). Do not accrue work costs or work-related training during inactivity. Exertion suspends the corresponding physical or mental recovery pair. Bed Rest remains separate. The player trades recovery for longer elapsed completion time and possible missed contractual objectives; no arbitrary penalty simply for taking a break.

Example: a three-minute workload, interrupted after one minute for a five-minute break, needs two more minutes of work and finishes after eight elapsed minutes, excluding any extra resolution time. Recovery during the break follows the canonical condition rules; food balancing is deferred.

Online and offline states follow the same rules. Unresolved blocking prompts and voluntary breaks do not auto-resume productive work simply because the browser is closed. Active work can continue offline subject to mandatory interactions. The early mandatory interaction rule remains; exact scheduling around voluntary breaks, transition constraints, UI and persistence are framework-design questions. Base recovery and zero-reserve principles are approved in the canonical condition specification; job-specific costs and consequences remain separate design questions. No runtime changes authorized.

## Early interaction window

For player-controlled travel and jobs, mandatory encounters, incidents, puzzles, dialogues and other interactive prompts should normally appear within the first **2 minutes** after the activity starts.

The player should never feel forced to watch a 20-minute timer because an important prompt might appear at minute 18.

### Travel

For a 3–5 minute route:
- an encounter should appear early, usually within the first 20–120 seconds;
- the route timer continues during the encounter;
- once the required encounter is resolved, the remaining travel time may complete passively;
- if resolving the encounter takes longer than the nominal route time, arrival waits for resolution.

### Jobs

For a 20-minute construction shift:
- preparation and any required incident/interactivity happen within roughly the first 2 minutes;
- after those interactions are resolved and work is active, the remaining productive work can safely run in the background; voluntary breaks and blocking decisions suspend work;
- the player can leave the screen or close the browser without worrying that a mandatory prompt will appear later.

Late random events may exist only if they resolve automatically and do not punish the player for being absent. They must not require babysitting.

### Design intent

The player engages first, then commits time.

Longer durations represent the character continuing the work, not the player being required to stare at the countdown.

## Job Framework v0.1 — approved clarification (2026-11-30)

Dedicated minigames are excluded from v0.1. Use contextual, skill-dependent RPG decisions through reusable interaction modules; do not turn the illustrative precision/timing or puzzle examples above into bespoke or mandatory minigames. Ordinary work may finish uneventfully. Dark narrative incidents are rare, character-specific, subject to cooldowns/unique-discovery restrictions and reusable across compatible professions; no unimplemented follow-up is offered. See [Coal Unloading — Procedural Job Family v0.1](coal-unloading-v0-1.md) for the approved reference-family rules and outstanding design decisions. This is a design clarification, not implementation approval.

## Approved Job Board advertisement writing standard (2026-12-01)

**OWNER APPROVED AND LOCKED (2026-12-01):** All ordinary job families must have concise in-world employment notices, written in simple, everyday, historically plausible occupational language rather than marketing copy or stylized NPC speech. Use the simplest familiar word that accurately describes the work. Prefer 'Need someone', 'wanted', 'fix', 'blocked', 'mistakes' and concrete instructions where appropriate; avoid needless formality such as 'assistance required', 'appointed time' and 'obstructed valve'. Use the [game-wide dialogue and interaction writing standard](../interactions/dialogue-style-guide.md) for literal language, concrete duties, period vocabulary and restraint. The [historical occupations glossary](https://www.worldthroughthelens.com/family-history/old-occupations.php) is an owner-approved supplementary reference for occupational vocabulary and duties, not a source of verbatim historical advertisements or automatic setting canon.

- State what work is required; mention employer-provided equipment, genuine urgency or special requirements where relevant.
- Keep familiar job titles and short, readable notices. No mandatory word count, joke quota, invented employer backstory, fake period slang, metaphors, personification or modern recruitment language.
- Use handcrafted, reviewed variants with compatible contract-dependent phrases. Generate the notice from the actual offer's facts and employer-visible information; do not reveal hidden initial faults, upcoming ordinary/dark incidents or unsupported circumstances. Do not reroll wording on refresh or after acceptance. No runtime AI generation.
- Keep mechanical contract information (workload, wages, expected costs, risks, objectives and other relevant details) separately accessible; the notice must not substitute for informed acceptance.
- The nine owner-approved reference variants (three per job) are locked in the three reference job documents and supersede earlier, more formal versions. These are circumstance-specific examples, not universal text for every offer. New job descriptions follow the same editorial standard and remain subject to owner review.

This is a content and generation requirement, not a new gameplay system or runtime implementation authorization.

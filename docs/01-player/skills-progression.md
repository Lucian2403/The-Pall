# Skills and Progression

**Consolidation notice (2026-12-07):** Apply the latest explicit owner approvals below over conflicting earlier proposals. The [accepted 101-level threshold table](major-skill-xp-thresholds-v0-1.md), permanent 25% learning floor, revised piecewise Focus penalty, zero additional XP for mandatory corrections, initial novice XP assignments/difficulty and commitment sampling replace the corresponding older values. Six ranks and the revised 28-branch tree supersede older catalogues; preserve the explicit tutorial grant exception and automatic Major Skill advancement. Do not infer migrations or new content from historical examples. See [employment readiness register](../05-gameplay/jobs/employment-implementation-readiness-v0-1.md) for remaining audit and handoff gates.

## Structure

The character uses a small number of Major Skills with long progression, plus specialization branches.

Current proposed Major Skills:
- Arms
- Fieldcraft
- Industry
- Mechanics
- Craftsmanship
- Medicine
- Scholarship
- Commerce

Major Skills use a long 0–100 progression. Specializations use a smaller tier structure rather than separate full XP grinds.

**Character-page display baseline (2026-10-31):** The owner approved showing **1 / 100** instead of a dash for Major Skills without a saved level/grant. This is a provisional UI starting value, not a persisted level or an award of XP. Existing stored background Major Skill grants remain authoritative (for example, Craftsmanship **3 / 100** for a new Millhand); the baseline should be reconciled once the full skill progression ledger is implemented. This display choice does not set any subskill to Rank I.

### Specialization ranks — owner direction (2026-10-31)

Use Roman numerals **I–VI** for six specialization ranks (revised owner approval, 2026-12-02), rather than a second numerical 0–100 progression. See Specialization advancement below. For example, **Smithing I** is the intended entry specialization for a newly created **Millhand**. **Craftsmanship +3** remains the separate, already-implemented starting **Major Skill** level grant; it is not Smithing III.

**Implementation boundary:** the existing character API does not yet store specialization ranks. Until persistence, training rules and migrations exist, any displayed *Smithing I* on a new Millhand character screen must be clearly identified as a **starting specialization preview**, derived from the chosen origin, not reported as a saved progression value. **Bellrunner Hauling I** is likewise an explicitly requested starting preview (owner decision, 2026-11-16) and does not create a persisted subskill grant. Do not infer other origins' initial specializations, distribute ranks across subskills, or award higher ranks without explicit rules. Unrecorded specialties should not be shown as Rank I.

## Canonical Major Skills and Subskills

The following is the current agreed Phase One skill tree.

These subskills are canonical unless a later explicit design decision changes them.

| Major Skill | Agreed subskills |
| --- | --- |
| **Arms** | Melee, Pistols, Rifles, Defense |
| **Fieldcraft** | Scavenging, Navigation, Foraging |
| **Industry** | Hauling, Mining, Construction, Refining |
| **Mechanics** | Pressure Systems, Precision Mechanisms, Weapon Maintenance, Industrial Machinery |
| **Craftsmanship** | Smithing, Carpentry, Tailoring, Cooking |
| **Medicine** | First Aid, Surgery, Herbalism |
| **Scholarship** | Pall Research, Investigation, Engineering Theory |
| **Commerce** | Trading, Logistics, Contracts |

### Skill-tree reduction — owner direction (2026-12-04)

Retire Scatterguns, Tracking, Disease and Negotiation as independent specializations; retain Defense, Rifles and Navigation (owner correction, 2026-12-04). Rename Trauma to First Aid (working canonical label for the requested first-aid-like branch; exact scope remains to be refined). The resulting tree contains 28 specializations across eight Major Skills, not 27: four removals and one rename. Do not merge additional branches or infer a new Hunting specialization.

Implementation reconciliation required: existing combat proposals distinguish Scatterguns from Rifles; settle weapon-category/proficiency behavior separately, not an automatic deletion of scattergun items or a new rifle equivalence rule. Hunting, tracking, disease and negotiation gameplay are not automatically removed by retiring their standalone specialties; their future skill associations require review. Navigation remains canonical. Preserve existing onboarding route content, Major Skill grants and scripted progression exceptions, including Navigation-labelled routes and Trauma-labelled clinical work; remap references deliberately before implementation. Update skill catalogue, identifiers, UI, authored requirements and item/combat/quest references consistently in a staged handoff; do not silently change existing saved progress. Rank advancement follows the revised single Rank IV Breakthrough decision below. Documentation only.

### Skill-tree guardrail

Do not introduce a new subskill merely because a single recipe or item needs somewhere to live.

A new subskill must justify a broader gameplay identity, progression path, multiple activities/recipes, and meaningful distinction from the existing branches.

**Chemistry is not currently an agreed subskill.** It was discussed as a possible home for specialist filter/material processing, but remains uncommitted.

Until an explicit decision is made, recipes such as Filter Medium should keep their governing skill/subskill as TBD rather than silently expanding the skill tree.


## Learning

**Locked onboarding exception (2026-10-14):** character creation grants **+3 levels** to the chosen background Major Skill. Once the player commits to one of the three second-task routes in the origin tutorial, award **+1 level** in the different Major Skill corresponding to that chosen task; it is an explicit level grant, not regular XP, and cannot be repeated by retries or resuming. Both scripted origin tasks and their scripted fight yield **zero ordinary XP**. Outside onboarding, normal jobs/combat still progress via the ordinary XP system. See [Shared Tutorial Structure](../05-gameplay/onboarding/shared-structure.md).

Most skill progression comes from:
- jobs;
- crafting and cooking;
- research;
- combat;
- expeditions;
- encounters and incidents.

Activities have a learning difficulty. Trivial activities eventually provide little or no useful progression to advanced characters.

Progression should increasingly unlock options, techniques and understanding rather than huge numerical multipliers.

## Major Skill XP principles — owner approved (2026-12-02)

Earn ordinary XP through actual relevant practice, not simply activity completion. More demanding work offers greater learning potential; work significantly below current competence gives diminishing XP. Failed actions can grant XP where meaningful practice occurred. No daily XP cap or inactivity-based XP loss. Preserve the locked scripted onboarding exception and existing progression-source specificity rules.

| Major Skill level | Intended competence | Relative progression pace |
| --- | --- | --- |
| 1–15 | Beginner | Fast |
| 16–30 | Competent | Moderate |
| 31–50 | Specialist | Slow |
| 51–70 | Expert | Very slow |
| 71–90 | Master | Extremely slow |
| 91–100 | Exceptional | Lifetime investment |

These are descriptive progression guidelines, not mechanical ranks or new unlock gates. Exact cumulative XP curve, rates, difficulty scaling, specialization advancement and breakthrough requirements remain separate decisions. Documentation only; no runtime implementation authorized.

## Major Skill progression pace — provisional owner-approved balance (2026-12-02)

Historical calibration, superseded by the revised 2026-12-03 progression pace below. Original cumulative effective training time targets:

| Level | Effective training hours |
| ---: | ---: |
| 15 | 3 |
| 30 | 20 |
| 50 | 100 |
| 70 | 400 |
| 90 | 1500 |
| 100 | 3000 |

Effective training means actual relevant practice at an appropriate learning difficulty, not login time or a guaranteed real-world completion time. These are provisional calibration targets, explicitly subject to playtesting and revision, not fixed minimum time gates. Preserve existing onboarding level grants. XP denomination, interpolation/curve, activity-specific learning rates and breakthrough effects remain to be approved.

## XP denomination — provisional owner-approved balance (2026-12-02)

Baseline award: 100 XP per minute of effective training (before applicable learning modifiers). This is a common calibration reference across activities, not an unconditional reward for elapsed time. Original cumulative XP calibration targets (superseded by revised 2026-12-03 targets below): level 15 = 18,000; 30 = 120,000; 50 = 600,000; 70 = 2,400,000; 90 = 9,000,000; 100 = 18,000,000. Example: four minutes of fully effective practice yields 400 XP before modifiers. All values remain configurable initial balance subject to small adjustments after playtesting. Exact intermediate-level thresholds, learning modifiers, instantaneous action attribution and fractional XP accounting remain pending. Preserve scripted onboarding level grants and zero ordinary XP during onboarding. No runtime changes authorized.

## Learning difficulty — provisional owner-approved balance (2026-12-02)

Distinguish the minimum required Major Skill level for eligibility from the recommended level used to measure learning difficulty. An inaccessible activity cannot be undertaken solely to earn increased XP. Normally keep the minimum job requirement no more than five levels below the recommended level; exceptions require authored justification and approval.

| Character level relative to recommended activity level | XP effectiveness |
| --- | ---: |
| 5 or more below | 150% |
| 3 below | 130% |
| 1 below | 110% |
| Equal | 100% |
| 5 above | 75% |
| 10 above | 50% |
| 20 above | 25% |
| 30 or more above | 0% |

Interpolate linearly between adjacent anchors. Multiply the relevant baseline XP by this effectiveness, not by an additional bonus of the listed percentage. A harder accessible activity can offer greater learning potential but retains its own efficiency and risk consequences. All values are initial balancing parameters subject to playtesting. This does not authorize new activity access or change existing requirements. Other XP modifiers and rounding remain pending.

## Repetitive training — owner approved (2026-12-02)

The approved learning-difficulty curve is the sole ordinary XP reduction for work becoming trivial relative to competence. Do not add a separate repetition-count, consecutive-job, activity-variety or daily XP penalty. Repeated meaningful practice at appropriate difficulty retains its learning value. Meaningful incident resolutions can grant additional XP for the skills actually practised; avoid rewarding mere interaction or counting the same practice twice. Exact incident XP accounting remains pending. This supersedes earlier suggestions of a separate repetition penalty, including deferred progression notes below and older reference-job wording. Preserve expedition practice eligibility and the scripted onboarding exception. No runtime changes authorized.

## Specialization advancement — owner approved (2026-12-02)

Six specialization ranks (I–VI) supersede the earlier four-rank structure.

| Rank | Minimum Major Skill level | Descriptive title |
| --- | ---: | --- |
| I | 0 | Novice |
| II | 15 | Apprentice |
| III | 30 | Journeyman |
| IV | 50 | Specialist |
| V | 65 | Expert |
| VI | 80 | Master |

The Major Skill threshold establishes rank eligibility, not automatic rank advancement. The earlier requirement for a dedicated Breakthrough at each rank is superseded by the revised Rank IV rule below. Specialization ranks represent demonstrated competence in that branch, without a second full numerical XP grind. Lower-rank proving tasks may be simple practical examinations; higher-rank tasks can be substantial authored challenges. Individual Breakthrough content, Rank I acquisition and origin grant migration details remain to be designed. Major Skill levels 81–100 retain their independent progression value. Earlier I–IV references in other documents require reconciliation before implementation. No runtime changes authorized.

## Major Skill and specialization responsibilities — owner approved (2026-12-02)

Major Skill primarily improves relevant general work efficiency (duration and resource consumption); specialization primarily improves discipline-specific proficiency (avoidable ordinary incident risk, skill-dependent actions and additional techniques/options). Both may determine job and advanced equipment eligibility. A job may require a minimum Major Skill level, a minimum relevant specialization rank, both, or neither, as its authored requirements dictate. Where both are mandatory, both must be satisfied; surplus Major Skill cannot substitute for an absent mandatory rank. Use permanent raw progression for these eligibility gates. Higher Major Skill alone does not grant specialization ranks. Breakthroughs unlock rank advancement through demonstrated competence. Exact numerical efficiency/risk/success modifiers and individual advanced job requirements remain pending; example jobs discussed in chat are illustrative, not approved playable content. Avoid duplicate application of the same benefit to an outcome. No runtime changes authorized.

## Major Skill efficiency — provisional owner-approved balance (2026-12-02)

For ordinary jobs, reduce base productive work duration and applicable base workload resource cost by 0.3% per raw Major Skill level exceeding the job's minimum requirement, capped at 30%. Let surplus = max(0, character raw Major Skill level − minimum required Major Skill level). The efficiency multiplier is 1 − min(0.30, 0.003 × surplus). At the minimum requirement there is no surplus-skill reduction. This uses the required level, not the recommended learning difficulty. For example, a character with Mechanics 100 performing a job requiring Mechanics 80 receives a 6% reduction. Existing eligibility gates still apply.

Compose independent applicable duration modifiers multiplicatively, and likewise independent resource-cost modifiers multiplicatively, rather than summing percentage reductions. Do not apply the same modifier twice or infer unapproved incident-cost reductions. Exact rounding, condition sampling, mixed-skill activities and individual job tuning remain to be specified. This supersedes earlier candidate 20% absolute-level efficiency values in reference-job documentation. Initial balance subject to playtesting; no runtime implementation authorized.

## Specialization incident-risk benefit — provisional owner-approved balance (2026-12-02)

Each relevant specialization rank reduces the corresponding avoidable ordinary incident probability by 5% relative to its base probability. For rank r (untrained = 0, I–VI = 1–6), multiply the eligible probability by (1 − 0.05 × r), giving a maximum 30% relative reduction at rank VI. For example, an eligible base probability of 40% becomes 38% at rank I and 28% at rank VI. Dark incidents and unavoidable external complications are unaffected. Respect incident eligibility, cooldowns and the existing rule that suppressed probability becomes uneventful work rather than being redistributed to other incidents. Do not stack reductions from unrelated ranks. Composition with other incident modifiers and skill-dependent resolution probabilities remain to be specified. Initial balance subject to playtesting; no runtime implementation authorized.

## Specialization action success — provisional owner-approved balance (2026-12-02)

For a relevant skill-dependent action, add 5 percentage points to base success probability per specialization rank (untrained = 0; I–VI = 1–6), up to +30 percentage points at VI. Guaranteed actions remain guaranteed, irrespective of this modifier. Ordinary skill-dependent actions may reach 100% through competence; genuinely hazardous actions retain their authored minimum failure risk even at rank VI. Focus and relevant attributes may modify the final probability; their coefficients, probability bounds/composition and exact authored base chances remain separate design decisions. Do not infer a bonus from an unrelated specialization or apply this modifier to incident generation. Initial balance subject to playtesting. No runtime changes authorized.

## Attribute influence on employment — provisional owner-approved balance (2026-12-02)

Relevant attributes may gate demanding activities and improve applicable skill-dependent action success. STR governs heavy lifting and force; DEX precision and coordination; INT diagnosis, analysis and problem-solving; RES endurance and resistance to adverse conditions. Attribute 5 is neutral. Add 3 percentage points to an applicable action's success probability per relevant attribute point above 5. This is a supporting bonus, separate from the specialization rank bonus of 5 percentage points per rank. Example: Pressure Systems II and INT 9 give +10 and +12 percentage points respectively, raising a 50% base probability to 72%. Guaranteed actions remain guaranteed; genuinely hazardous actions retain authored minimum failure risk. Attributes do not grant universal duration or resource-consumption bonuses. Below-baseline effects, multiple-attribute composition and final probability bounds remain separate design decisions. Initial balance subject to playtesting. No runtime changes authorized.

## Derived Focus — provisional owner-approved balance (2026-12-02)

Focus is a derived 0–100 statistic, not spendable. Initial formula from the four J1 conditions: Focus = clamp(100 − 0.30 × (100 − Composure) − 0.20 × Fatigue − 0.30 × Stress − 0.10 × (100 − Stamina), 0, 100). All condition values use their authoritative 0–100 ranges. At Stamina 80, Composure 50, Fatigue 25, Stress 20, Focus is 72. Hunger, Thirst, pain, injuries and medicine modifiers are deferred until their relevant systems are designed. Focus affects relevant precision-dependent skill checks, not guaranteed solutions, routine work duration, resource consumption or incident generation. Avoid applying the same underlying condition again to the same precision outcome. **Owner-approved Focus success modifier (2026-12-03):** subtract 0.3 percentage points from the applicable precision-dependent action success probability per missing Focus point (100 − Focus), up to a 30-percentage-point penalty at Focus 0. For example, Focus 50 reduces an otherwise 80% success probability to 65%. Guaranteed actions are unaffected; do not separately penalize the same precision check for Fatigue or Stress already represented in Focus. Final probability bounds and genuinely hazardous action risk floors remain separate composition decisions. Initial balance subject to playtesting; Focus remains outside J1 implementation scope. No runtime changes authorized.

## Action success probability composition — provisional owner-approved balance (2026-12-03)

For an applicable skill-dependent action, combine its authored base success probability, relevant specialization bonus, relevant attribute bonus and applicable Focus penalty additively in percentage points. Clamp the result to 0–100% for ordinary skill-dependent actions and 0–95% for genuinely hazardous actions; stricter authored minimum failure risks remain applicable. Guaranteed actions remain 100% when their requirements and costs are met. Only relevant attributes and specializations contribute; avoid duplicate modifiers. Example: 60% base +15 points (rank III) +9 points (attribute 8) −9 points (Focus 70) = 75%. These are action-level resolution probabilities, not an aggregate job completion probability. **Owner-approved presentation (2026-12-03):** the Job Board displays job difficulty, minimum Major Skill and specialization requirements where applicable, offered wages, estimated duration, general risk, workplace and travel information alongside the notice. Do not show a single aggregate job success percentage. Preparation reveals adjusted duration, resource costs and known risks. Each applicable skill-dependent or hazardous interaction displays its actual success probability before commitment; guaranteed options identify their guaranteed result. Recalculate from authoritative applicable conditions when validating the action, and do not expose hidden incident details on the board. The current Steam Pump Maintenance notice layout is retained with compact Difficulty and Requirements fields. Illustrative wage, duration, difficulty, risk and individual job requirement values are not newly approved balance. Initial balance subject to playtesting; no runtime changes authorized.

## Employment workload XP calculation — owner approved (2026-12-03)

Award Major Skill XP for equivalent unmodified base productive workload completed, not elapsed or equipment/approach-adjusted duration:

XP = base workload minutes × 100 × completed productive fraction × learning effectiveness.

Use the approved relative-difficulty learning effectiveness curve, with linear interpolation between its knots. A four-minute base workload at equal recommended skill awards 400 XP when fully completed regardless of equipment or approach; half completed awards 200 XP at the same effectiveness. Failed and abandoned jobs retain XP earned through actual completed practice. Breaks, travel and idle time do not award employment workload XP. Relevant incident practice is accounted for separately; exact incident practice equivalents, level sampling and settlement/fractional accounting details remain to be specified. Preserve explicit tutorial level-grant exceptions. No runtime implementation authorized.

## Incident action XP — provisional owner-approved balance (2026-12-03)

Assign authored equivalent practice time by educational value, rather than elapsed action duration. Defaults: Safe practical action 15 seconds / 25 base XP; Skilled practical action 30 seconds / 50 base XP; Risky practical action 15 seconds / 25 base XP; non-practical action zero. Apply the existing skill-relative learning effectiveness to the relevant Major Skill. Success awards 100% of the resulting XP; failed practical execution awards 75%; a guaranteed corrective action awards 100% of its own relevant practice value; aborting before execution awards zero. Requesting a replacement handcart gives zero XP unless meaningful relevant practice actually occurs; repairing its wheel gives Mechanics 50 base XP, and continuing to use it gives Industry 25 base XP. Risk alone does not justify increased XP. Avoid duplicated XP when multiple skills are involved; allocate actual relevant practice under the approved shared rules. Preserve fractional XP and exactly-once settlement. All numerical defaults are provisional. No runtime implementation authorized.

## Revised Major Skill progression pace — provisional owner approval (2026-12-03)

The maximum cumulative effective training target is reduced from 3,000 to 1,500 hours per Major Skill. Revised calibration:

| Level | Effective training hours | Cumulative XP |
| ---: | ---: | ---: |
| 0 | 0 | 0 |
| 15 | 3 | 18,000 |
| 30 | 20 | 120,000 |
| 50 | 80 | 480,000 |
| 70 | 250 | 1,500,000 |
| 90 | 800 | 4,800,000 |
| 100 | 1,500 | 9,000,000 |

Retain the 100 XP per equivalent effective practice minute denomination. The revised targets replace the earlier calibration above; all remain provisional for playtesting. Aim for endgame competence around levels 60–70 rather than requiring maximum mastery; exact content gates remain separate design decisions. Higher levels represent exceptional mastery, not a mandatory universal endgame prerequisite. Exact interpolation and integer level thresholds, particularly early levels, remain pending. No runtime implementation authorized.

## Early Major Skill XP anchors — provisional owner approval (2026-12-03)

Cumulative XP targets: level 0 = 0; level 1 = 200; level 3 = 1,000; level 5 = 2,400; level 10 = 8,400; level 15 = 18,000. Preserve existing explicit character-creation and tutorial level grants. Intermediate integer thresholds and exact curve construction remain to be specified. Higher-level activity XP scaling beyond existing base workload and relative learning effectiveness is a separate open decision. Values provisional for playtesting. No runtime implementation authorized.

## Activity difficulty XP multiplier — provisional owner approval (2026-12-03)

Multiply equivalent base practice XP by the activity's authored recommended Major Skill level band, separately from character-relative learning effectiveness:

| Recommended skill level | Activity XP multiplier | XP per equivalent practice minute |
| --- | ---: | ---: |
| 0–14 | 1.00 | 100 |
| 15–29 | 1.25 | 125 |
| 30–49 | 1.50 | 150 |
| 50–64 | 2.00 | 200 |
| 65–79 | 2.50 | 250 |
| 80–89 | 3.00 | 300 |
| 90–100 | 3.50 | 350 |

Employment workload XP = base workload minutes × 100 × completed productive fraction × activity difficulty multiplier × relative learning effectiveness. For incident actions, apply the difficulty multiplier of the relevant authored practice and the previously approved outcome factor, not an automatic multiplier from an unrelated job difficulty. Higher-level activities may award more XP per equivalent minute; player level itself does not grant a base XP multiplier. Preserve eligibility gates and zero effectiveness for sufficiently trivial practice. Apply the same principle to combat and other relevant practical activities, but combat-specific award calculations remain deferred. The 1,500-hour maximum target is now a baseline-equivalent calibration (9,000,000 cumulative XP), not a predicted duration at higher-level reward rates. Provisional balance; no runtime implementation authorized.

## XP settlement and automatic Major Skill advancement — owner approved (2026-12-03)

Retain fractional XP in authoritative accounting and display whole XP. Major Skill levels advance automatically upon reaching their cumulative XP thresholds; excess XP carries forward until the level 100 cap, beyond which no further XP accumulates. Sample relative learning effectiveness using the character's skill level at the start of each activity or incident action. Failed and abandoned employment retain XP earned through completed practical work; preserve exactly-once settlement and the scripted onboarding exception.

Major Skill advancement requires no mandatory Breakthrough gate. Specialization ranks retain their separate practical Breakthrough requirements. This supersedes older proposals to block Major Skill advancement at milestone levels pending interdisciplinary Breakthroughs. Such content may instead gate specialization ranks, qualifications or specific content access, subject to separate design approval.

Example: Industry level 4 at 2,250 cumulative XP gains 400 XP and reaches level 5 at 2,650 cumulative XP, 250 XP above the level 5 threshold. Exact integer thresholds between approved calibration anchors remain pending. No runtime implementation authorized.

## Multiple Major Skill XP allocation — owner approved (2026-12-03)

Distribute the base practice XP budget among Major Skills actually practised rather than duplicating it. Default allocations: single skill 100%; primary and supporting practice 75%/25%; equally relevant practice 50%/50%. These are authoring defaults, not mandatory ratios; authored allocations must reflect actual practice and sum to 100% of the applicable budget. Apply each participating skill's own recommended-difficulty multiplier and relative learning effectiveness independently to its allocated share. A 50-base-XP handcart repair with genuine Mechanics and Industry practice allocates 37.5 and 12.5 base XP respectively. Mere association, eligibility or viewing an interaction does not award supporting XP. Preserve fractional accounting, outcome multipliers and exactly-once settlement. No runtime implementation authorized.

## Implementation handoff completeness — owner instruction (2026-12-03)

Every approved gameplay rule, formula, practical example, exception, subrule and balance decision must be explicitly covered in the future staged implementation handoff prompts, not merely referenced by broad milestone names. Maintain traceability from canonical approved documentation to implementation tasks and acceptance tests, including normal, boundary, failure, cancellation, offline and duplicate-request cases where applicable. Reconcile superseded decisions before handoff; distinguish approved provisional tuning from unresolved proposals and separately deferred content. Do not silently omit approved details or authorize unfinished content. Design approval is not evidence of implementation or validation.

## Specialization Rank I acquisition — owner approved (2026-12-04)

Acquire Rank I by satisfactorily or excellently completing a relevant authored introductory practical activity; no separate examination is required. Initial employment pathways: Coal Unloading grants Hauling I, Steam Pump Maintenance grants Pressure Systems I, and Checking Delivery Records grants Contracts I. Poor, Failed or Abandoned outcomes do not qualify. Entry-level work does not require prior specialization. The starting specialization is granted through character creation/onboarding; preserve existing Major Skill grants and do not treat previously unpersisted UI previews as proof of an existing saved rank. Exact migration/award mechanics require verification. Award each rank only once. From Rank II onward, the Major Skill threshold and relevant practical competence are required; the revised Rank IV-only dedicated Breakthrough rule below supersedes the earlier requirement at every rank. Other Rank I pathways and higher-rank Breakthrough content must be individually authored and approved. No runtime implementation authorized.

## Revised Breakthrough scope — owner approval and design direction (2026-12-04)

Require one dedicated Breakthrough per specialization, at Rank IV (Major Skill 50). Retain six ranks and their approved Major Skill thresholds; Rank I follows its approved introductory practice route, while ranks II, III, V and VI use relevant existing practical content rather than mandatory bespoke Breakthrough quests. Prior ranks and actual relevant competence remain necessary; exact practical qualification criteria are open. Maximum dedicated Breakthrough count is 28, delivered alongside relevant content, not a launch requirement.

Owner direction for further design: Rank IV Breakthroughs should be substantial interdisciplinary professional challenges, involving other specializations rather than an isolated routine task. Smithing with Mining II, Refining II and Engineering Theory II is the owner's illustrative prerequisite combination, not a finalized requirement set. For branches with meaningful field application (examples: Scholarship, Arms and Foraging), consider actual action in The Pall as part of the proving challenge. Exact prerequisite counts/ranks, branch-specific field requirements, alternative paths, safety/accessibility, costs, retry rules and authored challenges remain open. Avoid forcing all branches into identical expedition requirements or introducing new playable content without approval. Preserve automatic Major Skill progression, no separate specialization XP grind and the approved Rank I rule. No runtime implementation authorized.

## Interdisciplinary Rank IV Breakthrough structure — owner approved (2026-12-04)

Eligibility requires Major Skill level 50 and the target specialization at Rank III. Each of the 28 specializations has one dedicated Rank IV Breakthrough, consisting of 3–5 interconnected practical objectives and 2–3 genuinely relevant supporting specializations, normally at Rank II or III. No mandatory supporting specialization at Rank IV or above; avoid circular Breakthrough prerequisites. Each supporting requirement must serve an actual practical purpose in the challenge. Use existing gameplay and quest frameworks, with profession-specific content rather than separate engines.

Require action in The Pall where it meaningfully demonstrates professional competence, especially relevant Arms, Scholarship and Fieldcraft branches such as Foraging. Do not force unrelated professions into expeditions solely to increase difficulty. City-based professional challenges remain valid. Deliver individual Breakthroughs alongside the corresponding advanced profession content, not all at initial employment launch.

Illustrative examples (not approved individual quest specifications): Smithing with Mining II, Refining II and Engineering Theory II; Pressure Systems with Precision Mechanisms II and Engineering Theory III; First Aid with Herbalism II and Surgery II; Foraging with Navigation II and Herbalism II; Rifles with Weapon Maintenance II and Navigation II; Pall Research with Scavenging II and Pressure Systems II; Logistics with Hauling III and Navigation II. Exact individual prerequisites, objectives, field locations, costs, failure/retry details and alternative paths require separate content approval. Preserve prior-rank and Major Skill eligibility, automatic Major Skill XP advancement and no separate specialization XP grind. No runtime implementation authorized.

## Ordinary specialization rank qualification — owner approved (2026-12-04)

| Rank | Minimum Major Skill | Qualification |
| --- | ---: | --- |
| I | 0 | Successful relevant introductory practical activity, or approved origin grant |
| II | 15 | Successful relevant level-15 practical activity |
| III | 30 | Successful relevant level-30 practical activity |
| IV | 50 | Complete the dedicated interdisciplinary Breakthrough |
| V | 65 | Successful relevant level-65 practical activity |
| VI | 80 | Successful relevant level-80 practical activity |

Require the previous rank and the relevant permanent Major Skill threshold before starting a qualifying activity. The activity must genuinely exercise the target specialization and meet its authored qualification difficulty. Ordinary employment requires Satisfactory or Excellent performance. No separate specialization XP bar, mandatory repetition counter or additional examination quest. Grant the eligible rank once on successful qualification, not merely upon reaching the Major Skill threshold. Individual qualifying activities must be explicitly authored alongside each profession; unavailable content cannot grant ranks. Preserve the approved Rank I onboarding exception and Rank IV interdisciplinary requirements. The exact activity identifiers and qualifying criteria beyond employment performance remain content-specific decisions. No runtime implementation authorized.

## Common cumulative XP curve — provisional owner approval (2026-12-05)

All eight Major Skills use one configurable table of 101 integer cumulative XP thresholds for levels 0–100. Preserve the approved anchors exactly: 0=0; 1=200; 3=1,000; 5=2,400; 10=8,400; 15=18,000; 30=120,000; 50=480,000; 70=1,500,000; 90=4,800,000; 100=9,000,000. Construct a progressively increasing curve using the approved exponential-interpolation principle for later levels, with smoothing at boundaries so every successive level requires strictly more additional XP than its predecessor. Early levels preserve their approved anchors. Validate all integer thresholds and anchors before implementation.

The representative intermediate thresholds shown in discussion (levels 20, 40, 60, 80, 95) are provisional illustrations, not additional locked anchors. The actual final 101-entry table and smoothing method remain to be generated and verified; do not treat unsmoothed approximations as canonical. Activity difficulty and relative learning effectiveness affect earned XP separately, not level thresholds. Baseline-equivalent training time is XP divided by 6,000 per hour, not a prediction of actual elapsed training at higher reward rates. Preserve fractional earned XP, automatic advancement, onboarding grants and the level-100 cap. No runtime implementation authorized.

## Revised Focus action-success penalty — owner approved (2026-12-07)

Supersede the previous 0.3 percentage points per missing Focus point (maximum 30-point penalty). For authoritative Focus F clamped to [0,100], the penalty in percentage points is 0.5 × (100 − F) when F ≥ 20, and 60 − F when F < 20. Exact anchors: F100 = 0; F80 = 10; F50 = 25; F20 = 40; F0 = 60. Retain the existing derived Focus formula, precision-dependent applicability, guaranteed-action exceptions, additive composition with applicable specialization and attribute bonuses, and ordinary/hazardous probability bounds. No separate duplicate condition penalty.

Approved fixture: adjusting a pressure regulator, base 75%, Pressure Systems II (+10 points), INT8 (+9 points), yields success probabilities 94%, 84%, 69%, 54%, 34% at Focus 100, 80, 50, 20, 0 respectively. Test both segments, continuity at 20, fractional Focus, clamping and guaranteed/non-applicable actions. No runtime implementation authorized.

## Mandatory incident correction XP exclusion — owner approved (2026-12-07)

Supersede the earlier rule awarding separate practical XP for mandatory corrective actions following a failed incident resolution. A successful original practical action earns 100% of its authored practice XP; a failed original practical action earns 75%; a non-practical or pre-execution aborted action earns zero. Any mandatory correction caused by failure earns zero additional XP, even if the same action would award practice XP when chosen as the original resolution. Preserve correction time, resource costs, guaranteed success and contractual effects; ordinary productive workload XP remains independent. Apply existing relevant skill allocation, learning and activity difficulty modifiers to eligible original practice only.

Example: Torn sack — choosing Repack directly awards 25 base XP; successful Patch awards 50; failed Patch followed by mandatory Repack awards 37.5 total, not 62.5 or 50. Stubborn valve — failed Force valve awards 18.75 base XP; its mandatory corrective repair adds zero. These fixtures use the proposed individual action practice assignments discussed with the owner; the complete ten-incident assignment table still requires explicit confirmation. Test direct Safe versus mandatory corrective execution of the same action, no XP from failure recovery, failure outcome factor, non-practical actions, idempotency and separate workload XP. No runtime implementation authorized.

## Initial incident practical XP assignments — owner approved (2026-12-07)

The following base practical XP amounts apply to the initial ten ordinary incident definitions when the action is chosen as the original resolution, before outcome, learning difficulty and activity difficulty modifiers.

| Incident | Safe | Skilled | Risky |
| --- | ---: | ---: | ---: |
| Torn sack | 25 | 50 | 0 |
| Damaged handcart | 0 | 50 | 0 |
| Unstable cargo | 25 | 50 | 25 |
| Stubborn valve | 0 | 50 | 25 |
| Damaged tool | 0 | 50 | 0 |
| Unexpected pressure buildup | 25 | 50 | 25 |
| Missing signature | 0 | 50 | 0 |
| Duplicate invoice | 0 | 50 | 0 |
| Incorrect cargo quantity | 0 | 50 | 0 |
| Incorrect ledger entry | 25 | 50 | 0 |

Successful original practical actions earn 100% of assigned XP; failed original practical actions earn 75%. Mandatory corrections, non-practical actions and actions aborted before execution award zero additional XP. Strange Markings observation and ignoring grant no XP. Do not double count practical workload XP or distribute the full incident practice budget independently to multiple skills. Preserve the existing allocation and difficulty rules. Test every row and profile, both success and failure where applicable, direct Safe choice versus identical mandatory correction, and fractional exactly-once settlement. Exact per-action recommended levels and skill attribution metadata remain to be specified. No runtime implementation authorized.

## Initial novice incident XP skill attribution — owner approved (2026-12-07)

Allocate 100% of eligible original practical incident XP to the primary Major Skill of the initial reference job: Coal Unloading → Industry (Hauling); Steam Pump Maintenance → Mechanics (Pressure Systems); Checking Delivery Records → Commerce (Contracts). No secondary Major Skill allocation for these novice incidents, including handcart repair. Specializations do not accumulate independent XP. Retain the approved general 75/25 and 50/50 practice allocation models for future genuinely interdisciplinary activities; do not apply them to the initial reference incidents. Preserve action-specific base practice amounts, successful/failed outcome factors, zero additional XP for mandatory corrections, relevant learning and activity difficulty modifiers, fractional XP, and exactly-once settlement. Verify all ten ordinary incidents award XP exclusively to their primary Major Skill; Strange Markings grants none. No runtime implementation authorized.

## Permanent practical learning effectiveness floor — owner approved (2026-12-07)

Replace the former zero-XP threshold for trivial but genuine practice with a permanent 25% minimum relative learning effectiveness. For relative level difference d = current Major Skill level minus authored recommended activity level, use these anchors: d ≤ −5: 150%; −3: 130%; −1: 110%; 0: 100%; +5: 75%; +10: 50%; d ≥ +20: 25%. Retain linear interpolation between adjacent anchors. The floor is relative to the activity recommendation, not an absolute character level. Preserve eligibility, base practice budgets, activity difficulty multipliers, outcome factors, fractional accounting, start-of-activity sampling and the Major Skill XP ceiling. Idle time, non-practical interactions, mandatory incident corrections, pre-execution aborted actions and scripted onboarding ordinary-XP exclusions still grant zero. Do not introduce repetition penalties or daily caps. This supersedes earlier references to zero effectiveness at +30 levels or sufficiently trivial practice.

Verification: test every anchor, intermediate fractional interpolation, differences +20/+30/+100, negative differences below −5, and non-practical or corrective actions remaining zero. At recommended level 5 and character level 25 or higher, a successful 50-base-XP practical action earns 12.5 XP before other applicable multipliers. The proposed recommended levels for initial novice workloads and incident actions remain pending separate confirmation. No runtime implementation authorized.

## Initial novice recommended difficulty calibration — provisional owner approval (2026-12-07)

For the three initial reference families, set minimum Major Skill level to 0 for ordinary workload and all basic incident action profiles. Recommended Major Skill levels: ordinary workload 5; Safe practical action 0; Skilled practical action 5; Risky practical action 5. Risk alone does not increase learning difficulty. All these recommended levels use the existing ×1 activity difficulty multiplier. Preserve the permanent 25% relative learning floor, action practice budgets, outcome factors, mandatory correction XP exclusion, rank-independent novice access and other authored contextual requirements.

Verification fixture: medium Coal Unloading, four base productive minutes, fully completed, no incident XP included: at Industry levels 0/5/10/15/25/50/100, calculated workload XP before cap is 600/400/300/200/100/100/100 respectively. At level 100 the cap prevents additional accumulation. Starting at zero cumulative XP, 600 XP advances Industry to level 2 (threshold 537), leaving 63 XP toward level 3 (threshold 1000). Use the approved 101-entry threshold table in major-skill-xp-thresholds-v0-1.md. Sample applicable skill levels at the start of the respective activity as previously approved. Values accepted for now and subject to playtesting. No runtime implementation authorized.

## Progression and employment calculation sampling — owner approved (2026-12-07)

Sample workload XP effectiveness at Start Work and incident practice XP effectiveness at commitment to the respective incident action. Freeze adjusted productive duration, total workload resource costs and incident generation probabilities/selection at Start Work under the approved snapshot rules. Resolve action success probabilities using current authoritative conditions and applicable progression at action commitment, with the approved server revalidation. Subsequent skill gains do not retroactively modify committed calculations; they apply to subsequent activities. Preserve fractional and exactly-once XP settlement, the fixed ten-second novice incident threshold, and all previously approved recovery/lifecycle rules. Test skill-level changes between acceptance and Start Work, between Start Work and incident commitment, and after action commitment; reconnect and retry must preserve committed snapshots. No runtime implementation authorized.

## Actual-level migration and origin specialization grants — owner approved (2026-12-08)

Use the actual saved raw Major Skill grants, not the provisional display baseline, to initialize cumulative XP from the accepted threshold table. Stored 3 = 1,000 XP; stored 1 = 200 XP; absent/zero = 0 XP. Once the authoritative ledger is active, show actual levels including zero; remove the former display-only 1 and route offset. Starting rank I grants: Millhand Smithing, Bellrunner Hauling, Squatter Foraging, Stitcher First Aid, Scrapper Industrial Machinery, Inkbound Investigation. Preserve all six origin Major Skill +3 grants and the one-time second-task +1 Major Skill grant, without awarding ordinary tutorial XP or an extra specialization for the second route. See [Progression Migration Audit](progression-migration-audit-v0-1.md) for inspected sources, migration constraints and acceptance coverage. No blanket conversion of old numeric specialization gates or destructive renaming of tutorial keys. Technical migration design and live database verification remain outstanding. No runtime implementation authorized.

## Breakthroughs

Specialization advancement requires demonstrated practical competence; only Rank IV requires a dedicated Breakthrough. Major Skill levels advance automatically through XP, as approved on 2026-12-03. Qualifications and content access may have separate authored requirements.

## Craftsmanship and recipes

Recipes and blueprints may be bought, traded, found or discovered before the character is capable of understanding them.

A recipe can therefore exist in the player's possession while remaining:
- unreadable;
- partially understood;
- understood but not craftable with current facilities;
- fully craftable.

Comprehension may require Major Skill level, specialization tier, attributes, research, reputation or facilities.

Higher Craftsmanship/specialization unlocks more recipes and deeper understanding of existing recipes.

### Component production versus ownership and servicing

A component's **manufacturing skill gate applies to crafting it**, not automatically to buying, selling, carrying, owning, installing, operating or repairing it. Those activities have **separate host-specific or task-specific requirements**. When an item is purchasable, a non-specialist should be able to use it in compatible equipment if they meet the equipment's operation/installation requirements.

This distinction matters especially to Industry players: entry-level professional equipment must not become unusable or routinely irreparable merely because its specialist replacement could require a high raw crafting skill. Provide a valid basic repair path; optional upgrades may require more advanced components. Material acquisition can use player crafting, appropriate salvage and limited costly NPC fallback to prevent hard market deadlocks without erasing specialization.

Concrete locked example: [Gear Assembly](../03-resources/components/mechanical/gear-assembly.md) is manufactured with raw Precision Mechanisms **30** at a **T2 Precision Bench**. It may be purchased without that skill, while installation and repair follow the host or task. A basic Field Pump does not require Gear Assembly for routine operation or repair.

## Material efficiency

Higher specialization may reduce material consumption, but only by reducing **waste and inefficiency**.

Recipes should distinguish:
- **essential material** — physically required by the finished item and generally cannot be reduced below a floor;
- **process waste / allowance** — extra material consumed because the crafter is inexperienced, imprecise or using inefficient methods.

Example:

A component may have:
- 4 iron ingots essential;
- +1 iron ingot process allowance;
- 20 copper wires essential;
- +4 copper wires process allowance.

A novice might consume 5 iron + 24 copper.
A skilled crafter might consume 5 iron + 22 copper.
An expert might consume 4 iron + 20 copper.

This preserves economic sinks while making mastery valuable.

## Additional mastery benefits

Higher specialization may also improve:
- output quality;
- durability;
- repairability;
- crafting time;
- failure chance;
- fuel consumption;
- byproduct recovery;
- ability to substitute equivalent materials;
- ability to identify defects before completion.

No specialization should create a single universally best recipe path.


## Progression curve and specialization pressure

Major Skill progression should use a steep nonlinear XP curve inspired by RuneScape-style progression: early levels are quick and readable, while high levels become dramatically more expensive.

The intended feel is:
- 1–15: accessible; most active players can build basic competence across several skills.
- 15–30: meaningful commitment.
- 30–50: specialist territory.
- 50–70: major long-term investment.
- 70–90: rare expertise.
- 90–100: exceptional lifetime mastery.

A player should not be hard-locked from raising multiple skills, but reaching 50+ in several Major Skills should be extremely costly in time, prerequisites, breakthrough content and infrastructure.

The design goal is broad low-level competence with narrow high-level mastery.

## Cross-skill breakthrough gates

Breakthroughs become increasingly interdisciplinary.

A high-level breakthrough in one Major Skill may require:
- minimum levels in other Major Skills;
- a specialization tier;
- specific equipment;
- a faction/reputation threshold;
- a discovered location;
- a rare blueprint or artifact;
- a completed expedition;
- a crafted or repaired object;
- a puzzle, diagnosis or investigation.

This ensures advanced mastery reflects a capable character rather than a single isolated XP bar.

### Example: Medicine 30 breakthrough

Historical illustrative proposal, superseded for Major Skill advancement by the 2026-12-03 automatic advancement rule. A similar challenge could gate a Medicine specialization rank or qualification, subject to separate approval.

The breakthrough may require:
- Arms 10+
- Fieldcraft 15+
- an expedition into an Ashlands medical ruin
- surviving the route and reaching the site
- repairing a damaged medical mechanism or power system
- tracking down a missing component or solving an environmental obstacle
- recovering and understanding a medical blueprint/archive

The exact secondary skill used may vary by route or solution.

The breakthrough should feel like a personal milestone and a piece of world content, not a certification checkbox.

## Branching solutions

High-level breakthrough content should support multiple valid approaches when practical.

Example:
- Mechanics can repair the sterilization unit.
- Craftsmanship can fabricate a replacement housing.
- Fieldcraft can track a scavenger who stole the missing component.
- Commerce/reputation may obtain access through negotiation.
- Arms may force a dangerous route, but should not be the universal solution.

This keeps skill builds distinct and prevents every breakthrough from requiring the same checklist.


## Item inspection and knowledge reveals

Phase One uses a single universal **Inspect** action.

Inspect itself is not a skill and does not require a new Inspection specialization.

Every player can always see basic gameplay-critical information such as:
- item name/type;
- weight;
- current durability/condition;
- equipment requirements;
- final headline protection values where applicable;
- obvious penalties;
- basic recipe/use information when already known.

Relevant subskills reveal deeper diagnostic information.

### Technical inspection

Three agreed subskills provide broad technical analysis:

- **Mechanics -> Precision Mechanisms** — assembly tolerances, moving parts, fittings, alignment, precision defects and component workmanship.
- **Scholarship -> Engineering Theory** — design principles, load paths, material/system limitations, theoretical performance and likely failure modes.
- **Scholarship -> Pall Research** — Pall contamination behavior, anomalous material response, hazard suitability and Pall-specific degradation.

These are important cross-domain inspection skills, but they are not universal replacements for profession knowledge.

### Domain inspection

Items may additionally reference the subskill that normally makes, maintains or understands them.

Examples:
- weapons: Weapon Maintenance; Precision Mechanisms where relevant;
- respirators/pressure equipment: Pressure Systems; Precision Mechanisms; Pall Research where relevant;
- forged metal goods: Smithing;
- wooden goods: Carpentry;
- textile/leather goods: Tailoring;
- industrial/refining machinery: Industrial Machinery and/or Engineering Theory;
- medical items: Trauma, Surgery, Disease or Herbalism as appropriate;
- food/cooking products: Cooking.

### Reveal model

Inspection data should be divided into layers rather than hidden wholesale.

A novice sees the practical result.

A competent specialist sees the likely cause.

An expert sees quantified diagnosis and improvement potential.

Example for a respirator canister:
- everyone: Pall Resistance 63%;
- Pressure Systems / Precision Mechanisms: poor connection seal is reducing performance;
- higher relevant skill: Connection Seal 82%, estimated result after replacing the fitting;
- Pall Research: whether the medium is appropriate for the current Pall hazard and how exposure may affect service life;
- Engineering Theory: interaction between shell, fitting, gasket and medium and the limiting system behavior.

The server stores the full item truth. The UI reveals only the information permitted by the player's relevant raw/effective knowledge.

Important progression gates should still use Raw Skill. Inspection assistance from equipment may improve detail or confidence but should not substitute for permanent expertise.


### Data-driven implementation rule

Inspection does not require handcrafted logic for every item/component combination.

Inspectable properties should use reusable data rules that map:
- property/component tag;
- relevant subskill;
- reveal threshold;
- reveal depth;
- text/numeric output.

The same rule can therefore apply to any compatible item.

Example:
- a connection-seal rule can be reused by respirators, valves and pressure equipment;
- a mechanism-alignment rule can be reused by firearms and precision machinery;
- a Pall-material rule can be reused by respirators, sealed gear and contaminated components.

Deep inspection is limited to selected complex item families in Phase One rather than every inventory item.




### Novice-entry progression

Not every crafting branch should begin with an independently craftable item at raw skill 0.

Where the fiction supports it, a complete novice should first gain a few levels through named beginner work using existing items, facilities or supervised/NPC-owned equipment.

For Mechanics -> Pressure Systems, the first independently craftable Filter Canister begins at raw Pressure Systems **5**, not 0.

The 0-5 path must be supplied by concrete named Phase One jobs/actions before implementation. It must not be justified by generic phrases such as "basic pressure work."

## Progression-source specificity rule

When defining how a subskill levels, only **named, explicit Phase One content** counts as a progression source.

Valid examples:
- a named item/component with an agreed crafting or repair action;
- a named facility with an agreed maintenance/operation action;
- a named job/activity that is part of the Phase One content catalogue;
- a named salvage object/interaction that has been deliberately retained as content.

Do not justify a skill with vague placeholders such as:
- "industrial machinery";
- "pressure equipment";
- "damaged mechanisms";
- "advanced systems";
- similar generic future content.

Those phrases may describe a content family, but they do not prove that a playable progression path exists.

A subskill's Phase One progression path should be auditable against the actual item/job/facility catalogue.

Design examples in other documents do not automatically become canonical jobs or items merely because they were used to illustrate a system.

## Deferred progression design notes — Hauling and expeditions (2026-11-30)

Owner-agreed direction for later skill and expedition design; not an implementation specification, new XP pool, or approval of numerical progression formulas.

- Employment is one training source, not an exclusive route to specialization advancement. Relevant practical activities outside employment can train the same skills. Repetitive predictable employment loses educational value; challenging practical activities can retain learning potential despite repetition. Difficulty must remain relevant to competence. Hazard exposure alone does not award Hauling training.
- Deliberately carrying heavy loads repeatedly through the Grey Marches or dangerous Pall territories is a legitimate training playstyle, even with ballast, subject to normal exertion, travel time, exposure, encounters, injuries and loss. Do not introduce an artificial repetition penalty solely because such journeys repeat.
- Candidate encumbrance curve for later balancing: <=50% of carrying capacity gives no training; 65% gives 25% effectiveness; 75% gives 60%; 85% gives 100%; no extra training multiplier above 85%. Smooth interpolation rather than a hard 85% gate. Exact curve, carrying-capacity definition and XP calculation remain provisional. Increasing capacity can make the same load less educational.
- Training requires actual walk/march/run movement under qualifying load. Idle time, rest, combat and movement-blocking encounters do not count. Offline movement may qualify only while actually progressing; a pending encounter suspends movement and training until resolved. Do not award training from the full nominal travel timer. Track relevant distance and effort; running must not become an automatic superior training method solely because of speed.
- Expedition design must distinguish continuous elapsed world time from actual route progress, which stops during movement-blocking encounters. Encounter frequency depends on route and danger; no fixed encounter count per hour is approved. Reconcile this with the existing travel timer and early mandatory interaction rules when expedition mechanics are designed.
- Specialization ranks improve existing interaction options and may unlock additional options where justified; do not require bespoke interaction content at every rank. Exact advancement, attribution to Major Skill versus specialization, persistence and named playable training activities remain for later design. Preserve the tutorial XP exception and progression-source specificity rule.

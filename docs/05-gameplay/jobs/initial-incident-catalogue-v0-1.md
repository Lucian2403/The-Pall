# Initial employment incident catalogue — consolidated review v0.1

**2026-12-07: design consolidation only.** The tables transcribe approved actions, weights, XP and outcomes from the [Universal Job Framework](universal-job-framework-v0-1.md) and [Skills and Progression](../../01-player/skills-progression.md). No new content, runtime changes or narrative approvals. Remaining authoring/compatibility issues are explicit below.

## Shared rules

Coal = Coal Unloading, Industry/Hauling, Stamina; Pump = Steam Pump Maintenance, Mechanics/Pressure Systems, Stamina; Records = Checking Delivery Records, Commerce/Contracts, Composure. These are primary skill and resource assignments for initial ordinary incidents, subject to explicitly approved action exceptions only. Base ordinary probability per incident is exactly 40%/3 for each Coal and Pump incident, 10% for each Records incident. External weights are unchanged by modifiers; avoidable weights receive approved modifiers. Compatibility/cooldown suppression returns probability to uneventful work. Separate shared dark weight5%; uneventful base55%. Apply the ordinary cap and cooldown rules in the Framework. At most one incident, selected once at Start Work, triggers at ten productive seconds or D/2 for adjusted D≤10s. Preserve notifications, offline blocking, break and settlement rules.

## Action and consequence table

| Family / incident | Class / known compatibility | Safe | Skilled | Risky | Skilled failure | Risky failure |
| --- | --- | --- | --- | --- | --- | --- |
| Coal / Torn sack | External | Repack coal | Patch sack | Continue carrying | Repacking required | Minor coal loss |
| Coal / Damaged handcart | External; handcart only | Request replacement | Repair wheel | Continue using cart | Replacement required | Cart breaks; replacement required |
| Coal / Unstable cargo | Avoidable | Unload and restack | Secure cargo | Move unsecured load | Restacking required | Significant coal loss |
| Pump / Stubborn valve | External | Request assistance | Loosen valve | Force valve | Assistance required | Valve damaged; corrective repair required |
| Pump / Damaged tool | External | Request replacement | Repair tool | Continue using tool | Replacement required | Tool breaks; replacement required |
| Pump / Unexpected pressure buildup | Avoidable | Release pressure slowly | Adjust regulator | Continue repair under pressure | Manual pressure release required | Pump damage; major contractual violation |
| Records / Missing signature | External | Request confirmation | Verify supporting records | Approve unsigned document | Confirmation required | Minor contractual violation |
| Records / Duplicate invoice | External | Request clerk assistance | Cross-check invoices | Approve both invoices | Assistance required | Major accounting error |
| Records / Incorrect cargo quantity | External | Request recount | Reconcile delivery records | Accept recorded quantity | Recount required | Major reporting error |
| Records / Incorrect ledger entry | Avoidable | Recheck and correct the entry | Reconcile against the original document | Submit without further verification | Guaranteed full recheck required | Minor contractual violation |

Safe45s/2 resource/100%; Skilled25s/5/75% base; Risky5s/10/50% base. All are rank-independent at novice level. Guaranteed corrections use the Safe profile, no additional chance chain, retain prior expenditure, no extra XP. Successful original actions preserve contractual performance. Corrected damage leaves no irreversible deduction. Actual remaining minor violations cap Poor; irreversible major violations yield Failed. No injuries in initial catalogue.

## Action metadata table

| Incident | Safe/Skilled/Risky base XP | Skilled attribute | Risky attribute | Risky hazardous | Irreversible deduction on Risky failure |
| --- | --- | --- | --- | --- | ---: |
| Torn sack | 25/50/0 | DEX | STR | No | 10pp |
| Damaged handcart | 0/50/0 | DEX | None | Yes | 0pp |
| Unstable cargo | 25/50/25 | DEX | STR | Yes | 30pp |
| Stubborn valve | 0/50/25 | DEX | STR | Yes | 0pp |
| Damaged tool | 0/50/0 | DEX | None | Yes | 0pp |
| Unexpected pressure buildup | 25/50/25 | INT | DEX | Yes | 100pp |
| Missing signature | 0/50/0 | INT | None | No | 10pp |
| Duplicate invoice | 0/50/0 | INT | None | No | 30pp |
| Incorrect cargo quantity | 0/50/0 | INT | None | No | 30pp |
| Incorrect ledger entry | 25/50/0 | INT | None | No | 10pp |

All Skilled actions cap100%. Ordinary Risky cap100%, hazardous Risky cap95%. Guaranteed actions unaffected by chance modifiers. Applicable rank +5pp/rank, applicable attribute +3×max(0,A−5)pp, applicable Focus penalty as revised on December7. No multiple attributes. All practical XP to primary Major; base XP only for original action, success ×1, failure ×.75, mandatory correction zero. Safe recommendation0, Skilled/Risky recommendation5, minimum0, difficulty ×1; learning floor25% for genuine eligible practice; sampling at commitment. Deduct losses from total productive fraction, bounded [0,1]; 100pp for pressure-buildup failure when pump rendered non-operational. Corrected handcart/tool/valve failures deduct zero. Failed payment follows shared formula.

## Focus applicability review

The preceding discussion proposed every Skilled action as precision-dependent and only the pressure-buildup Risky action as precision-dependent. The owner then revised the Focus penalty and accepted retaining applicability. Record this interpretation for final content review, not as an independently approved new rule: Skilled all ten = yes; Risky pressure buildup = yes; other Risky = no; Safe guaranteed unaffected. Confirm flags explicitly in final handoff review if interpretation is disputed.

## Strange Markings

Shared repeatable dark identity across coal sack, pump housing underside and document margins. Examine15s/2 Composure/guaranteed, or ignore0s/0. Both award zero XP and no separate rewards, quest unlock or permanent narrative flags. Do not expose incident classification, explain markings or implement Hidden Letter content.

## Remaining authored-content checks

- Confirm every compatible circumstance/equipment combination and matching approved notice; handcart damage only when using a handcart. Do not create extra job families or incident variants.
- Specify exact practical success descriptions for risky shortcuts, particularly unsigned approval and approving both invoices, so a successful outcome is coherent rather than implying that a known incorrect act can magically be correct. Do not silently alter approved action names, success semantics or failure outcomes.
- Complete employer and incident dialogue under the existing spoken dialogue standard; approved routine player variants are in the Framework.
- Verify precise objective predicates and correction/loss state transitions; do not substitute hidden performance scoring.
- Preserve actual resource/action exertion semantics and existing condition accounting; final technical precision belongs to the staged implementation specification.

## Acceptance tests

For every row, exercise direct Safe, Skilled success/failure, Risky success/failure, mandatory correction where applicable, relevant/irrelevant attributes and rank, Focus where approved, probability cap, correct resource pool, time, XP, irreversible loss, objective/performance outcome, usable fraction, pay, notification, cooldown and persistence. Verify actions are available at untrained rank; exact failed-patch + correction =37.5 base XP, direct repack25; no further practice from correction. Test all known compatibility restrictions and the shared Strange Markings identity. These are required tests, not test execution evidence.

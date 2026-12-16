# Checking Delivery Records — Reference Job Family v0.1

**Source precedence — 2026-12-09:** See [Master Development Handoff](master-development-handoff-v0-1.md). The later approved Framework workload/equipment, wages/objectives, four Records incidents and exact novice trigger, plus the Initial Incident Catalogue and Reference Job Content Review, govern. Earlier candidate options and deferred calibration are historical; preserve the three locked notice strings.

**Status:** Owner approved the job name and Composure behaving analogously to Stamina during mental employment. Character influence, ordinary and dark incident concepts, and inherited initial working approach modifiers are also approved. Exact outcomes, objective details and tuning remain subject to review. No implementation authorization.

## Identity and scope

Novice Commerce / Contracts work at the Depot, checking delivery paperwork under a Delivery Clerk. Employer provides records and ledgers. Reuse the existing job framework demonstrated by [Coal Unloading](coal-unloading-v0-1.md) and [Steam Pump Maintenance](steam-pump-maintenance-v0-1.md). No separate paperwork minigame, mental employment engine, resource pool or document simulation.

## Approved mental employment rule

Composure is the mental reserve, analogous to Stamina; Stress is its harmful overexertion counterpart, analogous to Fatigue. Apply the shared hybrid consumption model: gradual Composure cost during productive mental work and immediate additional costs for mentally demanding incident actions. Suspend natural Composure recovery during mental exertion. Eligible breaks and non-exertional blocking decisions permit recovery and suspend work progress; Stress recovery is slower, following the same design principle as Fatigue. World time and deadlines continue. Stamina can recover passively during non-physical work. Online/offline parity and shared abandonment rules apply. Base thresholds, recovery and accumulation now follow [Shared Character Condition and Recovery — J1](../../01-player/character-condition-and-recovery.md). Job-specific consumption and modifier composition remain open; food multipliers are not automatically shared. Food effects on Composure remain governed by the survival design, not automatic Stamina multiplier parity.

## Approved character influence (2026-12-01)

| Factor | Effect |
| --- | --- |
| Commerce | Reduces productive duration and Composure consumption |
| Contracts | Improves document verification and relevant incident resolutions |
| Intelligence (INT) | Unlocks more demanding administrative employment |
| Composure | Mental working capacity |
| Stress | Increases risk of mistakes |
| Focus | Influences relevant mental skill checks; remains a derived statistic, not a spendable resource |

Use the existing character and skill systems; no separate administrative progression or Focus resource pool. Exact modifiers, thresholds and progression rules remain deferred. No numeric tuning or runtime implementation approved.

## Candidate procedural content

| Variable | Values |
| --- | --- |
| Workload | Small, medium, large |
| Document condition | Complete, incomplete, inconsistent |
| Employer equipment | Basic records, complete reference ledger |
| Employer demand | Standard, urgent, careful verification |

## Approved ordinary incident catalogue

| Ordinary incident | Candidate resolutions | Relevant specializations |
| --- | --- | --- |
| Missing signature | Request confirmation, locate responsible clerk, flag document | Contracts |
| Incorrect cargo quantity | Cross-check records, request recount, accept discrepancy | Contracts, Hauling |
| Duplicate invoice | Examine records, request assistance, approve at risk | Contracts, Investigation |
| Missing delivery record | Search archives, request replacement, report missing information | Investigation |
| Contradictory instructions | Request clarification, verify contract, proceed at risk | Contracts, Negotiation |

## Approved dark incident concepts

| Shared incident family | Administrative adaptation |
| --- | --- |
| A Dead Man's Wages | A deceased worker continues receiving wages |
| The Hidden Letter | Concealed letter among delivery documents |
| The Stolen Shipment | Records reveal suspicious cargo transfers |
| Black Cough | A clerk collapses at their desk |

Reuse Coal Unloading incident probabilities, eligibility, cooldowns, one-incident maximum, and resolution categories. Adaptations share family cooldowns; unique narrative discoveries cannot repeat. Exact story details remain pending; no unimplemented follow-up offered.

## Approved initial working approaches

| Approach | Duration | Composure consumption | Risk |
| --- | ---: | ---: | --- |
| Careful | +25% | -20% | Lower |
| Standard | Base | Base | Normal |
| Rushed | -20% | +25% | Higher |

Reuse the initial Coal approach modifiers for testing, not final balance.

Reuse inspection, contextual choices, guaranteed/skill-dependent/risky outcomes and existing consequence categories. Candidate objective: accurate verification of records. Excellent requires primary objective and bonus; satisfactory fulfills primary requirements; poor leaves minor contractual errors; failed overlooks major discrepancies or incorrectly approves records; abandoned follows common rules. Specific objectives, detailed incident branches, resource costs, equipment modifiers and exact narrative outcomes require review. Do not infer numerical values from physical employment. Wages and XP growth remain deferred. No new subsystem approved.

## Approved Job Board advertisement example (2026-12-01)

**Checking Delivery Records — Depot / Delivery Clerk**

- **Standard:** Clerk wanted to check delivery papers against the depot ledger. Report any mistakes.
- **Incomplete records:** Some delivery papers have missing entries. Need someone to check and complete them.
- **Urgent:** Need someone to check the remaining delivery papers before they are collected.

All three wordings are owner-approved and locked. Select only a compatible notice with the matching ledger/reporting requirement, employer-known missing entries, or actual collection deadline. Follow the [shared Job Board advertisement standard](jobs-and-time.md#approved-job-board-advertisement-writing-standard-2026-12-01).

## Owner-approved Records activation and narration — 2026-12-16

This amendment supersedes the older status paragraph's no-implementation-authorization and unresolved-outcomes direction **for Checking Delivery Records only**. The employer is Ruth Porter (Delivery Clerk), sharing the Depot with Hector D. Smoke while using independent employer-specific offers, dialogue and settlement. Board slot 3 is active once migration 0037 is installed and checked. Employer-provided equipment uses 60% Basic Records only, 40% Basic Records plus optional Complete Reference Ledger. The Complete Ledger modifies productive duration and Composure cost by 0.80 each. Basic Records include the essential task ledger comparison; no separate documents simulation or external collection schedule is added. Use only the generic standard notice for urgent contract terms unless a real collection deadline is represented; keep all three approved notice texts unchanged.

The following post-decision narration is **locked verbatim**. Mandatory correction is the existing guaranteed Safe action (45 seconds, 2 Composure, zero extra XP) with the distinct listed correction text, while every action label, pre-decision description, cost, success probability, loss, and settlement mechanic remains as approved. No second random roll for correction. Before selection show relevant mechanics; afterward only authored consequences, not accounting internals.

| Incident | Action | Result | Approved narration |\n| --- | --- | --- | --- |\n| Missing signature | Request confirmation | Success | You get confirmation from the clerk and enter the delivery in the records. |\n| Missing signature | Verify supporting records | Success | You find the necessary authorisation in the supporting documents and complete the entry. |\n| Missing signature | Verify supporting records | Failure | You can't establish whether the delivery was authorised. You'll need confirmation from the clerk. |\n| Missing signature | Approve unsigned document | Success | The delivery turns out to have been authorised despite the missing signature. |\n| Missing signature | Approve unsigned document | Failure | You approve a delivery that wasn't properly authorised. The mistake will cost you part of your pay. |\n| Missing signature | Request confirmation (correction) | Success | The clerk confirms the delivery, and you complete the entry. |\n| Duplicate invoice | Request clerk assistance | Success | You go through both invoices with the clerk and make the correct entries in the ledger. |\n| Duplicate invoice | Cross-check invoices | Success | You compare the invoice references and establish how each should be recorded. |\n| Duplicate invoice | Cross-check invoices | Failure | You still can't tell whether the invoices are for the same delivery. You'll need the clerk's help. |\n| Duplicate invoice | Approve both invoices | Success | The invoices turn out to be for separate deliveries. Both entries are correct. |\n| Duplicate invoice | Approve both invoices | Failure | Both invoices are for the same delivery, and you've counted it twice. The mistake is serious enough for the clerk to reject your work. |\n| Duplicate invoice | Request clerk assistance (correction) | Success | With the clerk's help, you sort out the invoices and correct the records. |\n| Incorrect cargo quantity | Request recount | Success | The cargo is counted again, and you enter the confirmed quantity in the records. |\n| Incorrect cargo quantity | Reconcile delivery records | Success | You find the correct quantity in the supporting documents and amend the entry. |\n| Incorrect cargo quantity | Reconcile delivery records | Failure | The figures still don't match. You'll have to request a recount. |\n| Incorrect cargo quantity | Accept recorded quantity | Success | Despite the discrepancy, the quantity you've approved turns out to be correct. |\n| Incorrect cargo quantity | Accept recorded quantity | Failure | The quantity you've approved doesn't match the actual cargo. The error is serious enough for the clerk to reject your work. |\n| Incorrect cargo quantity | Request recount (correction) | Success | You receive the results of the recount and enter the correct quantity. |\n| Incorrect ledger entry | Recheck and correct the entry | Success | You check the original document against the ledger and correct the entry. |\n| Incorrect ledger entry | Reconcile against the original document | Success | You find where the mistake was made and correct it without having to check the entire entry again. |\n| Incorrect ledger entry | Reconcile against the original document | Failure | You still can't find the mistake. You'll have to go through the entire entry again. |\n| Incorrect ledger entry | Submit without further verification | Success | The ledger entry matches the original document after all. No correction is needed. |\n| Incorrect ledger entry | Submit without further verification | Failure | You've submitted an incorrect entry in the ledger. The mistake can't be corrected now, and you'll be paid less for the job. |\n| Incorrect ledger entry | Recheck and correct the entry (correction) | Success | You go through the entire entry again, find the mistake and correct it. |\n
Strange Markings retains the approved description, examine/ignore actions and outcomes. Missing signature and Incorrect ledger entry risky failure deduct 10pp (Poor); Duplicate invoice and Incorrect cargo quantity deduct 30pp (Failed), with approved usable-work wage calculation and XP retained independently. Contracts I eligibility is Satisfactory/Excellent, through the existing Commerce progression. No separate administrative work engine.

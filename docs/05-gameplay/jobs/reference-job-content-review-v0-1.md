# Initial reference job content — final review batch v0.1

**Status: proposed content and compatibility clarification, pending owner approval (2026-12-08).** This batch is deliberately limited to three already approved families and their existing mechanics. Dialogue below is new draft content, not locked dialogue. Source: [Universal Job Framework](universal-job-framework-v0-1.md), [Initial Incident Catalogue](initial-incident-catalogue-v0-1.md), [Coal](coal-unloading-v0-1.md), [Pump](steam-pump-maintenance-v0-1.md), [Records](checking-delivery-records-v0-1.md), [Spoken Dialogue Standard](../interactions/dialogue-style-guide.md).

## A. Generator compatibility and objectives

Retain the nine locked notice wordings in their family documents exactly. Use only authored compatible combinations. No new time-of-day/shift system, real inventory/tool simulation or separate inspection minigame. Contracted employer equipment is job-local; a notice promising an available tool requires that tool in the offer's preparation options, not that the player must choose it.

| Family | Compatible notice selection |
| --- | --- |
| Coal | Standard notice requires handcart available; urgent notice requires actual urgent contract and represented shift deadline; damaged-cargo notice requires known torn sacks. A compatible generic standard notice may describe a contract with another demand if it makes no contradictory promise and the actual demand/objectives are visible. |
| Pump | Leak notice requires reported pressure leak; blocked-valve notice requires known blockage; careful-servicing notice requires careful servicing with seal inspection/replacement in scope. Loose connections can be an inspected cause of a reported leak, not a fabricated new notice. |
| Records | Standard notice requires ledger comparison/reporting; incomplete notice requires known missing entries; urgent notice requires actual urgent collection deadline. Generic standard notice can cover incomplete or inconsistent records when it remains truthful. |

If no approved compatible notice exists, exclude that candidate until an approved notice is available. Do not manufacture copy at runtime. Do not create actual shift or collection scheduling mechanics merely to satisfy a notice: if the contractual deadline cannot truthfully be represented by the copy, use another compatible notice or omit the candidate. Conditions are known task circumstances, not automatic random incident triggers; e.g. damaged cargo does not guarantee Torn sack, initial pump blockage does not guarantee Stubborn valve.

Proposed objective predicate representation (no new score): track productive completion, current authored fault/discrepancy resolution and residual minor/major/unusable consequences. At productive completion, normal required task steps resolve the contracted initial work; an incident may introduce a residual violation. A bonus may remain unmet without a violation where the initial contract explicitly distinguishes essential work from optional quality work. Do not require invented extra interactions to satisfy quality objectives. Evaluate abandonment first; incomplete essential work or major irreversible consequence is Failed; minor residual violation caps Poor; otherwise primary+bonus Excellent, primary only Satisfactory. Apply urgent deadline caps afterward, never upgrading a worse outcome. Use approved deductions for usable work, not a second performance score. Preserve all existing approved family-specific objectives.

## B. Employer dialogue — proposed first batch

| Context | Depot Foreman — Coal | Maintenance Foreman — Pump | Delivery Clerk — Records |
| --- | --- | --- | --- |
| Report | The coal goes in the bunker. Have a look at the load first. | Have a look at the pump before you start. | The delivery papers are here. Check them against the ledger. |
| Inspect / prepare | Use whichever of the available carts you need, or carry the coal yourself. | The tools for the job are here. | Use the records I've set out for you. |
| Start | All right. Get the coal unloaded. | All right. See to the pump. | Right. Let me know when you've finished checking them. |
| Excellent | That's all in order. Here's your pay. | The pump's working properly. Here's your pay. | Everything checks out. Here's your pay. |
| Satisfactory | That's the load taken care of. Here's your pay. | The pump's working again. Here's your pay. | You've done what I asked. Here's your pay. |
| Poor | There's a problem with the delivery. I'm taking that into account when I pay you. | It runs, but there's still work to be done. | Some of the entries still need checking. |
| Failed | I'll pay you for what can still be used. | I'll have to get someone else to finish it. | These records can't be accepted as they are. |
| Abandoned | Right. I'll find someone to finish it. | Leave the tools here. | Leave the papers with me. |

Only play a line when its assertion is true. If no usable work, do not say payment will be made; show zero pay in UI. If urgent failure is deadline-only, use neutral outcome text rather than claiming faulty work: “You've missed the deadline.” No claim of physical defects if none exist. For Coal preparation, suppress cart wording when no cart is available; alternative “You can carry the coal yourself.” Lines are proposals subject to the spoken dialogue standard. Numerical costs, chances, time and payout remain UI data, not dialogue.

## C. Incident prompt text — proposed

| Incident | Player-facing prompt |
| --- | --- |
| Torn sack | One of the sacks has torn. Coal is spilling out. |
| Damaged handcart | One of the handcart wheels is damaged. |
| Unstable cargo | The load has shifted and may fall. |
| Stubborn valve | The valve won't move. |
| Damaged tool | The tool you're using is damaged. |
| Unexpected pressure buildup | Pressure in the pump is rising. |
| Missing signature | A signature appears to be missing from one of the papers. |
| Duplicate invoice | Two invoices appear to cover the same delivery. |
| Incorrect cargo quantity | The cargo quantity on the papers may be wrong. |
| Incorrect ledger entry | One of the entries you've made may be wrong. |
| Strange Markings — Coal | There are unfamiliar markings on one of the coal sacks. |
| Strange Markings — Pump | There are unfamiliar markings beneath the pump housing. |
| Strange Markings — Records | There are unfamiliar symbols in the margin of one of the papers. |

Keep the approved action labels and mechanical outcomes from the catalogue. For Records risky shortcuts, frame the discrepancy as unconfirmed at the time of choice: success means the apparent issue is not a remaining contractual error (e.g. authorization is accepted, invoices prove distinct, quantity is correct, entry is correct); failure means the authored violation is confirmed. This clarifies narrative meaning of the existing roll without adding another roll or verification action. If a known error is already confirmed, do not present an outcome that makes it correct by chance. In that circumstance use a compatible authored setup, or omit the incident until content is clarified. Do not explain Strange Markings or award a quest/reward.

## D. Handoff boundary

Once approved, use the batch alongside the approved incident metadata, notice strings, lifecycle and all exact balance tables. Remaining technical work is source-level compatibility, migration preflight, precise time/XP accounting and exhaustive test traceability, not additional gameplay calibration. Any unsupported circumstance, objective branch or dialogue assertion must fail content validation or remain unavailable, not silently be invented. No runtime implementation authorized by this draft.

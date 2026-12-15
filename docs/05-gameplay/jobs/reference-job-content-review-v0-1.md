# Initial reference job content — final review batch v0.1

**Status: owner-approved revised reference content batch (2026-12-08).** This batch is deliberately limited to three already approved families and their existing mechanics. The revised dialogue, regional voice direction, incident descriptions and contextual restrictions below are approved for the initial reference families. Source: [Universal Job Framework](universal-job-framework-v0-1.md), [Initial Incident Catalogue](initial-incident-catalogue-v0-1.md), [Coal](coal-unloading-v0-1.md), [Pump](steam-pump-maintenance-v0-1.md), [Records](checking-delivery-records-v0-1.md), [Spoken Dialogue Standard](../interactions/dialogue-style-guide.md).

## A. Generator compatibility and objectives

Retain the nine locked notice wordings in their family documents exactly. Use only authored compatible combinations. No new time-of-day/shift system, real inventory/tool simulation or separate inspection minigame. Contracted employer equipment is job-local; a notice promising an available tool requires that tool in the offer's preparation options, not that the player must choose it.

| Family | Compatible notice selection |
| --- | --- |
| Coal | Standard notice requires handcart available; urgent notice requires actual urgent contract and represented shift deadline; damaged-cargo notice requires known torn sacks. A compatible generic standard notice may describe a contract with another demand if it makes no contradictory promise and the actual demand/objectives are visible. |
| Pump | Leak notice requires reported pressure leak; blocked-valve notice requires known blockage; careful-servicing notice requires careful servicing with seal inspection/replacement in scope. Loose connections can be an inspected cause of a reported leak, not a fabricated new notice. |
| Records | Standard notice requires ledger comparison/reporting; incomplete notice requires known missing entries; urgent notice requires actual urgent collection deadline. Generic standard notice can cover incomplete or inconsistent records when it remains truthful. |

If no approved compatible notice exists, exclude that candidate until an approved notice is available. Do not manufacture copy at runtime. Do not create actual shift or collection scheduling mechanics merely to satisfy a notice: if the contractual deadline cannot truthfully be represented by the copy, use another compatible notice or omit the candidate. Conditions are known task circumstances, not automatic random incident triggers; e.g. damaged cargo does not guarantee Torn sack, initial pump blockage does not guarantee Stubborn valve.

Proposed objective predicate representation (no new score): track productive completion, current authored fault/discrepancy resolution and residual minor/major/unusable consequences. At productive completion, normal required task steps resolve the contracted initial work; an incident may introduce a residual violation. A bonus may remain unmet without a violation where the initial contract explicitly distinguishes essential work from optional quality work. Do not require invented extra interactions to satisfy quality objectives. Evaluate abandonment first; incomplete essential work or major irreversible consequence is Failed; minor residual violation caps Poor; otherwise primary+bonus Excellent, primary only Satisfactory. Apply urgent deadline caps afterward, never upgrading a worse outcome. Use approved deductions for usable work, not a second performance score. Preserve all existing approved family-specific objectives.

## B. Employer dialogue — owner approved (2026-12-08)

Voice direction: Depot Foreman takes restrained West Yorkshire working-class speech as a reference; Maintenance Foreman takes Birmingham/Black Country speech as a reference; Delivery Clerk takes working-class London clerical speech as a reference. These are external performance references, not in-world geography or newly established biographical facts. Use vocabulary and sentence rhythm, not exaggerated phonetic spellings or caricature. Preserve the locked literal-language standard, no personification or invented backstory. The previous draft was too interchangeable: “I'm taking that into account when I pay you” sounded administrative; “You've done what I asked. Here's your pay” lacked occupational voice; “Use whichever of the available carts you need” sounded like an interface instruction.

| Context | Depot Foreman — Coal | Maintenance Foreman — Pump | Delivery Clerk — Records |
| --- | --- | --- | --- |
| Report | Now then. All this coal's for the bunker. Have a look at the sacks first. | It's that pump there. Have a look at it before you start pulling anything apart. | Right, the delivery papers. I need you to check them against the depot ledger. |
| Inspect / prepare | There's a cart you can use. Carry it by hand if you'd rather. | Have a look through the tools. Make sure you've got what you need. | I've put the records out for you. If a figure doesn't match, tell me which one. |
| Start | Go on, then. Mind the sacks. | Right, then. Get on with the pump. | That's it. Bring me the papers when you're done. |
| Excellent | Aye, that's a proper job. There's a bit extra for you. | That's working as it should. You've earned the extra. | Good. All in order. I'll put the extra on your pay. |
| Satisfactory | That'll do. Here's what we agreed. | It's running again. Here's your money. | That's the lot checked, then. Here's your pay. |
| Poor | Some of that coal's been lost. I can't pay you the full amount for it. | It's running, but there's still a fault. I can't pay you the full amount. | There are mistakes in these entries. It'll have to be less than we agreed. |
| Failed | I'll have to see what's left of the load. | I'll need someone else on that pump. | I can't accept these papers as they are. |
| Abandoned | Leave it, then. I'll get someone to finish. | All right. Leave the tools here. | Leave the papers with me. I'll see to them. |

Context guard: only use a line when its assertions are true. Coal preparation cart line requires a handcart; wheelbarrow without handcart uses “There's a wheelbarrow you can use. Carry it by hand if you'd rather.” If only manual carrying is available use “You'll have to carry it by hand.” If basic work is correctly completed but the urgent deadline is missed, replace defect-specific Poor/Failed lines with employer-specific late variants: Depot Foreman “You're late. I'll have to cut the pay.”; Maintenance Foreman “You've taken too long on it.”; Delivery Clerk “You were meant to have these back sooner.” If zero usable work, never promise payment. Actual pay and performance remain authoritative UI data; dialogue creates no extra payment, task, equipment or deadline. Excellent lines referring to extra pay require the existing Excellent wage settlement. Suppress any line referring to unavailable tools, cart, or unsupported records. No automatic new consequence from a spoken instruction.

## C. Incident descriptions — owner approved (2026-12-08)

Write in immediate second-person observation, without asserting the player has already committed an incident action. Keep potential loss separate from actual irreversible loss. Regional accent is a property of speakers, not written observations; use plain concrete industrial vocabulary rather than phonetic dialect in descriptions.

| Incident | Player-facing description |
| --- | --- |
| Torn sack | The side of a coal sack has split. The coal is starting to come through. |
| Damaged handcart | Something's wrong with one of the handcart wheels. It isn't turning properly. |
| Unstable cargo | The load has shifted. Move it as it is and some of the coal could fall. |
| Stubborn valve | The valve won't turn. It seems to be stuck. |
| Damaged tool | The tool you're using is damaged. It might not hold if you carry on with it. |
| Unexpected pressure buildup | The pressure in the pump is rising while you're working on it. |
| Missing signature | One of the delivery papers doesn't seem to have the required signature. |
| Duplicate invoice | Two invoices list what looks like the same delivery. |
| Incorrect cargo quantity | The quantity written on the delivery papers doesn't look right. |
| Incorrect ledger entry | The entry you've just made may not match the original document. |
| Strange Markings — Coal | There are some unfamiliar marks on the side of one of the sacks. |
| Strange Markings — Pump | You notice unfamiliar markings beneath the pump housing. |
| Strange Markings — Records | Someone has drawn unfamiliar symbols in the margin of a delivery paper. |

Keep the approved action labels and mechanical outcomes from the catalogue. For Records risky shortcuts, frame the discrepancy as unconfirmed at the time of choice: success means the apparent issue is not a remaining contractual error (e.g. authorization is accepted, invoices prove distinct, quantity is correct, entry is correct); failure means the authored violation is confirmed. This clarifies narrative meaning of the existing roll without adding another roll or verification action. If a known error is already confirmed, do not present an outcome that makes it correct by chance. In that circumstance use a compatible authored setup, or omit the incident until content is clarified. Do not explain Strange Markings or award a quest/reward. The revised text introduces no injury, literal cargo loss before resolution, additional cost or new mechanic.

## D. Handoff boundary

Use the approved batch alongside the approved incident metadata, notice strings, lifecycle and all exact balance tables. Remaining technical work is source-level compatibility, migration preflight, precise time/XP accounting and exhaustive test traceability, not additional gameplay calibration. Any unsupported circumstance, objective branch or dialogue assertion must fail content validation or remain unavailable, not silently be invented. No runtime implementation authorized by this content approval.


**2026-12-15 owner-approved amendment:** See [Coal Unloading](coal-unloading-v0-1.md#owner-approved-equipment-availability-and-incident-narration-2026-12-15) for the two additional exact notices, the wheelbarrow-only preparation line (“There's a wheelbarrow you can use. Carry it by hand if you'd rather.”) and all 15 ordinary outcome narrations. Existing mechanical failure descriptions remain pre-decision consequence previews, not post-resolution reports.

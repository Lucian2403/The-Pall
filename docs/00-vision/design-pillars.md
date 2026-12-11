# The Pall — Core Design Pillars

## Core fantasy

Civilization survives inside protected industrial cities while the hazardous world beyond remains partially unknown.

> There will always be somewhere beyond the map.

## Core loop

City → choose objective → work/train/trade → choose outside objective → prepare → Grey Marches / Pall → encounter, discovery, puzzle or ambush → return or continue deeper → heal, sell, craft, rest, research or trade → repeat.

## Locked principles

- Attributes create potential; skills create competence.
- Equipment is the primary survival layer.
- Pall/Ash resistance comes from equipment, consumables and rare foods, not raw attributes.
- No class walls. Practical specialization comes from time, skills, facilities, equipment, reputation and infrastructure.
- PvP is voluntary by default.
- The economy needs permanent sinks.
- Reputation gates access and may also be spendable.
- The world must remain partially unknown.
- Systems expose generic inputs and outputs instead of hard-coded one-off dependencies.
- The game should remain extensible: new content should primarily be data, not new special-case code.

## Mandatory UI/UX principles — DRY and KISS (owner-approved)

**Binding for all player-facing screens, existing and future.** DRY (Don't Repeat Yourself) and KISS (Keep It Simple) govern presentation and interaction as well as implementation. Respect the player's intelligence; reduce clutter, not gameplay depth. These standards supersede redundant presentation patterns in earlier UI guidance, without changing approved lore, dialogue, mechanics, eligibility, costs or rewards.

- **One owner per fact, per visible screen.** The shell owns location and total currency; the relevant activity owns its job name, objective, controls and local progress. Show progress in the HUD only when the activity's own panel is absent. Do not repeat the accepted notice in the active contract, the same location/destination or time estimate in adjacent elements, or the total balance in settlement. Historical journal entries and intentionally opened inboxes remain available; don't duplicate a visible event as a toast.
- **Current state only.** Remove superseded dialogue, completed instructions, previous settlement, stale confirmations, inactive choices and obsolete prompts. Keep information required for the player's current decision, including agreed terms, deadlines, costs, risks, failure consequences and irreversible-action warnings. Do not hide critical information in tooltips or turn simpler presentation into extra clicks.
- **Natural, concise language.** Use one clear action label instead of repeating it as an instruction. Use player-facing vocabulary, not API errors or internal phase names. Format durations consistently with the shared UI formatter (e.g. 4 min, 2 min 12 sec); do not alter actual timings or arithmetic. Keep NPC speech visually distinct from system terms, outcomes and controls; preserve authored dialogue and show it only at its relevant beat.
- **Shared visual grammar.** Prefer a single useful hierarchy and existing shell, scene, frame and action components. Avoid decorative headings, nested cards, unnecessary badges, redundant borders and excessive whitespace. Maintain consistent terminology, readable contrast, responsive reflow, focus order and accessible names. Every employment location has its own main NPC; don't duplicate their identity in multiple headings.
- **Acceptance gate for every UI change.** Audit the entire affected screen including HUD, overlays, journal/notification entry points and mobile layout. Check each visible label, heading and value for a distinct purpose; review state transitions, reload, empty/error states and repeated actions. Verify that all necessary decisions and consequences remain available and that existing mechanics and save data are unchanged. Reuse shared formatters/layouts rather than inventing new interfaces. Record exceptions only where needed for clarity, accessibility or safety.

- **Universal activity presentation.** Use the shared activity facts, preparation and reading hierarchy for all employment and future activities. Content adapters supply titles, objective text, requirements, selectable options, actual costs, applicable warnings, consequences and rewards from authoritative data. Shared preparation headings and action labels have sensible defaults but accept caller-supplied text. Do not assume incidents or other risks exist; warnings are supplied by the activity's rules. Reserve stronger emphasis for important values and actions; ordinary labels and reading text must remain dark and visibly legible. Use natural regular-weight dialogue and action labels, with restrained emphasis for essential values and headings. Dark/light frame contrast communicates action priority. Do not artificially thicken glyphs with strokes, shadows, outlines or duplicate text; judge the actual rendered interface as well as computed styles. Preserve compact sizing and spacing. No profession-specific layout, fixed Stamina field or invented values. Omit absent fields and sections; format display estimates without changing exact confirmation payloads or arithmetic. Primary and secondary employment controls use equal dimensions within each step, with dark Accept Job artwork for primary actions and light parchment artwork for secondary actions; prominence comes from contrast, not unequal button sizes. Review/Cancel remain secondary. Allow longer decision content to grow rather than truncate. Verify narrow layouts, long text, physical/mental/mixed resources and absent options with presentation fixtures; do not activate unapproved gameplay to test UI.

- **Meaningful interactions only.** Automatically reconcile mandatory, decision-free transitions at their authoritative boundary, such as reporting upon arrival at the accepted contract's workplace. Preserve explicit inspection, preparation decisions, confirmation and work start wherever required by the authored job. Omit steps that supply no information or decision; never bypass necessary validation or consent.

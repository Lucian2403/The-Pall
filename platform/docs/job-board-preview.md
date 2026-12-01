# Job Board visual preview — Concept B

One gated Free Play view at `/characters/:id/overview?view=jobs`, shared by the sidebar, mobile navigation and Job Board POI. The existing owner/Stage VIII/announcement boundary stays in place. The map offers **Open Job Board** for the unavailable physical Job Board; it does not issue a travel command. Other travel and activity restrictions are unchanged. The shell uses its existing activity status synchronisation while browsing notices.

Six static notices span five illustrative skill families. All prices, walking estimates, durations, faction and unapproved skill labels are placeholder data; no game economics or skill definitions changed. Filters genuinely filter the six notices; the unfiltered board always contains six. Reset restores all six; sorting is local. Selection opens an inline details strip. Accept Job shows a clearly labelled preview response only; it creates no contract, reward, notification, Journal entry or task. The sole integration point is acceptPreview in JobBoard.svelte, to be replaced by the approved server acceptance flow later.

Artwork paths: `platform/apps/web/static/locations/job-board/` with JobBoardBackground.webp, JobItemBackground.webp and ButtonFrame.webp. FrameUI.webp is reserved for optional header decoration. CSS fallback makes the preview usable before local artwork is installed. Supplied artwork is delivered separately for owner copy into the repo; do not use unrelated generated substitutes.

Scope is explicitly UI/navigation only; no migrations, API changes or productive activity. Do not release the live Job Board until approved diversity, generation and employment lifecycle requirements are implemented. No change to J1.1/J1.2 gates.

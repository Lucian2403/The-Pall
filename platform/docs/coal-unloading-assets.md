# Coal Unloading — missing asset register (development only)

Status: requested scope is complete Coal employment, but the artwork and sound files below are optional during development. The missing scene/audio artwork below is still optional; owner-supplied shared job UI icons and button frames are installed separately. The current repository's Job Board background, parchment and frame are reused through `apps/web/src/lib/city-map-assets.ts`. The existing Depot background is the environment fallback; use the existing Depot ambience owner in `pall-audio.ts` (which handles load/play errors). Missing additional SFX are intentionally null in the config and must remain silent. The shared EmploymentLocationScene renders the workplace and mandatory NPC slot with existing art or labelled development fallback. The owner requested Hector D. Smoke as the visible Depot NPC; the scene now reuses his existing Dispatch Master portrait at `characters/hector/hector-d-smoke.webp`. The contract employer role and saved gameplay data remain unchanged. A labelled fallback is used only on asset load failure.

Paths are relative to `platform/apps/web/static/`. Dimensions are proposed export targets based on the Asset Production Bible, not new canon or final scene geometry. Incident cards can use text-only controls; optional artwork should never communicate an otherwise hidden mechanic.

| Missing optional asset | Intended purpose | Proposed specification | Destination |
| --- | --- | --- | --- |
| Coal yard environment | Depot work area, empty of interactive UI and NPC | 2560×1440 WebP, opaque, mobile-safe crop | locations/employment/coal/coal-unloading-yard.webp |
| Torn sack | Visible incident after trigger | 768×432 WebP, no baked text | locations/employment/coal/torn-sack.webp |
| Damaged handcart | Visible incident after trigger | 768×432 WebP, no baked text | locations/employment/coal/damaged-handcart.webp |
| Unstable cargo | Visible incident after trigger | 768×432 WebP, no baked text | locations/employment/coal/unstable-cargo.webp |
| Strange Markings | Unexplained marks only after trigger, no narrative clue added | 768×432 WebP, no baked text | locations/employment/coal/strange-markings.webp |
| Work ambience (optional) | Quiet coal-handling bed during actual work only | seamless 15–30s loop, mono/stereo 44.1 or 48 kHz, MP3 or Ogg, no clipped peaks | audio/the-pall/employment/coal-work-loop.mp3 |
| Incident cue (optional) | One short notification cue; prefer existing notification sound | 0.3–1s mono, 44.1 or 48 kHz MP3, no clipping | audio/the-pall/employment/coal-incident.mp3 |
| Settlement cue (optional) | Brief end-of-work feedback | 0.5–1.5s mono, 44.1 or 48 kHz MP3, no clipping | audio/the-pall/employment/coal-settlement.mp3 |

No new player action is dependent on art or sound. Additional audio paths are proposed delivery locations only, not active runtime references; register them centrally only when supplied. Final art direction, audio mixing and placement remain visual/audio refinement, not an asset approval gate for functional development.

## Shared owner-supplied UI art

All nine transparent WebP files are stored unchanged in `apps/web/static/ui-kit/`, with centralized references in `apps/web/src/lib/ui-assets.ts`. No text is baked into the artwork. The Job System uses `UiAssetIcon` and `UiFramedAction`; existing unrelated UI assets and styles are untouched. Icons have a consistent 28px slot, with display-only scaling to compensate for transparent source margins; the supplied frame is drawn at its intrinsic ratio. Labels and values remain ordinary DOM text.

| Original file | Shared library path | Usage |
| --- | --- | --- |
| Coin_Icon.webp | icons/pay-coins.webp | Pay, agreed wages, settlement wages |
| Work_Icon.webp | icons/work-hammer.webp | Work estimate |
| Distance_Icon.webp | icons/walking-distance.webp | Walking distance |
| Time_Icon.webp | icons/work-time.webp | Work time |
| StaminaUsage_Icon.webp | icons/stamina-cost.webp | Stamina cost when present |
| ButtonFrame.webp | buttons/accept-frame-dark.webp | Accept Job and all primary employment actions |
| Accept_Frame.webp | buttons/accept-frame-light.webp | Secondary employment actions and incident choices |
| Location_Icon.webp | icons/location-pin.webp | Reserved for future use |
| Pay_Icon.webp | icons/pay-pouch.webp | Reserved for future use |

The dark frame and coin stack match the supplied notice reference. Job activity controls reuse the supplied dark Accept Job frame for primary actions and the light parchment frame for secondary actions. Both share equal dimensions within each step; long decision content can expand rather than truncate. CSS-only nine-slice scaling preserves corner geometry. Unrelated scene controls remain unchanged. The source-image reference mockup is not a production asset. Automated checks verify original blob hashes, alpha flags, loaded dimensions and the existing employment lifecycle.

## Owner-supplied Coal working SFX

`apps/web/static/audio/the-pall/work/coal-unloading.mp3` is the original supplied 2.53 s mono 44.1 kHz clip (102444 bytes; Git blob `5703b2ac68139938ffca66b224465ad435940d97`, peak −3.1 dBFS, mean −27.9 dBFS). Shared `workEffects` registry in `pall-audio.ts` maps the activity key to this loop, gain 0.8 × SFX slider, 1500 ms initial delay; no per-job playback code. Subjective mix balance requires local listening. No art changes.

### Final owner acceptance amendment — one-shot cue

The supplied Coal clip is an event-driven SFX, not ambience. Only a fresh successful Start Work response schedules it once (1500 ms, existing .8 gain). Activity projections can cancel, never initiate or resume playback. Reload, reconnect, navigation, repeated command receipts, break/resume and incident resolution must not replay it. Muting, leaving the scene, interruption or missing media consume the pending cue silently. Existing scene ambience remains separately owned.


## Steam Pump Maintenance — outstanding owner assets (2026-12-15)

Repository tree and current employment/audio registries audited; Mechanical Yard map icon, shared notice backgrounds, UI icons, action frames, notification/payment cues and layout already exist and are reused. The owner has now supplied the Mechanical Yard backdrop (`Scrapper_background03.webp`, 1671×941) and transparent portrait (`IgantiusSmog_NPC.webp`, 1024×1536). Their canonical registry destinations are listed below. The exact owner-supplied binary files are now committed at the two canonical paths in PR #100, not merely referenced. The installed scene uses these files directly; no export, resize, interpolation or substitution has changed the originals. Pump incident art and its work-start cue remain unsupplied. No Coal environment or portrait is substituted. If an asset fails to load, the scene retains its labelled neutral fallback. Incident cards remain text-only; the Pump-specific work-start cue is still absent, while Yard ambience intentionally shares the Depot track. Proposed export sizes follow the existing Asset Production Bible and Coal export targets, not new visual canon.

| Asset / delivery status | Format / dimensions | Use and delivery path (relative to static/) |
| --- | --- | --- |
| Mechanical Yard work area | Owner-supplied opaque WebP, 1671×941 (~16:9), original bytes, responsive crop | `locations/employment/pump/steam-pump-maintenance-yard.webp` |
| Mechanical Yard NPC | Owner-supplied transparent RGBA WebP, 1024×1536 | `characters/maintenance-foreman/maintenance-foreman.webp`; independent NPC layer |
| Four incident plates: stuck valve, damaged tool, pressure buildup, Strange Markings | Each 768×432 WebP, no UI/text, no additional clues | `locations/employment/pump/{stubborn-valve,damaged-tool,pressure-buildup,strange-markings}.webp`; optional post-trigger artwork only |
| Yard ambience | Existing approved Depot recording and playback owner; no separate recording required | `audio/the-pall/depot-ambience.mp3`; `employmentLocations['mechanical-yard'].ambience='depot'` |
| Pump work-start cue | 2–3s MP3 mono, 44.1/48 kHz; no clipping | Proposed `audio/the-pall/work/steam-pump-maintenance.mp3`; existing one-shot `workEffects` key `work.steam-pump-maintenance` |

Visual registry: `city-map-assets.ts` → `employmentAssets.pump`, `employmentLocations['mechanical-yard']`; scene renderer `EmploymentLocationScene.svelte`. Sound registry: `pall-audio.ts`, existing owner-controlled volume, hidden-tab/leave cancellation and one-shot work cue. The owner's two images now have reserved and registered paths; the shared scene displays them on entry and across work phases when the WebP files are present. The Depot track is shared via the existing owner-claim API, respecting mute, volume, scene exit and browser activation. No new audio loop, invented NPC name or permanent placeholder. Both image binaries are now installed into PR #100 (verified Git blob SHAs 86f0d264683a874b5ce8743474ac449e76b54884 and 708bc0a836c40333afbad5b4c8f1fac9fcbba414). Final owner gameplay acceptance remains outstanding.

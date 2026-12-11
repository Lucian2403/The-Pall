<script lang="ts">
  import {employmentAssets} from './city-map-assets';
  import JobNoticeCard from './JobNoticeCard.svelte';
  import {previewJobs,visiblePreviewJobs,type BoardFilters,type PreviewJob} from './job-board-preview';
  let filters=$state<BoardFilters>({family:'',faction:'',distance:'',risk:'',sort:'newest'});
  let selectedId=$state<string|null>(null);
  let confirmed=$state<string|null>(null);
  const families=[...new Set(previewJobs.map(job=>job.family))];
  const factions=[...new Set(previewJobs.map(job=>job.faction))];
  const matching=$derived(visiblePreviewJobs(filters));
  function inspect(job:PreviewJob){selectedId=job.id;confirmed=null;}
  function clearFilters(){filters={family:'',faction:'',distance:'',risk:'',sort:'newest'};selectedId=null;confirmed=null;}
  function acceptPreview(job:PreviewJob){
    // Future integration: submit the authoritative contract ID; let server
    // settlement of acceptance publish the notification, Journal and task.
    // Never create those records or mutate character state from mock data.
    confirmed=job.id;
  }
</script>

<main class="job-board" aria-labelledby="job-board-title">
  <header class="heading">
    <div><h1 id="job-board-title">Job Board</h1><p>Notices from employers around Grand Cylinder City.</p></div>
    <span class="preview-label">PREVIEW · No live contracts</span>
  </header>
  <div class="filters" aria-label="Filter employment notices">
    <label><span>Job family</span><select bind:value={filters.family}><option value="">All Jobs</option>{#each families as family}<option value={family}>{family}</option>{/each}</select></label>
    <label><span>Employer</span><select bind:value={filters.faction}><option value="">All Factions</option>{#each factions as faction}<option value={faction}>{faction}</option>{/each}</select></label>
    <label><span>Distance</span><select bind:value={filters.distance}><option value="">Any Distance</option><option value="3">Within 3 min</option><option value="5">Within 5 min</option></select></label>
    <label><span>Risk</span><select bind:value={filters.risk}><option value="">Any Risk</option><option>Low</option><option>Moderate</option></select></label>
    <label><span>Sort</span><select bind:value={filters.sort}><option value="newest">Newest</option><option value="pay">Highest pay</option><option value="distance">Nearest</option></select></label>
    <button type="button" class="reset" onclick={clearFilters}>Reset</button>
    <span class="notice-count" aria-live="polite">{matching.length} of {previewJobs.length} notices</span>
  </div>
  <div class="board" aria-label="Employment notices" style={`--job-board-art:url("${employmentAssets.board.background}")`}>
    <div class="notices">
      {#each matching as job (job.id)}
        <JobNoticeCard {job} selected={selectedId===job.id} confirmed={confirmed===job.id}
          onInspect={()=>inspect(job)} onAccept={()=>acceptPreview(job)}/>
      {:else}
        <p class="empty">No notices match these filters. Reset filters to see all six.</p>
      {/each}
    </div>
  </div>
  <p class="disclaimer">Illustrative notices, pay, travel estimates and risks. Actual employment is not yet available.</p>
</main>

<style>
  .job-board{container-type:inline-size;width:100%;min-width:0;padding:clamp(12px,2vw,24px);background:#211a14;color:#ead5b5}
  .heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
  h1{font:600 clamp(29px,3vw,39px)/1.1 var(--pall-font-reading,Georgia,serif);margin:0;color:#f3dfbd}
  .heading p{margin:5px 0 0;color:#bda688;font-size:14px}
  .preview-label{border:1px solid #977348;padding:5px 9px;color:#d9ba87;font:11px var(--pall-font-label,Arial,sans-serif);letter-spacing:.06em}
  .filters{display:flex;align-items:end;flex-wrap:wrap;gap:8px;margin-bottom:12px;padding:12px;background:#33261b;border:1px solid #80603e;border-radius:4px}
  .filters label{display:grid;gap:4px;flex:1 1 115px;min-width:0;font:11px var(--pall-font-label,Arial,sans-serif);color:#c9ad83}
  select,.reset{min-width:0;width:100%;min-height:34px;color:#eed9b7;background:#211a14;border:1px solid #9b774d;border-radius:3px;padding:5px 8px;font:14px var(--pall-font-reading,Georgia,serif)}
  .reset{flex:0 0 auto;width:auto;cursor:pointer}
  .board{padding:clamp(32px,6.5cqw,78px) clamp(17px,3.5cqw,46px) clamp(32px,4.5cqw,56px);background:linear-gradient(#422c1b25,#271a1140),#543721 var(--job-board-art) center/100% 100% no-repeat;border:5px solid #74583a;border-radius:10px;box-shadow:inset 0 0 0 1px #c49a62,0 4px 10px #0c0906a0}
  .notices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(10px,1.6cqw,18px);align-items:stretch}
  .reset:hover{filter:brightness(1.2)}
  .notice-count{align-self:center;font-size:13px;color:#d8b88a;white-space:nowrap}
  select:focus-visible,button:focus-visible{outline:2px solid #ffe0a0;outline-offset:2px}
  .empty,.disclaimer{font-size:13px;color:#d1b58e;margin:12px 0 0}
  .empty{grid-column:1/-1;min-height:130px}
  .disclaimer{color:#bfa889}
  @container (max-width:850px){.notices{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @container (max-width:500px){.notices{grid-template-columns:minmax(0,1fr)}.board{padding:28px 13px}.filters label{flex-basis:95px}}
</style>

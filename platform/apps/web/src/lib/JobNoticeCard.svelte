<script lang="ts">
  import {employmentAssets} from './city-map-assets';
  import type {PreviewJob,JobRisk} from './job-board-preview';
  let {job,selected=false,confirmed=false,onInspect,onAccept,live=false,canAccept=true,details=[],distanceLabel,workLabel}:{
    job:Omit<PreviewJob,'risk'>&{risk?:JobRisk};selected?:boolean;confirmed?:boolean;onInspect?:()=>void;onAccept:()=>void;live?:boolean;canAccept?:boolean;details?:readonly {label:string;value:string;emphasis?:boolean}[];distanceLabel?:string;workLabel?:string
  }=$props();
  let artMissing=$state(false);
</script>

{#snippet content()}
    <span class="family">{job.family} · {job.skill}</span>
    <strong class="title">{job.title}</strong>
    <span class="employer">{job.employer}{job.employer.toLowerCase().includes(job.faction.toLowerCase())?'':' · '+job.faction}</span>
    <span class="description">{job.description}</span>
    <span class="terms">
      <span><small>PAY</small><strong>{job.pay} coins</strong></span>
      {#if distanceLabel!==''}<span><small>DISTANCE</small><strong>{distanceLabel??job.distance+' min walk'}</strong></span>{/if}
      <span><small>WORK</small><strong>{workLabel??job.minutes+' min'}</strong></span>
      {#if job.risk}<span><small>RISK</small><strong class:moderate={job.risk==='Moderate'}>{job.risk}</strong></span>{/if}
    </span>
    {#if details.length}
      <span class="notice-details">
        {#each details as detail (detail.label)}
          <span class="notice-detail" class:emphasized={detail.emphasis}><small>{detail.label}</small><span class="detail-value">{detail.value}</span></span>
        {/each}
      </span>
    {/if}
{/snippet}

<article class="notice" class:live class:selected class:art-missing={artMissing} data-job={job.id} style={`--job-button-art:url("${employmentAssets.board.button}")`}>
  {#if !artMissing}
    <img class="parchment" src={employmentAssets.board.notice} alt="" onerror={()=>{artMissing=true;}}/>
  {/if}
  {#if live}
    <div class="notice-content">
      {@render content()}
      {#if canAccept}<button type="button" class="accept" aria-label={'Accept Job: '+job.title} onclick={onAccept}>Accept Job</button>{/if}
    </div>
  {:else}
    <button type="button" class="notice-select" aria-pressed={selected} onclick={onInspect}>
      {@render content()}
      <span class="inspect">{selected?'Selected':'Inspect notice'}</span>
    </button>
    {#if selected&&canAccept}
      <button type="button" class="accept" aria-label={'Accept Job: '+job.title} onclick={onAccept}>Accept Job</button>
    {/if}
    <span class="accept-result" role="status">{selected&&confirmed?'Preview only. No contract has been accepted.':''}</span>
  {/if}
</article>

<style>
  .notice{
    position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr);
    min-width:0;min-height:280px;color:#2c1b0e;background:transparent;
  }
  .parchment{
    position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:-1;
    pointer-events:none;filter:drop-shadow(0 3px 3px #100b0780);
    transition:filter .15s;
  }
  .notice:hover .parchment,.notice.selected .parchment{
    filter:drop-shadow(0 0 3px #edbd69) drop-shadow(0 3px 3px #100b0780);
  }
  .art-missing{
    background:radial-gradient(circle at 7% 8%,#e6bd83 1px,#80532e 5px,transparent 6px),
      radial-gradient(circle at 93% 8%,#e6bd83 1px,#80532e 5px,transparent 6px),#e7c68d;
    border-radius:6px;
  }
  .art-missing.selected{box-shadow:0 0 0 2px #d6a351}
  .notice-select,.notice-content{
    grid-area:1/1;display:flex;flex-direction:column;gap:7px;min-width:0;width:100%;
    text-align:left;padding:clamp(30px,3.3cqw,39px) clamp(20px,2.15cqw,30px) 24px;
    background:none;border:0;color:inherit;font:inherit;cursor:pointer;
  }
  .family{font:700 12px/1.35 var(--pall-font-reading,Georgia,serif);text-transform:uppercase;letter-spacing:.045em;color:#50351e;overflow-wrap:anywhere;padding:0 7px}
  .title{font:700 clamp(21px,2.05cqw,27px)/1.16 var(--pall-font-reading,Georgia,serif);overflow-wrap:anywhere}
  .employer{font-size:15px;line-height:1.3;font-weight:500;color:#50351e}
  .description{font-size:16px;line-height:1.42;font-weight:400;overflow-wrap:anywhere}
  .terms{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;border-top:1px solid #8b613c85;padding-top:9px;margin-top:auto}
  .terms>span{display:grid;gap:2px;min-width:0}
  small{font:700 11px/1.3 var(--pall-font-reading,Georgia,serif);letter-spacing:.06em;color:#583a21}
  .terms strong{font-size:18px;line-height:1.25;overflow-wrap:anywhere}
  .notice-details{display:grid;gap:6px;width:100%;border-top:1px solid #8b613c85;padding-top:9px}
  .notice-detail{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);align-items:baseline;gap:8px}
  .notice-detail .detail-value{font-size:15px;line-height:1.35;overflow-wrap:anywhere;font-weight:400;color:#2a190d}
  .notice-detail.emphasized .detail-value{font-weight:700}
  .notice-detail small{overflow-wrap:anywhere}
  .moderate{color:#793a1b}
  .inspect{display:flex;align-items:center;min-height:39px;margin-top:2px;padding:7px 0;border-top:1px solid #8b613c85;font-size:14px;font-weight:700;color:#51341c}
  .notice-content{cursor:default}
  .notice.live{min-height:0}
  .accept{
    grid-area:1/1;align-self:end;justify-self:end;z-index:1;margin:0 clamp(20px,2.15cqw,30px) 24px 0;
    min-height:36px;max-width:60%;padding:6px 16px;border:0;color:#fff0ce;
    background:#4c3220 var(--job-button-art) center/100% 100% no-repeat;
    font:700 15px/1.2 Georgia,serif;cursor:pointer;border-radius:4px;
  }
  .live .accept{grid-area:auto;align-self:flex-end;margin:5px 0 0;max-width:100%;min-height:40px}
  .accept:hover{filter:brightness(1.18)}
  .notice-select:focus-visible,.accept:focus-visible{outline:2px solid #5a3615;outline-offset:-3px}
  .accept-result{position:absolute;left:20px;right:20px;bottom:6px;text-align:center;font:700 11px/1.2 Georgia,serif;color:#55351d;pointer-events:none}
  @container (max-width:500px){
    .notice-select,.notice-content{padding-top:32px}
    .family{font-size:11px}
    .description{font-size:16px}
  }
  @media(prefers-reduced-motion:reduce){.parchment{transition:none}}
</style>

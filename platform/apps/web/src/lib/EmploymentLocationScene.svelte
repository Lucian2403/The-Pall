<script lang="ts">
 import type {Snippet} from 'svelte';
 import ActivityLayout from './ActivityLayout.svelte';
 import {employmentLocations,type EmploymentLocationId} from './city-map-assets';
 import './pall-story-landscape.css';
 let {location,panel:dialoguePanel,selectedEmployer,onSelectEmployer,environmentOverride}:{
  location:EmploymentLocationId;panel:Snippet;selectedEmployer?:string|null;onSelectEmployer?:(employerId:string)=>void;environmentOverride?:string|null;
 }=$props();
 const site=$derived(employmentLocations[location]);
 let failed=$state<string[]>([]);
 const environment=$derived([environmentOverride,site.environment,site.fallbackEnvironment].find((p):p is string=>typeof p==='string'&&!failed.includes(p)));
 function markFailed(path:string){if(!failed.includes(path))failed=[...failed,path];}
</script>

<ActivityLayout mode="scene" stageAspect={site.stageAspect} class="pall-story-sections employment-location">
 {#snippet stage()}
  <div class="pall-story-visuals">
   <div class="pall-story-landscape stage" style:aspect-ratio={site.stageAspect}>
    {#if environment}<img class="environment" src={environment} alt={site.name+' work area'} onerror={()=>markFailed(environment!)}/>
    {:else}<div class="environment fallback">{site.name} — development environment placeholder</div>{/if}
    {#each site.npcs as npc,i (npc.employerId)}
     <figure class="npc" class:multiple={site.npcs.length>1} class:chosen={selectedEmployer===npc.employerId}
      aria-label={npc.name}
      style:--npc-left={site.npcs.length===1?'20%':i===0?'20%':'59%'}
      style:--npc-width={site.npcs.length===1||i===0?'36%':'35%'}
      style:--npc-height={site.npcs.length===1||i===0?'94%':'84%'}>
      <button type="button" class="npc-select" aria-label={npc.name}
       aria-pressed={selectedEmployer===npc.employerId}
       disabled={site.npcs.length===1}
       onclick={()=>onSelectEmployer?.(npc.employerId)}>
       {#if !failed.includes(npc.portrait)}
        <img class="portrait" src={npc.portrait} alt={npc.name} onerror={()=>markFailed(npc.portrait)}/>
       {:else}
        <svg class="portrait placeholder" viewBox="0 0 140 220" role="img" aria-label={npc.name+' — temporary portrait'} xmlns="http://www.w3.org/2000/svg">
         <path d="M36 63V43q0-28 34-28t34 28v20H36Z" fill="#392f27" stroke="#ac8960" stroke-width="2"/>
         <path d="M27 65h86v8H27z" fill="#271f19" stroke="#ac8960" stroke-width="2"/>
         <path d="M45 75q0 34 25 40 25-6 25-40Z" fill="#4a3d31" stroke="#ac8960" stroke-width="2"/>
         <path d="M44 112 18 132 8 220h124l-10-88-26-20-26 13Z" fill="#332a23" stroke="#ac8960" stroke-width="2"/>
         <path d="m44 112 26 43 26-43M70 155v65M18 132l21 88m83-88-21 88" fill="none" stroke="#8e7152" stroke-width="2"/>
        </svg>
       {/if}
       <span class="npc-caption">{npc.name}</span>
      </button>
     </figure>
    {/each}
   </div>
  </div>
 {/snippet}
 {#snippet panel()}
  <div class="pall-story-dialogue-section">{@render dialoguePanel()}</div>
 {/snippet}
</ActivityLayout>
<style>
 .stage{background:#271e18;min-width:0;position:relative}
 .environment{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
 .fallback{display:grid;place-items:center;color:#ead6b7}
 .npc{position:absolute;left:var(--npc-left);bottom:3%;height:var(--npc-height);width:var(--npc-width);margin:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:0}
 .npc-select{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:0;width:100%;height:100%;padding:0;border:0;background:none;color:inherit;cursor:pointer}
 .npc-select:disabled{cursor:default;opacity:1}
 .npc-select:focus-visible{outline:3px solid #f2c370;outline-offset:1px}
 .npc.multiple.chosen .npc-caption{border-color:#efc273;background:#382719}
 .portrait{min-height:0;max-height:100%;width:100%;flex:1 1 auto;object-fit:contain;object-position:bottom;filter:drop-shadow(0 5px 6px #100b08a8)}
 .placeholder{width:70%;opacity:.92}
 .npc-caption{flex:0 0 auto;max-width:100%;padding:5px 10px;border:1px solid #997449;background:#2c2119e8;color:#f1dbb9;font:700 clamp(12px,1.5cqw,16px)/1.25 var(--pall-font-reading,Georgia,serif);text-align:center;overflow-wrap:anywhere}
 @container activity-stage (max-width:460px){
  .npc.multiple{height:78%;bottom:2%}
  .npc-caption{padding:4px 5px;font-size:11px}
 }
</style>
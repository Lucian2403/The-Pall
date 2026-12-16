<script lang="ts">
 import type {Snippet} from 'svelte';
 import ActivityLayout from './ActivityLayout.svelte';
 import {employmentLocations,type EmploymentLocationId} from './city-map-assets';
 import './pall-story-landscape.css';
 let {location,panel:dialoguePanel,selectedEmployer,onSelectEmployer,selectionDisabled=false}:{
  location:EmploymentLocationId;panel:Snippet;selectedEmployer?:string;
  onSelectEmployer?:(id:string)=>void;selectionDisabled?:boolean;
 }=$props();
 const site=$derived(employmentLocations[location]);
 let failed=$state<string[]>([]);
 const environment=$derived([site.environment,site.fallbackEnvironment].find(p=>p!==null&&!failed.includes(p)));
 const npcs=$derived(site.npcs);
 function markFailed(path:string){if(!failed.includes(path))failed=[...failed,path];}
</script>

<ActivityLayout mode="scene" stageAspect={site.stageAspect} class="pall-story-sections employment-location">
 {#snippet stage()}
  <div class="pall-story-visuals">
   <div class="pall-story-landscape stage" style:aspect-ratio={site.stageAspect}>
    {#if environment}<img class="environment" src={environment} alt={site.name+' work area'} onerror={()=>markFailed(environment!)}/>
    {:else}<div class="environment fallback">{site.name} — development environment placeholder</div>{/if}
    {#each npcs as npc,i (npc.employer)}
     <figure class="npc" class:secondary={i>0} aria-label={npc.name} data-employer={npc.employer}>
      <button type="button" class="npc-select" aria-label={'Talk to '+npc.name}
       aria-pressed={selectedEmployer===npc.employer}
       disabled={selectionDisabled} onclick={()=>onSelectEmployer?.(npc.employer)}>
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
      </button>
      <figcaption>{npc.name}</figcaption>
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
 .npc{position:absolute;left:20%;bottom:3%;height:94%;width:36%;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px}
 .npc.secondary{left:62%;width:32%}
 .npc-select{padding:0;border:0;background:transparent;display:flex;align-items:flex-end;justify-content:center;min-width:0;min-height:0;width:100%;flex:1 1 auto;cursor:pointer}
 .npc-select:focus-visible{outline:3px solid #f0cb88;outline-offset:2px}
 .npc-select:disabled{cursor:default}
 .npc-select[aria-pressed="true"] .portrait{filter:drop-shadow(0 0 7px #d2ab68bb)}
 .portrait{min-height:0;max-height:100%;width:100%;flex:1 1 auto;object-fit:contain;object-position:bottom;filter:drop-shadow(0 5px 6px #100b08a8)}
 @container activity-stage (max-width:550px){.npc{left:13%;width:42%}.npc.secondary{left:57%;width:40%}figcaption{font-size:11px;padding:3px 5px}}
 .placeholder{width:70%;opacity:.92}
 figcaption{flex:0 0 auto;max-width:100%;padding:5px 10px;border:1px solid #997449;background:#2c2119e8;color:#f1dbb9;font:700 clamp(12px,1.5cqw,16px)/1.25 var(--pall-font-reading,Georgia,serif);text-align:center;overflow-wrap:anywhere}
</style>

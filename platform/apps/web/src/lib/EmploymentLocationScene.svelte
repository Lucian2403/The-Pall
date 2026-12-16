<script lang="ts">
 import type {Snippet} from 'svelte';
 import ActivityLayout from './ActivityLayout.svelte';
 import {employmentLocations,type EmploymentLocationId} from './city-map-assets';
 import './pall-story-landscape.css';
 let {location,panel:dialoguePanel}:{location:EmploymentLocationId;panel:Snippet}=$props();
 const site=$derived(employmentLocations[location]);
 let failed=$state<string[]>([]);
 const environment=$derived([site.environment,site.fallbackEnvironment].find(p=>p!==null&&!failed.includes(p)));
 const portrait=$derived(failed.includes(site.npc.portrait)?null:site.npc.portrait);
 function markFailed(path:string){if(!failed.includes(path))failed=[...failed,path];}
</script>

<ActivityLayout mode="scene" stageAspect={site.stageAspect} class="pall-story-sections employment-location">
 {#snippet stage()}
  <div class="pall-story-visuals">
   <div class="pall-story-landscape stage" style:aspect-ratio={site.stageAspect}>
    {#if environment}<img class="environment" src={environment} alt={site.name+' work area'} onerror={()=>markFailed(environment!)}/>
    {:else}<div class="environment fallback">{site.name} — development environment placeholder</div>{/if}
    <figure class="npc" aria-label={site.npc.name}>
     {#if portrait}<img class="portrait" src={portrait} alt={site.npc.name} onerror={()=>markFailed(portrait)}/>
     {:else}
      <!-- The fallback is shown only if the configured NPC portrait cannot load. -->
      <svg class="portrait placeholder" viewBox="0 0 140 220" role="img" aria-label={site.npc.name+' — temporary portrait'} xmlns="http://www.w3.org/2000/svg">
       <path d="M36 63V43q0-28 34-28t34 28v20H36Z" fill="#392f27" stroke="#ac8960" stroke-width="2"/>
       <path d="M27 65h86v8H27z" fill="#271f19" stroke="#ac8960" stroke-width="2"/>
       <path d="M45 75q0 34 25 40 25-6 25-40Z" fill="#4a3d31" stroke="#ac8960" stroke-width="2"/>
       <path d="M44 112 18 132 8 220h124l-10-88-26-20-26 13Z" fill="#332a23" stroke="#ac8960" stroke-width="2"/>
       <path d="m44 112 26 43 26-43M70 155v65M18 132l21 88m83-88-21 88" fill="none" stroke="#8e7152" stroke-width="2"/>
      </svg>
     {/if}
     <figcaption>{site.npc.name}</figcaption>
    </figure>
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
 .portrait{min-height:0;max-height:100%;width:100%;flex:1 1 auto;object-fit:contain;object-position:bottom;filter:drop-shadow(0 5px 6px #100b08a8)}
 .placeholder{width:70%;opacity:.92}
 figcaption{flex:0 0 auto;max-width:100%;padding:5px 10px;border:1px solid #997449;background:#2c2119e8;color:#f1dbb9;font:700 clamp(12px,1.5cqw,16px)/1.25 var(--pall-font-reading,Georgia,serif);text-align:center;overflow-wrap:anywhere}
</style>

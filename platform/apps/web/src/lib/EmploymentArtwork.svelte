<script lang="ts">
 import {employmentAssets,employmentLocations} from './city-map-assets';
 type Incident=keyof typeof employmentAssets.coal.incidents;
 let {kind='environment',incident,description}:{kind?:'environment'|'foreman'|'incident';incident?:Incident;description:string}=$props();
 let failed=$state<string[]>([]);
 const paths=$derived(kind==='environment'?[employmentAssets.coal.environment,employmentAssets.coal.fallbackEnvironment]:
  kind==='foreman'?[employmentLocations.depot.npc.portrait]:incident?[employmentAssets.coal.incidents[incident]]:[]);
 const source=$derived(paths.find(path=>!failed.includes(path)));
</script>
<figure class="artwork" class:environment={kind==='environment'}>
 {#if source}
  <img src={source} alt={description} onerror={()=>{if(source)failed=[...failed,source];}}/>
 {:else}
  <div class="fallback" role="img" aria-label={description}><span>{description}</span></div>
 {/if}
</figure>
<style>
 .artwork{margin:0;min-width:0;display:grid;place-items:center;background:#241d17;color:#e7d8be;border:1px solid #6f5941;border-radius:4px;overflow:hidden}
 .environment{aspect-ratio:16/9}
 img{display:block;width:100%;height:100%;object-fit:contain;max-height:100%}
 .environment img{object-fit:cover}
 .fallback{display:grid;place-items:center;padding:1rem;min-height:5rem;text-align:center;width:100%;height:100%;box-sizing:border-box}
 .fallback span{max-width:34ch;overflow-wrap:anywhere}
</style>

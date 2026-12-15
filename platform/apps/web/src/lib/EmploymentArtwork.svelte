<script lang="ts">
 import {employmentAssets,employmentLocations} from './city-map-assets';
 type Site='depot'|'mechanical-yard';
 type Incident=keyof typeof employmentAssets.coal.incidents|keyof typeof employmentAssets.pump.incidents;
 let {location='depot',kind='environment',incident,description}:{location?:Site;kind?:'environment'|'foreman'|'incident';incident?:Incident;description:string}=$props();
 let failed=$state<string[]>([]);
 const site=$derived(employmentLocations[location]);
 const incidents=$derived((location==='depot'?employmentAssets.coal:employmentAssets.pump).incidents as Record<string,string>);
 const paths=$derived(kind==='environment'?[site.environment,site.fallbackEnvironment]:kind==='foreman'?[site.npc.portrait]:incident?[incidents[incident]]:[]);
 const source=$derived(paths.find(path=>!!path&&!failed.includes(path)));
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

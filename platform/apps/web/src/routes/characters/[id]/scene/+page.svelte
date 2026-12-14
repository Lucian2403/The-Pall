<script lang="ts">
 import {page} from '$app/state';
 import {goto} from '$app/navigation';
 import type {CityOverviewSnapshot} from '@the-pall/game-core';
 import {currentSceneHref} from '$lib/city-scene';
 const id=$derived(page.params.id!);
 let error=$state('');
 async function resolveScene(characterId:string,signal:AbortSignal){
  const root='/characters/'+encodeURIComponent(characterId);
  try{
   const response=await fetch('/api'+root+'/free-play/city',{cache:'no-store',signal});
   if(signal.aborted)return;
   if(!response.ok){await goto(root+'/overview',{replaceState:true});return;}
   const city=await response.json() as CityOverviewSnapshot;
   if(signal.aborted)return;
   await goto(currentSceneHref(characterId,city),{replaceState:true});
  }catch{if(!signal.aborted)error='Could not restore your current scene.';}
 }
 $effect(()=>{const c=new AbortController();error='';void resolveScene(id,c.signal);return()=>c.abort();});
</script>
<main><p role="status">{error||'Restoring current scene…'}</p><a href={'/characters/'+encodeURIComponent(id)+'/overview'}>City overview</a></main>

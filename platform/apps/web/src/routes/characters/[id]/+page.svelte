<script lang="ts">
  import type {ProgressionView} from '@the-pall/game-core';
  import {onMount} from 'svelte';
  import {activityDeadline,type ActivityStatusSnapshot,type CityOverviewSnapshot} from '@the-pall/game-core';
  import {sampleActivityClock,type TimedActivityStatus} from '$lib/activity-clock';
  import {createActivitySync} from '$lib/activity-sync';
  import {acceptsActivitySnapshot} from '$lib/condition-view';
  import {page} from '$app/state';
  import TutorialShell from '$lib/TutorialShell.svelte';
  import CharacterHome from '$lib/CharacterHome.svelte';
  import {cityLocationLabel} from '$lib/city-scene';

  type Character = {
    id: string; name: string; sex: string; origin: string; avatarId?: string | null;
    attributes: {STR: number; DEX: number; INT: number; RES: number};
    health: {current: number; maximum: number};
    coins: number;
    majorSkillBonuses: Record<string, number>;
    progression?:ProgressionView;
    starterItemRequirements: {name: string; quantity: number}[];
    startingLocation: string;
    tutorial: {stage: number; status: string};
  };

  let character = $state<Character | null>(null);
  let activityStatus=$state<TimedActivityStatus|null>(null);
  let city=$state<CityOverviewSnapshot|null>(null);
  const freePlay=$derived(character?.tutorial.stage===8&&character.tutorial.status==='COMPLETED');
  const physicalLocation=$derived(city?cityLocationLabel(city):'Location unavailable');
  let sync:ReturnType<typeof createActivitySync>|undefined;
  let generation=0;
  function install(snapshot:ActivityStatusSnapshot){
    if(!acceptsActivitySnapshot(activityStatus,snapshot))return;
    const clock=activityStatus?.serverNow===snapshot.serverNow?activityStatus.clock:sampleActivityClock(snapshot.serverNow);
    activityStatus={...snapshot,clock};
    sync?.update(snapshot.serverNow,city?.journey?.arrivesAt??activityDeadline(snapshot.activity),clock.receivedAt,snapshot.activity);
  }
  async function loadActivity(){
    if(!freePlay)return false;
    const id=page.params.id!,requestGeneration=generation;
    try{
      const base='/api/characters/'+encodeURIComponent(id)+'/free-play';
      const response=await fetch(base+'/city',{cache:'no-store'});
      if(requestGeneration!==generation||page.params.id!==id)return false;
      if(response.ok){
        const snapshot=await response.json() as CityOverviewSnapshot&ActivityStatusSnapshot;
        if(requestGeneration!==generation||page.params.id!==id)return false;
        if(Array.isArray(snapshot.pointsOfInterest)&&acceptsActivitySnapshot(activityStatus,snapshot)){
          city=snapshot;install(snapshot);return true;
        }
      }
      // Older or not-yet-acknowledged Free Play saves still have the shared
      // activity projection; never guess their physical location.
      const fallback=await fetch(base+'/activity',{cache:'no-store'});
      if(!fallback.ok||requestGeneration!==generation||page.params.id!==id)return false;
      const snapshot=await fallback.json() as ActivityStatusSnapshot;
      if(requestGeneration!==generation||page.params.id!==id)return false;
      install(snapshot);return true;
    }catch{return false;}
  }
  let status = $state<'loading' | 'ready' | 'unauthorized' | 'missing' | 'error'>('loading');

  onMount(()=>{
    sync=createActivitySync(loadActivity);
    if(activityStatus)sync.update(activityStatus.serverNow,city?.journey?.arrivesAt??activityDeadline(activityStatus.activity),activityStatus.clock.receivedAt,activityStatus.activity);
    return ()=>{sync?.dispose();sync=undefined;};
  });
  $effect(()=>{
    const id=page.params.id!,requested=++generation;
    character=null;activityStatus=null;city=null;status='loading';sync?.update(undefined,null);
    void (async () => {
      try {
        const response = await fetch('/api/characters/' + encodeURIComponent(page.params.id!), {cache: 'no-store'});
        if(requested!==generation||page.params.id!==id)return;
        if (response.status === 401) {status = 'unauthorized'; return;}
        if (response.status === 404) {status = 'missing'; return;}
        if (!response.ok) {status = 'error'; return;}
        const body = await response.json() as {character: Character;activityStatus?:ActivityStatusSnapshot};
        if(requested!==generation||page.params.id!==id)return;
        if(body.activityStatus)install(body.activityStatus);
        character = body.character;
        status = 'ready';
        if(body.character.tutorial.stage===8&&body.character.tutorial.status==='COMPLETED')void loadActivity();
      } catch {if(requested===generation)status = 'error';}
    })();
    return ()=>{generation++;};
  });
</script>
<svelte:head><title>The Pall — Your Character</title></svelte:head>

{#if status === 'ready' && character}
  <TutorialShell {character} activePage="character" {activityStatus} onActivityRefresh={loadActivity} cityMap={character.tutorial.stage===8&&character.tutorial.status==='COMPLETED'?{href:'/characters/'+encodeURIComponent(character.id)+'/overview'}:undefined} smithingBackdrop={!freePlay&&character.origin==='Millhand'} compactBanner={freePlay} sceneLocation={freePlay?physicalLocation:undefined}>
    <CharacterHome {character} {activityStatus}/>
  </TutorialShell>
{:else}
  <main class="fallback">
    {#if status === 'loading'}
      <p role="status">Loading character…</p>
    {:else if status === 'unauthorized'}
      <h1>Sign in required</h1>
      <p><a href="/account">Go to account</a></p>
    {:else if status === 'missing'}
      <h1>Character not found</h1>
      <p>This character either does not exist or does not belong to your account.</p>
    {:else}
      <h1>Character service unavailable</h1>
      <p>Check the local API and PostgreSQL.</p>
    {/if}
    <nav><a href="/characters">Character selection</a> · <a href="/account">Account</a></nav>
  </main>
{/if}

<style>
  :global(body){margin:0;background:#151717;color:#e9dfcd;font-family:var(--pall-font-reading,Georgia,serif)}
  .fallback{max-width:760px;margin:6vh auto;padding:30px;background:#24221f;border:1px solid #756047}
  .fallback h1{font-weight:normal}
  .fallback nav{border-top:1px solid #574633;padding-top:18px;margin-top:20px}
  .fallback a{color:#e2bd8d}
</style>

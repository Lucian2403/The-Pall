<script lang="ts">
  import {onMount} from 'svelte';
  import {page} from '$app/state';
  import {dev} from '$app/environment';
  import TutorialShell from '$lib/TutorialShell.svelte';
  import type {FinaleOrigin} from '$lib/shared-finale-origins';
  import UniversalCombatScene from '$lib/UniversalCombatScene.svelte';
  import {healthEligibility,type HealthEligibility} from '@the-pall/game-core';
  import type {Action,CombatRecoveryResponse,CombatSnapshot,CombatStatusResponse} from '@the-pall/game-core/combat-foundation';
  import {NPC_TEMPLATES} from '@the-pall/game-core/combat-foundation';
  import {claimCombatSfx,playCombatSfx} from '$lib/pall-audio';
  import {cuesForSavedTurn,floatingForSavedTurn,playCues} from '$lib/universal-combat-presentation';
  import type {CombatFloatingFeedback} from '$lib/millhand-combat-feedback';

  type Failure={error?:string;message?:string};
  type Character={id:string;name:string;origin:FinaleOrigin;sex:string;
    avatarId?:string|null;coins:number;health:{current:number;maximum:number};
    startingLocation:string;tutorial:{stage:number;status:string}};
  let character=$state<Character|null>(null);
  let battle=$state<CombatSnapshot|null>(null);
  // Transient presentation only: nothing is restored on reload, so history never replays.
  let feedback=$state<CombatFloatingFeedback[]>([]);
  let status=$state<'loading'|'ready'|'idle'|'login'|'missing'|'schema'|'unavailable'>('loading');
  let pending=$state(false);
  let errorMessage=$state('');
  let retryId:string|null=null;
  let retrySignature:string|null=null;
  const id=$derived(page.params.id!);
  const api=$derived('/api/characters/'+encodeURIComponent(id)+'/combat');
  const distances=['contact','close','near','far'] as const;
  let template=$state('practice-dagger');
  let distance=$state<typeof distances[number]>('near');
  let cover=$state(false);
  let practice=$state(true);
  let health=$state<HealthEligibility|null>(null);

  async function refreshCharacter(){
    const person=await fetch('/api/characters/'+encodeURIComponent(id),{cache:'no-store'});
    if(person.ok){
      character=(await person.json() as {character:Character}).character;
      health=healthEligibility(character.health.current,character.health.maximum);
    }
    return person.ok;
  }

  async function reloadEncounter(onlyNewer=false){
    const current=await fetch(api,{cache:'no-store'});
    if(!current.ok)return;
    const state=await current.json() as CombatStatusResponse;
    health=state.health;
    if('round' in state&&(!onlyNewer||state.revision>=(battle?.revision??0)))battle=state;
  }

  async function refresh(){
    status='loading';
    try{
      const [person,fight]=await Promise.all([
        fetch('/api/characters/'+encodeURIComponent(id),{cache:'no-store'}),
        fetch(api,{cache:'no-store'})]);
      if(person.status===401||fight.status===401){status='login';return;}
      if(person.status===404||fight.status===404){status='missing';return;}
      if(fight.status===503){status='schema';return;}
      if(!person.ok||!fight.ok){status='unavailable';return;}
      character=(await person.json() as {character:Character}).character;
      const state=await fight.json() as CombatStatusResponse;
      health=state.health;
      if('round' in state){battle=state;status='ready';}
      else{battle=null;status='idle';}
    }catch(error){
      status='unavailable';
      errorMessage=error instanceof Error?error.message:'The encounter could not be loaded.';
    }
  }
  // An inventory Equip during a fight is the Switch action: reload the saved encounter silently.
  async function syncAfterInventory(){
    if(!battle||battle.status!=='active'||pending)return;
    await reloadEncounter(true);
  }
  onMount(()=>{
    const releaseCombatSfx=claimCombatSfx();
    window.addEventListener('pall-inventory-changed',syncAfterInventory);
    void refresh();
    return ()=>{releaseCombatSfx();window.removeEventListener('pall-inventory-changed',syncAfterInventory);};
  });

  async function restartPractice(){
    if(pending||battle?.status!=='finished'||battle.recovery.state==='pending')return;
    pending=true;errorMessage='';
    try{
      if(!await refreshCharacter())throw Error('The character could not be refreshed. Try again.');
      feedback=[];retryId=null;retrySignature=null;
      battle=null;status='idle';
    }catch(error){errorMessage=error instanceof Error?error.message:'The character could not be refreshed.';}
    finally{pending=false;}
  }

  async function startPractice(){
    pending=true;errorMessage='';
    try{
      const loadout=await fetch(api+'/dev/loadout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
      if(loadout.status===409&&(await loadout.json() as {error?:string}).error==='combat_active'){await refresh();return;}
      if(!loadout.ok)throw Error('The development loadout could not be prepared ('+loadout.status+').');
      const started=await fetch(api+'/dev/start',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({template,distance,cover,practice})});
      const body=await started.json() as CombatSnapshot&Failure;
      if(!started.ok)throw Error(body.message??body.error??'The practice encounter could not start.');
      battle=body;status='ready';
    }catch(error){errorMessage=error instanceof Error?error.message:'Start failed.';}
    finally{pending=false;}
  }

  async function recover(destination:'home'|'clinic',expectedCost?:number){
    if(pending||!battle)return;
    pending=true;errorMessage='';
    try{
      const response=await fetch(api+'/recover',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({requestId:crypto.randomUUID(),destination,...(destination==='clinic'&&expectedCost!==undefined?{expectedCost}:{})})});
      const result=await response.json() as CombatRecoveryResponse&Failure;
      if(response.ok){
        battle=result;
        await refreshCharacter();
      }else{
        errorMessage=result.message??'Recovery failed: '+(result.error??response.status);
        // A changed price or purse: show the current authoritative numbers.
        if(result.error==='price_changed'||result.error==='insufficient_coins'){
          await reloadEncounter();
        }
      }
    }catch{errorMessage='Connection interrupted. Try again.';}
    finally{pending=false;}
  }

  async function perform(action:Action){
    const revision=battle?.revision;
    if(pending||revision===undefined||!battle||battle.status!=='active')return;
    pending=true;errorMessage='';
    const signature=JSON.stringify([revision,action]);
    if(signature!==retrySignature||!retryId){retrySignature=signature;retryId=crypto.randomUUID();}
    try{
      const response=await fetch(api+'/turn',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({requestId:retryId,expectedRevision:revision,action})});
      const result=await response.json() as CombatSnapshot&Failure;
      if(response.ok){
        // Feedback and sound react only to this one newly saved turn.
        const previous=battle;
        feedback=previous?floatingForSavedTurn(previous,result):[];
        if(previous)playCues(cuesForSavedTurn(previous,result,character?.sex),cue=>{
          if(battle?.id===previous.id)playCombatSfx(cue);
        });
        battle=result;retryId=null;retrySignature=null;
        if(character)character={...character,health:{...character.health,current:result.player.hp}};
      }else{
        if(response.status===409){
          retryId=null;retrySignature=null;
          await reloadEncounter();
        }
        errorMessage=result.error==='stale_revision'?'The encounter changed in another tab; the saved turn has been reloaded.'
          :result.message??'The turn could not be saved: '+(result.error??response.status);
      }
    }catch{
      errorMessage='Connection interrupted. Retry the same action; it will not be applied twice.';
    }finally{pending=false;}
  }
</script>

<svelte:head><title>The Pall — Combat</title></svelte:head>
{#if (status==='ready'&&character&&battle)}
  <TutorialShell {character} sceneLocation="Combat" alleyBackdrop={true} travelLocked={battle.status==='active'}
    combatStamina={{current:battle.player.stamina,maximum:battle.player.staminaMax}}>
    <UniversalCombatScene view={battle} characterId={id} {pending} {errorMessage} {perform} {recover} {feedback} coins={character.coins}/>
    {#if dev&&battle.status==='finished'&&battle.recovery.state!=='pending'}
      <p class="again"><button type="button" data-testid="new-practice" disabled={pending} onclick={restartPractice}>New practice encounter</button></p>
      {#if errorMessage}<p class="error" role="alert">{errorMessage}</p>{/if}
    {/if}
  </TutorialShell>
{:else if status==='idle'&&character}
  <TutorialShell {character} sceneLocation="Combat" alleyBackdrop={true}>
    <main class="harness" aria-label="Combat practice">
      <h1>Combat practice</h1>
      <p>No fight is in progress. Combat uses your saved Health, Stamina, Composure, Fatigue, injuries, equipment and ammunition.
        This development harness starts a practice opponent from the shared templates; it is not part of any job.</p>
      <p><a href="/codex">Open the Combat Codex</a></p>
      {#if dev}
        <div class="controls">
          <label>Opponent
            <select bind:value={template} data-testid="template">
              {#each Object.values(NPC_TEMPLATES) as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
            </select>
          </label>
          <label>Starting distance
            <select bind:value={distance} data-testid="distance">
              {#each distances as d (d)}<option value={d}>{d}</option>{/each}
            </select>
          </label>
          <label class="check"><input type="checkbox" bind:checked={cover}/> Cover available</label>
          <label class="check"><input type="checkbox" bind:checked={practice} data-testid="practice"/> Practice (no experience, no recovery choice)</label>
          {#if health&&!health.ok}<p class="error" role="status" data-testid="health-restriction">{health.reason}</p>{/if}
          <button type="button" data-testid="start-practice" disabled={pending||health?.ok===false} onclick={startPractice}>
            {pending?'Starting…':'Start practice encounter'}
          </button>
        </div>
      {:else}
        <p>Combat encounters are started by the jobs and events that use them.</p>
      {/if}
      {#if errorMessage}<p class="error" role="alert">{errorMessage}</p>{/if}
    </main>
  </TutorialShell>
{:else}
  <main class="fallback">
    {#if status==='loading'}<p role="status">Loading the saved encounter…</p>
    {:else if status==='login'}<p>Sign in to continue.</p>
    {:else if status==='missing'}<p>This character or encounter was not found.</p>
    {:else if status==='schema'}<p>The combat database needs setup: <code>npm run combat-foundation:migrate</code>.</p>
    {:else}<p>{errorMessage||'The encounter is unavailable.'}</p>{/if}
  </main>
{/if}

<style>
  .fallback,.harness{box-sizing:border-box;max-width:760px;margin:24px auto;padding:20px;color:#eed8b5;
    background:#1d1815ed;border:1px solid #8c6a45;border-radius:5px;font-family:var(--pall-font-reading,Georgia,serif)}
  .harness h1{margin:0 0 10px;font:700 24px/1.2 Georgia,serif}
  .controls{display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin:14px 0}
  label{display:grid;gap:4px;font:700 12px/1.2 Georgia,serif;color:#bfa579}
  label.check{display:flex;align-items:center;gap:6px}
  select{padding:6px;background:#2b221b;color:#f2dbb2;border:1px solid #7a5e40}
  button{cursor:pointer;padding:8px 14px;background:#6b2f1f;color:#ffe9c0;border:2px solid #c0864c;border-radius:3px;font:700 13px/1.2 Georgia,serif}
  button:disabled{opacity:.5;cursor:wait}
  .error{color:#ff9d8a}
  .again{margin:12px 14px}
  a{color:#f2d9a8}
</style>

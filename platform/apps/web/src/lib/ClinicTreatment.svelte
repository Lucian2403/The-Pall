<script lang="ts">
 import {onMount,type Snippet} from 'svelte';
 import {sampleActivityClock,type TimedActivityStatus} from './activity-clock';
 import type {ActivityStatusSnapshot} from '@the-pall/game-core';
 import {assessmentRows,receiptLines,type ClinicCondition} from './clinic-assessment';
 import {playCoinTransactionSfx} from './pall-audio';
 import './pall-activity-reading.css';
 import './pall-transaction-panel.css';

 type Offer={available:boolean;reason:string|null;needed:boolean;cost:number;missingHealth:number;injuryCount:number;bleeding:number;coins:number;affordable:boolean;condition:ClinicCondition};
 type Receipt={lines:string[];fee:number};
 let {characterId,onTreated,view=$bindable('initial'),enabled=true,first=true,employment}:{
  characterId:string;onTreated:(status:TimedActivityStatus,coins:number)=>void|Promise<unknown>;
  /** initial: Seek Treatment beside the employment interaction; assess: the treatment panel alone; receipt: the compact result. */
  view?:'initial'|'assess'|'receipt';enabled?:boolean;first?:boolean;employment:Snippet;
 }=$props();
 const base=$derived('/api/characters/'+encodeURIComponent(characterId)+'/free-play/clinic');
 let offer=$state<Offer|null>(null),busy=$state(false),error=$state('');
 let receipt=$state<Receipt|null>(null);
 let disposed=false;
 // One request id per confirmed attempt, kept until the server answers, so a retry cannot charge twice.
 let attempt:{key:string;id:string}|null=null;
 const paidRequests=new Set<string>();
 const rows=$derived(offer?assessmentRows(offer.condition):[]);

 async function load(){
  try{
   const res=await fetch(base,{cache:'no-store'});
   if(!res.ok||disposed)return;
   offer=await res.json() as Offer;
  }catch{/* the button simply stays unavailable */}
 }
 onMount(()=>{void load();return ()=>{disposed=true;};});
 // A fresh assessment always reflects the saved condition at the moment it opens.
 async function assess(){error='';receipt=null;await load();if(offer?.available&&offer.needed)view='assess';}
 function back(){view='initial';receipt=null;error='';void load();}

 async function confirm(){
  if(!offer||busy||!offer.available||!offer.needed||!offer.affordable)return;
  const key=String(offer.cost);
  if(attempt?.key!==key)attempt={key,id:crypto.randomUUID()};
  const requestId=attempt.id;
  busy=true;error='';
  try{
   const res=await fetch(base+'/treat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId,expectedCost:offer.cost})});
   const body=await res.json().catch(()=>({}));
   if(disposed)return;
   if(res.ok){
    attempt=null;
    receipt={lines:receiptLines(body.treatment.before,body.treatment.after),fee:body.treatment.fee};
    view='receipt';
    // The server has confirmed a paid treatment: one coin sound, once per request, never for a free or failed one.
    if(body.treatment.fee>0&&!paidRequests.has(requestId)){paidRequests.add(requestId);playCoinTransactionSfx();}
    const status=body as ActivityStatusSnapshot;
    await onTreated({...status,clock:sampleActivityClock(status.serverNow)},body.treatment.coins);
    await load();
    return;
   }
   // The server answered, so the attempt is settled either way.
   attempt=null;
   error=body.message??'Treatment could not be completed.';
   if(body.error==='price_changed'||body.error==='nothing_to_treat'||body.error==='insufficient_coins')view='initial';
   await load();
  }catch{
   error='The clinic could not be reached. Try again; you will not be charged twice.';
  }finally{busy=false;}
 }
</script>

{#snippet seek()}
 {#if offer}
  <section class="clinic-treatment" aria-label="Medical treatment">
   {#if error}<p class="error" role="alert">{error}</p>{/if}
   <button type="button" class="activity-action activity-primary" data-testid="seek-treatment" disabled={busy||!offer.available||!offer.needed}
    onclick={()=>void assess()}>Seek Treatment</button>
   {#if !offer.available||!offer.needed}<p class="tx-note" data-testid="treatment-unavailable">{offer.reason}</p>{/if}
  </section>
 {/if}
{/snippet}

{#if !enabled||!offer}
 {@render employment()}
{:else if view==='assess'}
 <section class="tx-panel" aria-label="Medical Treatment" data-testid="treatment-confirm">
  <h2 class="activity-title">Medical Treatment</h2>
  <div class="tx-table" role="table" aria-label="Condition before and after treatment">
   <div class="tx-head" role="row"><span role="columnheader">Condition</span><span role="columnheader">After Treatment</span></div>
   {#each rows as r (r.id)}
    <div class="tx-row" role="row" data-row={r.id}>
     {#if r.icon}<img class="tx-icon" src={'/ui-kit/icons/character-'+r.icon+'.svg'} alt="" aria-hidden="true"/>{:else}<span class="tx-icon" aria-hidden="true"></span>{/if}
     <span class="tx-label" role="cell">{r.label}</span>
     <span class="tx-before" class:harm={r.harm} role="cell">{r.before}</span>
     <span class="tx-arrow" aria-hidden="true">{r.improves?'→':''}</span>
     <span class="tx-after" class:improves={r.improves} role="cell">{r.after}</span>
    </div>
   {/each}
  </div>
  <p class="tx-note">Stress is not affected by treatment.</p>
  <div class="tx-fee" class:short={!offer.affordable} data-testid="treatment-cost">
   <div class="tx-fee-line"><span>Treatment Fee</span><strong>{offer.cost} {offer.cost===1?'coin':'coins'}</strong></div>
   <div class="tx-funds"><span>Available Funds</span><span>{offer.coins} {offer.coins===1?'coin':'coins'}</span></div>
  </div>
  {#if error}<p class="tx-warning" role="alert">{error}</p>{/if}
  {#if !offer.affordable}<p class="tx-warning" role="status" data-testid="treatment-unaffordable">You cannot afford this. Resting at Home is free.</p>{/if}
  <div class="tx-actions">
   <button type="button" class="activity-action activity-primary" data-testid="confirm-treatment" disabled={busy||!offer.affordable} onclick={()=>void confirm()}>Receive Treatment · {offer.cost} {offer.cost===1?'coin':'coins'}</button>
   <button type="button" class="activity-action activity-secondary tx-quiet" data-testid="return-to-conversation" disabled={busy} onclick={back}>Return to Conversation</button>
  </div>
 </section>
{:else if view==='receipt'&&receipt}
 <section class="tx-panel" aria-label="Treatment Complete" data-testid="treatment-result">
  <h2 class="activity-title">Treatment Complete</h2>
  <ul class="tx-receipt">
   {#each receipt.lines as line}<li>{line}</li>{/each}
   <li class="paid"><span>Coins paid</span><strong>{receipt.fee}</strong></li>
  </ul>
  <div class="tx-actions">
   <button type="button" class="activity-action activity-secondary tx-quiet" data-testid="return-to-conversation" onclick={back}>Return to Conversation</button>
  </div>
 </section>
{:else}
 {#if first}{@render seek()}{/if}
 {@render employment()}
 {#if !first}{@render seek()}{/if}
{/if}

<style>
 .clinic-treatment{display:grid;gap:.5rem}
 .clinic-treatment :global(.tx-note){margin:0}
</style>

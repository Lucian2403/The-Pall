<script lang="ts">
 import {onMount} from 'svelte';
 import {sampleActivityClock,type TimedActivityStatus} from './activity-clock';
 import type {ActivityStatusSnapshot} from '@the-pall/game-core';
 import './pall-activity-reading.css';

 type Offer={available:boolean;reason:string|null;needed:boolean;cost:number;missingHealth:number;injuryCount:number;bleeding:number;coins:number;affordable:boolean};
 let {characterId,onTreated}:{characterId:string;onTreated:(status:TimedActivityStatus,coins:number)=>void|Promise<unknown>}=$props();
 const base=$derived('/api/characters/'+encodeURIComponent(characterId)+'/free-play/clinic');
 let offer=$state<Offer|null>(null),confirming=$state(false),busy=$state(false),message=$state(''),error=$state('');
 let disposed=false;
 // One request id per confirmed attempt, kept until the server answers, so a retry cannot charge twice.
 let attempt:{key:string;id:string}|null=null;

 async function load(){
  try{
   const res=await fetch(base,{cache:'no-store'});
   if(!res.ok||disposed)return;
   offer=await res.json() as Offer;
  }catch{/* the button simply stays unavailable */}
 }
 onMount(()=>{void load();return ()=>{disposed=true;};});

 async function confirm(){
  if(!offer||busy||!offer.available||!offer.needed||!offer.affordable)return;
  const key=String(offer.cost);
  if(attempt?.key!==key)attempt={key,id:crypto.randomUUID()};
  busy=true;error='';message='';
  try{
   const res=await fetch(base+'/treat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:attempt.id,expectedCost:offer.cost})});
   const body=await res.json().catch(()=>({}));
   if(disposed)return;
   if(res.ok){
    attempt=null;confirming=false;
    message='The clinic treats you. Health, Stamina and Composure are restored, Fatigue is cleared and your wounds are dealt with. You paid '+body.treatment.fee+' coins.';
    const status=body as ActivityStatusSnapshot;
    await onTreated({...status,clock:sampleActivityClock(status.serverNow)},body.treatment.coins);
    await load();
    return;
   }
   // The server answered, so the attempt is settled either way.
   attempt=null;
   error=body.message??'Treatment could not be completed.';
   if(body.error==='price_changed'||body.error==='nothing_to_treat'||body.error==='insufficient_coins'){confirming=false;}
   await load();
  }catch{
   error='The clinic could not be reached. Try again; you will not be charged twice.';
  }finally{busy=false;}
 }
</script>

{#if offer}
 <section class="clinic-treatment" aria-label="Medical treatment">
  {#if message}<p class="activity-explanation" role="status" data-testid="treatment-result">{message}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if !confirming}
   <button type="button" class="activity-action activity-primary" data-testid="seek-treatment" disabled={busy||!offer.available||!offer.needed}
    onclick={()=>{confirming=true;message='';error='';}}>Seek Treatment</button>
   {#if !offer.available||!offer.needed}<p class="activity-condition" data-testid="treatment-unavailable">{offer.reason}</p>{/if}
  {:else}
   <div class="activity-decision" role="group" aria-label="Confirm treatment" data-testid="treatment-confirm">
    <strong>Treatment</strong>
    <ul class="clinic-benefits">
     <li>Health restored to maximum{offer.missingHealth>0?' (+'+offer.missingHealth+')':''}</li>
     <li>Stamina and Composure restored to maximum</li>
     <li>Fatigue cleared</li>
     <li>{offer.injuryCount>0?offer.injuryCount+(offer.injuryCount===1?' injury':' injuries')+' treated':'Any injuries treated'}{offer.bleeding>0?', bleeding stopped':''}</li>
     <li>Stress is not affected</li>
    </ul>
    <p data-testid="treatment-cost"><b>Cost: {offer.cost} coins</b> · You have {offer.coins}</p>
    {#if !offer.affordable}<p class="activity-condition" role="status" data-testid="treatment-unaffordable">You cannot afford this. Resting at Home is free.</p>{/if}
    <div class="controls">
     <button type="button" class="activity-action activity-primary" data-testid="confirm-treatment" disabled={busy||!offer.affordable} onclick={()=>void confirm()}>Pay {offer.cost} coins</button>
     <button type="button" class="activity-action activity-secondary" disabled={busy} onclick={()=>{confirming=false;}}>Not now</button>
    </div>
   </div>
  {/if}
 </section>
{/if}

<style>
 .clinic-treatment{display:grid;gap:.5rem}
 .clinic-benefits{margin:.25rem 0;padding-left:1.1rem}
</style>

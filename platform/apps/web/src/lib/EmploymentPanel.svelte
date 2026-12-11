<script lang="ts">
 import {onMount} from 'svelte';
 import {activityRunning,cityWalkingSeconds,CONDITION_UNITS_PER_POINT as U,type ActivityStatusSnapshot,type ImmutableContract,type EmploymentApproach,type EquipmentId,type WorkPlan,type CityOverviewSnapshot,type ExactXp,type Performance} from '@the-pall/game-core';
 import {sampleActivityClock,type TimedActivityStatus} from './activity-clock';
 import ActivityProgress from './ActivityProgress.svelte';
 import JobNoticeCard from './JobNoticeCard.svelte';
 import EmploymentArtwork from './EmploymentArtwork.svelte';
 import {employmentAssets} from './city-map-assets';
 import {claimDepotAmbience} from './pall-audio';
 import type {PreviewJob} from './job-board-preview';

 type Offer=Omit<ImmutableContract,'incidentCatalogue'|'darkDescription'>;
 type Slot={position:number;status:'offered'|'reserved'|'unavailable'|'disabled';offer?:Offer};
 type Choice={id:string;label:string;durationSeconds:number;resource:string;costPoints:number;successPercent:number;failure?:string|null};
 type Result={performance:Performance;coins:number;xp:ExactXp;rankGained:boolean;dialogue:string};
 type Snapshot=ActivityStatusSnapshot&{revision:string;location:{id:string;travelling:boolean};board:Slot[];direct:Offer|null;
  accepted:{contract:Offer;phase:'accepted'|'reported'|'inspected'|'prepared'|'started';preparation:{equipment:EquipmentId;approach:EmploymentApproach}|null;runId:string|null}|null;
  quote:WorkPlan|null;incident:{description:string|null;choices:Choice[]}|null;lastResult:Result|null;
  playerLine:string|null;employerLine:string|null;actionOutcome:string|null;coins:number};
 let {characterId,mode,city,onStatus}:{characterId:string;mode:'board'|'depot';city:CityOverviewSnapshot;onStatus:(s:TimedActivityStatus,coins:number)=>void}=$props();
 let snapshot=$state<Snapshot|null>(null),clock=$state(sampleActivityClock(new Date(0).toISOString())),error=$state(''),busy=$state(false),selected=$state<string|null>(null);
 let equipment=$state<EquipmentId>('manual-carrying'),approach=$state<EmploymentApproach>('standard');
 let uncertain=$state<Record<string,unknown>|null>(null),disposed=false;
 const base=$derived('/api/characters/'+encodeURIComponent(characterId)+'/free-play/employment');
 const mapHref=$derived('/characters/'+encodeURIComponent(characterId)+'/overview');
 const accepted=$derived(snapshot?.accepted??null);
 const run=$derived(snapshot?.activity?.accountingPolicy==='productive_work'&&snapshot.activity.key==='work.coal-unloading'?snapshot.activity:null);
 const active=$derived(Boolean(accepted?.phase==='started'&&run&&activityRunning(run)));
 const distance=$derived.by(()=>{
  const from=city.pointsOfInterest.find(p=>p.id===city.currentLocationId),to=city.pointsOfInterest.find(p=>p.id==='depot');
  return from&&to?cityWalkingSeconds(from.position,to.position,city.config):0;
 });
 function card(offer:Offer):PreviewJob{
  return {id:offer.identity.contractId,title:offer.name,employer:offer.employerName,faction:offer.workplaceName,family:offer.major,skill:offer.specialization,
   description:offer.notice.text,pay:offer.wageCoins,distance:Math.ceil(distance/60),minutes:Math.ceil(offer.baseDurationSeconds/60),risk:'Moderate'};
 }
 function apply(next:Snapshot){
  if(disposed||snapshot&&(BigInt(next.revision)<BigInt(snapshot.revision)||Date.parse(next.serverNow)<Date.parse(snapshot.serverNow)))return;
  snapshot=next;clock=sampleActivityClock(next.serverNow);
  if(next.accepted?.preparation){equipment=next.accepted.preparation.equipment;approach=next.accepted.preparation.approach;}
  else if(next.accepted&&!next.accepted.contract.equipmentOptions.some(e=>e.id===equipment))equipment=next.accepted.contract.equipmentOptions[0].id;
  // Employment revision is a separate concurrency token, never a city revision.
  const {activity,serverNow,activityRevision,conditionSample,restOffer,notifications,stamina,employmentTask}=next;
  onStatus({activity,serverNow,activityRevision,conditionSample,restOffer,notifications,stamina,employmentTask,clock},next.coins);
 }
 export async function refresh():Promise<boolean>{
  if(busy||disposed)return false;
  busy=true;
  try{
   const res=await fetch(base,{cache:'no-store'});
   if(!res.ok)throw Error('Employment could not be loaded ('+res.status+').');
   apply(await res.json());error='';return true;
  }catch(e){if(!disposed)error=(e as Error).message;return false;}
  finally{busy=false;}
 }
 async function send(payload:Record<string,unknown>){
  if(busy||disposed)return;
  busy=true;error='';uncertain=payload;
  let refreshAfter=false;
  try{
   const res=await fetch(base,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
   if(!res.ok){
    const body=await res.json().catch(()=>({}));
    if(res.status<500){uncertain=null;refreshAfter=true;}
    throw Error(String(body.error??'Employment request failed.').replaceAll('_',' '));
   }
   apply(await res.json());uncertain=null;
  }catch(e){if(!disposed)error=(e as Error).message;}
  finally{busy=false;}
  if(refreshAfter){const message=error;await refresh();error=message;}
 }
 function command(kind:string,contractId:string,extra:Record<string,unknown>={}){
  if(!snapshot||uncertain||busy)return;
  void send({kind,requestId:crypto.randomUUID(),revision:snapshot.revision,contractId,...extra});
 }
 function workCommand(kind:string,extra:Record<string,unknown>={}){
  if(accepted&&run)command(kind,accepted.contract.identity.contractId,{runId:run.id,workRevision:run.work.revision,...extra});
 }
 function objective(offer:Offer){
  const o=offer.objectives;
  return o.deadlineSeconds!==null?'Deliver within '+o.deadlineSeconds+'s':o.primary==='deliver-without-significant-loss'?'Deliver without significant loss':'Deliver the cargo';
 }
 function bonus(offer:Offer){
  const o=offer.objectives;
  return o.bonusWithinSeconds!==null?'Finish within '+o.bonusWithinSeconds+'s':'No additional coal loss';
 }
 function numberXp(x:ExactXp){return Number(x.numerator)/Number(x.denominator);}
 onMount(()=>{
  const release=mode==='depot'?claimDepotAmbience():undefined;
  void refresh();
  return ()=>{disposed=true;release?.();};
 });
</script>

{#snippet terms(offer:Offer)}
 <dl class="terms">
  <dt>Difficulty</dt><dd>Novice · {offer.workload} · {offer.demand}</dd>
  <dt>Requirements</dt><dd>{offer.major} {offer.requirements.minimumMajor}; no prior {offer.specialization} rank</dd>
  <dt>Agreed wage</dt><dd>{offer.wageCoins} coins</dd>
  <dt>Primary objective</dt><dd>{objective(offer)}</dd>
  <dt>Bonus objective</dt><dd>{bonus(offer)}</dd>
 </dl>
{/snippet}

<main class="employment" aria-labelledby="employment-title">
 <header><h1 id="employment-title">{mode==='board'?'Job Board':'Depot — Coal Unloading'}</h1><a href={mapHref}>City Map</a></header>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if uncertain}<button disabled={busy} onclick={()=>{if(uncertain)void send(uncertain);}}>Retry interrupted request</button>{/if}
 {#if !snapshot}
  <p role="status">{busy?'Loading employment…':'Employment unavailable.'}</p>
  <button disabled={busy} onclick={()=>void refresh()}>Retry</button>
 {:else}
  {#if mode==='depot'}<EmploymentArtwork description="Depot coal unloading yard"/>{/if}
  {#if snapshot.lastResult}
   <section aria-label="Employment settlement" class="panel">
    <h2>{snapshot.lastResult.performance} — Coal Unloading</h2>
    <p>{snapshot.lastResult.dialogue}</p>
    <p>Wages: {snapshot.lastResult.coins} coins · Industry practice: {Math.floor(numberXp(snapshot.lastResult.xp))} XP</p>
    {#if snapshot.lastResult.rankGained}<p>Hauling I acquired.</p>{/if}
    <p>Balance: {snapshot.coins} coins</p>
   </section>
  {/if}
  {#if accepted}
   {@const offer=accepted.contract}
   <section class="panel" aria-label="Current employment">
    <h2>Current task · {offer.name}</h2>
    <p>{accepted.phase==='started'?'Work started':accepted.phase==='accepted'?'Accepted — report to the Depot Foreman':'Preparing'}</p>
    {@render terms(offer)}
    {#if mode==='board'}
     <p>Travel to the Depot from the City Map to report for work.</p>
     <a href={mapHref+'?view=depot'}>Go to Depot</a>
    {:else}
     {#if snapshot.playerLine}<p>You: {snapshot.playerLine}</p>{/if}
     {#if snapshot.employerLine}<p>Depot Foreman: {snapshot.employerLine}</p>{/if}
     {#if accepted.phase==='accepted'}<button disabled={busy||!!uncertain} onclick={()=>command('report',offer.identity.contractId)}>Report for work</button>
     {:else if accepted.phase==='reported'}<button disabled={busy||!!uncertain} onclick={()=>command('inspect',offer.identity.contractId)}>Inspect shipment</button>
     {:else if accepted.phase==='inspected'||accepted.phase==='prepared'}
      <p>Cargo condition: {offer.condition.replaceAll('-',' ')}. Employer provides equipment.</p>
      <div class="controls">
       <label>Equipment<select bind:value={equipment}>{#each offer.equipmentOptions as item}<option value={item.id}>{item.label}</option>{/each}</select></label>
       <label>Approach<select bind:value={approach}><option value="careful">Careful</option><option value="standard">Standard</option><option value="rushed">Rushed</option></select></label>
       <button disabled={busy||!!uncertain} onclick={()=>command('prepare',offer.identity.contractId,{equipment,approach})}>Review preparation</button>
      </div>
      {#if snapshot.quote&&accepted.preparation?.equipment===equipment&&accepted.preparation.approach===approach}
       <p>Expected productive work: {snapshot.quote.durationMs/1000}s · Stamina: {(snapshot.quote.costs.stamina/U).toFixed(2)} points.</p>
       <p>Incidents can require additional time and resources. Low Stamina may cause Fatigue. {approach==='careful'?'Careful work reduces avoidable risk.':approach==='rushed'?'Rushed work increases avoidable risk.':'Standard approach uses normal risk.'}</p>
       <button disabled={busy||!!uncertain} onclick={()=>{const q=snapshot?.quote;if(q&&confirm('Start the committed workload?'))command('start',offer.identity.contractId,{durationMs:q.durationMs,staminaUnits:q.costs.stamina,confirmed:true});}}>Start Work</button>
      {/if}
     {:else if active&&run}
      <ActivityProgress activity={run} {clock}/>
      {#if snapshot.actionOutcome&&run.work.state.phase!=='resolving_incident'}<p role="status">{snapshot.actionOutcome}</p>{/if}
      {#if snapshot.incident}
       <section aria-label="Required decision">
        <h3>{run.work.state.correctionPending?'Mandatory correction':'Incident'}</h3>
        <p>{snapshot.incident.description}</p>
        {#each snapshot.incident.choices as choice}
         <button class="choice" disabled={busy||!!uncertain} onclick={()=>workCommand('choose',{choice:choice.id})}>
          {choice.label} — {choice.durationSeconds}s · {choice.costPoints} {choice.resource} · {choice.successPercent.toFixed(1)}% success
          {#if choice.failure}<small>Failure: {choice.failure}</small>{/if}
         </button>
        {/each}
       </section>
      {/if}
      <div class="controls">
       {#if run.work.state.phase==='working'}<button disabled={busy||!!uncertain} onclick={()=>workCommand('break')}>Take a Break</button>{/if}
       {#if run.work.state.phase==='break'}<button disabled={busy||!!uncertain} onclick={()=>workCommand('resume')}>Resume Work</button>{/if}
       {#if run.work.state.phase!=='resolving_incident'}<button disabled={busy||!!uncertain} onclick={()=>{if(confirm('Abandon this job? No wages will be paid.'))workCommand('abandon',{confirmed:true});}}>Abandon Work</button>{/if}
      </div>
     {/if}
    {/if}
    {#if accepted.phase!=='started'}<button disabled={busy||!!uncertain} onclick={()=>command('cancel',offer.identity.contractId)}>Cancel before starting</button>{/if}
   </section>
  {/if}
  {#if mode==='board'}
   <section class="board" aria-label="Employment notices" style={`--job-board-art:url("${employmentAssets.board.background}")`}>
    {#each snapshot.board as slot (slot.position)}
     {#if slot.offer}
      <div>
       <JobNoticeCard job={card(slot.offer)} selected={selected===slot.offer.identity.contractId} confirmed={false}
        live={true} canAccept={!accepted&&!busy&&!uncertain&&slot.status==='offered'} onInspect={()=>{selected=slot.offer!.identity.contractId;}}
        onAccept={()=>command('accept',slot.offer!.identity.contractId)}/>
       {#if selected===slot.offer.identity.contractId}<div class="panel">{@render terms(slot.offer)}<p>Walk to Depot: {distance}s.</p></div>{/if}
      </div>
     {:else}<div class="unavailable">{slot.position===2?'Steam Pump Maintenance':slot.position===3?'Checking Delivery Records':'Vacant notice'}<small>Unavailable</small></div>{/if}
    {/each}
   </section>
  {:else if !accepted&&snapshot.direct}
   <section class="panel">
    <h2>Depot Foreman — Request work</h2>
    <p>{snapshot.direct.notice.text}</p>
    {@render terms(snapshot.direct)}
    <button disabled={busy||!!uncertain} onclick={()=>command('accept',snapshot!.direct!.identity.contractId)}>Accept Job</button>
   </section>
  {/if}
 {/if}
</main>
<style>
 .employment{min-width:0;padding:clamp(12px,2vw,24px);color:#ead5b5;background:#211a14;container-type:inline-size}
 header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
 h1,h2,h3{font-family:var(--pall-font-reading,Georgia,serif)}
 h1{font-size:clamp(26px,3vw,39px);margin:0 0 12px}
 h2{text-transform:none;font-size:21px}
 .panel{background:#2e241b;border:1px solid #80603e;padding:14px;margin:12px 0}
 .board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:clamp(14px,3vw,40px);background:#543721 var(--job-board-art) center/100% 100% no-repeat;border:4px solid #74583a}
 .unavailable{display:grid;place-content:center;text-align:center;min-height:150px;background:#30261e;border:1px dashed #a68965;opacity:.85}
 .unavailable small{display:block}
 .terms{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:6px 12px;font-size:14px}
 dd{margin:0;overflow-wrap:anywhere}dt{color:#cfb28d}
 .controls{display:flex;align-items:end;flex-wrap:wrap;gap:8px}
 label{display:grid;gap:5px;min-width:0}
 button,select{font:inherit;min-height:40px;color:#f2dfbf;background:#443021;border:1px solid #a98356;border-radius:4px;padding:8px 12px;margin:3px 0}
 button{cursor:pointer}button:disabled{opacity:.55;cursor:default}
 button:focus-visible,a:focus-visible,select:focus-visible{outline:2px solid #ffdf9e;outline-offset:2px}
 .choice{display:block;width:100%;text-align:left}
 .choice small{display:block}
 a{color:#f3cb8a}
 @container(max-width:850px){.board{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container(max-width:500px){.board{grid-template-columns:1fr}.controls>*{width:100%}}
</style>

<script lang="ts">
 import {onMount} from 'svelte';
 import {activityRunning,cityWalkingSeconds,CONDITION_UNITS_PER_POINT as U,type ActivityStatusSnapshot,type ImmutableContract,type EmploymentApproach,type EquipmentId,type WorkPlan,type CityOverviewSnapshot,type ExactXp,type Performance} from '@the-pall/game-core';
 import {sampleActivityClock,type TimedActivityStatus} from './activity-clock';
 import ActivityProgress from './ActivityProgress.svelte';
 import JobNoticeCard from './JobNoticeCard.svelte';
 import EmploymentLocationScene from './EmploymentLocationScene.svelte';
 import {employmentAssets} from './city-map-assets';
 import {claimDepotAmbience} from './pall-audio';
 import type {PreviewJob} from './job-board-preview';
 import {formatDuration} from './format-duration';

 type Offer=Omit<ImmutableContract,'incidentCatalogue'|'darkDescription'>;
 type Slot={position:number;status:'offered'|'reserved'|'unavailable'|'disabled';offer?:Offer};
 type Choice={id:string;label:string;durationSeconds:number;resource:string;costPoints:number;successPercent:number;failure?:string|null};
 type Result={performance:Performance;coins:number;xp:ExactXp;rankGained:boolean;dialogue:string};
 type Snapshot=ActivityStatusSnapshot&{revision:string;location:{id:string;travelling:boolean};board:Slot[];direct:Offer|null;
  accepted:{contract:Offer;phase:'accepted'|'reported'|'inspected'|'prepared'|'started';preparation:{equipment:EquipmentId;approach:EmploymentApproach}|null;runId:string|null}|null;
  quote:WorkPlan|null;incident:{description:string|null;choices:Choice[]}|null;lastResult:Result|null;showSettlement:boolean;
  playerLine:string|null;employerLine:string|null;actionOutcome:string|null;coins:number};
 let {characterId,mode,city,onStatus}:{characterId:string;mode:'board'|'depot';city:CityOverviewSnapshot;onStatus:(s:TimedActivityStatus,coins:number)=>void}=$props();
 let snapshot=$state<Snapshot|null>(null),clock=$state(sampleActivityClock(new Date(0).toISOString())),error=$state(''),busy=$state(false);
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
 function card(offer:Offer):Omit<PreviewJob,'risk'>{
  return {id:offer.identity.contractId,title:offer.name,employer:offer.employerName,faction:offer.workplaceName,family:offer.major,skill:offer.specialization,
   description:offer.notice.text,pay:offer.wageCoins,distance:Math.ceil(distance/60),minutes:Math.ceil(offer.baseDurationSeconds/60)};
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
   if(!res.ok)throw Error(res.status===503?errorLabels.employment_schema_missing:'Could not load work. Try again.');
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
    throw Error(friendlyError(body.error));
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
  return o.deadlineSeconds!==null?'Deliver within '+formatDuration(o.deadlineSeconds):o.primary==='deliver-without-significant-loss'?'Deliver without significant loss':'Deliver the cargo';
 }
 function bonus(offer:Offer){
  const o=offer.objectives;
  return o.bonusWithinSeconds!==null?'Finish within '+formatDuration(o.bonusWithinSeconds):'No additional coal loss';
 }
 function requirements(offer:Offer){return offer.requirements.minimumMajor===0?'No prior experience':offer.major+' '+offer.requirements.minimumMajor+'; no prior '+offer.specialization+' rank';}
 function jobDetails(offer:Offer,acceptedTerms=false){
  return [
   {label:'Difficulty',value:'Novice · '+offer.workload+' · '+offer.demand},
   ...(!acceptedTerms?[{label:'Requirements',value:requirements(offer)},{label:'Risk',value:'Incidents possible'}]:[]),
   {label:'Primary objective',value:objective(offer)},
   {label:'Bonus objective',value:bonus(offer)}
  ];
 }
 function settlementLabel(performance:Performance){return performance.charAt(0).toUpperCase()+performance.slice(1);}
 const errorLabels:Record<string,string>={
  employment_revision_conflict:'The job has changed. Review the latest details.',
  employment_quote_changed:'The work estimate has changed. Review it before starting.',
  employment_stale_contract:'This offer is no longer current.',
  employment_offer_not_found:'This offer is no longer available.',
  employment_wrong_location:'You need to be at the workplace.',
  activity_in_progress:'Finish your current activity first.',
  employment_schema_missing:'Employment is unavailable. The local database needs updating.'
 };
 function friendlyError(code:unknown){return typeof code==='string'&&errorLabels[code]?errorLabels[code]:'Could not complete the action. Try again.';}
 function numberXp(x:ExactXp){return Number(x.numerator)/Number(x.denominator);}
 onMount(()=>{
  const release=mode==='depot'?claimDepotAmbience():undefined;
  void refresh();
  return ()=>{disposed=true;release?.();};
 });
</script>

{#snippet terms(offer:Offer,acceptedTerms=false)}
 <dl class="terms">
  {#each jobDetails(offer,acceptedTerms) as detail (detail.label)}
   <dt>{detail.label}</dt><dd>{detail.value}</dd>
  {/each}
  <dt>{acceptedTerms?'Agreed wage':'Pay'}</dt><dd>{offer.wageCoins} coins</dd>
  {#if mode==='board'||!acceptedTerms}<dt>Work</dt><dd>{formatDuration(offer.baseDurationSeconds)}</dd>{/if}
 </dl>
{/snippet}

{#snippet statusMessages()}
 {#if error}<p class="error" role="alert">{error}</p>{/if}
 {#if uncertain}<button class={mode==='board'?'notice-action':'scene-action'} disabled={busy} onclick={()=>{if(uncertain)void send(uncertain);}}>Retry</button>{/if}
{/snippet}

{#snippet depotPanel()}
 <aside class="work-dialogue depot-dialogue" aria-label="Depot employment interaction">
  {@render statusMessages()}
  {#if !snapshot}
   {#if busy}<p role="status">Loading…</p>{:else if !error}<p>Work unavailable.</p>{/if}
   {#if !busy&&!uncertain}<button class="scene-action" onclick={()=>void refresh()}>Retry</button>{/if}
  {:else}
   {#if snapshot.showSettlement&&snapshot.lastResult&&!accepted}
    <section aria-label="Employment settlement" class="settlement">
     <h2>{settlementLabel(snapshot.lastResult.performance)}</h2>
     <blockquote class="npc-speech">“{snapshot.lastResult.dialogue}”</blockquote>
     <p>Wages: {snapshot.lastResult.coins} coins · Industry practice: {Math.floor(numberXp(snapshot.lastResult.xp))} XP</p>
     {#if snapshot.lastResult.rankGained}<p>Hauling I acquired.</p>{/if}
    </section>
   {/if}
   {#if accepted}
    {@const offer=accepted.contract}
    <section aria-label="Current employment">
     <h2>{offer.name}</h2>
     {@render terms(offer,true)}
     {#if snapshot.playerLine&&(accepted.phase==='reported'||accepted.phase==='inspected')}<p class="player-speech"><span>You</span> “{snapshot.playerLine}”</p>{/if}
     {#if snapshot.employerLine&&(accepted.phase==='reported'||accepted.phase==='inspected'||(accepted.phase==='started'&&run?.work.state.phase==='working'&&run.work.state.progressMs===0))}
      <blockquote class="npc-speech">“{snapshot.employerLine}”</blockquote>
     {/if}
     {#if accepted.phase==='accepted'}<button class="scene-action" disabled={busy||!!uncertain} onclick={()=>command('report',offer.identity.contractId)}>Report for work</button>
     {:else if accepted.phase==='reported'}<button class="scene-action" disabled={busy||!!uncertain} onclick={()=>command('inspect',offer.identity.contractId)}>Inspect shipment</button>
     {:else if accepted.phase==='inspected'||accepted.phase==='prepared'}
      <p>Cargo: {offer.condition.replaceAll('-',' ')}.</p>
      <div class="controls">
       <label>Equipment<select bind:value={equipment}>{#each offer.equipmentOptions as item}<option value={item.id}>{item.label}</option>{/each}</select></label>
       <label>Approach<select bind:value={approach}><option value="careful">Careful</option><option value="standard">Standard</option><option value="rushed">Rushed</option></select></label>
       <button class="scene-action" disabled={busy||!!uncertain} onclick={()=>command('prepare',offer.identity.contractId,{equipment,approach})}>Review</button>
      </div>
      {#if snapshot.quote&&accepted.preparation?.equipment===equipment&&accepted.preparation.approach===approach}
       <p>Work: {formatDuration(snapshot.quote.durationMs/1000)} · Stamina: {Number((snapshot.quote.costs.stamina/U).toFixed(2))} points</p>
       <p>Incidents may cost extra time and resources. Low Stamina can cause Fatigue.{approach==='careful'?' Careful work reduces risk.':approach==='rushed'?' Rushed work increases risk.':''}</p>
       <button class="scene-action" disabled={busy||!!uncertain} onclick={()=>{const q=snapshot?.quote;if(q&&confirm('Start work?'))command('start',offer.identity.contractId,{durationMs:q.durationMs,staminaUnits:q.costs.stamina,confirmed:true});}}>Start Work</button>
      {/if}
     {:else if active&&run}
      <ActivityProgress activity={run} {clock}/>
      {#if snapshot.actionOutcome&&run.work.state.phase==='working'&&!snapshot.incident}<p role="status">{snapshot.actionOutcome}</p>{/if}
      {#if snapshot.incident}
       <section aria-label="Required decision">
        {#if run.work.state.correctionPending}<strong>Correction required</strong>{/if}
        <p>{snapshot.incident.description}</p>
        {#each snapshot.incident.choices as choice}
         <button class="scene-action choice" disabled={busy||!!uncertain} onclick={()=>workCommand('choose',{choice:choice.id})}>
          {choice.label} — {formatDuration(choice.durationSeconds)} · {choice.costPoints} {choice.resource} · {Number(choice.successPercent.toFixed(1))}% success
          {#if choice.failure}<small>Failure: {choice.failure}</small>{/if}
         </button>
        {/each}
       </section>
      {/if}
      <div class="controls">
       {#if run.work.state.phase==='working'}<button class="scene-action" disabled={busy||!!uncertain} onclick={()=>workCommand('break')}>Take a Break</button>{/if}
       {#if run.work.state.phase==='break'}<button class="scene-action" disabled={busy||!!uncertain} onclick={()=>workCommand('resume')}>Resume Work</button>{/if}
       {#if run.work.state.phase!=='resolving_incident'}<button class="scene-action" disabled={busy||!!uncertain} onclick={()=>{if(confirm('Abandon this job? No wages will be paid.'))workCommand('abandon',{confirmed:true});}}>Abandon Work</button>{/if}
      </div>
     {/if}

     {#if accepted.phase!=='started'}<button class="scene-action" disabled={busy||!!uncertain} onclick={()=>command('cancel',offer.identity.contractId)}>Cancel before starting</button>{/if}
    </section>
   {:else if snapshot.direct}
    <section aria-label="Direct employment">
     <h2>{snapshot.direct.name}</h2>
     <p>{snapshot.direct.notice.text}</p>
     {@render terms(snapshot.direct)}
     <button class="scene-action" disabled={busy||!!uncertain} onclick={()=>command('accept',snapshot!.direct!.identity.contractId)}>Accept Job</button>
    </section>
   {/if}
  {/if}
 </aside>
{/snippet}

<main class="employment second-job" class:depot={mode==='depot'} aria-label={mode==='board'?'Job Board':'Depot'} style={`--job-button-art:url("${employmentAssets.board.button}")`}>
 {#if mode==='depot'}
  <EmploymentLocationScene location="depot" panel={depotPanel}/>
 {:else}
  {@render statusMessages()}
  {#if !snapshot}
   {#if busy}<p role="status">Loading…</p>{:else if !error}<p>Work unavailable.</p>{/if}
   {#if !busy&&!uncertain}<button class="notice-action" onclick={()=>void refresh()}>Retry</button>{/if}
  {:else}
   {#if accepted}
    {@const offer=accepted.contract}
    <section class="work-dialogue current-contract" aria-label="Current employment">
     <div class="contract-heading"><img src={employmentAssets.board.contractEmblem} alt=""/><h2>{offer.name}</h2></div>
     {@render terms(offer,true)}
     <div class="contract-controls">
      <a class="notice-action" href={mapHref+'?view=depot'}>Go to Depot</a>
      {#if accepted.phase!=='started'}<button class="notice-action" disabled={busy||!!uncertain} onclick={()=>command('cancel',offer.identity.contractId)}>Cancel before starting</button>{/if}
     </div>
    </section>
   {/if}
   <section class="board" aria-label="Employment notices" style={`--job-board-art:url("${employmentAssets.board.background}")`}>
    {#each snapshot.board as slot (slot.position)}
     {#if slot.offer&&slot.status==='reserved'}
      <div class="unavailable">Reserved</div>
     {:else if slot.offer}
      <JobNoticeCard job={card(slot.offer)}
       details={jobDetails(slot.offer)} distanceLabel={formatDuration(distance)+' walk'} workLabel={formatDuration(slot.offer.baseDurationSeconds)}
       live={true} canAccept={!accepted&&!busy&&!uncertain&&slot.status==='offered'}
       onAccept={()=>command('accept',slot.offer!.identity.contractId)}/>
     {:else}<div class="unavailable">{slot.position===2?'Steam Pump Maintenance':slot.position===3?'Checking Delivery Records':'Vacant notice'}<small>Unavailable</small></div>{/if}
    {/each}
   </section>
  {/if}
 {/if}
</main>
<style>
 .employment{width:100%;box-sizing:border-box;min-width:0;padding:clamp(12px,2vw,24px);color:#ead5b5;background:#211a14;container-type:inline-size;font-family:var(--pall-font-reading,Georgia,serif)}
 h2{font-family:var(--pall-font-reading,Georgia,serif)}
 h2{text-transform:none;font-size:21px;margin:0 0 12px}
 .current-contract,.depot-dialogue{box-sizing:border-box;width:100%;min-width:0;background:#e9d8b7;color:#2a1c13;border:2px solid #785637;padding:18px}
 .current-contract{margin:0 0 16px}
 .contract-heading{display:flex;align-items:center;gap:16px;border-bottom:1px solid #a98a62;padding-bottom:14px;margin-bottom:14px}
 .contract-heading img{width:clamp(42px,7cqw,86px);height:auto;object-fit:contain}
 .contract-heading h2{margin:0;font-size:clamp(22px,3cqw,34px)}
 .contract-controls{display:flex;flex-wrap:wrap;gap:12px;border-top:1px solid #a98a62;padding-top:16px}
 .notice-action{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;max-width:100%;padding:10px 24px;color:#fff0ce;background:#4c3220 var(--job-button-art) center/100% 100% no-repeat;border:0;border-radius:4px;font:700 17px/1.25 var(--pall-font-reading,Georgia,serif);text-decoration:none;cursor:pointer;text-align:center}
 .notice-action:hover:not(:disabled){filter:brightness(1.18)}
 .board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start;padding:clamp(14px,3vw,40px);background:#543721 var(--job-board-art) center/100% 100% no-repeat;border:4px solid #74583a}
 .unavailable{display:grid;place-content:center;text-align:center;min-height:76px;background:#30261e;border:1px dashed #a68965;opacity:.85}
 .unavailable small{display:block}
 .terms{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:0;font-size:16px;margin:12px 0}
 .terms dt,.terms dd{padding:7px 9px;border-bottom:1px solid #9e815944;overflow-wrap:anywhere}
 dd{margin:0}dt{color:#523820;background:#a98a621c}
 .depot-dialogue{margin:0}
 .npc-speech,.player-speech{margin:12px 0;font:600 17px/1.5 var(--pall-font-reading,Georgia,serif)}
 .npc-speech{border-left:2px solid #9e8159;padding-left:12px;font-style:italic}
 .player-speech span{display:block;color:#684528;font-size:13px}
 .settlement{border-bottom:1px solid #a98a62;margin:0 0 18px;padding-bottom:12px}
 .controls{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
 label{display:grid;gap:5px;min-width:0;flex:1 1 100%}
 select{font:inherit;min-height:40px;max-width:100%;color:#2a1c13;background:#f0e1c5;border:1px solid #a98356;padding:8px 12px}
 .scene-action{box-sizing:border-box;display:block;width:100%;max-width:100%;min-height:48px;color:#332319;background:#ead7b2;border:solid transparent;border-width:9px 17px;border-image:url('/ui-kit/buttons/button-normal-trim.png') 50 180 45 180 fill stretch;border-image-width:9px 17px;border-radius:0;font:700 16px/1.35 var(--pall-font-reading,Georgia,serif);padding:6px 12px;margin:6px 0;text-align:left;cursor:pointer;overflow-wrap:anywhere}
 .scene-action:hover:not(:disabled){border-image-source:url('/ui-kit/buttons/button-hover-trim.png')}
 .scene-action:active:not(:disabled){border-image-source:url('/ui-kit/buttons/button-pressed-trim.png')}
 button:disabled{opacity:.55;cursor:default}
 button:focus-visible,a:focus-visible,select:focus-visible{outline:2px solid #a97830;outline-offset:3px}
 .choice small{display:block}
 .error{color:#842c19}
 @container(max-width:850px){.board{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container(max-width:500px){.board{grid-template-columns:1fr}.contract-controls>*{width:100%}.terms{font-size:14px}.terms dt,.terms dd{padding:6px 4px}}
</style>

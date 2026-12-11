<script lang="ts">
 import {onMount} from 'svelte';
 import {activityRunning,cityWalkingSeconds,type ActivityStatusSnapshot,type EmploymentApproach,type EquipmentId,type WorkPlan,type CityOverviewSnapshot,type ExactXp,type Performance} from '@the-pall/game-core';
 import {sampleActivityClock,type TimedActivityStatus} from './activity-clock';
 import ActivityProgress from './ActivityProgress.svelte';
 import JobNoticeCard from './JobNoticeCard.svelte';
 import EmploymentLocationScene from './EmploymentLocationScene.svelte';
 import {employmentAssets} from './city-map-assets';
 import {claimDepotAmbience} from './pall-audio';
 import type {PreviewJob} from './job-board-preview';
 import {formatDuration} from './format-duration';
 import ActivityFacts from './ActivityFacts.svelte';
 import UiFramedAction from './UiFramedAction.svelte';
 import ActivityPreparation from './ActivityPreparation.svelte';
 import {contractFacts,preparationFields,workPreview,employmentWarnings,rewardFacts,type Offer} from './employment-presentation';
 import {displayNumber,displayChance,titleCase} from './activity-presentation';
 import './pall-activity-reading.css';

 type Slot={position:number;status:'offered'|'reserved'|'unavailable'|'disabled';offer?:Offer};
 type Choice={id:string;label:string;durationSeconds:number;resource:string;costPoints:number;successPercent:number;failure?:string|null};
 type Result={performance:Performance;coins:number;xp:ExactXp;rankGained:boolean;dialogue:string;major:string;specialization:string};
 type Snapshot=ActivityStatusSnapshot&{revision:string;location:{id:string;travelling:boolean};board:Slot[];direct:Offer|null;
  accepted:{contract:Offer;phase:'accepted'|'reported'|'inspected'|'prepared'|'started';preparation:{equipment:EquipmentId;approach:EmploymentApproach}|null;runId:string|null}|null;
  quote:WorkPlan|null;incident:{description:string|null;choices:Choice[]}|null;lastResult:Result|null;showSettlement:boolean;
  playerLine:string|null;employerLine:string|null;actionOutcome:string|null;coins:number};
 let {characterId,mode,city,onStatus}:{characterId:string;mode:'board'|'depot';city:CityOverviewSnapshot;onStatus:(s:TimedActivityStatus,coins:number)=>void}=$props();
 let snapshot=$state<Snapshot|null>(null),clock=$state(sampleActivityClock(new Date(0).toISOString())),error=$state(''),busy=$state(false);
 let equipment=$state<EquipmentId|''>(''),approach=$state<EmploymentApproach|''>('');
 let uncertain=$state<Record<string,unknown>|null>(null),disposed=false;
 const base=$derived('/api/characters/'+encodeURIComponent(characterId)+'/free-play/employment');
 const mapHref=$derived('/characters/'+encodeURIComponent(characterId)+'/overview');
 const accepted=$derived(snapshot?.accepted??null);
 const run=$derived(snapshot?.activity?.accountingPolicy==='productive_work'&&snapshot.activity.id===accepted?.runId?snapshot.activity:null);
 const active=$derived(Boolean(accepted?.phase==='started'&&run&&activityRunning(run)));
 function distance(offer:Offer){
  const from=city.pointsOfInterest.find(p=>p.id===city.currentLocationId),to=city.pointsOfInterest.find(p=>p.id===offer.workplace);
  return from&&to?cityWalkingSeconds(from.position,to.position,city.config):null;
 }
 function card(offer:Offer):Omit<PreviewJob,'risk'>{
  return {id:offer.identity.contractId,title:offer.name,employer:offer.employerName,faction:offer.workplaceName,family:offer.major,skill:offer.specialization,
   description:offer.notice.text,pay:offer.wageCoins,distance:Math.ceil((distance(offer)??0)/60),minutes:Math.ceil(offer.baseDurationSeconds/60)};
 }
 const quote=$derived(snapshot?.quote&&accepted?.preparation?.equipment===equipment&&accepted.preparation.approach===approach?snapshot.quote:null);
 const preview=$derived(quote&&accepted?workPreview(quote,employmentWarnings(quote,accepted.contract.incidentRules,approach?accepted.contract.approaches[approach]?.avoidableRiskPercent:undefined)):null);
 function changePreparation(id:string,value:string){
  if(id==='equipment')equipment=value as EquipmentId;
  if(id==='approach')approach=value as EmploymentApproach;
 }
 function startWork(){
  if(accepted&&quote&&confirm('Start work?'))command('start',accepted.contract.identity.contractId,{durationMs:quote.durationMs,staminaUnits:quote.costs.stamina,confirmed:true});
 }
 function apply(next:Snapshot){
  if(disposed||snapshot&&(BigInt(next.revision)<BigInt(snapshot.revision)||Date.parse(next.serverNow)<Date.parse(snapshot.serverNow)))return;
  const before=snapshot?.accepted;
  snapshot=next;clock=sampleActivityClock(next.serverNow);
  const current=next.accepted;
  if(current){
   const changedContract=before?.contract.identity.contractId!==current.contract.identity.contractId;
   const saved=current.preparation;
   const changedPreparation=saved&&(changedContract||before?.preparation?.equipment!==saved.equipment||before?.preparation?.approach!==saved.approach);
   if(saved&&changedPreparation){equipment=saved.equipment;approach=saved.approach;}
   else if(changedContract||!saved){
    const options=current.contract.equipmentOptions;
    const approaches=Object.keys(current.contract.approaches) as EmploymentApproach[];
    if(changedContract||!options.some(e=>e.id===equipment))equipment=options[0]?.id??'';
    if(changedContract||!approaches.some(a=>a===approach))approach=approaches.includes('standard')?'standard':approaches[0]??'';
   }
  }else{equipment='';approach='';}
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
 onMount(()=>{
  const release=mode==='depot'?claimDepotAmbience():undefined;
  void refresh();
  return ()=>{disposed=true;release?.();};
 });
</script>

{#snippet terms(offer:Offer,acceptedTerms=false)}
 <ActivityFacts items={[...contractFacts(offer,acceptedTerms),
  {label:acceptedTerms?'Agreed wage':'Pay',value:offer.wageCoins+' coins',emphasis:true,icon:'pay'},
  ...(mode==='board'||!acceptedTerms?[{label:'Work',value:formatDuration(offer.baseDurationSeconds),icon:'work' as const}]:[])]}/>
{/snippet}

{#snippet statusMessages()}
 {#if error}<p class="error" role="alert">{error}</p>{/if}
 {#if uncertain}<button class={mode==='board'?'notice-action':'activity-action activity-secondary'} disabled={busy} onclick={()=>{if(uncertain)void send(uncertain);}}>Retry</button>{/if}
{/snippet}

{#snippet depotPanel()}
 <aside class="work-dialogue depot-dialogue activity-reading" aria-label="Employment interaction">
  {@render statusMessages()}
  {#if !snapshot}
   {#if busy}<p role="status">Loading…</p>{:else if !error}<p>Work unavailable.</p>{/if}
   {#if !busy&&!uncertain}<button class="activity-action activity-secondary" onclick={()=>void refresh()}>Retry</button>{/if}
  {:else}
   {#if snapshot.showSettlement&&snapshot.lastResult&&!accepted}
    <section aria-label="Employment settlement" class="settlement">
     <h2 class="activity-title">{titleCase(snapshot.lastResult.performance)}</h2>
     <blockquote class="npc-speech">“{snapshot.lastResult.dialogue}”</blockquote>
     <ActivityFacts items={rewardFacts(snapshot.lastResult)} layout="metrics"/>
     {#if snapshot.lastResult.rankGained}<p class="rank-award">{snapshot.lastResult.specialization} I acquired.</p>{/if}
    </section>
   {/if}
   {#if accepted}
    {@const offer=accepted.contract}
    <section aria-label="Current employment">
     <h2 class="activity-title">{offer.name}</h2>
     {@render terms(offer,true)}
     {#if snapshot.playerLine&&(accepted.phase==='reported')}<p class="player-speech"><span>You</span> “{snapshot.playerLine}”</p>{/if}
     {#if snapshot.employerLine&&(accepted.phase==='reported'||accepted.phase==='inspected')}
      <blockquote class="npc-speech">“{snapshot.employerLine}”</blockquote>
     {/if}
     {#if accepted.phase==='accepted'}<button class="activity-action activity-primary" disabled={busy||!!uncertain} onclick={()=>command('report',offer.identity.contractId)}>Report for work</button>
     {:else if accepted.phase==='reported'}<button class="activity-action activity-primary" disabled={busy||!!uncertain} onclick={()=>command('inspect',offer.identity.contractId)}>Inspect</button>
     {:else if accepted.phase==='inspected'||accepted.phase==='prepared'}
      {#if offer.condition}<p class="activity-condition">Condition: {offer.condition.replaceAll('-',' ')}.</p>{/if}
      <ActivityPreparation fields={preparationFields(offer,equipment,approach)} {preview} busy={busy||!!uncertain}
       onChange={changePreparation} onReview={()=>command('prepare',offer.identity.contractId,{equipment,approach})} onStart={quote?startWork:undefined}/>
     {:else if active&&run}
      <ActivityProgress activity={run} {clock}/>
      {#if snapshot.actionOutcome&&run.work.state.phase==='working'&&!snapshot.incident}<p role="status">{snapshot.actionOutcome}</p>{/if}
      {#if snapshot.incident}
       <section class="activity-decision" aria-label="Required decision">
        {#if run.work.state.correctionPending}<strong>Correction required</strong>{/if}
        <p>{snapshot.incident.description}</p>
        {#each snapshot.incident.choices as choice}
         <button class="activity-action activity-choice" disabled={busy||!!uncertain} onclick={()=>workCommand('choose',{choice:choice.id})}>
          <strong>{choice.label}</strong>
          <small>{[choice.durationSeconds>0?formatDuration(choice.durationSeconds):'',choice.costPoints>0?displayNumber(choice.costPoints)+' '+titleCase(choice.resource):'',displayChance(choice.successPercent)+' success'].filter(Boolean).join(' · ')}</small>
          {#if choice.failure}<small class="choice-consequence">Failure: {choice.failure}</small>{/if}
         </button>
        {/each}
       </section>
      {/if}
      <div class="controls">
       {#if run.work.state.phase==='working'}<button class="activity-action activity-secondary" disabled={busy||!!uncertain} onclick={()=>workCommand('break')}>Take a Break</button>{/if}
       {#if run.work.state.phase==='break'}<button class="activity-action activity-primary" disabled={busy||!!uncertain} onclick={()=>workCommand('resume')}>Resume Work</button>{/if}
       {#if run.work.state.phase!=='resolving_incident'}<button class="activity-action activity-secondary" disabled={busy||!!uncertain} onclick={()=>{if(confirm('Abandon this job? No wages will be paid.'))workCommand('abandon',{confirmed:true});}}>Abandon Work</button>{/if}
      </div>
     {/if}

     {#if accepted.phase!=='started'}<button class="activity-action activity-secondary" disabled={busy||!!uncertain} onclick={()=>command('cancel',offer.identity.contractId)}>Cancel before starting</button>{/if}
    </section>
   {:else if snapshot.direct}
    <section aria-label="Direct employment">
     <h2 class="activity-title">{snapshot.direct.name}</h2>
     <p>{snapshot.direct.notice.text}</p>
     {@render terms(snapshot.direct)}
     <UiFramedAction class="direct-accept" label="Accept Job" ariaLabel={'Accept Job: '+snapshot.direct.name} disabled={busy||!!uncertain} onclick={()=>command('accept',snapshot!.direct!.identity.contractId)}/>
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
    <section class="work-dialogue current-contract activity-reading" aria-label="Current employment">
     <h2 class="activity-title">{offer.name}</h2>
     {@render terms(offer,true)}
     <div class="contract-controls">
      <a class="notice-action" href={mapHref+'?view='+encodeURIComponent(offer.workplace)}>Go to {offer.workplaceName}</a>
      {#if accepted.phase!=='started'}<button class="notice-action notice-secondary" disabled={busy||!!uncertain} onclick={()=>command('cancel',offer.identity.contractId)}>Cancel before starting</button>{/if}
     </div>
    </section>
   {/if}
   <section class="board" aria-label="Employment notices" style={`--job-board-art:url("${employmentAssets.board.background}")`}>
    {#each snapshot.board as slot (slot.position)}
     {#if slot.offer&&slot.status==='reserved'}
      <div class="unavailable">Reserved</div>
     {:else if slot.offer}
      <JobNoticeCard job={card(slot.offer)}
       details={contractFacts(slot.offer)} distanceLabel={distance(slot.offer)===null?'':formatDuration(distance(slot.offer)!)+' walk'} workLabel={formatDuration(slot.offer.baseDurationSeconds)}
       live={true} canAccept={!accepted&&!busy&&!uncertain&&slot.status==='offered'}
       onAccept={()=>command('accept',slot.offer!.identity.contractId)}/>
     {:else}<div class="unavailable">{slot.status==='disabled'||slot.status==='unavailable'?'Unavailable':'Vacant notice'}</div>{/if}
    {/each}
   </section>
  {/if}
 {/if}
</main>
<style>
 .employment{width:100%;box-sizing:border-box;min-width:0;padding:clamp(12px,2vw,24px);color:#ead5b5;background:#211a14;container-type:inline-size;font-family:var(--pall-font-reading,Georgia,serif)}
 .current-contract,.depot-dialogue{box-sizing:border-box;width:100%;min-width:0;background:#e9d8b7;color:#2a1c13;border:2px solid #785637;padding:18px}
 .current-contract{margin:0 0 16px}
 .contract-controls{display:flex;flex-wrap:wrap;gap:10px}
  .notice-action{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;max-width:100%;padding:10px 24px;color:#fff0ce;background:#4c3220 var(--job-button-art) center/100% 100% no-repeat;border:0;border-radius:4px;font:700 17px/1.25 var(--pall-font-reading,Georgia,serif);text-decoration:none;cursor:pointer;text-align:center}
 .notice-action.notice-secondary{font-size:15px;font-weight:400}
 .notice-action:hover:not(:disabled){filter:brightness(1.18)}
 .board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start;padding:clamp(14px,3vw,40px);background:#543721 var(--job-board-art) center/100% 100% no-repeat;border:4px solid #74583a}
 .unavailable{display:grid;place-content:center;text-align:center;min-height:76px;background:#30261e;border:1px dashed #a68965;opacity:.85}
 .depot-dialogue{margin:0}
 .depot-dialogue :global(.direct-accept){display:grid;width:min(100%,240px);margin:8px 0 0 auto;font-size:18px}
 .npc-speech,.player-speech{margin:12px 0;font:400 17px/1.5 var(--pall-font-reading,Georgia,serif)}
 .npc-speech{border-left:2px solid #9e8159;padding-left:12px;font-style:italic}
 .player-speech span{display:block;color:#684528;font-size:13px}
 .settlement{border-bottom:1px solid #a98a62;margin:0 0 18px;padding-bottom:12px}
 .rank-award{font-weight:700;color:#52361c}
 .activity-decision{margin:12px 0}
 .controls{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
 button:disabled{opacity:.55;cursor:default}
 button:focus-visible,a:focus-visible{outline:2px solid #a97830;outline-offset:3px}
 .error{color:#842c19}
 @container(max-width:850px){.board{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container(max-width:500px){.board{grid-template-columns:1fr}.contract-controls>*{width:100%}}
</style>

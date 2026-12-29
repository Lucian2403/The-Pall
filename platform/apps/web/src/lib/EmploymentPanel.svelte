<script lang="ts">
 import {onMount} from 'svelte';
 import {activityRunning,cityWalkingSeconds,type ActivityStatusSnapshot,type EmploymentApproach,type EquipmentId,type WorkPlan,type CityOverviewSnapshot,type ExactXp,type Performance,type IncidentFeedback,MORNING_DRESSINGS_CONTEXT_DIALOGUE} from '@the-pall/game-core';
 import {sampleActivityClock,type TimedActivityStatus} from './activity-clock';
 import ActivityProgress from './ActivityProgress.svelte';
 import ActivityIncidentOutcome from './ActivityIncidentOutcome.svelte';
 import JobNoticeCard from './JobNoticeCard.svelte';
 import EmploymentLocationScene from './EmploymentLocationScene.svelte';
 import {employmentAssets,employmentLocations,type EmploymentLocationId} from './city-map-assets';
 import {claimDepotAmbience,claimMedicalClinicAmbience,playEmploymentStartCue} from './pall-audio';
 import type {PreviewJob} from './job-board-preview';
 import {formatDuration} from './format-duration';
 import ActivityFacts from './ActivityFacts.svelte';
 import {activityFrameArt,activitySecondaryFrameArt} from './ui-assets';
 import ActivityPreparation from './ActivityPreparation.svelte';
 import ClinicTreatment from './ClinicTreatment.svelte';
 import {contractFacts,preparationFields,workPreview,employmentWarnings,rewardFacts,type Offer} from './employment-presentation';
 import {displayNumber,displayChance,titleCase} from './activity-presentation';
 import './pall-activity-reading.css';

 type Slot={position:number;status:'offered'|'reserved'|'unavailable'|'disabled';offer?:Offer};
 type Choice={id:string;label:string;durationSeconds:number;resource:string;costPoints:number;successPercent:number;failure?:string|null};
 type Result={performance:Performance;coins:number;xp:ExactXp;rankGained:boolean;dialogue:string;major:string;specialization:string;employer?:string};
 type Snapshot=ActivityStatusSnapshot&{revision:string;location:{id:string;travelling:boolean};board:Slot[];direct:Offer|null;directRequested:boolean;directEmployerId:string|null;employers:{employerId:string;name:string;professionName:string}[];requestWork:{employerId:string}|null;
  accepted:{contract:Offer;phase:'accepted'|'reported'|'inspected'|'prepared'|'started';preparation:{equipment:EquipmentId;approach:EmploymentApproach}|null;runId:string|null}|null;
  quote:WorkPlan|null;incident:{description:string|null;choices:Choice[]}|null;lastResult:Result|null;showSettlement:boolean;
  playerLine:string|null;employerLine:string|null;actionOutcome:string|null;incidentFeedback?:IncidentFeedback|null;contextDialogue?:{player:string;claudia:string}|null;coins:number;
  health?:{ok:boolean;current:number;maximum:number;required:number;reason:string|null;nextAt?:string|null}};
 let {characterId,mode,city,onStatus}:{characterId:string;mode:'board'|EmploymentLocationId;city:CityOverviewSnapshot;onStatus:(s:TimedActivityStatus,coins:number)=>void}=$props();
 let snapshot=$state<Snapshot|null>(null),clock=$state(sampleActivityClock(new Date(0).toISOString())),error=$state(''),busy=$state(false);
 let equipment=$state<EquipmentId|''>(''),approach=$state<EmploymentApproach|''>('');
 let selectedNpc=$state<string|null>(null);
 let clinicView=$state<'initial'|'assess'|'receipt'>('initial');
 let uncertain=$state<Record<string,unknown>|null>(null),reviewRequired=$state(false),disposed=false;
 const base=$derived('/api/characters/'+encodeURIComponent(characterId)+'/free-play/employment');
 const mapHref=$derived('/characters/'+encodeURIComponent(characterId)+'/overview');
 const accepted=$derived(snapshot?.accepted??null);
 const activeEmployer=$derived(accepted?.contract.employer??selectedNpc??snapshot?.directEmployerId??(snapshot?.showSettlement?snapshot.lastResult?.employer??null:null)??(mode!=='board'?employmentLocations[mode].npcs[0]?.employerId:null));
 const showRolePicker=$derived(mode!=='board'&&(snapshot?.employers?.length??0)>employmentLocations[mode].npcs.length);
 const sceneOverride=$derived(activeEmployer==='salvage-foreman'?employmentAssets.salvage.environment:null);
 const npcHasWork=$derived(Boolean(snapshot?.requestWork&&snapshot.employers?.some(e=>e.employerId===activeEmployer)));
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
 const quote=$derived(!reviewRequired&&snapshot?.quote&&accepted?.preparation?.equipment===equipment&&accepted.preparation.approach===approach?snapshot.quote:null);
 const preview=$derived(quote&&accepted?workPreview(quote,employmentWarnings(quote,accepted.contract.incidentRules,approach?accepted.contract.approaches[approach]?.avoidableRiskPercent:undefined)):null);
 function changePreparation(id:string,value:string){
  if(id==='equipment')equipment=value as EquipmentId;
  if(id==='approach')approach=value as EmploymentApproach;
 }
 function startWork(){
  if(accepted&&quote)command('start',accepted.contract.identity.contractId,{durationMs:quote.durationMs,...(accepted.contract.resource==='composure'?{composureUnits:quote.costs.composure}:{staminaUnits:quote.costs.stamina}),confirmed:true});
 }
 function apply(next:Snapshot){
  if(disposed||snapshot&&(BigInt(next.revision)<BigInt(snapshot.revision)||Date.parse(next.serverNow)<Date.parse(snapshot.serverNow)))return;
  const before=snapshot?.accepted;
  snapshot=next;clock=sampleActivityClock(next.serverNow);
  const current=next.accepted;
  if(current){
   const changedContract=before?.contract.identity.contractId!==current.contract.identity.contractId;
   if(changedContract){reviewRequired=false;selectedNpc=current.contract.employer;}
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
  const {activity,serverNow,activityRevision,conditionSample,restOffer,notifications,stamina,employmentTask,health}=next;
  onStatus({activity,serverNow,activityRevision,conditionSample,restOffer,notifications,stamina,employmentTask,
   ...(health?{health:{current:health.current,maximum:health.maximum,nextAt:health.nextAt??null}}:{}),clock},next.coins);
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
  const retry=uncertain!==null;
  busy=true;error='';uncertain=payload;
  let refreshAfter=false;
  try{
   const res=await fetch(base,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
   if(!res.ok){
    const body=await res.json().catch(()=>({}));
    if(body.error==='employment_quote_changed')reviewRequired=true;
    if(res.status<500){uncertain=null;refreshAfter=true;}
    throw Error(friendlyError(body.error));
   }
   const committed=await res.json();
   // A retry can return its historical receipt, not the latest world state.
   // Reconcile before applying it to the live UI or starting audio.
   if(retry){const latest=await fetch(base,{cache:'no-store'});if(!latest.ok)throw Error('Could not load work. Try again.');apply(await latest.json());}
   else {
    apply(committed);
    // A receipt retry or a read is not a new Start Work event.
    const run=committed.activity;
    if(!disposed&&payload.kind==='start'&&snapshot?.activity?.id===run?.id&&snapshot?.revision===committed.revision&&run?.accountingPolicy==='productive_work'&&run.work.state.phase==='working')
     playEmploymentStartCue(run);
   }
   if(payload.kind==='prepare')reviewRequired=false;
   uncertain=null;
  }catch(e){if(!disposed)error=(e as Error).message;}
  finally{busy=false;}
  if(refreshAfter){const message=error;await refresh();error=message;}
 }
 function command(kind:string,contractId:string,extra:Record<string,unknown>={}){
  if(!snapshot||uncertain||busy)return;
  void send({kind,requestId:crypto.randomUUID(),revision:snapshot.revision,contractId,...extra});
 }
 function employerCommand(kind:'request-work'|'decline-work'){
  if(!snapshot?.requestWork||uncertain||busy||!npcHasWork||!activeEmployer)return;
  void send({kind,requestId:crypto.randomUUID(),revision:snapshot.revision,employerId:kind==='decline-work'?snapshot.directEmployerId:activeEmployer});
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
  employment_request_required:'Ask the employer for work first.',
  employment_already_accepted:'You already have a job.',
  employment_health_too_low:'You are too hurt to start work. Rest at Home or seek treatment first.',
  activity_in_progress:'Finish your current activity first.',
  employment_schema_missing:'Employment is unavailable. The local database needs updating.'
 };
 function friendlyError(code:unknown){return typeof code==='string'&&errorLabels[code]?errorLabels[code]:'Could not complete the action. Try again.';}
 // A workplace can change without this component remounting. Svelte cleans up
 // the prior claim when the destination changes or the scene is left.
 $effect(()=>{
  if(mode==='board')return;
  if(employmentLocations[mode].ambience==='clinic')return claimMedicalClinicAmbience();
  if(employmentLocations[mode].ambience==='depot')return claimDepotAmbience();
 });
 onMount(()=>{
  void refresh();
  return ()=>{disposed=true;};
 });
</script>

{#snippet terms(offer:Offer,acceptedTerms=false)}
 <ActivityFacts items={[...contractFacts(offer,acceptedTerms),
  {label:acceptedTerms?'Agreed wage':'Pay',value:offer.wageCoins+' coins',emphasis:true,icon:'pay'},
  ...(mode==='board'||!acceptedTerms?[{label:'Work',value:formatDuration(offer.baseDurationSeconds),icon:'work' as const}]:[])]}/>
{/snippet}

{#snippet statusMessages()}
 {#if error}<p class="error" role="alert">{error}</p>{/if}
 {#if uncertain}<div class="activity-reading"><button class="activity-action activity-secondary" disabled={busy} onclick={()=>{if(uncertain)void send(uncertain);}}>Retry</button></div>{/if}
{/snippet}

{#snippet employmentBody()}
  {#if snapshot&&showRolePicker&&!accepted}
   <nav aria-label="Employment professions" class="employment-roles">
    {#each snapshot.employers as employer (employer.employerId)}
     <button type="button" class="activity-action activity-secondary" aria-pressed={activeEmployer===employer.employerId} disabled={busy||!!uncertain}
      onclick={()=>{selectedNpc=employer.employerId;}}>{employer.professionName}</button>
    {/each}
   </nav>
  {/if}
  {#if !snapshot}
   {#if busy}<p role="status">Loading…</p>{:else if !error}<p>Work unavailable.</p>{/if}
   {#if !busy&&!uncertain}<button class="activity-action activity-secondary" onclick={()=>void refresh()}>Retry</button>{/if}
  {:else}
   {#if snapshot.showSettlement&&snapshot.lastResult&&!accepted&&(!snapshot.lastResult.employer||snapshot.lastResult.employer===activeEmployer)}
    <section aria-label="Employment settlement" class="settlement">
     <h2 class="activity-title">{titleCase(snapshot.lastResult.performance)}</h2>
     <blockquote class="npc-speech">“{snapshot.lastResult.dialogue}”</blockquote>
     <ActivityFacts items={rewardFacts(snapshot.lastResult)} layout="metrics"/>
     {#if snapshot.lastResult.rankGained}<p class="rank-award">{snapshot.lastResult.specialization} I acquired.</p>{/if}
    </section>
   {/if}
   {#if accepted&&accepted.contract.workplace!==mode}
    <section aria-label="Current employment"><h2 class="activity-title">{accepted.contract.name}</h2>
     {@render terms(accepted.contract,true)}
     <a class="activity-action activity-primary" href={mapHref+'?view='+encodeURIComponent(accepted.contract.workplace)}>Go to {accepted.contract.workplaceName}</a>
     {#if accepted.phase!=='started'}<button class="activity-action activity-secondary" disabled={busy||!!uncertain} onclick={()=>command('cancel',accepted!.contract.identity.contractId)}>Cancel before starting</button>{/if}
    </section>
   {:else if accepted}
    {@const offer=accepted.contract}
    <section aria-label="Current employment">
     <h2 class="activity-title">{offer.name}</h2>
     {@render terms(offer,true)}
     {#if snapshot.playerLine&&accepted.phase==='reported'&&offer.employer!=='claudia-cyka'}<p class="player-speech"><span>You</span> “{snapshot.playerLine}”</p>{/if}
     {#if snapshot.employerLine&&(accepted.phase==='reported'||accepted.phase==='inspected'||(offer.employer==='claudia-cyka'&&(accepted.phase==='prepared'||accepted.phase==='started')))}
      <blockquote class="npc-speech">“{snapshot.employerLine}”</blockquote>
     {/if}
     {#if accepted.phase==='reported'}<button class="activity-action activity-primary" disabled={busy||!!uncertain} onclick={()=>command('inspect',offer.identity.contractId)}>{offer.employer==='claudia-cyka'?'Inspect assigned beds':'Inspect'}</button>
     {:else if accepted.phase==='inspected'||accepted.phase==='prepared'}
      {#if offer.employer==='claudia-cyka'&&offer.condition==='limited-linen'}
       <p class="player-speech"><span>You</span> “{MORNING_DRESSINGS_CONTEXT_DIALOGUE.limitedPlayer}”</p>
       <blockquote class="npc-speech">“{MORNING_DRESSINGS_CONTEXT_DIALOGUE.limitedClaudia}”</blockquote>
      {/if}
      {#if offer.condition}<p class="activity-condition">{offer.employer==='claudia-cyka'?({
 'routine-round':'Routine dressing round.',
 'limited-linen':'Clean linen is running short.',
 'complex-notes':'Read the ward notes carefully.',
 'behind-schedule':'The dressing round is behind schedule.'
} as Record<string,string>)[offer.condition]??'': 'Condition: '+offer.condition.replaceAll('-',' ')+'.'}</p>{/if}
      {#if snapshot.health&&!snapshot.health.ok}<p class="activity-condition health-restriction" role="status" data-testid="health-restriction">{snapshot.health.reason}</p>{/if}
      <ActivityPreparation fields={preparationFields(offer,equipment,approach)} {preview} busy={busy||!!uncertain}
       onChange={changePreparation} onReview={()=>command('prepare',offer.identity.contractId,{equipment,approach})} onStart={quote&&snapshot.health?.ok!==false?startWork:undefined}/>
     {:else if active&&run}
      <ActivityProgress activity={run} {clock}/>
      {#if snapshot.incidentFeedback}<ActivityIncidentOutcome description={snapshot.incidentFeedback.description}/>
      {:else if snapshot.actionOutcome&&run.work.state.phase==='working'&&!snapshot.incident}<ActivityIncidentOutcome description={snapshot.actionOutcome}/>{/if}
      {#if offer.employer==='claudia-cyka'&&snapshot.contextDialogue}
       <p class="player-speech"><span>You</span> “{snapshot.contextDialogue.player}”</p>
       <blockquote class="npc-speech">“{snapshot.contextDialogue.claudia}”</blockquote>
      {/if}
      {#if snapshot.incident}
       <section class="activity-decision" aria-label="Required decision">
        {#if run.work.state.correctionPending&&!snapshot.incidentFeedback}<strong>Correction required</strong>{/if}
        {#if snapshot.incident.description}<p>{snapshot.incident.description}</p>{/if}
        {#each snapshot.incident.choices as choice}
         <button class="activity-action activity-choice" disabled={busy||!!uncertain} onclick={()=>workCommand('choose',{choice:choice.id})}>
          <span>{choice.label}</span>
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
   {:else if snapshot.directRequested&&snapshot.directEmployerId===activeEmployer}
    <section aria-label="Direct employment">
     {#if snapshot.playerLine}<p class="player-speech"><span>You</span> “{activeEmployer==='claudia-cyka'?MORNING_DRESSINGS_CONTEXT_DIALOGUE.requestPlayer:snapshot.playerLine}”</p>{/if}
     {#if activeEmployer==='claudia-cyka'&&snapshot.direct}<blockquote class="npc-speech">“{MORNING_DRESSINGS_CONTEXT_DIALOGUE.requestClaudia}”</blockquote>{/if}
     {#if snapshot.direct}
      <h2 class="activity-title">{snapshot.direct.name}</h2>
      <p class="activity-explanation">{snapshot.direct.notice.text}</p>
      {@render terms(snapshot.direct)}
      <button class="activity-action activity-primary" disabled={busy||!!uncertain||!snapshot.requestWork} onclick={()=>command('accept',snapshot!.direct!.identity.contractId)}>Accept Job</button>
     {:else}<p class="activity-explanation">No work available.</p>{/if}
     <button class="activity-action activity-secondary" disabled={busy||!!uncertain||!snapshot.requestWork} onclick={()=>employerCommand('decline-work')}>{snapshot.direct?'Decline':'Close'}</button>
    </section>
   {:else if npcHasWork}
    <button class="activity-action activity-primary" disabled={busy||!!uncertain} onclick={()=>employerCommand('request-work')}>{activeEmployer==='claudia-cyka'?'Ask for work':'Request Work'}</button>
   {/if}
  {/if}
{/snippet}

{#snippet workplacePanel()}
 <aside class="work-dialogue depot-dialogue activity-reading" aria-label="Employment interaction">
  {@render statusMessages()}
  {#if mode==='clinic'}
   <!-- Initial: Seek Treatment + the employment interaction. Assessment and receipt replace it, so work is hidden while treatment is considered. -->
   <ClinicTreatment {characterId} bind:view={clinicView} enabled={!active} first={!accepted&&!snapshot?.directRequested}
    onTreated={async(status,coins)=>{onStatus(status,coins);await refresh();}}>
    {#snippet employment()}{@render employmentBody()}{/snippet}
   </ClinicTreatment>
  {:else}
   {@render employmentBody()}
  {/if}
 </aside>
{/snippet}

<main class="employment second-job" class:depot={mode!=='board'} aria-label={mode==='board'?'Job Board':employmentLocations[mode].name} style:--activity-frame-art={activityFrameArt} style:--activity-secondary-frame-art={activitySecondaryFrameArt}>
 {#if mode!=='board'}
  <EmploymentLocationScene location={mode} panel={workplacePanel} selectedEmployer={activeEmployer} onSelectEmployer={id=>{selectedNpc=id;}} environmentOverride={sceneOverride}/>
 {:else}
  {@render statusMessages()}
  {#if !snapshot}
   {#if busy}<p role="status">Loading…</p>{:else if !error}<p>Work unavailable.</p>{/if}
   {#if !busy&&!uncertain}<div class="activity-reading"><button class="activity-action activity-secondary" onclick={()=>void refresh()}>Retry</button></div>{/if}
  {:else}
   {#if accepted}
    {@const offer=accepted.contract}
    <section class="work-dialogue current-contract activity-reading" aria-label="Current employment">
     <h2 class="activity-title">{offer.name}</h2>
     {@render terms(offer,true)}
     <div class="contract-controls">
      <a class="activity-action activity-primary" href={mapHref+'?view='+encodeURIComponent(offer.workplace)}>Go to {offer.workplaceName}</a>
      {#if accepted.phase!=='started'}<button class="activity-action activity-secondary" disabled={busy||!!uncertain} onclick={()=>command('cancel',offer.identity.contractId)}>Cancel before starting</button>{/if}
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
 .contract-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}
 .contract-controls :global(.activity-action){margin-top:0}
 .board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start;padding:clamp(14px,3vw,40px);background:#543721 var(--job-board-art) center/100% 100% no-repeat;border:4px solid #74583a}
 .unavailable{display:grid;place-content:center;text-align:center;min-height:76px;background:#30261e;border:1px dashed #a68965;opacity:.85}
 .depot-dialogue{margin:0}
 .employment-roles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:8px;margin:0 0 12px}
 .employment-roles :global(button){min-width:0;margin:0;white-space:normal;overflow-wrap:anywhere}
 .employment-roles :global(button[aria-pressed='true']){outline:2px solid #8d6035;outline-offset:-2px}
 .settlement{border-bottom:1px solid #a98a62;margin:0 0 18px;padding-bottom:12px}
 .rank-award{font-weight:700;color:#52361c}
 .activity-decision{margin:12px 0}
 .controls{display:grid;grid-template-columns:minmax(0,1fr)}
 button:disabled{opacity:.55;cursor:default}
 button:focus-visible,a:focus-visible{outline:2px solid #a97830;outline-offset:3px}
 .error{color:#842c19}
 @container(max-width:850px){.board{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container(max-width:500px){.board{grid-template-columns:1fr}.contract-controls{grid-template-columns:minmax(0,1fr)}}
</style>

/** Authenticated route owns the character lock and transaction. Commands
 * cannot supply contracts, work plans, random rolls, costs or rewards. */
import type pg from 'pg';
import {createHash,randomUUID} from 'node:crypto';
import {activityRunning,activeEmploymentFamily,REFERENCE_JOBS,ACTIVE_EMPLOYMENT_FAMILIES,APPROACHES,employmentCorrection,issueEmploymentBoard,issueEmploymentDirect,acceptEmploymentOffer,inspectEmploymentOffer,prepareEmploymentOffer,markEmploymentStarted,cancelEmploymentOffer,
 quoteEmploymentPlan,employmentIncidentDistribution,selectEmploymentIncident,employmentActionChance,employmentActionCost,employmentCorrectionCost,employmentDarkIncident,employmentActionXp,resolveEmploymentOrdinary,recordIncidentFeedback,incidentOutcomeNarration,
 exactXp,INCIDENT_BASE,EMPLOYER_DIALOGUE,EMPLOYER_CONTEXT_VARIANTS,MORNING_DRESSINGS_CONTEXT_DIALOGUE,CONDITION_UNITS_PER_POINT as U,healthEligibility,
 type EmploymentApproach,type EquipmentId,type EmploymentLocation,type JobAttribute,type WorkAction,type ImmutableContract,type ActivityStatusSnapshot} from '@the-pall/game-core';
import {ConditionActivityRuntime,runtimeConditionActive} from './condition-activity-runtime.js';
import {serverTime} from './activity-engine.js';
import {healthEligibilityOf,readHealth} from './character-health.js';
import {citySnapshot} from './city-travel.js';
import {CITY_OVERVIEW} from './city-poi-catalogue.js';
import {requireProgression} from './character-progression-store.js';
import {requireWorkAccounting} from './productive-work-receipts.js';
import {addNotification,activityStatus} from './notification-store.js';
import {ensureEmployment,saveEmployment,loadEmployment,employmentReady,generationContext,drawBelow,drawIndex,issueId,sumXp,directConversationAt,dismissEmploymentInteraction,reportEmploymentArrival,employmentDialogue as say,
 type EmploymentState,type SavedEmployment} from './employment-store.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Base={requestId:string;revision:string};
export type EmploymentCommand=(Base&({kind:'request-work';employerId:string}|{kind:'decline-work';employerId:string}))|(Base&{contractId:string}&(
 {kind:'accept'|'cancel'|'report'|'inspect'}|
 {kind:'prepare';equipment:EquipmentId;approach:EmploymentApproach}|
 {kind:'start';durationMs:number;staminaUnits?:number;composureUnits?:number;confirmed:true}|
 {kind:'break'|'resume';runId:string;workRevision:string}|
 {kind:'abandon';runId:string;workRevision:string;confirmed:true}|
 {kind:'choose';runId:string;workRevision:string;choice:string}));
export function parseEmploymentCommand(input:unknown):EmploymentCommand{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_employment_command');
 const c=input as Record<string,unknown>;
 const base=['requestId','revision','kind'];
 const discovery=c.kind==='request-work'||c.kind==='decline-work';
 const fields:Record<string,string[]>={'request-work':['employerId'],'decline-work':['employerId'],accept:[],cancel:[],report:[],inspect:[],prepare:['equipment','approach'],start:['durationMs','staminaUnits','confirmed'],break:['runId','workRevision'],resume:['runId','workRevision'],abandon:['runId','workRevision','confirmed'],choose:['runId','workRevision','choice']};
 if(typeof c.kind!=='string'||!Object.hasOwn(fields,c.kind)||Object.keys(c).sort().join(',')!==[...base,...(discovery?[]:['contractId']),...(c.kind==='start'&&'composureUnits' in c?['durationMs','composureUnits','confirmed']:fields[c.kind])].sort().join(',')||
   typeof c.requestId!=='string'||!uuid.test(c.requestId)||
   (discovery?(typeof c.employerId!=='string'||!/^[-a-z0-9]{1,80}$/.test(c.employerId)):(typeof c.contractId!=='string'||!uuid.test(c.contractId)))||
   typeof c.revision!=='string'||!/^(0|[1-9][0-9]*)$/.test(c.revision))throw Error('invalid_employment_command');
 if('runId' in c&&(typeof c.runId!=='string'||!uuid.test(c.runId)||typeof c.workRevision!=='string'||!/^(0|[1-9][0-9]*)$/.test(c.workRevision)))throw Error('invalid_employment_command');
 if('confirmed' in c&&c.confirmed!==true)throw Error('invalid_employment_command');
 if(c.kind==='start'&&(!Number.isSafeInteger(c.durationMs)||Number(c.durationMs)<=0||
   ('staminaUnits' in c&&!('composureUnits' in c)?(!Number.isSafeInteger(c.staminaUnits)||Number(c.staminaUnits)<0):
    'composureUnits' in c&&!('staminaUnits' in c)?(!Number.isSafeInteger(c.composureUnits)||Number(c.composureUnits)<0):true)))throw Error('invalid_employment_command');
 if(c.kind==='prepare'&&(!ACTIVE_EMPLOYMENT_FAMILIES.some(f=>REFERENCE_JOBS[f].equipment.some(e=>e.id===c.equipment))||typeof c.approach!=='string'||!Object.hasOwn(APPROACHES,c.approach)))throw Error('invalid_employment_command');
 if(c.kind==='choose'&&(typeof c.choice!=='string'||!['safe','skilled','risky','examine','ignore','correct'].includes(c.choice)))throw Error('invalid_employment_command');
 return c as EmploymentCommand;
}
function publicOffer(c:ImmutableContract,inspected=false){
 const {incidentCatalogue,darkDescription:_,darkIncident:__,condition,knownFacts,...visible}=c;
 // Authored capability only; do not expose secret incident selections,
 // eligibility, cooldowns, weights or descriptions through a preview.
 const disclosed=c.notice.guard==='known-torn-sacks'?{knownTornSacks:true}:c.notice.guard==='known-blockage'?{knownBlockage:true}:c.notice.guard==='reported-pressure-leak'?{reportedPressureLeak:true}:c.notice.guard==='careful-seals'?{sealServiceInScope:true}:c.notice.guard==='known-missing-entries'?{knownMissingEntries:true}:c.notice.guard==='dressings-limited'?{limitedLinen:true}:c.notice.guard==='dressings-careful'?{complexWardNotes:true}:c.notice.guard==='dressings-urgent'?{dressingDeadlineRepresented:true}:null;
 const ordinary=incidentCatalogue.filter(incident=>incident.baseWeight.numerator>0);
 return {...visible,...(inspected||c.notice.guard==='known-torn-sacks'||c.notice.guard==='known-blockage'?{condition}:{}),
  ...(inspected?{knownFacts}:disclosed?{knownFacts:disclosed}:{}),incidentRules:{possible:INCIDENT_BASE.darkPercent>0||ordinary.length>0,avoidable:ordinary.some(incident=>incident.classification==='avoidable')}};
}
async function attributes(db:pg.PoolClient,id:string):Promise<Record<JobAttribute,number>>{
 const r=(await db.query<{str:number;dex:number;intel:number}>('SELECT str,dex,intel FROM player_characters WHERE id=$1',[id])).rows[0];
 return {STR:r.str,DEX:r.dex,INT:r.intel};
}
function choiceProjection(state:EmploymentState,runtime:ConditionActivityRuntime,rank:number,stats:Record<JobAttribute,number>){
 const a=state.offers.accepted,active=state.active,w=runtime.currentProductiveState;
 if(!a||!active||w?.phase!=='awaiting_decision')return null;
 if(w.correctionPending){
  const incident=a.contract.incidentCatalogue.find(i=>i.id===('id' in active.selection?active.selection.id:null));
  if(!incident||!active.correctionRequired)throw Error('employment_correction_missing');
  const correction=employmentCorrectionCost(incident);
  return {description:active.feedback?null:active.outcome?incidentOutcomeNarration(incident,active.outcome):null,choices:[{id:'correct',label:employmentCorrection(incident,active.correctionProfile).label,durationSeconds:correction.durationMs/1000,resource:a.contract.resource,costPoints:a.contract.resource==='stamina'?correction.costs.stamina/U:correction.costs.composure/U,successPercent:100}]};
 }
 if(active.selection.kind==='dark'){
  const dark=employmentDarkIncident(a.contract);
  return {description:a.contract.darkDescription,choices:[
   {id:'examine',label:dark.examine.label,durationSeconds:dark.examine.durationSeconds,resource:dark.examine.resource,costPoints:dark.examine.costPoints,successPercent:100},
   {id:'ignore',label:dark.ignore.label,durationSeconds:0,resource:dark.examine.resource,costPoints:0,successPercent:100}]};
 }
 const incident=a.contract.incidentCatalogue.find(i=>i.id===('id' in active.selection?active.selection.id:null));
 if(!incident)throw Error('employment_incident_missing');
 return {description:incident.description,choices:incident.actions.map(action=>{
  const chance=employmentActionChance(action,rank,stats,runtime.employmentCondition);
  return {id:action.profile,label:action.label,durationSeconds:action.durationSeconds,resource:action.resource,costPoints:action.costPoints,
   successPercent:100*Number(chance.numerator)/Number(chance.denominator),
   failure:action.profile==='skilled'?incident.skilledFailure.description:action.profile==='risky'?incident.riskyFailure.description:null};
 })};
}
async function receipt(db:pg.PoolClient,id:string,c:EmploymentCommand){
 const hash=createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(c).sort(([a],[b])=>a.localeCompare(b))))).digest('hex');
 const r=(await db.query<{request_hash:string;response:Record<string,unknown>|null}>('SELECT request_hash,response FROM player_character_employment_receipts WHERE character_id=$1 AND request_id=$2',[id,c.requestId])).rows[0];
 if(r&&r.request_hash!==hash)throw Error('idempotency_key_reuse');
 return {hash,replayed:Boolean(r),response:r?.response??null};
}
/** Work eligibility from the Health the status snapshot has already read, with the next Home Rest tick. */
async function employmentHealth(db:pg.PoolClient,id:string,status:ActivityStatusSnapshot){
 const health=status.health??{...await readHealth(db,id),nextAt:null};
 return {...healthEligibility(health.current,health.maximum),nextAt:health.nextAt};
}
export async function employmentSnapshot(db:pg.PoolClient,id:string,command?:EmploymentCommand,testNow?:Date,entropy=drawBelow){
 if(!await employmentReady(db))throw Error('employment_schema_missing');
 if(!await runtimeConditionActive(db,id))throw Error('condition_runtime_not_activated');
 await requireWorkAccounting(db);
 // The route has already authenticated and locked this character. Replay
 // the exact committed public response before opening any mutable runtime.
 const token=command?await receipt(db,id,command):null;
 if(token?.response)return token.response;
 let progression=await requireProgression(db,id);
 const now=testNow??await serverTime(db);
 let runtime=await ConditionActivityRuntime.open(db,id,now,true);
 let saved=await ensureEmployment(db,id);
 const city=await citySnapshot(db,id,CITY_OVERVIEW,undefined,false,new Date(runtime.employmentNowMs));
 const location:EmploymentLocation={id:city.currentLocationId,travelling:Boolean(city.journey)};
 // Enabled employers enter through the existing generation context's site registry.
 const sites=generationContext(progression).availableSites.filter(s=>s.workplace===location.id&&!location.travelling);
 const stats=await attributes(db,id);
 if(command&&!token!.replayed){
  if(saved.revision!==command.revision)throw Error('employment_revision_conflict');
  const c=command;
  let state=saved.state;
  const accepted=state.offers.accepted;
  if('contractId' in c&&c.kind!=='accept'&&accepted?.contract.identity.contractId!==c.contractId)throw Error('employment_stale_contract');
  const work=runtime.persistedProductiveWork,current=runtime.currentProductiveState;
  if(c.kind==='request-work'||c.kind==='decline-work'){
   const site=sites.find(s=>s.employer===c.employerId);
   if(!site)throw Error('employment_wrong_location');
   if(accepted)throw Error('employment_already_accepted');
   if(c.kind==='request-work'){
    if(activityRunning(runtime.snapshot.activity))throw Error('activity_in_progress');
    const offers=issueEmploymentDirect(state.offers,location,generationContext(progression),drawIndex,issueId,site.employer);
    const contractId=offers.directOffers[site.employer]?.identity.contractId??null;
    if(!directConversationAt(state,site,location)||state.directConversation?.contractId!==contractId)
     state=say({...state,offers,directConversation:{...site,contractId},settlementDismissed:true},'Request work',true);
   }else{
    if(!directConversationAt(state,site,location))throw Error('employment_request_required');
    state={...state,directConversation:null,lastPlayerLine:null};
   }
  }else if(c.kind==='accept'){
   if(activityRunning(runtime.snapshot.activity))throw Error('activity_in_progress');
   const direct=Object.values(state.offers.directOffers).find(o=>o.identity.contractId===c.contractId);
   if(direct?.identity.contractId===c.contractId&&(!sites.some(site=>site.employer===direct.employer&&directConversationAt(state,site,location))||state.directConversation?.contractId!==c.contractId))
    throw Error('employment_request_required');
   const offers=acceptEmploymentOffer(state.offers,location,c.contractId);
   state={...state,offers,settlementDismissed:true,lastPlayerLine:null,directConversation:null,acceptanceEpisode:c.requestId};
   const contract=offers.accepted!.contract;
   const atWorkplace=!location.travelling&&location.id===contract.workplace;
   await addNotification(db,id,{id:'employment.accepted:'+c.requestId,kind:'employment.accepted',title:contract.name+' accepted',message:atWorkplace?'Ready to inspect.':'Go to '+contract.workplaceName+'.',workplace:contract.workplace},now);
  }else if(c.kind==='cancel')state=say({...state,offers:cancelEmploymentOffer(state.offers,c.contractId),settlementDismissed:true,directConversation:null,acceptanceEpisode:null},'Cancel before starting');
  else if(c.kind==='report'){
   // Legacy clients may retry a report already reconciled by arrival.
   // Still enforce owner, exact workplace and pre-inspection phase.
   if(!accepted||accepted.contract.identity.characterId!==id||!['accepted','reported'].includes(accepted.phase))throw Error('employment_stale_contract');
   if(location.travelling||location.id!==accepted.contract.workplace)throw Error('employment_wrong_location');
   state=reportEmploymentArrival(state,id,location);
  }
  else if(c.kind==='inspect')state=say({...state,offers:inspectEmploymentOffer(state.offers,location,c.contractId),discoveredConditions:[...new Set([...(state.discoveredConditions??[]),c.contractId])]},'Inspect');
  else if(c.kind==='prepare')state={...state,offers:prepareEmploymentOffer(state.offers,location,c.contractId,c.equipment,c.approach)};
  else if(c.kind==='start'){
   if(activityRunning(runtime.snapshot.activity)||!accepted?.preparation)throw Error('activity_in_progress');
   const {equipment,approach}=accepted.preparation;
   const contract=accepted.contract,condition=runtime.employmentCondition;
   if(!activeEmploymentFamily(contract.family))throw Error('employment_family_gated');
   // Shared eligibility: work needs at least 15% of maximum Health. Travel, talking and trading do not.
   if(!(await healthEligibilityOf(db,id)).ok)throw Error('employment_health_too_low');
   const rank=progression.rank[contract.specialization],raw=progression.rawMajor[contract.major];
   const quote=quoteEmploymentPlan(contract,equipment,approach,raw,condition,false);
   if(c.durationMs<quote.durationMs||(contract.resource==='stamina'?
    c.staminaUnits===undefined||c.staminaUnits<quote.costs.stamina||c.composureUnits!==undefined:
    c.composureUnits===undefined||c.composureUnits<quote.costs.composure||c.staminaUnits!==undefined))throw Error('employment_quote_changed');
   const distribution=employmentIncidentDistribution(contract,equipment,approach,rank,condition,state.history);
   const selection=selectEmploymentIncident(distribution,entropy(distribution.total));
   const plan=quoteEmploymentPlan(contract,equipment,approach,raw,condition,selection.kind!=='none');
   const runId=randomUUID();
   state=say({...state,offers:markEmploymentStarted(state.offers,location,c.contractId,runId),
    active:{runId,selection,rawAtStart:raw,triggered:false,actionXp:exactXp(0n),loss:0,correctionRequired:false,corrections:0,outcome:null},lastResult:null,lastIncidentFeedback:null},'Start work');
   // Commit metadata before creating the slot; both writes are in this transaction.
   saved=await saveEmployment(db,id,saved,state);
   await runtime.startProductiveWork(runId,plan,plan.checkpointMs===null?null:randomUUID(),c.durationMs,true,contract.family);
   runtime=await ConditionActivityRuntime.open(db,id,now,true);
  }else if('runId' in c){
   if(location.travelling||!accepted||location.id!==accepted.contract.workplace||accepted.phase!=='started'||!work?.employment||work.runId!==c.runId||
     accepted.runId!==c.runId||!state.active||work.revision!==c.workRevision||!current)throw Error('employment_stale_run');
   if(c.kind==='choose'){
    if(work.state.phase!=='awaiting_decision'||current.phase!=='awaiting_decision')throw Error('employment_decision_not_ready');
    let action:Extract<WorkAction,{kind:'resolve'}>;
    let run=state.active;
    const contract=accepted.contract;
    if(current.correctionPending){
     if(c.choice!=='correct'||!run.correctionRequired)throw Error('employment_invalid_choice');
     const incident=contract.incidentCatalogue.find(i=>i.id===('id' in run.selection?run.selection.id:null));
     if(!incident)throw Error('employment_correction_missing');
     action={kind:'resolve',...employmentCorrectionCost(incident)};
     const correction=employmentCorrection(incident,run.correctionProfile);
     const {correctionProfile:_,...rest}=run;
     run={...rest,correctionRequired:false,corrections:(run.corrections??0)+1,outcome:correction.description};
    }else if(run.selection.kind==='dark'){
     if(c.choice!=='examine'&&c.choice!=='ignore')throw Error('employment_invalid_choice');
     const dark=employmentDarkIncident(contract);
     action=c.choice==='examine'?{kind:'resolve',durationMs:dark.examine.durationSeconds*1000,context:dark.examine.resource==='stamina'?'physical':'mental',costs:{stamina:dark.examine.resource==='stamina'?dark.examine.costPoints*U:0,composure:dark.examine.resource==='composure'?dark.examine.costPoints*U:0}}:
      {kind:'resolve',durationMs:0,context:'passive',costs:{stamina:0,composure:0}};
     run={...run,outcome:c.choice==='examine'?dark.examine.outcome:dark.ignore.outcome};
    }else{
     const incident=contract.incidentCatalogue.find(i=>i.id===('id' in run.selection?run.selection.id:null));
     const chosen=incident?.actions.find(a=>a.profile===c.choice);
     if(!incident||!chosen)throw Error('employment_invalid_choice');
     const chance=employmentActionChance(chosen,progression.rank[contract.specialization],stats,runtime.employmentCondition);
     const draw=entropy(BigInt(chance.denominator));
     if(draw<0n||draw>=BigInt(chance.denominator))throw Error('invalid_employment_entropy_range');
     const success=draw<BigInt(chance.numerator);
     const result=resolveEmploymentOrdinary(incident,chosen,success);
     action={kind:'resolve',...employmentActionCost(chosen),...(result.correctionRequired?{after:'correction' as const}:{})};
     run={...run,actionXp:sumXp(run.actionXp,employmentActionXp(chosen,progression.rawMajor[contract.major],success)),loss:run.loss+result.lossPercentagePoints,correctionRequired:result.correctionRequired,...(result.correctionRequired&&chosen.profile!=='safe'?{correctionProfile:chosen.profile}:{}),outcome:result.description};
    }
    // The same transaction commits the exact charge and this receipt. The
    // public projection below withholds it until the timed action is finished.
    run={...run,feedback:recordIncidentFeedback({
     description:run.outcome!,lossPercentagePoints:run.loss,correctionRequired:run.correctionRequired,
     corrected:Boolean(current.correctionPending),
    },action,runtime.employmentCondition,current.correctionPending?run.feedback:undefined)};
    saved=await saveEmployment(db,id,saved,{...state,active:run});
    if(current.correctionPending)await runtime.resolveEmploymentCorrection(c.runId,c.workRevision,c.requestId,action);
    else await runtime.resolveProductiveWork(c.runId,c.workRevision,work.checkpointId!,action);
    runtime=await ConditionActivityRuntime.open(db,id,now,true);
   }else{
    if(c.kind==='break')state=say(state,'Take a break');
    if(c.kind==='resume')state=say(state,'Resume work');
    if(c.kind==='abandon')state=say(state,'Abandon work');
    saved=await saveEmployment(db,id,saved,state);
    await runtime.controlProductiveWork(c.runId,c.workRevision,c.kind==='abandon'?{kind:'abandon',confirmed:true}:{kind:c.kind});
    runtime=await ConditionActivityRuntime.open(db,id,now,true);
   }
  }
  if(state!==saved.state&&['request-work','decline-work','accept','cancel','report','inspect','prepare'].includes(c.kind))saved=await saveEmployment(db,id,saved,state);
 }
 const activity=await runtime.flush();
 saved=(await loadEmployment(db,id))!;
 progression=await requireProgression(db,id);
 let state=saved.state;
 const context=generationContext(progression);
 let offers=state.offers;
 if(!location.travelling&&location.id==='job-board')offers=issueEmploymentBoard(offers,location,context,drawIndex,issueId);
 for(const site of sites)offers=issueEmploymentDirect(offers,location,context,drawIndex,issueId,site.employer);
 if(offers!==state.offers){saved=await saveEmployment(db,id,saved,{...state,offers});state=saved.state;}
 // Reconcile stale conversation state if travel was settled outside this endpoint.
 if(state.directConversation&&(location.travelling||location.id!==state.directConversation.workplace)){
  await dismissEmploymentInteraction(db,id,location);
  saved=(await loadEmployment(db,id))!;state=saved.state;
 }
 // Direct acceptance at the workplace and employment-only reconnects use
 // the very same transition as city arrival. No inspection or preparation.
 const reported=reportEmploymentArrival(state,id,location);
 if(reported!==state){saved=await saveEmployment(db,id,saved,reported);state=saved.state;}
 const a=state.offers.accepted;
 const interactionSite=sites.find(site=>site.employer===state.directConversation?.employer);
 const requested=Boolean(interactionSite&&directConversationAt(state,interactionSite,location)&&state.directConversation?.contractId===(state.offers.directOffers[interactionSite.employer]?.identity.contractId??null));
 const direct=requested&&interactionSite?state.offers.directOffers[interactionSite.employer]??null:null;
 const quote=a?.phase==='prepared'&&a.preparation?quoteEmploymentPlan(a.contract,a.preparation.equipment,a.preparation.approach,progression.rawMajor[a.contract.major],runtime.employmentCondition,false):null;
 const incident=choiceProjection(state,runtime,a?progression.rank[a.contract.specialization]:0,stats);
 const dialogue=a?EMPLOYER_DIALOGUE[a.contract.employer]:null;
 const employerLine=!dialogue||!a||location.travelling||location.id!==a.contract.workplace?null:
  a.phase==='reported'?dialogue.Report:a.phase==='inspected'||a.phase==='prepared'?
  a.contract.equipmentOptions.some(e=>e.id==='manual-carrying')&&!a.contract.equipmentOptions.some(e=>e.id==='handcart')?
  a.contract.equipmentOptions.some(e=>e.id==='wheelbarrow')?EMPLOYER_CONTEXT_VARIANTS.wheelbarrowOnly:EMPLOYER_CONTEXT_VARIANTS.manualOnly:dialogue['Inspect / prepare']:
  a.phase==='started'?dialogue.Start:null;
 const coins=Number((await db.query<{coins:string|number}>('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins);
 const visible=(contract:ImmutableContract)=>publicOffer(contract,Boolean(state.discoveredConditions?.includes(contract.identity.contractId)||(a?.contract.identity.contractId===contract.identity.contractId&&['inspected','prepared','started'].includes(a.phase))));
 const showSettlement=Boolean(state.lastResult&&!state.settlementDismissed&&!a&&location.id===(state.lastResult.workplace??'depot')&&!location.travelling);
 const completedAction=runtime.currentProductiveState;
 const selection=state.active?.selection;
 const selectedIncident=a?.contract.incidentCatalogue.find(i=>selection?.kind==='ordinary'&&i.id===selection.id);
 const feedback=showSettlement?state.lastIncidentFeedback??null:
  state.active&&completedAction?.checkpointResolved&&completedAction.phase!=='resolving_incident'?state.active.feedback??null:null;
 const narrate=(description:string)=>selectedIncident?incidentOutcomeNarration(selectedIncident,description):description;
 const incidentFeedback=feedback?{...feedback,description:narrate(feedback.description)}:null;
 // Dialogue is visible only after the corresponding linen treatment has resolved.
 // Do not claim the worker discarded or trimmed linen merely because it was an option.
 const linenOutcome=a?.contract.employer==='claudia-cyka'&&selection?.kind==='ordinary'&&selection.id==='contaminated-linen'&&
  !completedAction?.correctionPending&&completedAction?.checkpointResolved&&incidentFeedback?.description
   ?incidentFeedback.description:null;
 const contextDialogue=linenOutcome&&(
   linenOutcome.startsWith('You discard the affected linen')||linenOutcome.startsWith('You record the discarded linen')
   ?{player:MORNING_DRESSINGS_CONTEXT_DIALOGUE.discardPlayer,claudia:MORNING_DRESSINGS_CONTEXT_DIALOGUE.discardClaudia}
   :linenOutcome.startsWith('You cut away the contaminated end')
   ?{player:MORNING_DRESSINGS_CONTEXT_DIALOGUE.trimPlayer,claudia:MORNING_DRESSINGS_CONTEXT_DIALOGUE.trimClaudia}
   :null);

 const status=await activityStatus(db,id,activity);
 const response={revision:saved.revision,location,board:state.offers.board.slots.map(s=>'offer' in s?{...s,offer:visible(s.offer)}:s),
  direct:direct?visible(direct):null,directRequested:requested,requestWork:sites.length&&!a&&!activityRunning(activity.activity)?{employerId:sites[0].employer}:null,
  employers:sites.map(site=>({employerId:site.employer,name:REFERENCE_JOBS[ACTIVE_EMPLOYMENT_FAMILIES.find(f=>REFERENCE_JOBS[f].employer===site.employer)!].employerName,professionName:REFERENCE_JOBS[ACTIVE_EMPLOYMENT_FAMILIES.find(f=>REFERENCE_JOBS[f].employer===site.employer)!].name})),
  contextDialogue,directEmployerId:requested?interactionSite?.employer:null,accepted:a?{...a,contract:visible(a.contract),acceptanceEpisode:state.acceptanceEpisode??a.contract.identity.contractId}:null,
  quote,incident,lastResult:state.lastResult?{...state.lastResult,major:state.lastResult.major??'Industry',specialization:state.lastResult.specialization??'Hauling'}:null,showSettlement,incidentFeedback,playerLine:state.lastPlayerLine,employerLine,actionOutcome:runtime.currentProductiveState?.phase==='working'?state.active?.outcome?narrate(state.active.outcome):null:null,
  coins,progression,...status,health:await employmentHealth(db,id,status)};
 if(command&&!token!.replayed)await db.query('INSERT INTO player_character_employment_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',[id,command.requestId,token!.hash,JSON.stringify(response)]);
 return response;
}

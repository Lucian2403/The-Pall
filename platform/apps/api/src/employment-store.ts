/** Character-scoped employment state, subordinate to the existing activity slot.
 * All writes require the owner lock and enclosing transaction. No clocks or routes. */
import type pg from 'pg';
import {randomInt,randomUUID,randomBytes} from 'node:crypto';
import {EMPLOYMENT_SITES,WORKLOADS,DEMANDS,REFERENCE_JOBS,employmentGenerationContext,initialEmploymentOffers,replaceSettledEmploymentOffer,reportEmploymentOffer,
  progressionView,accumulateXp,exactXp,employmentWorkloadXp,evaluateEmploymentSettlement,EMPLOYER_DIALOGUE,EMPLOYER_DIALOGUE_GUARDS,EMPLOYER_CONTEXT_VARIANTS,MORNING_DRESSINGS_CONTEXT_DIALOGUE,PLAYER_DIALOGUE,
  type EmploymentOffers,type IncidentHistory,type IncidentSelection,type IncidentFeedback,type ExactXp,type ReferenceCircumstance,type ProgressionLevels,
  type Performance,type ImmutableContract,ACTIVE_EMPLOYMENT_FAMILIES,type Definition,type EmploymentLocation,type EmployerSite} from '@the-pall/game-core';
import {loadActiveProgression,writeProgression} from './character-progression-store.js';
import {addNotification} from './notification-store.js';
import type {PersistedWork} from './productive-work-store.js';
import {employmentContentReady as employmentReady} from './employment-registry.js';

export type ActiveEmployment={
 runId:string;selection:IncidentSelection;rawAtStart:number;triggered:boolean;
 actionXp:ExactXp;loss:number;correctionRequired:boolean;corrections?:number;outcome:string|null;correctionProfile?:'skilled'|'risky';
 /** Committed receipt; visible only after its activity boundary. Absent on legacy saves. */
 feedback?:IncidentFeedback;
};
export type EmploymentResult={runId:string;contractId:string;performance:Performance;coins:number;xp:ExactXp;rankGained:boolean;dialogue:string;major?:ImmutableContract['major'];specialization?:ImmutableContract['specialization'];workplace?:ImmutableContract['workplace'];employer?:ImmutableContract['employer']};
/** Presentation only; not a reservation or generator input. */
export type DirectConversation=EmployerSite&{contractId:string|null};
export type EmploymentState={
 directConversation?:DirectConversation|null;
 acceptanceEpisode?:string|null;
 /** Discovery is per retained contract, independent of a cancellable acceptance. */
 discoveredConditions?:readonly string[];
 offers:EmploymentOffers;history:IncidentHistory;active:ActiveEmployment|null;lastResult:EmploymentResult|null;settlementDismissed?:boolean;
 /** Ephemeral settlement presentation, not part of permanent history or Journal. */
 lastIncidentFeedback?:IncidentFeedback|null;
 dialogue:Record<string,string>;lastPlayerLine:string|null;
};
export type SavedEmployment={revision:string;state:EmploymentState};
export const issueId=()=>randomUUID();
export const drawIndex=(n:number)=>randomInt(n);
/** Rejection sampling avoids modulo bias even for exact rational incident weights. */
export function drawBelow(n:bigint):bigint{
 if(n<=0n)throw Error('invalid_employment_entropy_range');
 if(n===1n)return 0n;
 const bytes=Math.ceil(n.toString(2).length/8);
 const range=1n<<BigInt(bytes*8),limit=range-range%n;
 for(;;){const x=BigInt('0x'+randomBytes(bytes).toString('hex'));if(x<limit)return x%n;}
}
/** Employer-provided options and known task conditions are authored job-local
 * circumstances, not global inventory. No represented shift exists; the
 * generic notice is compatible with urgent terms when the deadline is shown. */
export function generationContext(progression:ProgressionLevels){
 const circumstances:ReferenceCircumstance[]=ACTIVE_EMPLOYMENT_FAMILIES.flatMap(family=>{
  const definition:Definition=REFERENCE_JOBS[family];
  const availableEquipment=definition.equipment.map(e=>e.id);
  const conditions=definition.generationCircumstances;
  if(!conditions)throw Error('employment_generation_circumstances_missing');
  return WORKLOADS.flatMap(workload=>DEMANDS.flatMap(demand=>conditions
   .filter(c=>!c.demands||c.demands.includes(demand))
   .map(({condition,knownFacts})=>({family,workload,demand,condition,availableEquipment,knownFacts}))));
 });
 return employmentGenerationContext(circumstances,{rawMajor:progression.rawMajor,rank:progression.rank},EMPLOYMENT_SITES,true);
}
export {employmentStructuralReady as employmentUniversalReady,employmentContentReady as employmentReady} from './employment-registry.js';

export async function loadEmployment(db:pg.PoolClient,id:string):Promise<SavedEmployment|null>{
 if(!await employmentReady(db))return null;
 const saved=(await db.query<SavedEmployment>('SELECT revision::text,state FROM player_character_employment WHERE character_id=$1',[id])).rows[0];
 if(!saved)return null;
 // Legacy JSON state has one retained direct offer. Adapt on read without
 // rewriting historical snapshots or receipts; the next legitimate save uses the new shape.
 const offers=saved.state.offers as EmploymentOffers&{direct?:ImmutableContract|null};
 if(!offers.directOffers){const {direct,...rest}=offers;saved.state={...saved.state,offers:{...rest,directOffers:direct?{[direct.employer]:direct}:{}}};}
 return saved;
}
export async function ensureEmployment(db:pg.PoolClient,id:string):Promise<SavedEmployment>{
 if(!await employmentReady(db))throw Error('employment_schema_missing');
 const initial:EmploymentState={offers:initialEmploymentOffers(id),history:{completedJobs:0,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null},
   active:null,lastResult:null,dialogue:{},lastPlayerLine:null};
 await db.query('INSERT INTO player_character_employment(character_id,state) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING',[id,JSON.stringify(initial)]);
 return (await loadEmployment(db,id))!;
}
export async function saveEmployment(db:pg.PoolClient,id:string,saved:SavedEmployment,state:EmploymentState):Promise<SavedEmployment>{
 const r=await db.query<{revision:string}>('UPDATE player_character_employment SET state=$2::jsonb,revision=revision+1 WHERE character_id=$1 AND revision=$3 RETURNING revision::text',[id,JSON.stringify(state),saved.revision]);
 if(r.rowCount!==1)throw Error('employment_revision_conflict');
 return {revision:r.rows[0].revision,state};
}
/** Shared discovery interaction for registered employers. Refresh at the same
 * workplace preserves the requested offer and spoken line. */
export function directConversationAt(state:EmploymentState,site:EmployerSite,location:EmploymentLocation){
 const conversation=state.directConversation;
 return Boolean(!state.offers.accepted&&conversation&&conversation.employer===site.employer&&
  conversation.workplace===site.workplace&&location.id===site.workplace&&!location.travelling);
}
/** Clear presentation on departure, never the retained offer or settlement record. */
export async function dismissEmploymentInteraction(db:pg.PoolClient,id:string,location:EmploymentLocation){
 const saved=await loadEmployment(db,id);
 if(!saved)return;
 const state=saved.state,conversation=state.directConversation;
 const close=Boolean(conversation&&(location.travelling||location.id!==conversation.workplace));
 const dismiss=Boolean(state.lastResult&&!state.settlementDismissed&&(location.travelling||location.id!==(state.lastResult.workplace??'depot')));
 if(close||dismiss)await saveEmployment(db,id,saved,{...state,
  ...(close?{directConversation:null,lastPlayerLine:null}:{}),...(dismiss?{settlementDismissed:true}:{})});
}
export function employmentDialogue(state:EmploymentState,type:keyof typeof PLAYER_DIALOGUE,direct=false):EmploymentState{
 const lines:readonly string[]=PLAYER_DIALOGUE[type];
 const filtered=lines.filter(line=>line!==state.dialogue[type]&&(!direct||!line.includes('notice')));
 const line=filtered[drawIndex(filtered.length)];
 return {...state,dialogue:{...state.dialogue,[type]:line},lastPlayerLine:line};
}
/** Shared arrival transition. No client command, work plan, cost or entropy
 * for generation is involved. The existing report transition validates phase,
 * contract identity and location; this boundary additionally verifies owner. */
export function reportEmploymentArrival(state:EmploymentState,id:string,location:EmploymentLocation):EmploymentState{
 const accepted=state.offers.accepted;
 if(!accepted||accepted.phase!=='accepted')return state;
 if(accepted.contract.identity.characterId!==id||state.offers.board.characterId!==id)
  throw Error('employment_stale_contract');
 if(location.travelling||location.id!==accepted.contract.workplace)return state;
 return employmentDialogue({...state,offers:reportEmploymentOffer(state.offers,location,accepted.contract.identity.contractId)},
  'Report for work',accepted.contract.identity.source.channel==='direct');
}
/** Caller holds the authenticated character row lock and transaction.
 * Reconciliation of the same arrival is a no-op, including reconnects. */
export async function reconcileEmploymentArrival(db:pg.PoolClient,id:string,location:EmploymentLocation){
 const saved=await loadEmployment(db,id);
 if(!saved)return null;
 const state=reportEmploymentArrival(saved.state,id,location);
 return state===saved.state?saved:saveEmployment(db,id,saved,state);
}
export function sumXp(a:ExactXp,b:ExactXp):ExactXp{
 return exactXp(BigInt(a.numerator)*BigInt(b.denominator)+BigInt(b.numerator)*BigInt(a.denominator),BigInt(a.denominator)*BigInt(b.denominator));
}
/** Called from the ONE shared activity persistence boundary (including offline
 * reconciliation and slot replacement). Settlement, progression, coins,
 * notification, journal and replacement all commit or roll back together. */
export async function reconcileEmploymentBoundary(db:pg.PoolClient,id:string,previous:PersistedWork,next:PersistedWork['state']):Promise<boolean>{
 const saved=await loadEmployment(db,id);
 const active=saved?.state.active;
 if(!saved||!active||active.runId!==previous.runId)return false;
 const accepted=saved.state.offers.accepted;
 if(!accepted||accepted.phase!=='started'||accepted.runId!==active.runId)throw Error('employment_active_run_mismatch');
 const contract=accepted.contract;
 if(previous.employment!==contract.family)throw Error('employment_active_run_mismatch');
 let state=saved.state,run=active;
 if(!run.triggered&&run.selection.kind!=='none'&&previous.plan.checkpointMs!==null&&next.progressMs>=previous.plan.checkpointMs){
   const triggerMs=previous.state.cursorMs+Math.max(0,previous.plan.checkpointMs-previous.state.progressMs);
   run={...run,triggered:true};state={...state,active:run};
   await addNotification(db,id,{id:'employment.incident:'+run.runId,kind:'employment.incident',title:contract.name+' — decision required',message:'Return to the '+contract.workplaceName+' to resolve an incident.',workplace:contract.workplace},new Date(triggerMs));
 }
 if(run.triggered&&((next.phase==='working'&&next.checkpointResolved&&!run.correctionRequired)||next.phase==='completed'||next.phase==='abandoned')){
  await db.query('UPDATE player_character_notifications SET resolved_at=COALESCE(resolved_at,$3) WHERE character_id=$1 AND event_id=$2',
    [id,'employment.incident:'+run.runId,new Date(next.terminalAtMs??next.cursorMs)]);
 }
 if(next.phase!=='completed'&&next.phase!=='abandoned'){
  if(state!==saved.state)await saveEmployment(db,id,saved,state);
  return true;
 }
 const result=evaluateEmploymentSettlement(contract,next.progressMs,previous.plan.durationMs,next.terminalAtMs!-previous.startedAtMs,run.loss,next.phase==='abandoned',run.corrections??0);
 const xp=sumXp(employmentWorkloadXp(contract,next.progressMs,previous.plan.durationMs,run.rawAtStart),run.actionXp);
 const progression=await loadActiveProgression(db,id);
 const major=contract.major,spec=contract.specialization;
 const qualifies=result.performance==='excellent'||result.performance==='satisfactory';
 const rankGained=qualifies&&progression.state.rank[spec]===0;
 const updated={...progression.state,xp:{...progression.state.xp,[major]:accumulateXp(progression.state.xp[major],xp)},
  rank:{...progression.state.rank,[spec]:rankGained?1:progression.state.rank[spec]}};
 await writeProgression(db,id,progression.revision,updated);
 if(result.coins)await db.query('UPDATE player_characters SET coins=coins+$2 WHERE id=$1',[id,result.coins]);
 const count=state.history.completedJobs+(['excellent','satisfactory','poor'].includes(result.performance)?1:0);
 let history:IncidentHistory={...state.history,completedJobs:count};
 if(run.triggered&&run.selection.kind==='ordinary')history={...history,lastOrdinary:{...history.lastOrdinary,[run.selection.id]:count}};
 if(run.triggered&&run.selection.kind==='dark')history={...history,lastDark:count,lastStrangeMarkings:count};
 const offers=replaceSettledEmploymentOffer(state.offers,contract.identity.contractId,run.runId,generationContext(progressionView(updated,progression.revision)),drawIndex,issueId);
 const lines=EMPLOYER_DIALOGUE[contract.employer];
 let key=({excellent:'Excellent',satisfactory:'Satisfactory',poor:'Poor',failed:'Failed',abandoned:'Abandoned'} as const)[result.performance];
 const elapsedMs=next.terminalAtMs!-previous.startedAtMs;
 const guard=EMPLOYER_DIALOGUE_GUARDS[contract.employer];
 if(key==='Excellent'&&guard?.excellentWithinBaseDuration&&elapsedMs>contract.baseDurationSeconds*1000)key='Satisfactory';
 const late=contract.objectives.deadlineSeconds!==null&&elapsedMs>contract.objectives.deadlineSeconds*1000;
 let dialogue:string=late&&run.loss===0&&next.phase==='completed'?EMPLOYER_CONTEXT_VARIANTS.late[contract.employer]:lines[key];
 // Presentation-only guards: no changes to settlement classification, wages or XP.
 if(contract.family==='coal-unloading'&&next.phase!=='abandoned'){
  const unfinished=next.progressMs<previous.plan.durationMs;
  if(unfinished){
   dialogue=run.loss>0
    ?"Some of that coal's been lost. You haven't finished unloading. I can't pay you the full amount."
    : "You haven't finished unloading. I can't pay you the full amount.";
   if(late)dialogue+=" You're late, too.";
  }else if(late&&run.loss>0){
   dialogue="Some of that coal's been lost, and you're late. I can't pay you the full amount.";
  }else if(late&&run.loss===0&&key==='Failed'){
   dialogue="You're late. I can't pay you the full amount.";
  }
 }
 if(contract.family==='checking-delivery-records'&&next.phase!=='abandoned'){
  const unfinished=next.progressMs<previous.plan.durationMs;
  if(unfinished){
   dialogue="You haven't checked all the papers. I can't pay you the full amount.";
   if(run.loss>0)dialogue+=" There are mistakes in the entries you've checked.";
   if(late)dialogue+=" You were meant to have these back sooner.";
  }else if(late&&run.loss>0){
   dialogue="There are mistakes in these entries, and you were meant to have them back sooner. It'll have to be less than we agreed.";
  }else if(late&&run.loss===0){
   dialogue="You were meant to have these back sooner. I'm paying you less.";
  }
 }
 if(contract.family==='strip-condemned-pump'&&next.phase!=='abandoned'){
  const unfinished=next.progressMs<previous.plan.durationMs;
  if(unfinished&&run.loss===0){
   dialogue="You haven't finished stripping it. I can't pay you the full amount.";
  }else if(late&&run.loss===0&&next.phase==='completed'){
   dialogue=EMPLOYER_CONTEXT_VARIANTS.late[contract.employer];
  }else if(late&&run.loss>0&&next.phase==='completed'){
   dialogue=lines.Poor+" "+EMPLOYER_CONTEXT_VARIANTS.late[contract.employer];
  }
 }
 if(contract.family==='steam-pump-maintenance'&&next.phase!=='abandoned'){
  const unfinished=next.progressMs<previous.plan.durationMs;
  if(unfinished){
   dialogue="You haven't finished the repair. I can't pay you the full amount.";
   if(late)dialogue+=" You've taken too long on it, too.";
  }else if(late&&run.loss===0){
   dialogue=EMPLOYER_CONTEXT_VARIANTS.late[contract.employer];
  }
 }
  if(contract.employer==='claudia-cyka'){
   // These are presentation guards only. Settlement results, XP and wages remain unchanged.
   if(key==='Excellent'&&(run.corrections??0)>0)dialogue=MORNING_DRESSINGS_CONTEXT_DIALOGUE.correctedExcellent;
   if(key==='Failed'&&next.progressMs>=previous.plan.durationMs)dialogue=MORNING_DRESSINGS_CONTEXT_DIALOGUE.completedFailed;
   if(late&&run.loss===0&&next.phase==='completed'&&key!=='Failed')dialogue=EMPLOYER_CONTEXT_VARIANTS.late[contract.employer];
  }
 const lastResult:EmploymentResult={runId:run.runId,contractId:contract.identity.contractId,performance:result.performance,coins:result.coins,xp,rankGained,dialogue,major,specialization:spec,workplace:contract.workplace,employer:contract.employer};
 // Append-only settlement identity; a second payment cannot commit for the
 // same run or contract even with a different network request ID.
 await db.query(`INSERT INTO player_character_employment_history
   (character_id,contract_id,run_id,acceptance_episode,contract,result,qualification,settled_at)
   VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8)`,
  [id,contract.identity.contractId,run.runId,state.acceptanceEpisode??contract.identity.contractId,
   JSON.stringify(contract),JSON.stringify(lastResult),JSON.stringify({eligible:qualifies,rankBefore:progression.state.rank[spec],rankAfter:updated.rank[spec]}),new Date(next.terminalAtMs!)]);
 if(next.phase==='completed')state=employmentDialogue(state,'Completion');
 await saveEmployment(db,id,saved,{...state,offers,history,active:null,lastResult,lastIncidentFeedback:run.feedback??null,settlementDismissed:false,directConversation:null,acceptanceEpisode:null,discoveredConditions:state.discoveredConditions?.filter(id=>id!==contract.identity.contractId)});
 await addNotification(db,id,{id:'employment.settlement:'+run.runId,kind:'employment.settlement',title:contract.name+' — '+result.performance,workplace:contract.workplace,message:`Wages: ${result.coins} coins.`},new Date(next.terminalAtMs!));
 return true;
}

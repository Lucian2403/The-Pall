/** J1.3 condition-aware adapter for the existing activity slot.
 * The route owns the transaction and character lock, and flushes once before
 * publishing a snapshot or committing the command receipt. */
import type pg from 'pg';
import {activityRunning,requiresActivityConfirmation,requiresActivityNotification,
  CONDITION_UNITS_PER_POINT as U,commitWorkPlan,validateWorkPlan,nextWorkBoundary,permittedWorkActions,PHYSICAL_ACTIONS,REFERENCE_JOBS,restHealthGain,healthRestMs,type ActiveEmploymentFamily,type WorkActivityRun,type WorkPlan,type WorkState,type WorkAction,type RestActivityRun,type ActivitySnapshot,type ActivityOffer} from '@the-pall/game-core';
import {activityDefinition,advanceHomeActivityRevision} from './activity-definitions.js';
import {addNotification} from './notification-store.js';
import {loadPersistedWork,insertPersistedWork,savePersistedWork,type PersistedWork} from './productive-work-store.js';
import {requireWorkAccounting,requireContinuousEffect,registerWorkEffect,validateCheckpointEffect} from './productive-work-receipts.js';
import {ConditionSession} from './character-condition-service.js';
import {reconcileEmploymentBoundary} from './employment-store.js';
import {CharacterConditionMissing} from './character-condition-store.js';
import {readHealth,woundCounts} from './character-health.js';

type RestPolicy='legacy'|'gradual_rest';
type Policy=RestPolicy|'productive_work';
const workTerminal=(s:WorkState)=>s.phase==='completed'||s.phase==='abandoned';
type Row={run_id:string;activity_key:string;started_at:Date;ends_at:Date|null;completed_at:Date|null;stopped_at:Date|null;accounting_policy:Policy};
const columns='run_id,activity_key,started_at,ends_at,completed_at,stopped_at,accounting_policy';
const at=(ms:number)=>new Date(ms);
const iso=(ms:number)=>at(ms).toISOString();
function homeRevision(value:string|number){
  const revision=Number(value);
  if(!Number.isSafeInteger(revision)||revision<0)throw Error('invalid_home_revision');
  return revision;
}
export class RestConflict extends Error{}
export type RestConfirmation=Readonly<{offeredDurationMs:number;confirmed:boolean}>;

/** Old 0029-only installations continue their one existing condition owner
 * until explicit controlled activation. After activation a missing/unready
 * completed-character row is a setup error, never a Home fallback. */
export async function runtimeConditionActive(db:pg.PoolClient,id:string):Promise<boolean>{
  const exists=await db.query("SELECT to_regclass('player_character_condition') AS name");
  if(!exists.rows[0]?.name)return false;
  const row=(await db.query<{active:boolean}>(`SELECT COALESCE((to_jsonb(k)->>'runtime_active')::boolean,FALSE) AS active
    FROM player_character_condition k WHERE character_id=$1`,[id])).rows[0];
  if(row?.active)return true;
  const required=(await db.query<{required:boolean}>(`SELECT EXISTS (
    SELECT 1 FROM player_characters c WHERE c.id=$1 AND c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema()
       AND table_name='player_character_condition' AND column_name='runtime_active' AND column_default='true')
  ) AS required`,[id])).rows[0]?.required;
  if(required)throw new CharacterConditionMissing();
  return false;
}

function toRun(row:Row):RestActivityRun{
  if(row.accounting_policy==='productive_work'||!row.ends_at)throw Error('invalid_rest_slot');
  const definition=activityDefinition(row.activity_key);
  return {id:row.run_id,key:row.activity_key,label:definition.label,location:definition.location,
    blockedActions:definition.blockedActions,startedAt:row.started_at.toISOString(),endsAt:row.ends_at.toISOString(),
    completedAt:row.completed_at?.toISOString()??null,stoppedAt:row.stopped_at?.toISOString()??null,accountingPolicy:row.accounting_policy};
}

export class ConditionActivityRuntime {
  private run:RestActivityRun|null=null;
  private revision=0;
  private flushed=false;
  private savedWork:PersistedWork|null=null;
  private workState:WorkState|null=null;
  /** Saved Health for Rest: it regenerates here, one point per minute, unless a wound bleeds. */
  private health={current:0,maximum:0,bleeding:false};
  private constructor(private db:pg.PoolClient,private id:string,private condition:ConditionSession,private internalWork:boolean){}
  static async open(db:pg.PoolClient,id:string,now:Date,internalWork=false){
    const runtime=new ConditionActivityRuntime(db,id,await ConditionSession.open(db,id,now),internalWork);
    const row=(await db.query<Row>(`SELECT ${columns} FROM player_character_activity WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
    if(row&&row.accounting_policy!=='legacy'&&row.accounting_policy!=='gradual_rest'){
      // Active work is now reconciled by every shared read/mutation guard.
      // Only the internal command boundary may start or change work.
      if(row.accounting_policy!=='productive_work')throw Error('productive_work_runtime_inactive');
      await requireWorkAccounting(db);
      const work=await loadPersistedWork(db,id);
      if(!work)throw Error('work_slot_missing_detail');
      await requireContinuousEffect(db,id,work.runId);
      await validateCheckpointEffect(db,id,work.runId,work.checkpointId,work.state.checkpointResolved);
      runtime.savedWork=work;
      runtime.workState=work.state;
    }else runtime.run=row?toRun(row):null;
    const home=(await db.query<{revision:string}>('SELECT revision FROM player_character_tutorial_home WHERE character_id=$1 FOR UPDATE',[id])).rows[0];
    if(!home)throw Error('activity_home_not_ready');
    runtime.revision=homeRevision(home.revision);
    await runtime.loadHealth();
    if(runtime.savedWork){
      const work=runtime.savedWork;
      if(workTerminal(work.state)){
        if(runtime.condition.cursorMs<work.state.cursorMs)throw Error('work_condition_cursor_mismatch');
        runtime.condition.reconcileToNow('passive');
      }else runtime.workState=runtime.condition.advanceProductiveWork(work.plan,work.state);
    }else await runtime.reconcile();
    return runtime;
  }
  private get workRun():WorkActivityRun|null{
    const saved=this.savedWork,state=this.workState;
    if(!saved||!state)return null;
    let boundary=nextWorkBoundary(saved.plan,state);
    // Until the inspection checkpoint, use the same public wake-up boundary
    // for every employment run. A client cannot infer the selected outcome
    // from plan.checkpointMs, checkpointId, checkpointResolved or deadline.
    const checkpoint=saved.plan.durationMs>10000?10000:Math.floor(saved.plan.durationMs/2);
    const hidden=saved.employment&&state.progressMs<checkpoint;
    if(hidden&&state.phase==='working')boundary=state.cursorMs+checkpoint-state.progressMs;
    const publicPlan=hidden?{...saved.plan,checkpointMs:null}:saved.plan;
    const publicState=hidden?{...state,checkpointResolved:true}:saved.employment&&state.phase==='resolving_incident'&&state.resolution?
      {...state,resolution:{endsAtMs:state.resolution.endsAtMs,context:state.resolution.context}}:state;
    const forecast=state.phase==='working'?state.cursorMs+saved.plan.durationMs-state.progressMs:
      state.phase==='resolving_incident'?state.resolution!.endsAtMs:null;
    const changed=saved.state.phase!==state.phase||saved.state.checkpointResolved!==state.checkpointResolved||
      JSON.stringify(saved.state.resolution)!==JSON.stringify(state.resolution);
    return {id:saved.runId,key:saved.employment?'work.'+saved.employment:'work.fixture',label:saved.employment?REFERENCE_JOBS[saved.employment].name:'Synthetic work',accountingPolicy:'productive_work',
      blockedActions:PHYSICAL_ACTIONS,startedAt:iso(saved.startedAtMs),endsAt:forecast===null?null:iso(forecast),
      completedAt:state.phase==='completed'?iso(state.terminalAtMs!):null,
      abandonedAt:state.phase==='abandoned'?iso(state.terminalAtMs!):null,
      work:{plan:publicPlan,state:publicState,revision:(BigInt(saved.revision)+(changed?1n:0n)).toString(),
        checkpointId:hidden?null:saved.checkpointId,nextBoundaryAt:boundary===null?null:iso(boundary),
        permittedActions:permittedWorkActions(state.phase)}};
  }
  get snapshot():ActivitySnapshot{
    return {activity:this.workRun??this.run,serverNow:iso(this.condition.nowMs),activityRevision:this.revision,restOffer:this.offer};
  }
  private async loadHealth(){
    const health=await readHealth(this.db,this.id);
    this.health={current:health.current,maximum:health.maximum,bleeding:(await woundCounts(this.db,this.id)).bleeding>0};
  }
  /** Rest lasts until Stamina, Composure and Fatigue are restored and Health is full (no Health while bleeding). */
  private get restMs(){
    return Math.max(this.condition.restDurationMs,healthRestMs(this.health.current,this.health.maximum,this.health.bleeding));
  }
  get offer():ActivityOffer|null{
    if(activityRunning(this.run)||this.workState&&!workTerminal(this.workState))return null;
    const durationMs=this.restMs;
    return {key:'home.rest',label:activityDefinition('home.rest').label,durationMs,
      durationSeconds:Math.ceil(durationMs/1000),confirmationRequired:requiresActivityConfirmation(durationMs/1000),
      health:{...this.health}};
  }

  private async reconcile(){
    const run=this.run;
    if(!run||!activityRunning(run)){
      this.condition.reconcileToNow('passive');
      return;
    }
    if(run.key!=='home.rest')throw Error('unknown_condition_activity');
    const start=Date.parse(run.startedAt),end=Date.parse(run.endsAt),now=this.condition.nowMs;
    if(start>now||end<this.condition.cursorMs)throw Error('invalid_activity_condition_chronology');
    if(this.condition.cursorMs<start)this.condition.reconcile([{untilMs:start,context:'passive'}]);
    const legacy=run.accountingPolicy==='legacy';
    const restedFrom=this.condition.cursorMs;
    this.condition.reconcile([{untilMs:Math.min(now,end),context:legacy?'legacyRest':'bedRest'}]);
    if(!legacy)await this.regenerateHealth(start,restedFrom,Math.min(now,end));
    if(now>=end){
      if(legacy)this.condition.restoreLegacyAtBoundary();
      else if(this.condition.restDurationMs!==0)throw Error('invalid_rest_deadline');
      this.condition.markBoundary();
      await this.complete(end);
      this.condition.reconcileToNow('passive');
    }
  }
  /** Health returns only while resting at Home and never while a wound bleeds. */
  private async regenerateHealth(startMs:number,fromMs:number,untilMs:number){
    const gain=restHealthGain({startMs,fromMs,untilMs,...this.health,maximum:this.health.maximum});
    if(gain<=0)return;
    const next=Math.min(this.health.maximum,this.health.current+gain);
    await this.db.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',[this.id,next]);
    this.health={...this.health,current:next};
    // Persist the reconciliation instant even if no other value changed, so the next reconciliation counts only
    // the minutes after this one. Health and the cursor are written in the same transaction.
    this.condition.markBoundary();
  }
  private async complete(end:number){
    const run=this.run!;
    // Preserve the exact persisted PostgreSQL deadline, including legacy
    // sub-millisecond precision that the JavaScript Date projection drops.
    const changed=await this.db.query('UPDATE player_character_activity SET completed_at=ends_at WHERE character_id=$1 AND run_id=$2 AND completed_at IS NULL AND stopped_at IS NULL',
      [this.id,run.id]);
    if(changed.rowCount!==1)throw Error('activity_transition_conflict');
    this.revision=await advanceHomeActivityRevision(this.db,this.id);
    const duration=(Date.parse(run.endsAt)-Date.parse(run.startedAt))/1000;
    if(requiresActivityNotification(duration)){
      await addNotification(this.db,this.id,{id:'activity.completed:'+run.id,kind:'activity.completed',...activityDefinition(run.key).completionNotice},at(end));
    }
    this.run={...run,completedAt:iso(end)};
  }
  /** Validate against the reconciled state. A newer shorter offer is safe,
   * but never silently start a longer commitment or bypass confirmation. */
  validateStart(confirmation:RestConfirmation|undefined){
    if(activityRunning(this.run)||this.workState&&!workTerminal(this.workState))throw new RestConflict('activity_in_progress');
    const ms=this.restMs;
    if(ms===0)return false;
    if(!confirmation||confirmation.offeredDurationMs<ms||
      (requiresActivityConfirmation(ms/1000)&&!confirmation.confirmed))
      throw new RestConflict('rest_confirmation_required');
    return true;
  }
  async start(requestId:string,confirmation:RestConfirmation|undefined,instant:boolean){
    if(!this.validateStart(confirmation))return;
    await activityDefinition('home.rest').prepare(this.db,this.id);
    if(this.savedWork){
      const saved=this.savedWork,state=this.workState!;
      if(!workTerminal(state))throw new RestConflict('activity_in_progress');
      // If natural completion was just reconciled, its notification and
      // condition gains are committed with the replacement in this transaction.
      if(!workTerminal(saved.state))await this.notifyWorkCompletion(saved,state);
      const removed=await this.db.query(`DELETE FROM player_character_activity WHERE character_id=$1 AND run_id=$2
        AND accounting_policy='productive_work'`,[this.id,saved.runId]);
      if(removed.rowCount!==1)throw Error('work_revision_conflict');
      this.savedWork=null;this.workState=null;
    }
    const now=this.condition.nowMs,duration=this.restMs;
    if(!instant&&requiresActivityNotification(duration/1000))
      await this.db.query('SELECT 1 FROM player_character_notifications LIMIT 0');
    const end=now+(instant?1:duration);
    const row=(await this.db.query<Row>(`INSERT INTO player_character_activity
      (character_id,run_id,activity_key,started_at,ends_at,completed_at,stopped_at,accounting_policy)
      VALUES($1,$2,'home.rest',$3,$4,NULL,NULL,'gradual_rest')
      ON CONFLICT(character_id) DO UPDATE SET run_id=EXCLUDED.run_id,activity_key=EXCLUDED.activity_key,
        started_at=EXCLUDED.started_at,ends_at=EXCLUDED.ends_at,completed_at=NULL,stopped_at=NULL,accounting_policy='gradual_rest'
      WHERE player_character_activity.completed_at IS NOT NULL OR player_character_activity.stopped_at IS NOT NULL
      RETURNING ${columns}`,[this.id,requestId,at(now),at(end)])).rows[0];
    if(!row)throw new RestConflict('activity_in_progress');
    this.run=toRun(row);
    this.condition.markBoundary();
    this.revision=await advanceHomeActivityRevision(this.db,this.id);
    if(instant){
      this.condition.finishDebugRest();
      // Preserve the existing one-millisecond positive interval convention;
      // the condition cursor remains at the actual locked database sample.
      await this.complete(end);
    }
  }
  async stop(runId:string,expectedRevision:number):Promise<'stopped'|'completed'>{
    const run=this.run;
    if(!run||run.id!==runId||run.accountingPolicy!=='gradual_rest'||run.key!=='home.rest')
      throw new RestConflict('stale_rest_run');
    if(run.completedAt)return 'completed'; // deadline won the race
    if(!activityRunning(run)||this.revision!==expectedRevision)
      throw new RestConflict('stale_rest_run');
    const stoppedAt=this.condition.nowMs;
    const changed=await this.db.query(`UPDATE player_character_activity SET stopped_at=$3
      WHERE character_id=$1 AND run_id=$2 AND completed_at IS NULL AND stopped_at IS NULL`,[this.id,run.id,at(stoppedAt)]);
    if(changed.rowCount!==1)throw new RestConflict('stale_rest_run');
    this.condition.markBoundary();
    this.revision=await advanceHomeActivityRevision(this.db,this.id);
    this.run={...run,stoppedAt:iso(stoppedAt)};
    return 'stopped';
  }
  /** Debug fixtures must never invalidate a committed rest deadline. */
  debugDrainReserve(reserve:'stamina'|'composure'){
    if(activityRunning(this.run)||this.workState&&!workTerminal(this.workState))throw new RestConflict('activity_in_progress');
    this.condition.debugDrainReserve(reserve);
  }
  /** Internal accounting boundary only; no public route starts work in J2.3.
   * Receipt lookup and owner lock belong to the command service. */
  get persistedProductiveWork(){return this.savedWork;}
  get currentProductiveState(){return this.workState;}
  private async saveProductiveState(){
    const saved=this.savedWork,next=this.workState;
    if(!saved||!next)throw Error('work_not_found');
    if(workTerminal(saved.state))return saved;
    const updated=await savePersistedWork(this.db,this.id,saved,next);
    await this.notifyWorkCompletion(saved,next);
    this.savedWork=updated;
    return updated;
  }
  private async notifyWorkCompletion(saved:PersistedWork,next:WorkState){
    if(saved.employment){
      if(!await reconcileEmploymentBoundary(this.db,this.id,saved,next))throw Error('employment_active_run_missing');
      return;
    }
    if(next.phase==='completed'&&requiresActivityNotification(saved.plan.durationMs/1000)){
      await addNotification(this.db,this.id,{id:'activity.completed:'+saved.runId,kind:'activity.completed',
        title:'Synthetic work complete',message:'The developer workload has finished.'},at(next.terminalAtMs!));
    }
  }
  get employmentCondition(){return this.condition.condition;}
  get employmentNowMs(){return this.condition.nowMs;}
  quoteProductiveWork(base:WorkPlan){
    if(!this.internalWork)throw Error('productive_work_runtime_inactive');
    if(activityRunning(this.run)||this.workState&&!workTerminal(this.workState))return null;
    return commitWorkPlan(base,this.condition.condition);
  }
  async startProductiveWork(runId:string,base:WorkPlan,checkpointId:string|null,offeredDurationMs:number,confirmed:boolean,employment:ActiveEmploymentFamily|false=false){
    if(!this.internalWork)throw Error('productive_work_runtime_inactive');
    if(this.flushed)throw Error('activity_runtime_flushed');
    if(activityRunning(this.run)||this.workState&&!workTerminal(this.workState))throw Error('activity_in_progress');
    const plan=employment?base:commitWorkPlan(base,this.condition.condition);
    validateWorkPlan(plan);
    if(!Number.isSafeInteger(offeredDurationMs)||offeredDurationMs<plan.durationMs||
      (requiresActivityConfirmation(plan.durationMs/1000)&&!confirmed))throw Error('work_confirmation_required');
    await registerWorkEffect(this.db,this.id,runId,runId,'continuous');
    this.condition.markWorkTransition();
    this.flushed=true;
    const condition=await this.condition.flush();
    if(this.savedWork&&!workTerminal(this.savedWork.state))await this.saveProductiveState();
    const work=await insertPersistedWork(this.db,this.id,runId,plan,checkpointId,this.condition.nowMs,employment);
    return {work,condition};
  }
  async resolveProductiveWork(runId:string,revision:string,checkpointId:string,action:Extract<WorkAction,{kind:'resolve'}>){
    if(!this.internalWork)throw Error('productive_work_runtime_inactive');
    if(this.flushed)throw Error('activity_runtime_flushed');
    const saved=this.savedWork,state=this.workState;
    if(!saved||!state||saved.runId!==runId||saved.revision!==revision||
      saved.checkpointId!==checkpointId||saved.state.phase!=='awaiting_decision'||state.phase!=='awaiting_decision'||state.checkpointResolved)
      throw Error('stale_work_checkpoint');
    await registerWorkEffect(this.db,this.id,runId,checkpointId,'immediate');
    this.workState=this.condition.transitionProductiveWork(saved.plan,state,action);
    return this.flushProductiveWork();
  }
  async resolveEmploymentCorrection(runId:string,revision:string,effectId:string,action:Extract<WorkAction,{kind:'resolve'}>){
    if(!this.internalWork||this.flushed)throw Error('productive_work_runtime_inactive');
    const saved=this.savedWork,state=this.workState;
    if(!saved?.employment||!state||saved.runId!==runId||saved.revision!==revision||
       saved.state.phase!=='awaiting_decision'||!saved.state.correctionPending||!state.correctionPending||action.after)
      throw Error('stale_work_checkpoint');
    await registerWorkEffect(this.db,this.id,runId,effectId,'immediate');
    this.workState=this.condition.transitionProductiveWork(saved.plan,state,action);
    return this.flushProductiveWork();
  }
  async controlProductiveWork(runId:string,revision:string,action:Exclude<WorkAction,{kind:'resolve'}>){
    if(!this.internalWork)throw Error('productive_work_runtime_inactive');
    if(this.flushed)throw Error('activity_runtime_flushed');
    const saved=this.savedWork,state=this.workState;
    if(!saved||!state||saved.runId!==runId)throw Error('stale_work_run');
    // Natural completion wins even if a shared read committed it first.
    // A terminal result is read-only with respect to work and expenditure.
    if(action.kind==='abandon'&&action.confirmed===true&&state.phase==='completed'&&
      (saved.revision===revision||saved.state.phase==='completed'&&BigInt(revision)+1n===BigInt(saved.revision)))
      return this.flushProductiveWork();
    if(saved.employment&&action.kind==='abandon'&&state.phase==='resolving_incident')throw Error('employment_action_in_progress');
    if(saved.revision!==revision||workTerminal(saved.state))throw Error('stale_work_run');
    // Explicit confirmed abandonment is valid from any nonterminal phase.
    // A break/resume cannot bypass a newly reached mandatory checkpoint.
    if(action.kind!=='abandon'&&(saved.state.phase!==state.phase||saved.state.checkpointResolved!==state.checkpointResolved))
      throw Error('stale_work_run');
    this.workState=this.condition.transitionProductiveWork(saved.plan,state,action);
    return this.flushProductiveWork();
  }
  async flushProductiveWork(){
    if(!this.internalWork)throw Error('productive_work_runtime_inactive');
    if(this.flushed)throw Error('activity_runtime_flushed');
    if(!this.savedWork)throw Error('work_not_found');
    this.flushed=true;
    const condition=await this.condition.flush();
    const work=await this.saveProductiveState();
    return {work,condition};
  }
  async flush():Promise<ActivitySnapshot>{
    if(this.flushed)throw Error('activity_runtime_flushed');
    this.flushed=true;
    const record=await this.condition.flush();
    if(this.savedWork&&!workTerminal(this.savedWork.state))await this.saveProductiveState();
    this.revision=homeRevision((await this.db.query<{revision:string}>('SELECT revision FROM player_character_tutorial_home WHERE character_id=$1',[this.id])).rows[0].revision);
    const s=record.condition;
    const running=activityRunning(this.run);
    const work=this.workRun;
    const context=work?.work.state.phase==='working'?'productiveWork':
      work?.work.state.phase==='resolving_incident'?work.work.state.resolution!.context:
      running?(this.run!.accountingPolicy==='legacy'?'legacyRest':'bedRest'):'passive';
    return {...this.snapshot,conditionSample:{
      values:{stamina:s.stamina/U,composure:s.composure/U,fatigue:(s.fatigue+s.fatigueRemainder/4)/U,stress:(s.stress+s.stressRemainder/4)/U},
      revision:record.revision,reconciledAt:iso(record.cursorMs),sampledAt:iso(this.condition.nowMs),
      context,
      deadline:work?work.work.nextBoundaryAt:running?this.run!.endsAt:null
    }};
  }
}

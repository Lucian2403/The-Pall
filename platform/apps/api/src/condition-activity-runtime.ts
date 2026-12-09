/** J1.3 condition-aware adapter for the existing activity slot.
 * The route owns the transaction and character lock, and flushes once before
 * publishing a snapshot or committing the command receipt. */
import type pg from 'pg';
import {activityRunning,requiresActivityConfirmation,requiresActivityNotification,
  CONDITION_UNITS_PER_POINT as U,type ActivityRun,type ActivitySnapshot,type ActivityOffer} from '@the-pall/game-core';
import {activityDefinition,advanceHomeActivityRevision} from './activity-definitions.js';
import {addNotification} from './notification-store.js';
import {ConditionSession} from './character-condition-service.js';
import {CharacterConditionMissing} from './character-condition-store.js';

type Policy='legacy'|'gradual_rest';
type Row={run_id:string;activity_key:string;started_at:Date;ends_at:Date;completed_at:Date|null;stopped_at:Date|null;accounting_policy:Policy};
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

function toRun(row:Row):ActivityRun{
  const definition=activityDefinition(row.activity_key);
  return {id:row.run_id,key:row.activity_key,label:definition.label,location:definition.location,
    blockedActions:definition.blockedActions,startedAt:row.started_at.toISOString(),endsAt:row.ends_at.toISOString(),
    completedAt:row.completed_at?.toISOString()??null,stoppedAt:row.stopped_at?.toISOString()??null,accountingPolicy:row.accounting_policy};
}

export class ConditionActivityRuntime {
  private run:ActivityRun|null=null;
  private revision=0;
  private flushed=false;
  private constructor(private db:pg.PoolClient,private id:string,private condition:ConditionSession){}
  static async open(db:pg.PoolClient,id:string,now:Date){
    const runtime=new ConditionActivityRuntime(db,id,await ConditionSession.open(db,id,now));
    const row=(await db.query<Row>(`SELECT ${columns} FROM player_character_activity WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
    // J2.2 installs storage only. Until J2.3 owns chronological accounting,
    // even a terminal work row must never be interpreted as passive or rest.
    if(row&&row.accounting_policy!=='legacy'&&row.accounting_policy!=='gradual_rest')
      throw Error('productive_work_runtime_inactive');
    runtime.run=row?toRun(row):null;
    const home=(await db.query<{revision:string}>('SELECT revision FROM player_character_tutorial_home WHERE character_id=$1 FOR UPDATE',[id])).rows[0];
    if(!home)throw Error('activity_home_not_ready');
    runtime.revision=homeRevision(home.revision);
    await runtime.reconcile();
    return runtime;
  }
  get snapshot():ActivitySnapshot{return {activity:this.run,serverNow:iso(this.condition.nowMs),activityRevision:this.revision,restOffer:this.offer};}
  get offer():ActivityOffer|null{
    if(activityRunning(this.run))return null;
    const durationMs=this.condition.restDurationMs;
    return {key:'home.rest',label:activityDefinition('home.rest').label,durationMs,
      durationSeconds:Math.ceil(durationMs/1000),confirmationRequired:requiresActivityConfirmation(durationMs/1000)};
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
    this.condition.reconcile([{untilMs:Math.min(now,end),context:legacy?'legacyRest':'bedRest'}]);
    if(now>=end){
      if(legacy)this.condition.restoreLegacyAtBoundary();
      else if(this.condition.restDurationMs!==0)throw Error('invalid_rest_deadline');
      this.condition.markBoundary();
      await this.complete(end);
      this.condition.reconcileToNow('passive');
    }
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
    if(activityRunning(this.run))throw new RestConflict('activity_in_progress');
    const ms=this.condition.restDurationMs;
    if(ms===0)return false;
    if(!confirmation||confirmation.offeredDurationMs<ms||
      (requiresActivityConfirmation(ms/1000)&&!confirmation.confirmed))
      throw new RestConflict('rest_confirmation_required');
    return true;
  }
  async start(requestId:string,confirmation:RestConfirmation|undefined,instant:boolean){
    if(!this.validateStart(confirmation))return;
    await activityDefinition('home.rest').prepare(this.db,this.id);
    const now=this.condition.nowMs,duration=this.condition.restDurationMs;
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
    if(activityRunning(this.run))throw new RestConflict('activity_in_progress');
    this.condition.debugDrainReserve(reserve);
  }
  async flush():Promise<ActivitySnapshot>{
    if(this.flushed)throw Error('activity_runtime_flushed');
    this.flushed=true;
    const record=await this.condition.flush();
    this.revision=homeRevision((await this.db.query<{revision:string}>('SELECT revision FROM player_character_tutorial_home WHERE character_id=$1',[this.id])).rows[0].revision);
    const s=record.condition;
    const running=activityRunning(this.run);
    return {...this.snapshot,conditionSample:{
      values:{stamina:s.stamina/U,composure:s.composure/U,fatigue:(s.fatigue+s.fatigueRemainder/4)/U,stress:(s.stress+s.stressRemainder/4)/U},
      revision:record.revision,reconciledAt:iso(record.cursorMs),sampledAt:iso(this.condition.nowMs),
      context:running?(this.run!.accountingPolicy==='legacy'?'legacyRest':'bedRest'):'passive',
      deadline:running?this.run!.endsAt:null
    }};
  }
}

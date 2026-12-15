/** J2.2 storage primitives only; deliberately not called by gameplay routes.
 * Caller owns the authenticated character row lock and transaction, locks the
 * condition row first, and supplies a committed server-authored work plan.
 * J2.3 must write condition and work together before any fixture activation. */
import type pg from 'pg';
import {activeEmploymentFamily,startWorkState,type ActiveEmploymentFamily,validateWorkState,nextWorkBoundary,type WorkPlan,
  type WorkState,type WorkContext,type ResolutionContext,type ProductiveWorkPhase} from '@the-pall/game-core';

type Row={
  run_id:string;activity_key:string;started_at:Date;ends_at:Date|null;completed_at:Date|null;work_abandoned_at:Date|null;
  plan_version:number;duration_ms:string;stamina_cost_units:string;composure_cost_units:string;
  work_context:WorkContext;checkpoint_ms:string|null;checkpoint_id:string|null;phase:ProductiveWorkPhase;
  progress_ms:string;cursor_ms:string;checkpoint_resolved:boolean;resolution_end_ms:string|null;
  resolution_context:ResolutionContext|null;resolution_after:'correction'|null;work_revision:string;
};
export type PersistedWork=Readonly<{
  runId:string;startedAtMs:number;plan:WorkPlan;checkpointId:string|null;employment?:ActiveEmploymentFamily;
  state:WorkState;revision:string;
}>;
function integer(value:string|number){
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<0||BigInt(n)!==BigInt(value))throw Error('invalid_persisted_work_integer');
  return n;
}
function date(ms:number){
  if(!Number.isSafeInteger(ms)||ms<0||!Number.isFinite(new Date(ms).getTime()))throw Error('invalid_work_time');
  return new Date(ms);
}
function terminal(s:WorkState){return s.phase==='completed'||s.phase==='abandoned';}
function forecast(plan:WorkPlan,s:WorkState):Date|null{
  if(s.phase==='working')return date(s.cursorMs+plan.durationMs-s.progressMs);
  if(s.phase==='resolving_incident')return date(s.resolution!.endsAtMs);
  return null;
}
function validateChronology(plan:WorkPlan,s:WorkState,startedAtMs:number){
  validateWorkState(plan,s);
  date(startedAtMs);date(s.cursorMs);
  if(s.cursorMs<startedAtMs||s.progressMs>s.cursorMs-startedAtMs||
    (s.terminalAtMs!==null&&(s.terminalAtMs<startedAtMs||s.progressMs>s.terminalAtMs-startedAtMs)))
    throw Error('invalid_work_chronology');
  forecast(plan,s);
  const next=nextWorkBoundary(plan,s);
  if(next!==null)date(next);
}
export async function workPersistenceReady(db:pg.PoolClient){
  const row=(await db.query<{ready:boolean}>(`SELECT
    to_regclass('player_character_work_detail') IS NOT NULL AND EXISTS(
    SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_activity')
      AND attname='work_abandoned_at' AND NOT attisdropped) AS ready`)).rows[0];
  return row.ready;
}
async function requireSchema(db:pg.PoolClient){
  if(!await workPersistenceReady(db))throw Error('work_persistence_schema_missing');
}
function decode(row:Row):PersistedWork{
  if(row.plan_version!==1||!/^\d+$/.test(row.work_revision))throw Error('invalid_persisted_work_version');
  const plan:WorkPlan={durationMs:integer(row.duration_ms),
    costs:{stamina:integer(row.stamina_cost_units),composure:integer(row.composure_cost_units)},
    context:row.work_context,checkpointMs:row.checkpoint_ms===null?null:integer(row.checkpoint_ms)};
  const state:WorkState={phase:row.phase,progressMs:integer(row.progress_ms),cursorMs:integer(row.cursor_ms),
    checkpointResolved:row.checkpoint_resolved,
    resolution:row.resolution_end_ms===null?null:{endsAtMs:integer(row.resolution_end_ms),context:row.resolution_context!,...(row.resolution_after?{after:row.resolution_after}:{})},
    terminalAtMs:(row.completed_at??row.work_abandoned_at)?.getTime()??null,
    ...(row.phase==='awaiting_decision'&&row.resolution_after==='correction'?{correctionPending:true as const}:{})};
  const startedAtMs=row.started_at.getTime();
  validateChronology(plan,state,startedAtMs);
  if((plan.checkpointMs===null)!==(row.checkpoint_id===null)||
    (state.phase==='completed')!==(row.completed_at!==null)||
    (state.phase==='abandoned')!==(row.work_abandoned_at!==null)||
    (forecast(plan,state)?.getTime()??null)!==(row.ends_at?.getTime()??null))
    throw Error('invalid_persisted_work_slot');
  const family=row.activity_key.slice(5);
  if(row.activity_key!=='work.fixture'&&!activeEmploymentFamily(family))throw Error('invalid_persisted_work_key');
  return {runId:row.run_id,startedAtMs,plan,checkpointId:row.checkpoint_id,state,revision:row.work_revision,...(activeEmploymentFamily(family)?{employment:family}:{})};
}
/** Read only the current slot. Missing detail is corruption, never passive rest. */
export async function loadPersistedWork(db:pg.PoolClient,id:string):Promise<PersistedWork|null>{
  await requireSchema(db);
  const slot=(await db.query<{accounting_policy:string}>(`SELECT accounting_policy
    FROM player_character_activity WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
  if(!slot||slot.accounting_policy!=='productive_work')return null;
  const row=(await db.query<Row>(`SELECT a.run_id,a.activity_key,a.started_at,a.ends_at,a.completed_at,a.work_abandoned_at,
    d.plan_version,d.duration_ms,d.stamina_cost_units,d.composure_cost_units,d.work_context,d.checkpoint_ms,
    d.checkpoint_id,d.phase,d.progress_ms,d.cursor_ms,d.checkpoint_resolved,d.resolution_end_ms,d.resolution_context,
    to_jsonb(d)->>'resolution_after' AS resolution_after,d.work_revision::text AS work_revision
    FROM player_character_activity a JOIN player_character_work_detail d
      ON d.character_id=a.character_id AND d.run_id=a.run_id AND d.accounting_policy=a.accounting_policy
    WHERE a.character_id=$1 FOR UPDATE OF d`,[id])).rows[0];
  if(!row)throw Error('work_slot_missing_detail');
  return decode(row);
}
/** Storage-only creation for isolated tests. No route or public fixture start.
 * Initial cursor must already be reconciled in the shared condition row. */
export async function insertPersistedWork(db:pg.PoolClient,id:string,runId:string,plan:WorkPlan,checkpointId:string|null,nowMs:number,employment:ActiveEmploymentFamily|false=false){
  await requireSchema(db);
  const state=startWorkState(plan,nowMs);
  validateChronology(plan,state,nowMs);
  if((plan.checkpointMs===null)!==(checkpointId===null))throw Error('invalid_work_checkpoint_identity');
  const condition=(await db.query<{runtime_active:boolean;reconciled_at:Date}>(`SELECT runtime_active,reconciled_at
    FROM player_character_condition WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
  if(!condition?.runtime_active||condition.reconciled_at.getTime()!==nowMs)throw Error('work_condition_not_reconciled');
  const slot=(await db.query<{run_id:string;completed_at:Date|null;stopped_at:Date|null;work_abandoned_at:Date|null}>(`SELECT run_id,completed_at,stopped_at,work_abandoned_at
    FROM player_character_activity WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
  if(slot&&(!slot.completed_at&&!slot.stopped_at&&!slot.work_abandoned_at||slot.run_id===runId))throw Error('activity_slot_unavailable');
  // Remove only the old terminal run's detail, then reuse its existing slot.
  if(slot)await db.query('DELETE FROM player_character_work_detail WHERE character_id=$1 AND run_id=$2',[id,slot.run_id]);
  const changed=await db.query(`INSERT INTO player_character_activity
    (character_id,run_id,activity_key,started_at,ends_at,accounting_policy,completed_at,stopped_at,work_abandoned_at)
    VALUES($1,$2,$5,$3,$4,'productive_work',NULL,NULL,NULL)
    ON CONFLICT(character_id) DO UPDATE SET run_id=EXCLUDED.run_id,activity_key=EXCLUDED.activity_key,
      started_at=EXCLUDED.started_at,ends_at=EXCLUDED.ends_at,accounting_policy=EXCLUDED.accounting_policy,
      completed_at=NULL,stopped_at=NULL,work_abandoned_at=NULL
    WHERE player_character_activity.completed_at IS NOT NULL OR player_character_activity.stopped_at IS NOT NULL
      OR player_character_activity.work_abandoned_at IS NOT NULL`,[id,runId,date(nowMs),forecast(plan,state),employment?'work.'+employment:'work.fixture']);
  if(changed.rowCount!==1)throw Error('activity_slot_unavailable');
  await db.query(`INSERT INTO player_character_work_detail
    (character_id,run_id,plan_version,duration_ms,stamina_cost_units,composure_cost_units,work_context,
     checkpoint_ms,checkpoint_id,phase,progress_ms,cursor_ms,checkpoint_resolved)
    VALUES($1,$2,1,$3,$4,$5,$6,$7,$8,$9,0,$10,$11)`,
    [id,runId,plan.durationMs,plan.costs.stamina,plan.costs.composure,plan.context,plan.checkpointMs,
      checkpointId,state.phase,nowMs,state.checkpointResolved]);
  return (await loadPersistedWork(db,id))!;
}
/** Persist the output of a pure J2.1 transition in the SAME transaction as
 * condition reconciliation. This is not an expenditure or command API.
 * Revision counts state transitions; cursor guards progress-only updates. */
export async function savePersistedWork(db:pg.PoolClient,id:string,current:PersistedWork,next:WorkState){
  validateChronology(current.plan,next,current.startedAtMs);
  const old=current.state;
  if(terminal(old)||next.cursorMs<old.cursorMs||next.progressMs<old.progressMs||
    next.progressMs-old.progressMs>next.cursorMs-old.cursorMs||
    (old.checkpointResolved&&!next.checkpointResolved))throw Error('invalid_work_transition');
  const condition=(await db.query<{runtime_active:boolean;reconciled_at:Date}>(`SELECT runtime_active,reconciled_at
    FROM player_character_condition WHERE character_id=$1 FOR UPDATE`,[id])).rows[0];
  if(!condition?.runtime_active||condition.reconciled_at.getTime()!==next.cursorMs)throw Error('work_condition_not_reconciled');
  const persisted=await loadPersistedWork(db,id);
  if(!persisted||persisted.runId!==current.runId||persisted.revision!==current.revision||
    persisted.state.cursorMs!==old.cursorMs||JSON.stringify(persisted)!==JSON.stringify(current))
    throw Error('work_revision_conflict');
  if(JSON.stringify(old)===JSON.stringify(next))return current;
  const boundary=old.phase!==next.phase||old.checkpointResolved!==next.checkpointResolved||
    JSON.stringify(old.resolution)!==JSON.stringify(next.resolution);
  const hasCorrection=Boolean(old.resolution?.after||next.resolution?.after||old.correctionPending||next.correctionPending);
  const correction=next.correctionPending?'correction':next.resolution?.after??null;
  const changed=await db.query(`UPDATE player_character_work_detail SET phase=$3,progress_ms=$4,cursor_ms=$5,
    checkpoint_resolved=$6,resolution_end_ms=$7,resolution_context=$8,work_revision=work_revision+$9${hasCorrection?',resolution_after=$12':''}
    WHERE character_id=$1 AND run_id=$2 AND work_revision=$10 AND cursor_ms=$11`,
    [id,current.runId,next.phase,next.progressMs,next.cursorMs,next.checkpointResolved,
      next.resolution?.endsAtMs??null,next.resolution?.context??null,boundary?1:0,current.revision,old.cursorMs,...(hasCorrection?[correction]:[])]);
  if(changed.rowCount!==1)throw Error('work_revision_conflict');
  const slot=await db.query(`UPDATE player_character_activity SET ends_at=$3,completed_at=$4,work_abandoned_at=$5
    WHERE character_id=$1 AND run_id=$2 AND accounting_policy='productive_work'
      AND completed_at IS NULL AND work_abandoned_at IS NULL`,
    [id,current.runId,forecast(current.plan,next),next.phase==='completed'?date(next.terminalAtMs!):null,
      next.phase==='abandoned'?date(next.terminalAtMs!):null]);
  if(slot.rowCount!==1)throw Error('work_revision_conflict');
  return (await loadPersistedWork(db,id))!;
}

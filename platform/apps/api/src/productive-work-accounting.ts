/** Internal J2.3 command boundary. Only the local developer adapter may expose these commands.
 * Caller owns an open transaction and MUST roll back on any thrown error.
 * Account authorization precedes receipt lookup; one owner lock and one DB
 * clock sample cover all state, condition, effect and receipt writes. */
import type pg from 'pg';
import {createHash,randomUUID} from 'node:crypto';
import {CONDITION_UNITS_PER_POINT as U,type WorkPlan,type WorkCosts,type WorkAction} from '@the-pall/game-core';
import {ConditionActivityRuntime,runtimeConditionActive} from './condition-activity-runtime.js';
import {serverTime} from './activity-engine.js';
import {requireWorkAccounting,readWorkReceipt,writeWorkReceipt} from './productive-work-receipts.js';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type Fixture='physical'|'mental'|'combined';
export type WorkCommand=
  | {kind:'start';requestId:string;fixture:Fixture;offeredDurationMs:number;confirmed:boolean}
  | {kind:'resolve';requestId:string;runId:string;expectedRevision:string;checkpointId:string}
  | {kind:'break'|'resume';requestId:string;runId:string;expectedRevision:string}
  | {kind:'abandon';requestId:string;runId:string;expectedRevision:string;confirmed:boolean};
type WorkOutcome=Awaited<ReturnType<ConditionActivityRuntime['flushProductiveWork']>>;

/** Test-only plans. Physical uses approved baseline small workload;
 * mental/combined and incident costs are synthetic, not job balance. */
function fixturePlan(fixture:Fixture):WorkPlan{
  return {durationMs:180000,context:fixture,checkpointMs:60000,
    costs:{stamina:fixture==='mental'?0:15*U,composure:fixture==='physical'?0:15*U}};
}
function fixtureResolution(plan:WorkPlan):Extract<WorkAction,{kind:'resolve'}>{
  const costs:WorkCosts={stamina:plan.context==='mental'?0:2*U,composure:plan.context==='physical'?0:2*U};
  return {kind:'resolve',durationMs:10000,context:plan.context,costs};
}
function validate(command:WorkCommand){
  if(!command||typeof command!=='object'||typeof command.requestId!=='string'||!UUID.test(command.requestId))throw Error('invalid_work_command');
  const keys=Object.keys(command).sort().join(',');
  if(command.kind==='start'){
    if(keys!=='confirmed,fixture,kind,offeredDurationMs,requestId'||!['physical','mental','combined'].includes(command.fixture)||
      typeof command.confirmed!=='boolean'||!Number.isSafeInteger(command.offeredDurationMs)||command.offeredDurationMs<0)
      throw Error('invalid_work_command');
    return {kind:command.kind,fixture:command.fixture,offeredDurationMs:command.offeredDurationMs,confirmed:command.confirmed};
  }
  if(command.kind==='resolve'){
    if(keys!=='checkpointId,expectedRevision,kind,requestId,runId'||typeof command.runId!=='string'||!UUID.test(command.runId)||
      typeof command.checkpointId!=='string'||!UUID.test(command.checkpointId)||
      typeof command.expectedRevision!=='string'||!/^(0|[1-9][0-9]*)$/.test(command.expectedRevision))
      throw Error('invalid_work_command');
    return {kind:command.kind,runId:command.runId,expectedRevision:command.expectedRevision,checkpointId:command.checkpointId};
  }
  if(command.kind==='break'||command.kind==='resume'||command.kind==='abandon'){
    const expected=command.kind==='abandon'?'confirmed,expectedRevision,kind,requestId,runId':'expectedRevision,kind,requestId,runId';
    if(keys!==expected||typeof command.runId!=='string'||!UUID.test(command.runId)||
      typeof command.expectedRevision!=='string'||!/^(0|[1-9][0-9]*)$/.test(command.expectedRevision)||
      (command.kind==='abandon'&&command.confirmed!==true))throw Error('invalid_work_command');
    return {kind:command.kind,runId:command.runId,expectedRevision:command.expectedRevision,
      ...(command.kind==='abandon'?{confirmed:command.confirmed}:{})};
  }
  throw Error('invalid_work_command');
}
async function lockOwner(db:pg.PoolClient,id:string,account:string){
  const row=await db.query(`SELECT c.id FROM player_characters c
    JOIN player_character_tutorial_home h ON h.character_id=c.id
    WHERE c.id=$1 AND c.account_id=$2 AND c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
      AND h.state->>'phase'='COMPLETE' AND h.state->>'homeId'='starter-rented-room'
      AND h.state->>'origin'=c.origin AND c.origin IN ('Millhand','Bellrunner','Stitcher')
    FOR UPDATE OF c`,[id,account]);
  if(!row.rowCount)throw Error('work_character_not_owned_or_ready');
  if(!await runtimeConditionActive(db,id))throw Error('condition_runtime_not_activated');
  await requireWorkAccounting(db);
}
export async function executeWorkCommand(db:pg.PoolClient,id:string,account:string,command:WorkCommand,testNow?:Date):Promise<WorkOutcome>{
  const normalized=validate(command);
  await lockOwner(db,id,account);
  const hash=createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
  const replay=await readWorkReceipt<WorkOutcome>(db,id,command.requestId,hash);
  if(replay)return replay; // never reconcile, advance or reapply a historical response
  const now=testNow??await serverTime(db);
  const runtime=await ConditionActivityRuntime.open(db,id,now,true);
  if(runtime.persistedProductiveWork?.employment&&runtime.currentProductiveState?.phase!=='completed'&&runtime.currentProductiveState?.phase!=='abandoned')throw Error('employment_run_not_fixture');
  if(command.kind!=='start'&&runtime.persistedProductiveWork?.employment)throw Error('employment_run_not_fixture');
  let outcome:WorkOutcome;
  if(command.kind==='start'){
    // Do not start over an active journey. Do not settle or change the travel
    // engine here; a normal city read must reconcile arrival first.
    const travel=await db.query('SELECT 1 FROM player_character_city_travel WHERE character_id=$1 AND destination_id IS NOT NULL',[id]);
    if(travel.rowCount)throw Error('activity_in_progress');
    outcome=await runtime.startProductiveWork(command.requestId,fixturePlan(command.fixture),
      randomUUID(),command.offeredDurationMs,command.confirmed);
  }else if(command.kind==='resolve'){
    const work=runtime.persistedProductiveWork;
    if(!work)throw Error('work_not_found');
    outcome=await runtime.resolveProductiveWork(command.runId,command.expectedRevision,command.checkpointId,fixtureResolution(work.plan));
  }else{
    const action=command.kind==='abandon'?{kind:'abandon' as const,confirmed:command.confirmed}:{kind:command.kind};
    outcome=await runtime.controlProductiveWork(command.runId,command.expectedRevision,action);
  }
  await writeWorkReceipt(db,id,command.requestId,hash,outcome);
  return outcome;
}
export async function reconcileWorkAccounting(db:pg.PoolClient,id:string,account:string,testNow?:Date):Promise<WorkOutcome>{
  await lockOwner(db,id,account);
  const runtime=await ConditionActivityRuntime.open(db,id,testNow??await serverTime(db),true);
  if(runtime.persistedProductiveWork?.employment)throw Error('employment_run_not_fixture');
  return runtime.flushProductiveWork();
}

/** Quotes are server-owned previews, not permission to start. Same owner lock
 * and database sample as shared activity reads; never spend for a preview. */
export async function quoteWorkFixtures(db:pg.PoolClient,id:string,account:string){
  await lockOwner(db,id,account);
  const runtime=await ConditionActivityRuntime.open(db,id,await serverTime(db),true);
  const travel=await db.query('SELECT 1 FROM player_character_city_travel WHERE character_id=$1 AND destination_id IS NOT NULL',[id]);
  const offers=travel.rowCount?[]:(['physical','mental','combined'] as const).flatMap(fixture=>{
    const plan=runtime.quoteProductiveWork(fixturePlan(fixture));
    return plan?[{fixture,durationMs:plan.durationMs,costs:plan.costs,checkpointMs:plan.checkpointMs}]:[];
  });
  await runtime.flush();
  return {offers};
}

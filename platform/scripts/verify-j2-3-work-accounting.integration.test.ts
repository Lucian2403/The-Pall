/** J2.3 real PostgreSQL accounting tests. Internal commands only.
 * All data lives in a disposable schema in the existing CI test database. */
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import pg from 'pg';
import {CONDITION_UNITS_PER_POINT as U,MAX_CONDITION_UNITS as MAX,advanceWork,transitionWork,activityRunning,activityBlocks,activityDeadline,activityProgress,activityCanFinish,PHYSICAL_ACTIONS,type Condition} from '@the-pall/game-core';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {migrateWorkPersistence,migrateWorkAccounting} from '../apps/api/src/productive-work-migration.ts';
import {executeWorkCommand,reconcileWorkAccounting} from '../apps/api/src/productive-work-accounting.ts';
import {requireWorkAccounting,registerWorkEffect,clearWorkAccounting} from '../apps/api/src/productive-work-receipts.ts';
import {ConditionActivityRuntime} from '../apps/api/src/condition-activity-runtime.ts';
import {settleActivity} from '../apps/api/src/activity-engine.ts';

const connectionString=process.env.STAGE6_TEST_DATABASE_URL;
if(!connectionString||new URL(connectionString).pathname!=='/pall_stage6_test')throw Error('Use only pall_stage6_test');
const pool=new pg.Pool({connectionString,max:4});
const schema='j23_'+randomUUID().replaceAll('-','');
const root=resolve(import.meta.dirname,'../db/migrations');
const sql=(name:string)=>readFileSync(resolve(root,name),'utf8');
const base=Date.parse('2026-01-01T00:00:00Z');
const owner='j23-owner',stranger='j23-stranger';
const date=(offset:number)=>new Date(base+offset);
type Command=Parameters<typeof executeWorkCommand>[3];
type Outcome=Awaited<ReturnType<typeof executeWorkCommand>>;
function initial(stamina=10,composure=80,fatigue=0,stress=0):Condition{
 return {stamina:stamina*U,composure:composure*U,fatigue:fatigue*U,stress:stress*U,fatigueRemainder:0,stressRemainder:0};
}
async function tx<T>(fn:(db:pg.PoolClient)=>Promise<T>):Promise<T>{
 const db=await pool.connect();
 try{await db.query('BEGIN');await db.query('SET LOCAL search_path TO '+schema);const value=await fn(db);await db.query('COMMIT');return value;}
 catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function lock(db:pg.PoolClient,id:string){
 assert.equal((await db.query('SELECT id FROM player_characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,owner])).rowCount,1);
}
async function fixture(c=initial()){
 const id=randomUUID();
 await tx(async db=>{
  await db.query(`INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status)
    VALUES($1,$2,'Accounting fixture',$3,'Male','Millhand','{}','[]','Home',8,'COMPLETED')`,[id,owner,id]);
  await lock(db,id);
  await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',[id,
    JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',revision:3,
      condition:{stamina:c.stamina/U,composure:c.composure/U,fatigue:c.fatigue/U,stress:c.stress/U}})]);
  await db.query('SELECT pall_initialize_character_condition($1,$2)',[id,date(0)]);
 });
 return id;
}
const start=(fixture:'physical'|'mental'|'combined'='physical'):Command=>({kind:'start',requestId:randomUUID(),fixture,offeredDurationMs:300000,confirmed:true});
const resolution=(r:Outcome):Command=>({kind:'resolve',requestId:randomUUID(),runId:r.work.runId,expectedRevision:r.work.revision,checkpointId:r.work.checkpointId!});
const run=(id:string,command:Command,ms=0,account=owner)=>tx(db=>executeWorkCommand(db,id,account,command,date(ms)));
const read=(id:string,ms:number)=>tx(db=>reconcileWorkAccounting(db,id,owner,date(ms)));
async function rows(id:string){
 return tx(async db=>{
  const result:Record<string,unknown>={};
  for(const table of ['player_character_condition','player_character_activity','player_character_work_detail',
    'player_character_productive_work_receipts','player_character_work_effects','player_character_notifications','player_character_tutorial_home']){
   result[table]=(await db.query('SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),\'[]\'::jsonb) AS data FROM '+table+' t WHERE character_id=$1',[id])).rows[0].data;
  }
  return result;
 });
}
before(async()=>{
 await pool.query('CREATE SCHEMA '+schema);
 await tx(async db=>{
  await db.query('CREATE TABLE "user"(id TEXT PRIMARY KEY)');
  await db.query('INSERT INTO "user"(id) VALUES($1),($2)',[owner,stranger]);
  for(const name of ['0002_characters.sql','0010_tutorial_home.sql','0025_city_travel.sql','0027_activity_engine.sql','0028_character_notifications.sql','0029_character_condition.sql'])
   await db.query(sql(name));
  await db.query(sql('0030_character_condition_runtime.sql'));
  await migrateConditionRuntime(db,sql('0029_character_condition.sql'),sql('0030_character_condition_runtime.sql'));
 });
});
after(async()=>{try{await pool.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');}finally{await pool.end();}});

test('J2.3 migration is dormant, ordered, atomic and repeatable',async()=>{
 const migration=sql('0032_productive_work_accounting.sql');
 await assert.rejects(tx(db=>migrateWorkAccounting(db,migration)),/work_persistence_schema_missing/);
 await tx(db=>migrateWorkPersistence(db,sql('0031_productive_work_persistence.sql')));
 const id=await fixture();
 await assert.rejects(tx(db=>requireWorkAccounting(db)),/work_accounting_schema_missing/);
 await assert.rejects(run(id,start()),/work_accounting_schema_missing/);
 await assert.rejects(tx(async db=>{await migrateWorkAccounting(db,migration);throw Error('migration_rollback');}),/migration_rollback/);
 await assert.rejects(tx(db=>requireWorkAccounting(db)),/work_accounting_schema_missing/);
 assert.deepEqual(await tx(db=>migrateWorkAccounting(db,migration)),{installed:true,workActivated:false});
 const before=await rows(id);
 assert.deepEqual(await tx(db=>migrateWorkAccounting(db,migration)),{installed:false,workActivated:false});
 assert.deepEqual(await rows(id),before);
});

test('J2.3 owner lock, confirmation, strict commands and shared rest/travel exclusion',async()=>{
 const id=await fixture(),command=start();
 await assert.rejects(run(id,command,0,stranger),/work_character_not_owned_or_ready/);
 await assert.rejects(run(id,{...command,confirmed:false} as Command),/work_confirmation_required/);
 await assert.rejects(run(id,{...command,offeredDurationMs:1} as Command),/work_confirmation_required/);
 await assert.rejects(run(id,{...command,costs:{stamina:0}} as Command),/invalid_work_command/);
 await tx(async db=>{
  await lock(db,id);
  await db.query(`INSERT INTO player_character_city_travel(character_id,current_location_id,destination_id,started_at,arrives_at)
    VALUES($1,'starter-rented-room','test-destination',$2,$3)`,[id,date(0),date(30000)]);
 });
 await assert.rejects(run(id,command),/activity_in_progress/);
 await tx(async db=>{
  await lock(db,id);
  await db.query('DELETE FROM player_character_city_travel WHERE character_id=$1',[id]);
  await db.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at)
    VALUES($1,$2,'home.rest',$3,$4)`,[id,randomUUID(),date(0),date(30000)]);
 });
 const before=await rows(id);
 await assert.rejects(run(id,command),/activity_in_progress/);
 assert.deepEqual(await rows(id),before);
});

test('J2.3 actual transaction: duplicate start/resolve, rollback, mode conflict, offline settlement and terminal rest reuse',async()=>{
 const id=await fixture(),command=start();
 const begins=await Promise.all(Array.from({length:4},()=>run(id,command)));
 for(const r of begins)assert.deepEqual(r,begins[0]);
 const begun=begins[0];
 assert.equal(begun.work.state.phase,'working');assert.equal(begun.condition.condition.stamina,10*U);
 const before=await rows(id);
 await assert.rejects(run(id,{...command,fixture:'mental'} as Command),/idempotency_key_reuse/);
 await assert.rejects(run(id,start(),1000),/activity_in_progress/);
 assert.deepEqual(await rows(id),before);
 // Same effect identity cannot change accounting mechanism.
 await assert.rejects(tx(async db=>{await lock(db,id);await registerWorkEffect(db,id,begun.work.runId,begun.work.runId,'immediate');}),/work_effect_mode_conflict/);
 await assert.rejects(tx(async db=>{await lock(db,id);await registerWorkEffect(db,id,begun.work.runId,begun.work.runId,'continuous');}),/work_effect_already_committed/);
 const atPrompt=await read(id,60000);
 assert.equal(atPrompt.work.state.phase,'awaiting_decision');
 assert.equal(atPrompt.work.state.progressMs,60000);
 assert.equal(atPrompt.condition.condition.stamina,5*U);
 assert.equal(atPrompt.condition.condition.fatigue,2*U);
 const pending=await rows(id),resolveCommand=resolution(atPrompt);
 await assert.rejects(run(id,{...resolveCommand,expectedRevision:'0'} as Command,60000),/stale_work_checkpoint/);
 await assert.rejects(run(id,{...resolveCommand,checkpointId:randomUUID()} as Command,60000),/stale_work_checkpoint/);
 await assert.rejects(run(id,resolveCommand,60000,stranger),/work_character_not_owned_or_ready/);
 await assert.rejects(tx(async db=>{
   await executeWorkCommand(db,id,owner,resolveCommand,date(60000));throw Error('simulated_receipt_commit_failure');
 }),/simulated_receipt_commit_failure/);
 assert.deepEqual(await rows(id),pending);
 const committed=await Promise.all([run(id,resolveCommand,60000),run(id,resolveCommand,60000)]);
 assert.deepEqual(committed[0],committed[1]);
 const resolving=committed[0];
 assert.equal(resolving.work.state.phase,'resolving_incident');
 assert.equal(resolving.condition.condition.stamina,3*U);
 assert.equal(resolving.condition.condition.fatigue,2.5*U);
 const resolvedRows=await rows(id);
 await assert.rejects(run(id,{...resolveCommand,requestId:randomUUID()} as Command,60000),/stale_work_checkpoint/);
 assert.deepEqual(await rows(id),resolvedRows);
 const mid=await read(id,65000);
 assert.equal(mid.work.state.progressMs,60000);
 assert.equal(mid.condition.condition.stamina,3*U);
 assert.equal(mid.condition.condition.fatigue,2.5*U,'Immediate resolution is not also continuous harm');
 const complete=await read(id,250000);
 const expected=advanceWork(resolving.work.plan,resolving.work.state,resolving.condition.condition,base+250000);
 assert.deepEqual(complete.condition.condition,expected.condition);
 assert.deepEqual(complete.work.state,expected.state);
 assert.equal(complete.work.state.terminalAtMs,base+190000);
 assert.equal(complete.condition.cursorMs,base+250000);
 const finalRows=await rows(id);
 assert.equal((finalRows.player_character_productive_work_receipts as unknown[]).length,2);
 assert.equal((finalRows.player_character_work_effects as unknown[]).length,2);
 assert.equal((finalRows.player_character_notifications as unknown[]).length,1);
 // Replay after completion is historical, does not mutate progress or condition.
 assert.deepEqual(await run(id,command,300000),begun);
 assert.deepEqual(await run(id,resolveCommand,300000),resolving);
 assert.deepEqual(await rows(id),finalRows);
 // Terminal slot can safely return to the existing Rest adapter.
 const rest=await tx(async db=>{
  await lock(db,id);
  const runtime=await ConditionActivityRuntime.open(db,id,date(250000));
  await runtime.start(randomUUID(),{offeredDurationMs:900000,confirmed:true},false);
  return runtime.flush();
 });
 assert.equal(rest.activity?.key,'home.rest');
 const replaced=await rows(id);
 assert.equal((replaced.player_character_work_detail as unknown[]).length,0);
 assert.equal((replaced.player_character_productive_work_receipts as unknown[]).length,2);
 assert.deepEqual(await run(id,resolveCommand,300000),resolving);
 assert.deepEqual(await rows(id),replaced);
});

test('J2.3 mental/combined offline parity, checkpoint waiting recovery and no retroactive debit',async()=>{
 for(const context of ['mental','combined'] as const){
  const a=await fixture(initial(10,10)),b=await fixture(initial(10,10));
  const aa=await run(a,start(context)),bb=await run(b,start(context));
  const one=await read(a,120000);
  await read(b,10000);await read(b,60000);
  const split=await read(b,120000);
  assert.deepEqual(one.condition.condition,split.condition.condition);
  assert.equal(one.work.state.progressMs,60000);
  assert.equal(one.work.state.phase,'awaiting_decision');
  const expected=advanceWork(aa.work.plan,aa.work.state,aa.condition.condition,base+120000);
  assert.deepEqual(one.condition.condition,expected.condition);
  const rr=await run(a,resolution(one),120000),ss=await run(b,resolution(split),120000);
  const oracle=transitionWork(one.work.plan,one.work.state,one.condition.condition,base+120000,
    {kind:'resolve',durationMs:10000,context,costs:{stamina:context==='mental'?0:2*U,composure:2*U}});
  assert.deepEqual(rr.condition.condition,oracle.condition);
  assert.deepEqual(rr.condition.condition,ss.condition.condition);
  const end=await read(a,300000);await read(b,130000);await read(b,150000);
  const endSplit=await read(b,300000);
  assert.deepEqual(end.condition.condition,endSplit.condition.condition);
  assert.deepEqual(end.work.state,endSplit.work.state);
  assert.equal(end.work.state.terminalAtMs,base+250000);
  assert.equal(bb.work.plan.durationMs,aa.work.plan.durationMs);
 }
});

test('J2.3 saturated work advances condition cursor and detects missing effect/cursor corruption',async()=>{
 const id=await fixture(initial(0,100,100,0));
 const begun=await run(id,start());
 assert.equal(begun.work.plan.durationMs,252000);
 const advanced=await read(id,1000);
 assert.equal(advanced.work.state.progressMs,1000);
 assert.equal(advanced.condition.cursorMs,base+1000);
 assert.deepEqual(advanced.condition.condition,begun.condition.condition);
 assert.ok(BigInt(advanced.condition.revision)>BigInt(begun.condition.revision));
 await tx(async db=>{await lock(db,id);await db.query('UPDATE player_character_condition SET reconciled_at=$2 WHERE character_id=$1',[id,date(1001)]);});
 await assert.rejects(read(id,2000),/work_condition_cursor_mismatch/);
 await tx(async db=>{await lock(db,id);await db.query('UPDATE player_character_condition SET reconciled_at=$2 WHERE character_id=$1',[id,date(1000)]);await db.query('DELETE FROM player_character_work_effects WHERE character_id=$1',[id]);});
 await assert.rejects(read(id,2000),/work_continuous_effect_missing/);
});

test('J2.4 shared dispatch reconciles active work; rewind cleanup and deletion remove receipts',async()=>{
 const id=await fixture(),begun=await run(id,start());
 const status=await tx(async db=>{await lock(db,id);return settleActivity(db,id,date(5000));});
 assert.equal(status.activity?.accountingPolicy,'productive_work');
 assert.equal(status.activity?.accountingPolicy==='productive_work'&&status.activity.work.state.progressMs,5000);
 assert.equal(status.conditionSample?.context,'productiveWork');
 assert.equal(status.restOffer,null);
 assert.ok(PHYSICAL_ACTIONS.every(action=>activityBlocks(status.activity,action)));
 await assert.rejects(tx(async db=>{await lock(db,id);const rt=await ConditionActivityRuntime.open(db,id,date(5000));rt.debugDrainReserve('stamina');}),/activity_in_progress/);
 await tx(async db=>{
  await lock(db,id);await clearWorkAccounting(db,id);
  await db.query('DELETE FROM player_character_activity WHERE character_id=$1',[id]);
 });
 const cleared=await rows(id);
 assert.equal((cleared.player_character_productive_work_receipts as unknown[]).length,0);
 assert.equal((cleared.player_character_work_effects as unknown[]).length,0);
 assert.equal((cleared.player_character_work_detail as unknown[]).length,0);
 await run(id,start(),5000);
 await tx(async db=>{
  await lock(db,id);
  await db.query('DELETE FROM player_character_tutorial_home WHERE character_id=$1',[id]);
  await db.query('DELETE FROM player_characters WHERE id=$1',[id]);
 });
 const deleted=await rows(id);
 assert.equal((deleted.player_character_productive_work_receipts as unknown[]).length,0);
 assert.equal((deleted.player_character_work_effects as unknown[]).length,0);
 assert.equal((deleted.player_character_work_detail as unknown[]).length,0);
 assert.equal(begun.work.state.progressMs,0);
});


// J2.4 lifecycle uses the same transaction and receipt boundary, not a second
// state machine. Exercise all phases through real PostgreSQL and shared status.
const control=(r:Outcome,kind:'break'|'resume'|'abandon'):Command=>({
 kind,requestId:randomUUID(),runId:r.work.runId,expectedRevision:r.work.revision,
 ...(kind==='abandon'?{confirmed:true}:{})
} as Command);
const shared=(id:string,ms:number)=>tx(async db=>{await lock(db,id);return settleActivity(db,id,date(ms));});
function workStatus(status:Awaited<ReturnType<typeof shared>>){
 assert.equal(status.activity?.accountingPolicy,'productive_work');
 if(status.activity?.accountingPolicy!=='productive_work')throw Error('missing work');
 return status.activity;
}
function assertBlocked(status:Awaited<ReturnType<typeof shared>>){
 assert.equal(activityRunning(status.activity),true);
 assert.equal(status.restOffer,null);
 for(const action of PHYSICAL_ACTIONS)assert.equal(activityBlocks(status.activity,action),true,action);
}
test('J2.4 work/break/resume checkpoint chronology, paused restrictions, bounded forecasts and offline parity',async()=>{
 const a=await fixture(initial(60,80)),b=await fixture(initial(60,80));
 const aa=await run(a,start()),bb=await run(b,start());
 const first=workStatus(await shared(a,0));
 assert.equal(activityDeadline(first),date(60000).toISOString());
 assert.equal(first.endsAt,date(180000).toISOString());
 assert.equal(activityProgress(first,base+999999),100*60000/180000);
 assert.equal(activityCanFinish(first,date(999999)),false);
 const pause=control(aa,'break'),pauseB=control(bb,'break');
 const pa=await Promise.all([run(a,pause,30000),run(a,pause,30000)]);
 assert.deepEqual(pa[0],pa[1]);
 await run(b,pauseB,30000);
 assert.equal(pa[0].work.state.progressMs,30000);
 assert.equal(pa[0].condition.condition.stamina,57.5*U);
 const paused=await shared(a,330000);
 const view=workStatus(paused);assert.equal(view.work.state.phase,'break');
 assert.equal(view.work.state.progressMs,30000);
 assert.equal(view.endsAt,null);assert.equal(activityDeadline(view),null);
 assert.equal(paused.conditionSample?.context,'passive');assertBlocked(paused);
 assert.equal(activityProgress(view,base+999999),100*30000/180000);
 assert.equal(paused.conditionSample?.values.stamina,(57.5*U+300000*70)/U);
 await assert.rejects(run(a,{...pause,requestId:randomUUID()} as Command,330000),/stale_work_run/);
 await assert.rejects(tx(async db=>{await lock(db,a);const rt=await ConditionActivityRuntime.open(db,a,date(330000));await rt.start(randomUUID(),{offeredDurationMs:900000,confirmed:true},false);}),/activity_in_progress/);
 await assert.rejects(tx(async db=>{await lock(db,a);const rt=await ConditionActivityRuntime.open(db,a,date(330000));await rt.stop(aa.work.runId,0);}),/stale_rest_run/);
 await read(b,60000);await read(b,120000);const pb=await read(b,330000);
 const resumed=await run(a,control(pa[0],'resume'),330000);
 await run(b,control(pb,'resume'),330000);
 assert.equal(resumed.work.state.phase,'working');
 assert.equal(resumed.work.state.progressMs,30000);
 assert.equal(activityDeadline(workStatus(await shared(a,330000))),date(360000).toISOString());
 // A stale break at the mandatory boundary cannot skip the decision.
 await assert.rejects(run(a,control(resumed,'break'),360000),/stale_work_run/);
 const atPrompt=await shared(a,420000),pending=workStatus(atPrompt);
 assert.equal(pending.work.state.phase,'awaiting_decision');
 assert.equal(pending.work.state.progressMs,60000);
 assert.equal(activityDeadline(pending),null);assertBlocked(atPrompt);
 const ba=await read(a,420000);await read(b,360000);const bp=await read(b,420000);
 assert.deepEqual(ba.condition.condition,bp.condition.condition);
 await assert.rejects(run(a,control(ba,'resume'),420000),/invalid_work_transition/);
 const rr=await run(a,resolution(ba),420000);await run(b,resolution(bp),420000);
 const resolving=await shared(a,425000);assertBlocked(resolving);
 assert.equal(workStatus(resolving).work.state.phase,'resolving_incident');
 assert.equal(activityDeadline(resolving.activity),date(430000).toISOString());
 await assert.rejects(run(a,control(rr,'break'),425000),/invalid_work_transition/);
 await read(b,430000);await read(b,470000);
 const end=await shared(a,610000),other=await read(b,610000);
 assert.equal(workStatus(end).work.state.phase,'completed');
 assert.equal(end.activity?.completedAt,date(550000).toISOString());
 assert.equal(activityRunning(end.activity),false);
 assert.ok(PHYSICAL_ACTIONS.every(action=>!activityBlocks(end.activity,action)));
 assert.deepEqual(workStatus(end).work.state,other.work.state);
 assert.equal(end.conditionSample?.values.stamina,other.condition.condition.stamina/U);
 assert.equal(end.conditionSample?.values.composure,other.condition.condition.composure/U);
 assert.equal((await rows(a)).player_character_notifications instanceof Array,true);
 assert.equal(((await rows(a)).player_character_notifications as unknown[]).length,1);
});
test('J2.4 confirmed abandonment retains expenditure, releases slot, and completion wins either lock order',async()=>{
 const id=await fixture(initial(60,80));const begun=await run(id,start());
 const cmd=control(begun,'abandon');
 await assert.rejects(run(id,{...cmd,confirmed:false} as Command,30000),/invalid_work_command/);
 const before=await rows(id);
 await assert.rejects(tx(async db=>{await executeWorkCommand(db,id,owner,cmd,date(30000));throw Error('abandon_rollback');}),/abandon_rollback/);
 assert.deepEqual(await rows(id),before);
 const abandoned=await run(id,cmd,30000);
 assert.equal(abandoned.work.state.phase,'abandoned');
 assert.equal(abandoned.work.state.progressMs,30000);
 assert.equal(abandoned.condition.condition.stamina,57.5*U);
 assert.deepEqual(await run(id,cmd,60000),abandoned);
 const view=await shared(id,30000);
 assert.equal(activityRunning(view.activity),false);
 assert.equal(workStatus(view).abandonedAt,date(30000).toISOString());
 assert.equal(view.activity?.completedAt,null);
 assert.equal(((await rows(id)).player_character_notifications as unknown[]).length,0);
 await run(id,start(),30000);
 for(const readFirst of [false,true]){
  const c=await fixture(initial(60,80));await run(c,start());
  const prompt=await read(c,60000);const rr=await run(c,resolution(prompt),60000);
  // Use an observed working revision immediately before natural completion.
  const working=await read(c,70000);
  assert.equal(working.work.state.phase,'working');
  const stop=control(working,'abandon');
  if(readFirst)await shared(c,190000);
  const result=await run(c,stop,190000);
  assert.equal(result.work.state.phase,'completed');
  assert.equal(result.work.state.terminalAtMs,base+190000);
  assert.equal(result.condition.condition.stamina,43*U);
  assert.equal(((await rows(c)).player_character_notifications as unknown[]).length,1);
  assert.deepEqual(await run(c,stop,200000),result);
  assert.equal(rr.work.state.phase,'resolving_incident');
 }
});
test('J2.4 natural completion and rest replacement share the same condition flush',async()=>{
 const id=await fixture(initial(60,80));await run(id,start());
 const prompt=await read(id,60000);await run(id,resolution(prompt),60000);
 const rest=await tx(async db=>{
  await lock(db,id);
  const rt=await ConditionActivityRuntime.open(db,id,date(190000));
  assert.equal(rt.snapshot.activity?.completedAt,date(190000).toISOString());
  await rt.start(randomUUID(),{offeredDurationMs:900000,confirmed:true},false);
  return rt.flush();
 });
 assert.equal(rest.activity?.key,'home.rest');
 assert.equal(rest.conditionSample?.values.stamina,43);
 assert.equal(((await rows(id)).player_character_notifications as unknown[]).length,1);
 assert.equal(((await rows(id)).player_character_work_detail as unknown[]).length,0);
});

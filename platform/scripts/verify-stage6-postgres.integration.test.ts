/**
 * Real PostgreSQL + real Fastify handler tests for the Stage 6 production
 * adapter. Better Auth identity is substituted IN PROCESS so this harness
 * does not need an interactive email-confirmed login. Ownership checks,
 * HTTP validation, locks, receipts and all SQL are the shipping code.
 *
 * Requires a dedicated, disposable database named pall_stage6_test.
 * NEVER point this test at a development or production character database.
 */
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import {registerMillhandCombatRoutes} from '../apps/api/src/millhand-combat-routes.ts';
import {registerCharacterRoutes} from '../apps/api/src/character-routes.ts';
import {registerBellrunnerDispatchRoutes} from '../apps/api/src/bellrunner-dispatch-routes.ts';
import {registerStitcherWardRoutes} from '../apps/api/src/stitcher-ward-routes.ts';
import {registerStitcherOwlerCombatRoutes} from '../apps/api/src/stitcher-owler-combat-routes.ts';
import {INITIAL_STITCHER} from '../apps/api/src/stitcher-work.ts';
import {STITCHER_CLAUDIA_LINES,STITCHER_LINES} from '../apps/api/src/stitcher-work.ts';
import {registerBellrunnerWrongBellRoutes} from '../apps/api/src/bellrunner-wrong-bell-routes.ts';
import {registerBellrunnerSecondJobRoutes} from '../apps/api/src/bellrunner-second-job-routes.ts';
import {registerBellrunnerDogmanRoutes} from '../apps/api/src/bellrunner-dogman-routes.ts';
import {registerBellrunnerDogmanCombatRoutes} from '../apps/api/src/bellrunner-dogman-combat-routes.ts';
import {
  DOGMAN_PAPERS_LENGTH,DOGMAN_REPLY_LENGTH,DOGMAN_DEMAND_LENGTH,DOGMAN_GATE_LENGTH
} from '../apps/api/src/bellrunner-dogman-work.ts';
import {INITIAL_WRONG_BELL} from '../apps/api/src/bellrunner-wrong-bell-work.ts';
import {STAGE_FOUR_FACT,STAGE_FOUR_OPENING_LENGTH,STAGE_FOUR_REVELATION_LENGTH} from '../apps/api/src/bellrunner-second-job-work.ts';
import {registerMillhandClinicRoutes,registerBellrunnerClinicRoutes,registerStitcherClinicRoutes} from '../apps/api/src/millhand-clinic-routes.ts';
import {registerTutorialHomeRoutes} from '../apps/api/src/tutorial-home-routes.ts';
import {migrateCharacterCondition} from '../apps/api/src/character-condition-migration.ts';
import {ConditionActivityRuntime} from '../apps/api/src/condition-activity-runtime.ts';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {CONDITION_UNITS_PER_POINT,MAX_CONDITION_UNITS} from '../apps/api/src/character-condition-store.ts';
import {registerFreePlayRoutes} from '../apps/api/src/free-play-routes.ts';
import {CITY_OVERVIEW} from '../apps/api/src/city-poi-catalogue.ts';
import {registerInventoryRoutes} from '../apps/api/src/inventory-routes.ts';
import {registerMillhandStageRewindRoutes} from '../apps/api/src/millhand-stage-rewind-routes.ts';
import {registerPersonalJournalRoutes} from '../apps/api/src/personal-journal-routes.ts';
import {backfillCharacterJournal} from '../apps/api/src/personal-journal-backfill.ts';
import {archiveJournalTask} from '../apps/api/src/personal-journal-store.ts';
import {INITIAL_PLATEWORK,advancePlatework,availableActions,INITIAL_MISSING_STAMP,
 advanceMissingStamp,availableMissingStampActions,AUTHORED_MISSING_STAMP_EVIDENCE}
 from '@the-pall/game-core';

const connectionString=process.env.STAGE6_TEST_DATABASE_URL;
if(!connectionString||new URL(connectionString).pathname!=='/pall_stage6_test')
  throw new Error('Use only STAGE6_TEST_DATABASE_URL targeting /pall_stage6_test');
const db=new pg.Pool({connectionString,max:12});
const owner='stage6-test-owner';
const stranger='stage6-test-stranger';
const base='/api/characters/';
const root=resolve(import.meta.dirname,'..');
const schema=[
  '0002_characters.sql','0003_millhand_platework.sql',
  '0004_millhand_missing_stamp.sql','0005_millhand_second_job.sql',
  '0006_character_portraits.sql','0006_millhand_wage_claim.sql',
  '0007_millhand_flint_combat.sql','0008_millhand_clinic.sql',
  '0009_character_welcome.sql','0010_tutorial_home.sql',
  '0011_inventory_foundation.sql','0012_equipment_slots.sql',
  '0013_equipment_stats_and_clothing.sql','0014_bellrunner_stage1.sql',
  '0015_bellrunner_dispatch_work.sql',
  '0016_bellrunner_wrong_bell.sql','0017_bellrunner_second_job.sql',
  '0018_bellrunner_dogman.sql','0019_bellrunner_dogman_combat.sql',
  '0020_stitcher_ward.sql','0021_stitcher_owler_combat.sql',
  '0022_personal_journal.sql','0023_inventory_storage_context.sql',
  '0024_free_play_entry.sql','0025_city_travel.sql','0026_starter_rent.sql','0027_activity_engine.sql','0028_character_notifications.sql','0029_character_condition.sql','0041_universal_combat_foundation.sql'
];
let legacyInventoryId='';
const resolveSession=async(headers:import('node:http').IncomingHttpHeaders)=>{
  // This resolver is injected only via register*Routes options in this
  // in-process test; production uses Better Auth, not x-test-principal.
  const principal=headers['x-test-principal'];
  if(principal!==owner&&principal!==stranger)return null;
  return {user:{id:principal,emailVerified:true}};
};
const app=Fastify({logger:false});
registerCharacterRoutes(app,{pool:db,resolveSession});
registerBellrunnerDispatchRoutes(app,{pool:db,resolveSession});
registerStitcherWardRoutes(app,{pool:db,resolveSession});
registerStitcherOwlerCombatRoutes(app,{pool:db,resolveSession,seed:()=>47});
registerBellrunnerWrongBellRoutes(app,{pool:db,resolveSession});
registerBellrunnerSecondJobRoutes(app,{pool:db,resolveSession});
registerBellrunnerDogmanRoutes(app,{pool:db,resolveSession});
registerBellrunnerDogmanCombatRoutes(app,{pool:db,resolveSession,seed:()=>7});
registerMillhandCombatRoutes(app,{pool:db,resolveSession,seed:()=>5});
registerMillhandClinicRoutes(app,{pool:db,resolveSession});
registerBellrunnerClinicRoutes(app,{pool:db,resolveSession});
registerStitcherClinicRoutes(app,{pool:db,resolveSession});
registerTutorialHomeRoutes(app,{pool:db,resolveSession});
registerFreePlayRoutes(app,{pool:db,resolveSession});
registerInventoryRoutes(app,{pool:db,resolveSession});
registerMillhandStageRewindRoutes(app,{pool:db,resolveSession});
registerPersonalJournalRoutes(app,{pool:db,resolveSession});

async function request(
  method:'GET'|'POST'|'DELETE',path:string,
  account:string|null=owner,body?:unknown,extraHeaders:Record<string,string>={}
){
  const response=await app.inject({
    method,url:path,
    headers:{
      ...(account?{'x-test-principal':account}:{}),
      ...(body?{'content-type':'application/json',origin:'http://127.0.0.1:5173'}:{}),
      ...extraHeaders
    },
    ...(body?{payload:JSON.stringify(body)}:{})
  });
  let value:Record<string,any>|null=null;
  try{value=JSON.parse(response.body);}catch{/* HTTP errors should be JSON */}
  return {status:response.statusCode,body:value};
}
async function openStorageContext(id:string,account=owner){
 const result=await request('POST',base+id+'/inventory/storage-context',account,
  {action:'open'});
 assert.equal(result.status,200,JSON.stringify(result.body));
 assert.match(result.body?.token,/^[a-f0-9]{64}$/);
 return {'x-pall-storage-context':result.body!.token as string};
}
async function character(
  account=owner,stance:'brace'|'moving'|'cart'='brace',health=50
){
  const id=randomUUID();
  const name='QA '+id.slice(0,8);
  await db.query(
    "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,current_health) VALUES($1,$2,$3,$4,'Male','Millhand',$5::jsonb,'[]'::jsonb,'Smithing workshop',6,'NOT_STARTED',$6)",
    [id,account,name,'qa-'+id,JSON.stringify({Craftsmanship:3,Industry:1}),health]
  );
  await db.query(
    'INSERT INTO player_character_wage_claim(character_id,revision,state) VALUES($1,1,$2::jsonb)',
    [id,JSON.stringify({phase:'DONE',stance})]
  );
  return {id,name,path:base+id+'/millhand/combat'};
}
async function start(c:Awaited<ReturnType<typeof character>>,requestId=randomUUID()){
  const response=await request('POST',c.path,owner,{kind:'start',requestId});
  assert.equal(response.status,200,JSON.stringify(response.body));
  return response.body!;
}
async function turn(
  c:Awaited<ReturnType<typeof character>>,prior:Record<string,any>,
  action:unknown,requestId=randomUUID(),account=owner
){
  return request('POST',c.path,account,{
    kind:'turn',requestId,expectedRevision:prior.revision,action
  });
}
async function outcomeWith(
  action:(state:Record<string,any>)=>Record<string,unknown>,
  initialEnemyHealth?:number
){
  const c=await character();
  let state=await start(c);
  if(initialEnemyHealth!==undefined){
    // This test proves victory persistence, not that early surrender makes
    // repeated novice torso attacks a guaranteed win against Flint's club.
    await db.query(
      "UPDATE player_character_flint_combat SET state=jsonb_set(state,'{enemy,hp}',$2::jsonb) WHERE character_id=$1",
      [c.id,JSON.stringify(initialEnemyHealth)]
    );
    state=(await request('GET',c.path)).body!;
  }
  for(let i=0;state.status==='active'&&i<80;i++){
    const result=await turn(c,state,action(state));
    assert.equal(result.status,200,JSON.stringify(result.body));
    state=result.body!;
  }
  assert.equal(state.status,'finished','Fight must finish in <=80 turns');
  const stored=await db.query<{
    revision:number;state:Record<string,any>;outcome:string;history:any[]
  }>(
    'SELECT revision,state,outcome,history FROM player_character_flint_combat WHERE character_id=$1',
    [c.id]
  );
  const ch=await db.query<{
    current_health:number;coins:string;major_skill_bonuses:Record<string,number>;
    tutorial_status:string;tutorial_stage:number
  }>(
    'SELECT current_health,coins,major_skill_bonuses,tutorial_status,tutorial_stage FROM player_characters WHERE id=$1',
    [c.id]
  );
  assert.equal(Number(stored.rows[0].revision),state.revision);
  assert.equal(stored.rows[0].outcome,state.outcome);
  assert.equal(stored.rows[0].state.player.hp,state.player.hp);
  assert.equal(ch.rows[0].current_health,state.player.hp);
  assert.equal(ch.rows[0].tutorial_status,'COMPLETED');
  assert.equal(ch.rows[0].tutorial_stage,6,'Stage 7 is not yet implemented');
  assert.equal(Number(ch.rows[0].coins),20);
  assert.deepEqual(ch.rows[0].major_skill_bonuses,{Craftsmanship:3,Industry:1});
  assert.ok(stored.rows[0].history.length>0);
  assert.deepEqual(
    stored.rows[0].history.slice(-state.turnEvents.length),
    state.turnEvents,
    'The last turn must persist its events unchanged'
  );
  return {c,state};
}

before(async()=>{
  await db.query('CREATE TABLE "user" (id TEXT PRIMARY KEY)');
  await db.query('INSERT INTO "user"(id) VALUES($1),($2)',[owner,stranger]);
  for(const filename of schema){
    if(filename==='0011_inventory_foundation.sql'){
      // Simulate an account created before inventory tables existed.
      legacyInventoryId=randomUUID();
      await db.query(
        "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location) VALUES($1,$2,'Legacy Owner',$3,'Male','Millhand','{}'::jsonb,'[{\"name\":\"Basic Clothes\",\"quantity\":1},{\"name\":\"Crude Small Bag\",\"quantity\":1}]'::jsonb,'Smithing workshop')",
        [legacyInventoryId,owner,'legacy-'+legacyInventoryId]
      );
    }
    const sql=readFileSync(resolve(root,'db/migrations',filename),'utf8');
    await db.query(sql);
  }
  await db.query(
    'INSERT INTO player_character_account_state(account_id) VALUES($1),($2)',
    [owner,stranger]
  );
  await app.ready();
});
after(async()=>{await app.close();await db.end();});

test('J1.1 migration validates legacy saves, rolls back schema/effects, and is idempotent',async()=>{
 const sql=readFileSync(resolve(root,'db/migrations/0029_character_condition.sql'),'utf8');
 const dbClient=await db.connect();
 const ids:string[]=[];
 async function legacy(origin:string,condition?:Record<string,unknown>,phase='COMPLETE'){
  const id=randomUUID();ids.push(id);
  await dbClient.query(
   `INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status)
    VALUES($1,$2,'Condition fixture',$3,'Male',$4,'{}','[]','Clinic',8,$5)`,
   [id,owner,'condition-'+id,origin,phase==='COMPLETE'?'COMPLETED':'IN_PROGRESS']);
  await dbClient.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
   [id,JSON.stringify({phase,homeId:'starter-rented-room',origin,revision:3,condition})]);
  return id;
 }
 async function stored(id:string){
  return (await dbClient.query('SELECT * FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
 }
 try{
  await dbClient.query('BEGIN');
  // Rehearse from pre-0029 state inside this disposable transaction.
  await dbClient.query('DROP TABLE player_character_condition');
  const fractional=await legacy('Millhand',{stamina:37.125,composure:64.0000004,fatigue:28.5,stress:16.25});
  const due=await legacy('Bellrunner',{stamina:5,composure:6,fatigue:7,stress:8});
  const running=await legacy('Stitcher',{stamina:12.25,composure:19.5,fatigue:8,stress:7});
  const travelling=await legacy('Millhand');
  const incomplete=await legacy('Bellrunner',{stamina:3},'SPEECH');
  const invalid=await legacy('Stitcher',{stamina:'bad'});
  const invalidPair=await legacy('Millhand',{stamina:20});
  await dbClient.query("UPDATE player_character_tutorial_home SET state=jsonb_set(state,'{homeId}','\"wrong-room\"') WHERE character_id=$1",[invalidPair]);
  const oldRun=randomUUID(),futureRun=randomUUID();
  await dbClient.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at)
    VALUES($1,$2,'home.rest',NOW()-INTERVAL '40 seconds',NOW()-INTERVAL '10 seconds'),
          ($3,$4,'home.rest',NOW(),NOW()+INTERVAL '30 seconds')`,[due,oldRun,running,futureRun]);
  await dbClient.query(`INSERT INTO player_character_city_travel(character_id,current_location_id,destination_id,started_at,arrives_at)
    VALUES($1,'starter-rented-room','job-board',NOW(),NOW()+INTERVAL '60 seconds')`,[travelling]);
  const beforeHome=(await dbClient.query('SELECT state FROM player_character_tutorial_home WHERE character_id=$1',[fractional])).rows[0].state;
  const beforeTravel=(await dbClient.query('SELECT * FROM player_character_city_travel WHERE character_id=$1',[travelling])).rows[0];
  // Force a non-millisecond-aligned deadline to reproduce the exact legacy
  // completion constraint failure regardless of the runner clock.
  await dbClient.query(`UPDATE player_character_activity SET
    started_at=date_trunc('milliseconds',started_at)+INTERVAL '123 microseconds',
    ends_at=date_trunc('milliseconds',ends_at)+INTERVAL '123 microseconds'
    WHERE character_id=$1`,[running]);
  const beforeRunning=(await dbClient.query('SELECT * FROM player_character_activity WHERE character_id=$1',[running])).rows[0];
  await dbClient.query('SAVEPOINT before_invalid_pair');
  await assert.rejects(migrateCharacterCondition(dbClient,sql),/Invalid completed Home\/condition pairs/);
  await dbClient.query('ROLLBACK TO SAVEPOINT before_invalid_pair');
  assert.equal((await dbClient.query("SELECT to_regclass('player_character_condition') AS table_name")).rows[0].table_name,null);
  await dbClient.query("UPDATE player_character_tutorial_home SET state=jsonb_set(state,'{homeId}','\"starter-rented-room\"') WHERE character_id=$1",[invalidPair]);
  await dbClient.query('SAVEPOINT before_invalid_value');
  await assert.rejects(migrateCharacterCondition(dbClient,sql),/Invalid condition/);
  await dbClient.query('ROLLBACK TO SAVEPOINT before_invalid_value');
  assert.equal((await dbClient.query("SELECT to_regclass('player_character_condition') AS table_name")).rows[0].table_name,null);
  assert.equal((await dbClient.query('SELECT completed_at FROM player_character_activity WHERE character_id=$1',[due])).rows[0].completed_at,null);
  await dbClient.query("UPDATE player_character_tutorial_home SET state=jsonb_set(state,'{condition,stamina}','20') WHERE character_id=$1",[invalid]);
  const notices:string[]=[];
  const onNotice=(notice:{message?:string})=>{if(notice.message)notices.push(notice.message);};
  dbClient.on('notice',onNotice);
  let report;
  try{report=await migrateCharacterCondition(dbClient,sql);}finally{dbClient.removeListener('notice',onNotice);}
  assert.equal(report.initialized,6);assert.equal(report.settled,1);
  assert.ok(notices.some(message=>message.includes('Condition precision')&&message.includes(fractional)));
  assert.ok(notices.some(message=>message.includes('Condition fallback')&&message.includes(travelling)));
  const value=await stored(fractional);
  assert.equal(value.stamina_units,37.125*CONDITION_UNITS_PER_POINT);
  assert.equal(value.composure_units,64*CONDITION_UNITS_PER_POINT+1,'Round to nearest fixed-point unit, not whole points');
  assert.equal(value.fatigue_units,28.5*CONDITION_UNITS_PER_POINT);
  assert.equal(value.stress_units,16.25*CONDITION_UNITS_PER_POINT);
  assert.equal(value.reconciled_at.toISOString(),report.cutover);
  assert.equal(value.revision,'0');
  assert.equal(await stored(incomplete),undefined);
  assert.equal((await stored(travelling)).stamina_units,90*CONDITION_UNITS_PER_POINT);
  assert.equal((await stored(travelling)).composure_units,80*CONDITION_UNITS_PER_POINT);
  assert.equal((await stored(running)).stamina_units,12.25*CONDITION_UNITS_PER_POINT);
  assert.deepEqual((await dbClient.query('SELECT * FROM player_character_activity WHERE character_id=$1',[running])).rows[0],beforeRunning);
  assert.deepEqual((await dbClient.query('SELECT * FROM player_character_city_travel WHERE character_id=$1',[travelling])).rows[0],beforeTravel);
  const finished=await stored(due);
  assert.equal(finished.stamina_units,MAX_CONDITION_UNITS);assert.equal(finished.composure_units,MAX_CONDITION_UNITS);
  assert.equal(finished.fatigue_units,0);assert.equal(finished.stress_units,0);assert.equal(finished.revision,'1');
  assert.deepEqual((await dbClient.query('SELECT state FROM player_character_tutorial_home WHERE character_id=$1',[due])).rows[0].state.condition,{stamina:5,composure:6,fatigue:7,stress:8},'Legacy settlement must not mutate historical condition');
  assert.ok((await dbClient.query('SELECT completed_at FROM player_character_activity WHERE character_id=$1',[due])).rows[0].completed_at);
  assert.equal((await dbClient.query('SELECT event_id FROM player_character_notifications WHERE character_id=$1',[due])).rows[0].event_id,'activity.completed:'+oldRun);
  assert.deepEqual((await dbClient.query('SELECT state FROM player_character_tutorial_home WHERE character_id=$1',[fractional])).rows[0].state,beforeHome);
  await dbClient.query('UPDATE player_character_condition SET stamina_units=1234567,revision=revision+1 WHERE character_id=$1',[fractional]);
  const changed=await stored(fractional);
  const replay=await migrateCharacterCondition(dbClient,sql);
  assert.equal(replay.initialized,0);assert.equal(replay.settled,0);
  assert.deepEqual(await stored(fractional),changed);assert.deepEqual(await stored(due),finished);
  assert.equal((await dbClient.query('SELECT event_id FROM player_character_notifications WHERE character_id=$1',[due])).rowCount,1);
  await dbClient.query('SAVEPOINT bounds');
  await assert.rejects(dbClient.query('UPDATE player_character_condition SET stamina_units=-1 WHERE character_id=$1',[fractional]),/check constraint/);
  await dbClient.query('ROLLBACK TO SAVEPOINT bounds');
  // Reproduce the owner's Morelli case: an incomplete tutorial has a stale
  // full-condition row but no Home. Never silently delete that record.
  const orphan=await legacy('Bellrunner',undefined,'SPEECH');
  await dbClient.query("UPDATE player_characters SET tutorial_stage=2 WHERE id=$1",[orphan]);
  await dbClient.query('DELETE FROM player_character_tutorial_home WHERE character_id=$1',[orphan]);
  await dbClient.query(`INSERT INTO player_character_condition(character_id,stamina_units,composure_units,fatigue_units,stress_units,reconciled_at)
    VALUES($1,$2,$2,0,0,clock_timestamp())`,[orphan,MAX_CONDITION_UNITS]);
  const stale=await stored(orphan);
  const characterBefore=(await dbClient.query('SELECT * FROM player_characters WHERE id=$1',[orphan])).rows[0];
  await dbClient.query('SAVEPOINT orphan_preflight');
  await assert.rejects(migrateCharacterCondition(dbClient,sql),(error:unknown)=>error instanceof Error&&error.message.includes(orphan+' (orphan_condition_record)'));
  await dbClient.query('ROLLBACK TO SAVEPOINT orphan_preflight');
  assert.deepEqual(await stored(orphan),stale);
  assert.deepEqual(await stored(fractional),changed);
  assert.deepEqual((await dbClient.query('SELECT * FROM player_characters WHERE id=$1',[orphan])).rows[0],characterBefore);
  // Explicit repair of this disposable fixture only, matching the owner procedure.
  await dbClient.query('DELETE FROM player_character_condition WHERE character_id=$1',[orphan]);
  // Rehearse J1.3 cutover in the SAME disposable transaction.
  const runtimeSchema=readFileSync(resolve(root,'db/migrations/0030_character_condition_runtime.sql'),'utf8');
  await dbClient.query('SAVEPOINT runtime_rehearsal');
  const rehearsal=await migrateConditionRuntime(dbClient,sql,runtimeSchema);
  assert.equal(rehearsal.activated,6);
  await dbClient.query('ROLLBACK TO SAVEPOINT runtime_rehearsal');
  assert.deepEqual(await stored(fractional),changed,'Rollback restores pre-cutover record and schema');
  assert.deepEqual(await stored(due),finished);
  assert.deepEqual((await dbClient.query('SELECT * FROM player_character_activity WHERE character_id=$1',[running])).rows[0],beforeRunning);
  const cutover=await migrateConditionRuntime(dbClient,sql,runtimeSchema);
  assert.equal(cutover.activated,6);
  assert.equal(cutover.alreadyActive,false);
  const activated=await stored(fractional);
  assert.equal(activated.stamina_units,changed.stamina_units);
  assert.equal(activated.runtime_active,true);
  assert.equal(activated.reconciled_at.toISOString(),cutover.cutover);
  assert.equal(activated.fatigue_remainder,0);
  assert.equal((await stored(running)).stamina_units,12.25*CONDITION_UNITS_PER_POINT);
  const runtimeRun=(await dbClient.query('SELECT * FROM player_character_activity WHERE character_id=$1',[running])).rows[0];
  assert.equal(runtimeRun.accounting_policy,'legacy');
  assert.equal(runtimeRun.ends_at.toISOString(),beforeRunning.ends_at.toISOString());
  assert.equal(runtimeRun.stopped_at,null);
  assert.equal((await migrateConditionRuntime(dbClient,sql,runtimeSchema)).alreadyActive,true);
  assert.deepEqual(await stored(fractional),activated);
  assert.equal(await stored(orphan),undefined);
  assert.deepEqual((await dbClient.query('SELECT * FROM player_characters WHERE id=$1',[orphan])).rows[0],characterBefore);
  // Use the real runtime adapter at a known point before/after the old deadline.
  const deadline=beforeRunning.ends_at.getTime();
  const frozen=await ConditionActivityRuntime.open(dbClient,running,new Date(deadline-1));
  const frozenStatus=await frozen.flush();
  assert.equal(frozenStatus.conditionSample?.context,'legacyRest');
  assert.equal(frozenStatus.conditionSample?.values.stamina,12.25);
  const finishedRuntime=await ConditionActivityRuntime.open(dbClient,running,new Date(deadline+1000));
  const restored=await finishedRuntime.flush();
  assert.equal(restored.activity?.completedAt,beforeRunning.ends_at.toISOString());
  assert.equal((await dbClient.query('SELECT completed_at=ends_at AS exact FROM player_character_activity WHERE character_id=$1',[running])).rows[0].exact,true,'Preserve exact PostgreSQL deadline, not its truncated JS Date');
  assert.deepEqual(restored.conditionSample?.values,{stamina:100,composure:100,fatigue:0,stress:0});
  const again=await ConditionActivityRuntime.open(dbClient,running,new Date(deadline+2000));
  await again.flush();
  assert.equal((await dbClient.query('SELECT event_id FROM player_character_notifications WHERE character_id=$1',[running])).rowCount,1);
  // Active retry must still detect a newly discovered invalid handoff.
  await dbClient.query('SAVEPOINT active_orphan');
  await dbClient.query(`INSERT INTO player_character_condition(character_id,stamina_units,composure_units,fatigue_units,stress_units,reconciled_at)
    VALUES($1,$2,$2,0,0,clock_timestamp())`,[orphan,MAX_CONDITION_UNITS]);
  await assert.rejects(migrateConditionRuntime(dbClient,sql,runtimeSchema),(error:unknown)=>error instanceof Error&&error.message.includes(orphan+' (orphan_condition_record)'));
  await dbClient.query('ROLLBACK TO SAVEPOINT active_orphan');
  assert.equal(await stored(orphan),undefined);
  await assert.rejects(migrateCharacterCondition(dbClient,sql),/condition_runtime_already_active/);
  await dbClient.query('ROLLBACK');
  // The original empty schema survives; every fixture/effect is rolled back.
  assert.equal((await dbClient.query('SELECT 1 FROM player_character_condition WHERE character_id=ANY($1::uuid[])',[ids])).rowCount,0);
  assert.equal((await dbClient.query('SELECT 1 FROM player_characters WHERE id=ANY($1::uuid[])',[ids])).rowCount,0);
 }finally{
  await dbClient.query('ROLLBACK');
  dbClient.release();
 }
});

test('Bellrunner Stage 1 acceptance is owned, persistent, atomic, and awards no equipment or wages',async()=>{
 const id=randomUUID(),name='Bellrunner '+id.slice(0,8);
 await db.query(
  "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Male','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',1,'NOT_STARTED')",
  [id,owner,name,'bellrunner-'+id,JSON.stringify({Industry:3})]
 );
 const path=base+id+'/bellrunner/dispatch';
 assert.equal((await request('GET',path,null)).status,401);
 assert.equal((await request('GET',path,stranger)).status,404);
 const untouched=await request('GET',path);
 assert.equal(untouched.status,200);
 assert.equal(untouched.body?.accepted,false);
 assert.equal(untouched.body?.stage,1);
 assert.equal((await request('POST',path,owner,{
  action:'invent_stage_three',requestId:randomUUID(),expectedRevision:0
 })).status,400);
 const invalid=await request('POST',path,owner,{
  action:'take_round',requestId:randomUUID(),expectedRevision:1
 });
 assert.equal(invalid.status,400);
 const attack=await request('POST',path,stranger,{
  action:'take_round',requestId:randomUUID(),expectedRevision:0
 });
 assert.equal(attack.status,404);
 const requestId=randomUUID();
 const accepted=await request('POST',path,owner,{action:'take_round',requestId,expectedRevision:0});
 assert.equal(accepted.status,200,JSON.stringify(accepted.body));
 assert.deepEqual(accepted.body?.tutorialPayout,{coins:0,ordinaryXp:0,items:0});
 assert.equal(accepted.body?.stage,2);
 assert.equal(accepted.body?.accepted,true);
 assert.equal(accepted.body?.payment,'Not yet cleared');
 const duplicate=await request('POST',path,owner,{action:'take_round',requestId,expectedRevision:0});
 assert.equal(duplicate.status,200);
 assert.deepEqual(duplicate.body,accepted.body,'A retry with the same ID returns the saved result');
 const rejected=await request('POST',path,owner,{
  action:'take_round',requestId:randomUUID(),expectedRevision:0
 });
 assert.equal(rejected.status,409,'A new request must not issue the same work twice');
 const stored=await db.query(
  'SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses FROM player_characters WHERE id=$1',[id]);
 assert.equal(stored.rows[0].tutorial_stage,2);
 assert.equal(stored.rows[0].tutorial_status,'IN_PROGRESS');
 assert.equal(Number(stored.rows[0].coins),20);
 assert.deepEqual(stored.rows[0].major_skill_bonuses,{Industry:3});
 assert.equal((await request('GET',path)).body?.accepted,true);
 const grants=await db.query(
  "SELECT item_code,quantity FROM player_character_item_instances WHERE character_id=$1 ORDER BY item_code",[id]);
 assert.deepEqual(grants.rows.map(x=>[x.item_code,x.quantity]),[
  ['basic_clothes',1],['crude_small_bag',1]
 ]);
 assert.equal(Number((await db.query(
  'SELECT count(*) AS n FROM player_character_bellrunner_dispatch_receipts WHERE character_id=$1',[id]
 )).rows[0].n),1);
});

test('Bellrunner Back to Stage 1 is loopback-only, owner-scoped and preserves belongings',async()=>{
 const id=randomUUID(),name='QA Replay '+id.slice(0,8);
 await db.query(
  "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Female','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',1,'NOT_STARTED')",
  [id,owner,name,'replay-'+id,JSON.stringify({Industry:3})]);
 const path=base+id+'/bellrunner/dispatch';
 const rewind=base+id+'/dev/rewind-stage';
 const before=await request('GET',rewind);
 assert.equal(before.status,200,JSON.stringify(before.body));
 assert.equal(before.body?.canRewind,false);
 assert.equal((await request('GET',rewind,null)).status,401);
 assert.equal((await request('GET',rewind,stranger)).status,404);
 assert.equal((await request('POST',rewind,stranger,{expectedStage:2})).status,404);
 const taken=await request('POST',path,owner,{
  action:'take_round',requestId:randomUUID(),expectedRevision:0});
 assert.equal(taken.status,200,JSON.stringify(taken.body));
 for(const [action,revision] of [['check_round',0],['take_quieter_road',1],['deliver_notices',2]] as const){
  const progressed=await request('POST',path+'/work',owner,{
   action,requestId:randomUUID(),expectedRevision:revision});
  assert.equal(progressed.status,200,action+': '+JSON.stringify(progressed.body));
 }
 assert.equal((await request('GET',path)).body?.workState?.phase,'receiving_arrival');
 const button=await request('GET',rewind);
 assert.equal(button.status,200,JSON.stringify(button.body));
 assert.deepEqual(button.body,{
  enabled:true,canRewind:true,stage:2,targetStage:1});
 const invalid=await request('POST',rewind,owner,{expectedStage:3});
 assert.equal(invalid.status,409,'Wrong stage cannot rewind');
 const returned=await request('POST',rewind,owner,{expectedStage:2});
 assert.equal(returned.status,200,JSON.stringify(returned.body));
 assert.equal(returned.body?.stage,1);
 assert.equal(returned.body?.route,'/characters/'+id+'/opening');
 assert.equal(returned.body?.coinDelta,0);
 assert.equal((await request('GET',path)).body?.accepted,false);
 assert.equal((await request('GET',rewind)).body?.canRewind,false);
 assert.equal((await request('POST',rewind,owner,{expectedStage:2})).status,409,
  'Repeat rewind must never delete or recreate a round');
 const saved=await db.query(
  'SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses FROM player_characters WHERE id=$1',[id]);
 assert.equal(saved.rows[0].tutorial_stage,1);
 assert.equal(saved.rows[0].tutorial_status,'NOT_STARTED');
 assert.equal(Number(saved.rows[0].coins),20);
 assert.deepEqual(saved.rows[0].major_skill_bonuses,{Industry:3});
 const items=await db.query(
  'SELECT item_code,quantity,equipment_slot FROM player_character_item_instances WHERE character_id=$1 ORDER BY item_code',[id]);
 assert.deepEqual(items.rows.map(x=>[x.item_code,x.quantity,x.equipment_slot]),[
  ['basic_clothes',1,'torso'],['crude_small_bag',1,'back']]);
 const receipts=await db.query(
  'SELECT count(*)::int AS n FROM player_character_bellrunner_dispatch_receipts WHERE character_id=$1',[id]);
 assert.equal(receipts.rows[0].n,0,'No stale receipt may falsely accept the round again');
 const workReceipts=await db.query(
  'SELECT count(*)::int AS n FROM player_character_bellrunner_dispatch_work_receipts WHERE character_id=$1',[id]);
 assert.equal(workReceipts.rows[0].n,0,'Rewind must erase Stage 2 work receipts too');
 const replay=await request('POST',path,owner,{
  action:'take_round',requestId:randomUUID(),expectedRevision:0});
 assert.equal(replay.status,200,'The re-played opening can accept a fresh round exactly once');
 assert.equal(replay.body?.stage,2);
 assert.equal(replay.body?.workState?.phase,'issued',
  'Replay starts a fresh work round, not a stale spoiled receipt');
 assert.equal(replay.body?.revision,0);
});

test('Bellrunner Stage 2 records the route and two receiver RP beats without rewards',async()=>{
 const id=randomUUID(),name='Courier '+id.slice(0,8);
 await db.query(
  "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Male','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',1,'NOT_STARTED')",
  [id,owner,name,'courier-'+id,JSON.stringify({Industry:3})]);
 const path=base+id+'/bellrunner/dispatch';
 const work=path+'/work';
 assert.equal((await request('GET',work,stranger)).status,404,
  'GET work is not exposed as a separate read route');
 assert.equal((await request('POST',work,null,{action:'take_direct_road',expectedRevision:0,requestId:randomUUID()})).status,401);
 assert.equal((await request('POST',work,stranger,{action:'take_direct_road',expectedRevision:0,requestId:randomUUID()})).status,404);
 assert.equal((await request('POST',work,owner,{action:'take_direct_road',expectedRevision:0,requestId:randomUUID()})).status,409,
  'Cannot begin work before receiving Hector\'s task');
 const accepted=await request('POST',path,owner,{action:'take_round',requestId:randomUUID(),expectedRevision:0});
 assert.equal(accepted.status,200,JSON.stringify(accepted.body));
 assert.equal(accepted.body?.workState?.phase,'issued');
 assert.equal(accepted.body?.revision,0);
 assert.equal((await request('GET',path)).body?.workState?.phase,'issued');
 assert.equal((await request('POST',work,owner,{
  action:'take_final_notice',expectedRevision:0,requestId:randomUUID()})).status,409);
 assert.equal((await request('POST',work,owner,{
  action:'secret_delivery',expectedRevision:0,requestId:randomUUID()})).status,400);
 async function command(action:string,expectedRevision:number,requestId=randomUUID()){
  return request('POST',work,owner,{action,expectedRevision,requestId});
 }
 const requestId=randomUUID();
 const chosen=await command('take_direct_road',0,requestId);
 assert.equal(chosen.status,200,JSON.stringify(chosen.body));
 assert.equal(chosen.body?.revision,1);
 assert.equal(chosen.body?.workState?.phase,'road_chosen');
 assert.equal(chosen.body?.workState?.route,'direct');
 assert.deepEqual((await command('take_direct_road',0,requestId)).body,chosen.body);
 assert.equal((await command('take_quieter_road',0,requestId)).status,409,
  'A request ID cannot be reused for a different road');
 assert.equal((await command('deliver_notices',0)).status,409,
  'A stale tab cannot skip the narrated journey');
 let state=(await command('deliver_notices',1)).body!;
 assert.equal(state.workState.phase,'receiving_arrival');
 assert.equal((await command('check_receiving_book',2)).status,409,
  'Receiver choices must be unavailable before the arrival Continue');
 state=(await command('continue_to_receiver',2)).body!;
 assert.equal(state.workState.phase,'spoiled_mark');
 assert.equal((await command('finish_round',3)).status,409);
 state=(await command('check_receiving_book',3)).body!;
 assert.equal(state.workState.phase,'receiver_reply');
 assert.equal(state.workState.receipt,'book_confirmed');
 assert.equal((await command('finish_round',4)).status,409,
  'The receiver conversation cannot be skipped');
 state=(await command('continue_receiver_dialogue',4)).body!;
 assert.equal(state.workState.phase,'receiver_result');
 assert.equal((await command('finish_round',5)).status,409,
  'The final notice cannot be reached before the receiver answer');
 state=(await command('continue_to_final_notice',5)).body!;
 assert.equal(state.workState.phase,'final_notice');
 state=(await command('take_final_notice',6)).body!;
 assert.equal(state.workState.phase,'final_notice_taken');
 assert.equal(state.revision,7);
 assert.equal(state.stage,3,'Taking the final notice advances to the implemented Stage 3');
 assert.equal((await command('take_final_notice',7)).status,409);
 const latest=(await request('GET',path)).body!;
 assert.deepEqual(latest.workState,state.workState);
 assert.deepEqual(latest.tutorialPayout,{coins:0,ordinaryXp:0,items:0});
 const stored=(await db.query(
  'SELECT tutorial_stage,coins,major_skill_bonuses FROM player_characters WHERE id=$1',[id])).rows[0];
 assert.equal(stored.tutorial_stage,3);
 assert.equal(Number(stored.coins),20);
 assert.deepEqual(stored.major_skill_bonuses,{Industry:3});
 const grants=(await db.query(
  'SELECT item_code,quantity,equipment_slot FROM player_character_item_instances WHERE character_id=$1 ORDER BY item_code',[id])).rows;
 assert.deepEqual(grants.map(x=>[x.item_code,x.quantity,x.equipment_slot]),[
  ['basic_clothes',1,'torso'],['crude_small_bag',1,'back']]);
 const receipts=await db.query<{n:number}>(
  'SELECT count(*)::int AS n FROM player_character_bellrunner_dispatch_work_receipts WHERE character_id=$1',[id]);
 assert.equal(receipts.rows[0].n,7);
});

test('Both roads and the other receipt choices preserve the complete RP sequence',async()=>{
 for(const [road,remedy,receipt] of [
  ['take_quieter_road','note_spoiled_mark','noted_unclear'],
  ['take_direct_road','ask_fresh_mark','clear']
 ] as const){
  const id=randomUUID();
  await db.query(
   "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Female','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',1,'NOT_STARTED')",
   [id,owner,'Route '+id.slice(0,8),'route-'+id,JSON.stringify({Industry:3})]);
  const path=base+id+'/bellrunner/dispatch';
  assert.equal((await request('POST',path,owner,{
   action:'take_round',requestId:randomUUID(),expectedRevision:0})).status,200);
  let revision=0;
  const transitions=[
   [road,'road_chosen'],['deliver_notices','receiving_arrival'],
   ['continue_to_receiver','spoiled_mark'],[remedy,'receiver_reply'],
   ['continue_receiver_dialogue','receiver_result'],
   ['continue_to_final_notice','final_notice'],
   ['take_final_notice','final_notice_taken']
  ] as const;
  for(const [action,phase] of transitions){
   const result=await request('POST',path+'/work',owner,{
    action,requestId:randomUUID(),expectedRevision:revision});
   assert.equal(result.status,200,action+': '+JSON.stringify(result.body));
   assert.equal(result.body?.revision,++revision);
   assert.equal(result.body?.workState?.phase,phase);
  }
  const result=(await request('GET',path)).body!;
  assert.equal(result.workState.route,road==='take_quieter_road'?'quieter':'direct');
  assert.equal(result.workState.receipt,receipt);
  assert.equal(result.workState.noticesOrdered,false,'No compulsory sorting on new routes');
  assert.equal(result.workState.phase,'final_notice_taken');
 }
});

test('Bellrunner Stage 4: all branch methods persist, replay safely and preserve the one-time skill',async()=>{
 const jobs=[
  {branch:'contracts' as const,skill:'Commerce',
    actions:['compare_shift_records','inspect_absence_category','enter_written_objection',
      'submit_certificate'] as const},
  {branch:'trauma' as const,skill:'Medicine',
    actions:['prioritize_mobile_worker','continue_triage','continue_triage',
      'continue_detail','continue_detail','continue_detail',
      'take_observations','continue_register','continue_register',
      'continue_register','continue_register','continue_register',
      'ask_about_classification','finish_handover'] as const},
  {branch:'machinery' as const,skill:'Mechanics',
    actions:['inspect_safety_linkage','trace_bell_rod','show_mechanic_link',
      'mark_pin_position'] as const}
 ];
 for(const job of jobs){
  const id=randomUUID();
  const name='BR Stage4 '+id.slice(0,8);
  const bonuses={Industry:3,[job.skill]:1};
  await db.query(
   "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Male','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',4,'NOT_STARTED')",
   [id,owner,name,'br-job-'+id,JSON.stringify(bonuses)]);
  const predecessor={...INITIAL_WRONG_BELL,phase:'committed',branch:job.branch,revision:18};
  await db.query(
   'INSERT INTO player_character_bellrunner_wrong_bell(character_id,revision,state) VALUES($1,$2,$3::jsonb)',
   [id,18,JSON.stringify(predecessor)]);
  const path=base+id+'/bellrunner/second-job';
  assert.equal((await request('GET',path,stranger)).status,404,'Stage 4 is owner scoped');
  assert.equal((await request('POST',path,null,
    {action:'continue_opening',expectedRevision:0,requestId:randomUUID()})).status,401);
  let loaded=await request('GET',path,owner);
  assert.equal(loaded.status,200,JSON.stringify(loaded.body));
  assert.equal(loaded.body?.state?.branch,job.branch);
  assert.equal(loaded.body?.state?.revision,0);
  assert.equal((await request('POST',path,owner,{
   action:'finish_handover',expectedRevision:0,requestId:randomUUID()
  })).status,409,'Wrong branch/work phase rejected');
  let revision=0;
  async function command(action:string,requestId=randomUUID()){
   const response=await request('POST',path,owner,{action,expectedRevision:revision,requestId});
   assert.equal(response.status,200,action+': '+JSON.stringify(response.body));
   assert.equal(response.body?.state?.revision,revision+1);
   revision++;
   return response;
  }
  for(let k=0;k<STAGE_FOUR_OPENING_LENGTH[job.branch]-(job.branch==='trauma'?1:0);k++)
   await command('continue_opening');
  const first=job.actions[0];
  const firstRequest=randomUUID();
  const committed=await command(first,firstRequest);
  const replay=await request('POST',path,owner,{
   action:first,expectedRevision:revision-1,requestId:firstRequest});
  assert.equal(replay.status,200,JSON.stringify(replay.body));
  assert.deepEqual(replay.body,committed.body,'Same request must not advance twice');
  assert.equal((await request('POST',path,owner,{
   action:'leave_for_gate',expectedRevision:revision,requestId:firstRequest
  })).status,409,'Reusing request ID for different action is forbidden');
  assert.equal((await request('POST',path,owner,{
   action:first,expectedRevision:revision-1,requestId:randomUUID()
  })).status,409,'Stale revision cannot re-run a work command');
  // Machinery finalizes on the gate action directly after its handover.
  // The other jobs still have their own completion action and 'done' phase.
  const laterActions=job.branch==='machinery'?job.actions.slice(1):job.actions.slice(1,-1);
  for(const action of laterActions)await command(action);
  for(let k=0;k<STAGE_FOUR_REVELATION_LENGTH[job.branch]-(job.branch==='trauma'?1:0);k++)
   await command('continue_revelation');
  if(job.branch!=='machinery')await command(job.actions[job.actions.length-1]);
  loaded=await request('GET',path,owner);
  assert.equal(loaded.body?.state?.phase,job.branch==='machinery'?'finish':'done');
  assert.equal(loaded.body?.state?.journalFact,STAGE_FOUR_FACT[job.branch]);
  assert.deepEqual(loaded.body?.availableActions,['leave_for_gate'],
    'Only the gate action remains after finishing the job');
  const gateRequest=randomUUID();
  const exited=await command('leave_for_gate',gateRequest);
  assert.equal(exited.body?.stage,5);
  assert.equal(exited.body?.state?.phase,'exited');
  assert.equal((await request('POST',path,owner,{
   action:'leave_for_gate',expectedRevision:revision,requestId:randomUUID()
  })).status,409,'Finished Stage 4 cannot be submitted again');
  const gateReplay=await request('POST',path,owner,{
   action:'leave_for_gate',expectedRevision:revision-1,requestId:gateRequest});
  assert.equal(gateReplay.status,200);
  assert.deepEqual(gateReplay.body,exited.body,'Stage 5 replay must not change rewards');
  const saved=(await db.query(
   'SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses FROM player_characters WHERE id=$1',
   [id])).rows[0];
  assert.equal(saved.tutorial_stage,5);
  assert.equal(saved.tutorial_status,'NOT_STARTED');
  assert.equal(Number(saved.coins),20);
  assert.deepEqual(saved.major_skill_bonuses,bonuses,
   'Stage 4 must never grant another +1 skill or alter coins');
  const receipts=(await db.query<{n:number}>(
   'SELECT count(*)::int AS n FROM player_character_bellrunner_second_job_receipts WHERE character_id=$1',
   [id])).rows[0].n;
  assert.equal(receipts,revision,'No duplicate request receipts');
 }
});

test('Bellrunner Dogman Stage VI: authenticated start, saved stance, replay-safe turns and receipt-backed rewind',async()=>{
 for(const stance of ['defend','street','cart'] as const){
  const id=randomUUID();
  const bonuses={Industry:3,Mechanics:1};
  await db.query(
    "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Male','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',6,'NOT_STARTED')",
    [id,owner,'Combat '+id.slice(0,8),'dogfight-'+id,JSON.stringify(bonuses)]);
  // An actual Stage V reply after replay still requires the completed Stage IV
  // work record. Build the full predecessor chain rather than a dangling gate.
  await db.query(
    'INSERT INTO player_character_bellrunner_second_job(character_id,revision,state) VALUES($1,10,$2::jsonb)',
    [id,JSON.stringify({revision:10,branch:'machinery',phase:'exited'})]);
  await db.query(
    'INSERT INTO player_character_bellrunner_dogman(character_id,revision,state) VALUES($1,11,$2::jsonb)',
    [id,JSON.stringify({revision:11,branch:'machinery',phase:'done',line:0,
      reply:'tell_him',stance})]);
  const path=base+id+'/bellrunner/combat';
  assert.equal((await request('GET',path,null)).status,401);
  assert.equal((await request('GET',path,stranger)).status,404);
  assert.equal((await request('POST',path,stranger,{kind:'start',requestId:randomUUID()})).status,404);
  const notStarted=await request('GET',path);
  assert.equal(notStarted.status,200);
  assert.equal(notStarted.body?.needsStart,true);
  const firstId=randomUUID();
  const start=await request('POST',path,owner,{kind:'start',requestId:firstId});
  assert.equal(start.status,200,JSON.stringify(start.body));
  assert.equal(start.body?.stage,6);
  assert.equal(start.body?.status,'active');
  assert.equal(start.body?.enemy?.name,'Dogman');
  assert.deepEqual(start.body?.rules?.enemyStrikeDamage,{min:12,max:15});
  assert.equal(start.body?.stance,stance==='defend'?'brace':stance==='street'?'moving':'cart');
  assert.equal(start.body?.distance,stance==='defend'?'contact':stance==='street'?'near':'far');
  assert.equal(start.body?.revision,0);
  const repeat=await request('POST',path,owner,{kind:'start',requestId:firstId});
  assert.deepEqual(repeat.body,start.body,'Repeated start does not reset encounter');
  const fresh=await request('POST',path,owner,{kind:'start',requestId:randomUUID()});
  assert.equal(fresh.body?.revision,0,'Another start does not reroll existing encounter');
  const move=stance==='cart'||stance==='street'?{type:'move',to:'close'}:{type:'guard'};
  const cmd={kind:'turn',expectedRevision:0,action:move,requestId:randomUUID()};
  const turn=await request('POST',path,owner,cmd);
  assert.equal(turn.status,200,JSON.stringify(turn.body));
  assert.equal(turn.body?.revision,1);
  assert.equal((await request('POST',path,owner,{...cmd,requestId:randomUUID()})).status,409);
  assert.deepEqual((await request('POST',path,owner,cmd)).body,turn.body);
  assert.equal((await request('POST',path,owner,{...cmd,action:{type:'attack',zone:'not_real'},requestId:randomUUID()})).status,400);
  const record=await db.query<{state:Record<string,any>;history:any[];stance:string}>(
    'SELECT state,history,stance FROM player_character_dogman_combat WHERE character_id=$1',[id]);
  assert.equal(record.rows[0].state.revision,1);
  assert.equal(record.rows[0].stance,stance);
  assert.ok(record.rows[0].history.length>0,'Committed battle events persisted');
  assert.ok(record.rows[0].history.some((e:any)=>e.roundStory?.version===3),
    'Dogman must persist one round-level story and original source events');
  assert.ok(record.rows[0].history.some((e:any)=>e.story?.version===2),
    'Dogman must save the shared story with actual engine events');
  assert.deepEqual((await request('GET',path)).body?.events,turn.body?.events,
    'Dogman story wording and numbers must survive a reload');
  assert.equal((await request('GET',base+id+'/dev/rewind-stage')).body?.canRewind,true,
    'Local developer rewind restores receipt-backed HP even after combat starts');
  const rewritten=await request('POST',base+id+'/dev/rewind-stage',owner,{expectedStage:6});
  assert.equal(rewritten.status,200,JSON.stringify(rewritten.body));
  assert.equal(rewritten.body?.stage,5);
  assert.equal(rewritten.body?.route,'/characters/'+id+'/bellrunner/dogman');
  const cleared=await db.query(
    'SELECT 1 FROM player_character_dogman_combat WHERE character_id=$1',[id]);
  assert.equal(cleared.rowCount,0,'Combat state and rounds are cleared atomically');
  const clearedReceipts=await db.query(
    'SELECT 1 FROM player_character_dogman_combat_receipts WHERE character_id=$1',[id]);
  assert.equal(clearedReceipts.rowCount,0,'Previously accepted action IDs cannot replay damage');
  const dialog=(await db.query<{state:{phase:string;stance:string|null;line:number;revision:number}}>(
    'SELECT state FROM player_character_bellrunner_dogman WHERE character_id=$1',[id])).rows[0].state;
  assert.equal(dialog.phase,'gate');
  assert.equal(dialog.stance,null);
  assert.equal(dialog.line,7);
  const after=await db.query<{major_skill_bonuses:Record<string,number>;coins:number;current_health:number;tutorial_stage:number}>(
    'SELECT major_skill_bonuses,coins,current_health,tutorial_stage FROM player_characters WHERE id=$1',[id]);
  assert.deepEqual(after.rows[0].major_skill_bonuses,bonuses);
  assert.equal(Number(after.rows[0].coins),20);
  assert.equal(after.rows[0].current_health,50);
  assert.equal(after.rows[0].tutorial_stage,5);
  const newStance=await request('POST',base+id+'/bellrunner/dogman',owner,{
    action:'step_street',expectedRevision:dialog.revision,requestId:randomUUID()});
  assert.equal(newStance.status,200,JSON.stringify(newStance.body));
  assert.equal(newStance.body?.stage,6,'Player can actually reselect the stance');
  const restarted=await request('POST',path,owner,{kind:'start',requestId:randomUUID()});
  assert.equal(restarted.status,200);
  assert.equal(restarted.body?.revision,0,'Fresh fight starts at revision zero');
  assert.equal(restarted.body?.distance,'near','New streetward stance is applied');
 }
});
test('Dogman victory and genuine defeat are saved separately without confiscating quest items',async()=>{
 for(const outcome of ['player_victory','player_defeat'] as const){
  const id=randomUUID();
  await db.query(
    "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Female','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',6,'NOT_STARTED')",
    [id,owner,'Outcome '+id.slice(0,8),'dog-outcome-'+id,JSON.stringify({Industry:3,Medicine:1})]);
  await db.query(
    'INSERT INTO player_character_bellrunner_dogman(character_id,revision,state) VALUES($1,4,$2::jsonb)',
    [id,JSON.stringify({revision:4,branch:'trauma',phase:'done',line:0,reply:'ask_orders',stance:'defend'})]);
  const path=base+id+'/bellrunner/combat';
  const opened=await request('POST',path,owner,{kind:'start',requestId:randomUUID()});
  assert.equal(opened.status,200);
  // Exactly one engine-determined terminal transition; only the fixture's
  // combatant HP is altered. No outcome flag is fabricated in storage.
  const key=outcome==='player_victory'?'enemy':'player';
  await db.query(
    'UPDATE player_character_dogman_combat SET state=jsonb_set(state,$2::text[],$3::jsonb) WHERE character_id=$1',
    [id,[''+key,'hp'],JSON.stringify(0)]);
  const ended=await request('POST',path,owner,{
    kind:'turn',expectedRevision:0,requestId:randomUUID(),action:{type:'guard'}
  });
  assert.equal(ended.status,200,JSON.stringify(ended.body));
  assert.equal(ended.body?.status,'finished');
  assert.equal(ended.body?.outcome,outcome);
  const persisted=await db.query<{outcome:string;state:{outcome:string};history:any[]}>(
    'SELECT outcome,state,history FROM player_character_dogman_combat WHERE character_id=$1',[id]);
  assert.equal(persisted.rows[0].outcome,outcome);
  assert.equal(persisted.rows[0].state.outcome,outcome);
  assert.ok(persisted.rows[0].history.some(x=>x.kind==='outcome'));
  const person=await db.query<{tutorial_stage:number;tutorial_status:string;current_health:number}>(
    'SELECT tutorial_stage,tutorial_status,current_health FROM player_characters WHERE id=$1',[id]);
  assert.equal(person.rows[0].tutorial_stage,6);
  assert.equal(person.rows[0].tutorial_status,'COMPLETED');
  assert.equal(person.rows[0].current_health,ended.body?.player?.hp);
  assert.equal((await request('POST',path,owner,{
    kind:'turn',expectedRevision:1,requestId:randomUUID(),action:{type:'guard'}
  })).status,422,'A saved finished encounter cannot be replayed for more damage');
  const rewind=await request('POST',base+id+'/dev/rewind-stage',owner,{expectedStage:6});
  assert.equal(rewind.status,200,JSON.stringify(rewind.body));
  const savedHealth=(await db.query<{current_health:number;tutorial_stage:number}>(
    'SELECT current_health,tutorial_stage FROM player_characters WHERE id=$1',[id])).rows[0];
  assert.equal(savedHealth.current_health,50,'Victory/defeat restores the exact original starting HP');
  assert.equal(savedHealth.tutorial_stage,5);
 }
});

test('Bellrunner Stage V: all branches keep Dogman dialogue and stance in one saved encounter',async()=>{
 for(const branch of ['contracts','trauma','machinery'] as const){
  for(const reply of ['ask_orders','keep_sheet','tell_him'] as const){
   const id=randomUUID(),name='Dogman QA '+id.slice(0,8);
   const bonuses={Industry:3,[branch==='contracts'?'Commerce':branch==='trauma'?'Medicine':'Mechanics']:1};
   await db.query(
    "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Male','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',5,'NOT_STARTED')",
    [id,owner,name,'dogman-'+id,JSON.stringify(bonuses)]);
   const prev={revision:10,branch,phase:'exited',openingLine:2,revelationLine:3,
    method:'trace_bell_rod',observation:'mark_pin_position',priority:null,
    journalFact:'The Stage IV finding remains intact.'};
   await db.query(
    'INSERT INTO player_character_bellrunner_second_job(character_id,revision,state) VALUES($1,$2,$3::jsonb)',
    [id,10,JSON.stringify(prev)]);
   const path=base+id+'/bellrunner/dogman';
   assert.equal((await request('GET',path,stranger)).status,404);
   assert.equal((await request('POST',path,null,
    {action:'continue',requestId:randomUUID(),expectedRevision:0})).status,401);
   let loaded=await request('GET',path,owner);
   assert.equal(loaded.status,200,JSON.stringify(loaded.body));
   assert.equal(loaded.body?.state?.branch,branch);
   assert.deepEqual(loaded.body?.availableActions,['continue']);
   let revision=0;
   async function command(action:string,requestId=randomUUID()){
    const response=await request('POST',path,owner,{
      action,expectedRevision:revision,requestId
    });
    assert.equal(response.status,200,action+': '+JSON.stringify(response.body));
    revision++;
    assert.equal(response.body?.state?.revision,revision);
    return response;
   }
   let first=await command('continue');
   const requestId=randomUUID();
   first=await command('continue',requestId);
   const replay=await request('POST',path,owner,{
    action:'continue',expectedRevision:revision-1,requestId
   });
   assert.deepEqual(replay.body,first.body);
   assert.equal((await request('POST',path,owner,{
    action:'use_cart',expectedRevision:revision-1,requestId
   })).status,409,'Request IDs cannot be reused for other actions');
   assert.equal((await request('POST',path,owner,{
    action:'continue',expectedRevision:revision-1,requestId:randomUUID()
   })).status,409,'Stale revisions cannot add dialogue beats');
   for(let i=1;i<DOGMAN_PAPERS_LENGTH-1;i++)await command('continue');
   loaded=await request('GET',path,owner);
   assert.deepEqual(loaded.body?.availableActions,['ask_orders','keep_sheet','tell_him']);
   assert.equal((await request('POST',path,owner,{
    action:'protect_bag',expectedRevision:revision,requestId:randomUUID()
   })).status,409,'Cannot skip the paperwork choice and start fighting');
   await command(reply);
   for(let i=0;i<DOGMAN_REPLY_LENGTH[reply];i++)await command('continue');
   for(let i=0;i<DOGMAN_DEMAND_LENGTH;i++)await command('continue');
   for(let i=0;i<DOGMAN_GATE_LENGTH-1;i++)await command('continue');
   loaded=await request('GET',path,owner);
   assert.deepEqual(loaded.body?.availableActions,['step_street','use_cart','protect_bag']);
   const endId=randomUUID();
   const exited=await command('use_cart',endId);
   assert.equal(exited.body?.stage,6);
   assert.equal(exited.body?.state?.phase,'done');
   assert.equal(exited.body?.state?.stance,'cart');
   assert.equal(exited.body?.state?.reply,reply);
   assert.equal(exited.body?.state?.branch,branch);
   assert.deepEqual(exited.body?.availableActions,[]);
   const endReplay=await request('POST',path,owner,{
    action:'use_cart',expectedRevision:revision-1,requestId:endId});
   assert.equal(endReplay.status,200);
   assert.deepEqual(endReplay.body,exited.body);
   assert.equal((await request('POST',path,owner,{
    action:'use_cart',expectedRevision:revision,requestId:randomUUID()
   })).status,409);
   const ch=(await db.query(
     'SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses FROM player_characters WHERE id=$1',[id])).rows[0];
   assert.equal(ch.tutorial_stage,6);
   assert.equal(ch.tutorial_status,'NOT_STARTED');
   assert.equal(Number(ch.coins),20);
   assert.deepEqual(ch.major_skill_bonuses,bonuses,'No second skill reward');
   const evidence=(await db.query('SELECT state FROM player_character_bellrunner_second_job WHERE character_id=$1',[id])).rows[0].state;
   assert.deepEqual(evidence,prev,'Stage IV findings remain untouched');
   const receipts=(await db.query<{n:number}>(
    'SELECT count(*)::int AS n FROM player_character_bellrunner_dogman_receipts WHERE character_id=$1',[id])).rows[0].n;
   assert.equal(receipts,revision,'Each accepted action stores one durable receipt');
  }
 }
});

test('Bellrunner Back to Stage 3 is always available across Stage 4 and never duplicates the skill',async()=>{
 const cases=[
  {branch:'contracts' as const,skill:'Commerce',point:'entry' as const},
  {branch:'trauma' as const,skill:'Medicine',point:'dialogue' as const},
  {branch:'machinery' as const,skill:'Mechanics',point:'inspection' as const},
  {branch:'contracts' as const,skill:'Commerce',point:'done' as const}
 ];
 for(const item of cases){
  const id=randomUUID(),name='BR Rewind '+id.slice(0,8);
  await db.query(
   "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) VALUES($1,$2,$3,$4,'Male','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',4,'NOT_STARTED')",
   [id,owner,name,'br-rewind-'+id,JSON.stringify({Industry:3,[item.skill]:1})]);
  await db.query(
   'INSERT INTO player_character_bellrunner_dispatch(character_id,revision,work_state) VALUES($1,17,$2::jsonb)',
   [id,JSON.stringify({phase:'final_notice_taken',route:'direct',noticesOrdered:true,receipt:'clear'})]);
  await db.query(
   'INSERT INTO player_character_bellrunner_wrong_bell(character_id,revision,state) VALUES($1,18,$2::jsonb)',
   [id,JSON.stringify({...INITIAL_WRONG_BELL,revision:18,phase:'committed',branch:item.branch})]);
  const endpoint=base+id+'/dev/rewind-stage';
  const jobUrl=base+id+'/bellrunner/second-job';
  let progress=0;
  async function work(action:string){
   const result=await request('POST',jobUrl,owner,{action,expectedRevision:progress,requestId:randomUUID()});
   assert.equal(result.status,200,item.branch+' '+item.point+' '+action+' '+JSON.stringify(result.body));
   progress++;
   return result;
  }
  const first=await request('GET',endpoint);
  assert.deepEqual(first.body,{enabled:true,canRewind:true,stage:4,targetStage:3},
   'The Stage 4 rewind button must appear before the first action');
  if(item.point!=='entry')await work('continue_opening');
  if(item.point==='inspection'){
   for(let n=1;n<STAGE_FOUR_OPENING_LENGTH.machinery;n++)await work('continue_opening');
   await work('inspect_safety_linkage');
  }
  if(item.point==='done'){
   for(let n=1;n<STAGE_FOUR_OPENING_LENGTH.contracts;n++)await work('continue_opening');
   await work('compare_shift_records');
   await work('inspect_absence_category');
   await work('enter_written_objection');
   for(let n=0;n<STAGE_FOUR_REVELATION_LENGTH.contracts;n++)await work('continue_revelation');
   await work('submit_certificate');
   assert.equal((await request('GET',jobUrl)).body?.state?.phase,'done');
  }
  if(item.point!=='entry'){
   const snapshot=await request('GET',endpoint);
   assert.deepEqual(snapshot.body,{enabled:true,canRewind:true,stage:4,targetStage:3},
    'The Back to Stage 3 button must remain available after saved Stage 4 commands');
  }
  assert.equal((await request('GET',endpoint,stranger)).status,404,
   'Stage rewind availability must be account scoped');
  assert.equal((await request('POST',endpoint,stranger,{expectedStage:4})).status,404,
   'Other accounts must never rewind the selected route');
  assert.equal((await request('POST',endpoint,owner,{expectedStage:3})).status,409,
   'Wrong-stage rewind must not run');
  const result=await request('POST',endpoint,owner,{expectedStage:4});
  assert.equal(result.status,200,JSON.stringify(result.body));
  assert.equal(result.body?.stage,3);
  assert.equal(result.body?.tutorialStatus,'IN_PROGRESS');
  assert.equal(result.body?.route,'/characters/'+id+'/bellrunner/wrong-bell');
  assert.equal(result.body?.coinDelta,0);
  const after=(await db.query<{
   tutorial_stage:number;tutorial_status:string;coins:number;
   major_skill_bonuses:Record<string,number>
  }>(
   'SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses FROM player_characters WHERE id=$1',
   [id])).rows[0];
  assert.equal(after.tutorial_stage,3);
  assert.equal(after.tutorial_status,'IN_PROGRESS');
  assert.equal(Number(after.coins),20);
  assert.equal(after.major_skill_bonuses[item.skill],0,
   'The original Stage 3 award is removed exactly once');
  assert.equal(after.major_skill_bonuses.Industry,3,'Other skills remain untouched');
  const predecessor=(await db.query<{state:{
   phase:string;branch:string|null;revision:number
  } }>(
   'SELECT state FROM player_character_bellrunner_wrong_bell WHERE character_id=$1',[id])).rows[0].state;
  assert.equal(predecessor.phase,'choice');
  assert.equal(predecessor.branch,null);
  assert.equal(predecessor.revision,19);
  const jobRow=await db.query(
   'SELECT character_id FROM player_character_bellrunner_second_job WHERE character_id=$1',[id]);
  assert.equal(jobRow.rowCount,0,'A rewound job cannot retain mid-stage state');
  const receipts=await db.query<{n:number}>(
   'SELECT count(*)::int AS n FROM player_character_bellrunner_second_job_receipts WHERE character_id=$1',[id]);
  assert.equal(receipts.rows[0].n,0,'Every stale Stage 4 replay receipt must be cleared');
  assert.equal((await request('POST',endpoint,owner,{expectedStage:4})).status,409,
   'Repeating rewind cannot deduct the skill again');
  assert.equal((await request('GET',endpoint)).body?.targetStage,2,
   'The Stage 3 rewind capability resumes for the previous worksite scene');
  const replay=await request('POST',base+id+'/bellrunner/wrong-bell',owner,{
   action:'choose_'+item.branch,expectedRevision:19,requestId:randomUUID()});
  assert.equal(replay.status,200,JSON.stringify(replay.body));
  assert.equal(replay.body?.state?.branch,item.branch);
  const skillAfter=(await db.query<{major_skill_bonuses:Record<string,number>}>(
   'SELECT major_skill_bonuses FROM player_characters WHERE id=$1',[id])).rows[0];
  assert.equal(skillAfter.major_skill_bonuses[item.skill],1,
   'Re-selecting the route awards +1 once, not two or zero');
  assert.equal((await request('GET',endpoint)).body?.targetStage,3,
   'After replaying the branch, Stage 4 again exposes Back to Stage 3');
 }
});

test('Equipment migration backfills existing starter items without duplicating or losing coins',async()=>{
 const rows=await db.query<{item_code:string;quantity:number;location:string;equipment_slot:string}>(
  'SELECT item_code,quantity,location,equipment_slot FROM player_character_item_instances WHERE character_id=$1 ORDER BY item_code',
  [legacyInventoryId]);
 assert.deepEqual(rows.rows.map(x=>[x.item_code,x.quantity,x.location,x.equipment_slot]),[
  ['basic_clothes',1,'equipped','torso'],['crude_small_bag',1,'equipped','back']
 ]);
 const original=(await db.query(
  'SELECT revision FROM player_character_inventory_state WHERE character_id=$1',
  [legacyInventoryId])).rows[0].revision;
 assert.equal(Number(original),1,'Migrating equipped items invalidates stale inventory tabs');
 await db.query('SELECT pall_seed_character_inventory($1)',[legacyInventoryId]);
 await db.query('SELECT pall_seed_character_inventory($1)',[legacyInventoryId]);
 for(const name of ['0012_equipment_slots.sql','0013_equipment_stats_and_clothing.sql']){
   const sql=readFileSync(resolve(root,'db/migrations',name),'utf8');
   await db.query(sql);
 }
 const again=await db.query(
  'SELECT revision FROM player_character_inventory_state WHERE character_id=$1',
  [legacyInventoryId]);
 assert.equal(Number(again.rows[0].revision),1,'Rerun must not rewrite equip history');
 const count=await db.query('SELECT count(*)::int AS count FROM player_character_item_instances WHERE character_id=$1',[legacyInventoryId]);
 assert.equal(count.rows[0].count,2);
 const ch=await db.query<{coins:string;starter_item_requirements:{name:string;quantity:number}[]}>(
  'SELECT coins,starter_item_requirements FROM player_characters WHERE id=$1',[legacyInventoryId]);
 assert.equal(Number(ch.rows[0].coins),20);
 assert.deepEqual(ch.rows[0].starter_item_requirements,[
  {name:'Daily Worker Clothes',quantity:1},{name:'Simple Bag',quantity:1}]);
});
test('Six origins start with exactly one equipped outfit and one equipped six-slot bag',async()=>{
 for(const origin of ['Millhand','Bellrunner','Squatter','Stitcher','Scrapper','Inkbound']){
  const id=randomUUID();
  await db.query(
   'INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9)',
   [id,owner,'Equipment '+origin,'equipment-'+id,'Female',origin,
    JSON.stringify({}),JSON.stringify([{name:'Daily Worker Clothes',quantity:1},
      {name:'Simple Bag',quantity:1}]),'Origin tutorial']
  );
  const owned=await db.query(
   'SELECT i.item_code,i.quantity,i.location,i.equipment_slot FROM player_character_item_instances i WHERE i.character_id=$1 ORDER BY i.item_code',[id]);
  assert.deepEqual(owned.rows.map(x=>[x.item_code,x.quantity,x.location,x.equipment_slot]),[
   ['basic_clothes',1,'equipped','torso'],['crude_small_bag',1,'equipped','back']
  ]);
  const state=await db.query(
   'SELECT revision FROM player_character_inventory_state WHERE character_id=$1',[id]);
  assert.equal(Number(state.rows[0].revision),0);
  await db.query('DELETE FROM player_characters WHERE id=$1',[id]);
  assert.equal((await db.query(
   'SELECT 1 FROM player_character_item_instances WHERE character_id=$1',[id])).rowCount,0);
 }
});
test('Inventory API shows separate equipment, 4+6 pack and authenticated locked chest',async()=>{
 const c=await character();
 const path=base+c.id+'/inventory';
 const response=await request('GET',path);
 assert.equal(response.status,200,JSON.stringify(response.body));
 const state=response.body!;
 assert.equal(state.revision,0);
 assert.equal(state.storageEnabled,false);
 assert.equal(state.pack.items.length,0);
 assert.equal(state.pack.slotsUsed,0);
 assert.equal(state.pack.maxSlots,10,'Four base + six from equipped Simple Bag');
 assert.equal(state.pack.maxVolumeL,17);
 assert.equal(state.pack.weightKg,2,'Outfit and equipped bag still count as carried weight');
 assert.equal(state.chest.maxSlots,24);
 assert.equal(state.chest.items.length,0);
 assert.equal(state.equipment.items.length,2);
 const outfit=state.equipment.items.find((x:any)=>x.code==='basic_clothes');
 const bag=state.equipment.items.find((x:any)=>x.code==='crude_small_bag');
 assert.equal(outfit.equipmentSlot,'torso');
 assert.equal(outfit.armour,0);
 assert.equal(outfit.name,'Daily Worker Clothes');
 assert.equal(outfit.description,
  "A sweat-stained shirt, rough trousers and boots worn thin at the soles. The cloth's stiff with old grime, the seams barely holding. They've seen too many long shifts and too few washes. Won't stop a blade or a club, but they'll keep the cold off. Mostly.");
 assert.equal(bag.equipmentSlot,'back');
 assert.equal(bag.carrySlotsBonus,6);
 assert.equal(bag.name,'Simple Bag');
 assert.equal(bag.description,
  "A battered canvas bag with a cracked leather strap and stitching that's coming apart. Smells of damp cloth, dust and old sweat. Holds a few tools, scraps or whatever else you've managed to get your hands on. Just don't trust it with anything too heavy.");
 assert.equal((await request('GET',path,stranger)).status,404);
 assert.equal((await request('GET',path,null)).status,401);
 assert.equal((await request('POST',path,stranger,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:bag.id,quantity:1,to:'home_chest'
 })).status,404);
 assert.equal((await request('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:bag.id,quantity:1,to:'home_chest'
 })).body!.error,'storage_context_required');
 // Outside the rented room the player can still remove and equip personal gear.
 const unequip=await request('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:bag.id,quantity:1,to:'pack'
 });
 assert.equal(unequip.status,200,JSON.stringify(unequip.body));
 assert.equal(unequip.body!.revision,1);
 assert.equal(unequip.body!.pack.items.length,1);
 assert.equal(unequip.body!.pack.maxSlots,4);
 const equip=await request('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:1,
  itemInstanceId:bag.id,slot:'back'
 });
 assert.equal(equip.status,200,JSON.stringify(equip.body));
 assert.equal(equip.body!.revision,2);
 assert.equal(equip.body!.pack.maxSlots,10);
 assert.equal((await request('GET',path)).body!.revision,2);
 assert.equal((await request('POST',path+'/storage-context',owner,{action:'open'})).body!.error,
  'storage_not_unlocked');
});

test('Home Chest context is character-scoped, revocable, expires, and never reveals remote contents',async()=>{
 const c=await character();
 const path=base+c.id+'/inventory';
 const context=path+'/storage-context';
 await db.query(
  "UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",[c.id]);
 await db.query(
  'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
  [c.id,JSON.stringify({phase:'COMPLETE',revision:3})]);
 await db.query(
  "INSERT INTO pall_item_definitions(code,name,category,stackable,max_stack,weight_kg,volume_l,quality_min,quality_max) VALUES('test_chest_lock','Locked Needle','component',FALSE,1,.001,.001,1,1) ON CONFLICT DO NOTHING");
 const itemId=randomUUID();
 await db.query(
  "INSERT INTO player_character_item_instances(id,character_id,item_code,location) VALUES($1,$2,'test_chest_lock','home_chest')",[itemId,c.id]);
 const outside=(await request('GET',path)).body!;
 assert.equal(outside.storageEnabled,false);
 assert.deepEqual(outside.chest.items,[]);
 assert.equal((await request('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:itemId,quantity:1,to:'pack'
 })).body!.error,'storage_context_required');
 assert.equal((await request('POST',context,stranger,{action:'open'})).status,404);
 const headers=await openStorageContext(c.id);
 const token=headers['x-pall-storage-context'];
 const inside=(await request('GET',path,owner,undefined,headers)).body!;
 assert.equal(inside.storageEnabled,true);
 assert.equal(inside.chest.items.length,1);
 assert.equal(inside.chest.items[0].id,itemId);
 assert.equal((await request('GET',path,stranger,undefined,headers)).status,404);
 const other=await character();
 assert.equal((await request('GET',base+other.id+'/inventory',owner,undefined,headers)).body!.storageEnabled,false);
 const closing=await request('POST',context,owner,{action:'close',token});
 assert.equal(closing.body!.closed,true);
 assert.equal((await request('GET',path,owner,undefined,headers)).body!.storageEnabled,false);
 assert.deepEqual((await request('GET',path)).body!.chest.items,[]);
 const second=await openStorageContext(c.id);
 await db.query(
  "UPDATE player_character_storage_context SET expires_at=NOW()-interval '1 minute' WHERE character_id=$1 AND token_hash=$2",
  [c.id,createHash('sha256').update(second['x-pall-storage-context']).digest('hex')]);
 assert.equal((await request('GET',path,owner,undefined,second)).body!.storageEnabled,false);
 assert.equal((await request('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:itemId,quantity:1,to:'pack'
 },second)).body!.error,'storage_context_required');
 assert.equal((await db.query('SELECT count(*)::int AS count FROM player_character_item_instances WHERE character_id=$1 AND id=$2',[c.id,itemId])).rows[0].count,1);
});
test('Chest/equipment transfers preserve identity, receipts, revisions and capacity',async()=>{
 const c=await character();
 const path=base+c.id+'/inventory';
 await db.query(
  "UPDATE player_characters SET tutorial_stage=8,tutorial_status='IN_PROGRESS' WHERE id=$1",[c.id]);
 await db.query(
  'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,0,$2::jsonb)',
  [c.id,JSON.stringify({phase:'HOME',revision:0})]);
 const headers=await openStorageContext(c.id);
 const chestRequest=(method:'GET'|'POST'|'DELETE',url:string,account:string|null=owner,
  body?:unknown)=>request(method,url,account,body,headers);
 const original=(await chestRequest('GET',path)).body!;
 const bag=original.equipment.items.find((x:any)=>x.code==='crude_small_bag');
 const key=randomUUID();
 const cmd={kind:'transfer',requestId:key,expectedRevision:0,
  itemInstanceId:bag.id,quantity:1,to:'home_chest'};
 const moved=await chestRequest('POST',path,owner,cmd);
 assert.equal(moved.status,200,JSON.stringify(moved.body));
 assert.equal(moved.body!.revision,1);
 assert.equal(moved.body!.pack.maxSlots,4);
 assert.equal(moved.body!.pack.maxVolumeL,5);
 assert.equal(moved.body!.chest.items[0].id,bag.id);
 assert.equal(moved.body!.equipment.items.length,1);
 assert.deepEqual((await chestRequest('POST',path,owner,cmd)).body,moved.body);
 assert.equal((await chestRequest('GET',path)).body!.chest.items.length,1);
 assert.equal((await chestRequest('POST',path,owner,{
  ...cmd,to:'pack'
 })).body!.error,'idempotency_key_reuse');
 assert.equal((await chestRequest('POST',path,owner,{
  ...cmd,requestId:randomUUID()
 })).body!.error,'stale_revision');
 assert.equal((await chestRequest('POST',path,owner,{
  ...cmd,requestId:randomUUID(),expectedRevision:1,qualityTier:5
 })).status,400);
 assert.equal((await chestRequest('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:1,
  itemInstanceId:bag.id,slot:'torso'
 })).body!.error,'slot_incompatible');
 const reequipped=await chestRequest('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:1,
  itemInstanceId:bag.id,slot:'back'
 });
 assert.equal(reequipped.status,200,JSON.stringify(reequipped.body));
 assert.equal(reequipped.body!.revision,2);
 assert.equal(reequipped.body!.pack.maxSlots,10);
 assert.equal(reequipped.body!.equipment.items.find((x:any)=>x.code==='crude_small_bag').id,bag.id);
 assert.equal(reequipped.body!.chest.items.length,0);
 const same=await chestRequest('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:2,
  itemInstanceId:bag.id,slot:'back'
 });
 assert.equal(same.body!.error,'already_equipped');
 const concurrent=(await Promise.all([randomUUID(),randomUUID()].map(requestId=>
  chestRequest('POST',path,owner,{...cmd,requestId,expectedRevision:2})
 ))).sort((a,b)=>a.status-b.status);
 assert.deepEqual(concurrent.map(x=>x.status),[200,409]);
 const after=(await chestRequest('GET',path)).body!;
 assert.equal(after.revision,3);
 assert.equal(after.pack.maxSlots,4);
 assert.equal(after.chest.items.length,1);
 const coins=await db.query('SELECT coins FROM player_characters WHERE id=$1',[c.id]);
 assert.equal(Number(coins.rows[0].coins),20);
});
async function stitcherFixture(){
 const id=randomUUID();
 await db.query(
  "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,current_health) VALUES($1,$2,$3,$4,'Female','Stitcher',$5::jsonb,'[]'::jsonb,'Cinder Row Infirmary',1,'NOT_STARTED',50)",
  [id,owner,'QA Stitcher '+id.slice(0,8),'stitcher-'+id,JSON.stringify({Medicine:3})]);
 return {id,path:base+id+'/stitcher/ward',rewind:base+id+'/dev/rewind-stage'};
}
async function stitcherCmd(path:string,action:string,s:{state:{revision:number}},key=randomUUID(),account:string|null=owner){
 const result=await request('POST',path,account,{
  action,expectedRevision:s.state.revision,requestId:key});
 assert.equal(result.status,200,action+': '+JSON.stringify(result.body));
 return result.body!;
}
test('Stitcher real PostgreSQL: Ward A/B, approved Claudia, three branch jobs, no wages/XP',async()=>{
 for(const [branch,steps,major] of [
  ['choose_trolley',['check_load','balance_load','route_wide','check_receiver'],'Industry'],
  ['choose_consent',['match_consent','check_medicine','attach_record','mark_disputed'],'Commerce'],
  ['choose_notes',['compare_admission','match_schedule','cross_reference','record_difference'],'Scholarship']
 ] as const){
  const c=await stitcherFixture();
  assert.equal((await request('GET',c.path,null)).status,401);
  assert.equal((await request('GET',c.path,stranger)).status,404);
  assert.equal((await request('POST',c.path,stranger,{
    action:'start',expectedRevision:0,requestId:randomUUID()
  })).status,404);
  let s=(await request('GET',c.path)).body!;
  assert.equal(s.started,false);assert.equal(s.state.stage,1);
  s=await stitcherCmd(c.path,'start',s);
  s=await stitcherCmd(c.path,'ask_linen',s);
  s=await stitcherCmd(c.path,'continue_intro',s);
  s=await stitcherCmd(c.path,'continue_intro',s);
  s=await stitcherCmd(c.path,'check_ward',s);
  s=await stitcherCmd(c.path,'begin_round',s);
  assert.equal(s.stage,2);
  s=await stitcherCmd(c.path,'inspect_b',s);
  s=await stitcherCmd(c.path,'inspect_a',s);
  s=await stitcherCmd(c.path,'order_dirty',s);
  s=await stitcherCmd(c.path,'prep_ready',s);
  s=await stitcherCmd(c.path,'dress_b',s);
  s=await stitcherCmd(c.path,'check_linen',s);
  s=await stitcherCmd(c.path,'discard_end',s);
  s=await stitcherCmd(c.path,'dress_a',s);
  s=await stitcherCmd(c.path,'inspect_finished',s);
  s=await stitcherCmd(c.path,'record_linen',s);
  s=await stitcherCmd(c.path,'report_claudia',s);
  s=await stitcherCmd(c.path,'continue_report',s);
  s=await stitcherCmd(c.path,'continue_report',s);
  s=await stitcherCmd(c.path,'close_round',s);
  assert.equal(s.stage,3);
  s=await stitcherCmd(c.path,'observe_bed',s);
  s=await stitcherCmd(c.path,'ask_patient',s);
  s=await stitcherCmd(c.path,'read_chart',s);
  s=await stitcherCmd(c.path,'confront_claudia',s);
  for(let i=0;i<STITCHER_CLAUDIA_LINES.length;i++)s=await stitcherCmd(c.path,'continue_claudia',s);
  const key=randomUUID(),previous=s.state.revision;
  const selected=await stitcherCmd(c.path,branch,s,key);
  assert.equal(selected.stage,4);assert.equal(selected.state.branch,branch.replace('choose_','')==='trolley'?'trolley':branch==='choose_consent'?'consent':'notes');
  const replay=await request('POST',c.path,owner,{action:branch,expectedRevision:previous,requestId:key});
  assert.equal(replay.status,200);assert.deepEqual(replay.body,selected);
  s=selected;
  assert.equal(s.majorSkillBonuses[major],1);
  assert.equal(s.majorSkillBonuses.Medicine,3);
  assert.equal(s.coins,20);
  s=await stitcherCmd(c.path,'continue_opening',s);
  s=await stitcherCmd(c.path,'continue_opening',s);
  for(const step of steps)s=await stitcherCmd(c.path,step,s);
  for(let i=0;i<STITCHER_LINES[s.state.branch as keyof typeof STITCHER_LINES].length;i++)
    s=await stitcherCmd(c.path,'continue_dialogue',s);
  assert.equal(s.state.phase,'finish');
  s=await stitcherCmd(c.path,'finish_job',s);
  assert.equal(s.stage,5);assert.equal(s.tutorialStatus,'IN_PROGRESS');
  assert.equal(s.coins,20);
  assert.equal(s.state.phase,'exited');
  // The witness hold precedes Owler; all Stage V actions use owner-scoped receipts.
  for(const action of ['ask_attendant','continue_attendant','continue_attendant',
    branch==='choose_trolley'?'check_transfer':branch==='choose_consent'?'fetch_claudia':'use_finding',
    'continue_witness','continue_witness'] as const)
    s=await stitcherCmd(c.path,action,s);
  assert.equal(s.state.phase,'hold');
  assert.equal(s.state.stage5Witnessed,true);
  assert.equal(s.state.stage5Hold,false);
  s=await stitcherCmd(c.path,'continue_hold',s);
  assert.equal(s.state.phase,'door');
  assert.equal(s.state.stage5Hold,true);
  for(const action of ['continue_owler','continue_owler','continue_owler','move_cart','continue_door'] as const)
    s=await stitcherCmd(c.path,action,s);
  assert.equal(s.state.phase,'fight_ready');
  assert.equal(s.state.stage5Preparation,'cart');
  assert.deepEqual(s.availableActions,[],'Stage VI combat cannot be forged');
  assert.equal(s.tutorialStatus,'IN_PROGRESS');
  assert.equal(s.coins,20);
  assert.equal(s.majorSkillBonuses[major],1);
  assert.equal((await request('GET',c.rewind)).body?.targetStage,4);
  const back=await request('POST',c.rewind,owner,{expectedStage:5});
  assert.equal(back.status,200,JSON.stringify(back.body));
  assert.equal(back.body?.stage,4);
  assert.equal((await request('GET',c.path)).body?.state.phase,'finish');
  assert.equal((await request('POST',c.rewind,owner,{expectedStage:5})).status,409);
  const afterJob=(await db.query<{coins:string|number;major_skill_bonuses:Record<string,number>;
      current_health:number;tutorial_stage:number}>(
   'SELECT coins,major_skill_bonuses,current_health,tutorial_stage FROM player_characters WHERE id=$1',[c.id])).rows[0];
  assert.equal(Number(afterJob.coins),20);assert.equal(afterJob.current_health,50);
  assert.equal(afterJob.major_skill_bonuses[major],1);
  const backTo3=await request('POST',c.rewind,owner,{expectedStage:4});
  assert.equal(backTo3.status,200,JSON.stringify(backTo3.body));
  assert.equal(backTo3.body?.stage,3);
  const after=(await request('GET',c.path)).body!;
  assert.equal(after.state.phase,'choose');
  assert.equal(after.state.branch,null);
  assert.equal(after.majorSkillBonuses[major],0);
  assert.equal(after.majorSkillBonuses.Medicine,3);
  assert.equal(after.coins,20);
  const chooseOther=await stitcherCmd(c.path,branch==='choose_notes'?'choose_trolley':'choose_notes',after);
  assert.equal(chooseOther.stage,4);
  assert.equal(chooseOther.majorSkillBonuses[branch==='choose_notes'?'Industry':'Scholarship'],1);
 }
});
test('Stitcher local Back to Stage 2 and Stage 1 never duplicate rewards, wages or medical supplies',async()=>{
 const c=await stitcherFixture();
 let s=(await request('GET',c.path)).body!;
 for(const action of ['start','continue_intro','check_ward','begin_round'])
  s=await stitcherCmd(c.path,action,s);
 assert.equal(s.stage,2);
 assert.equal((await request('GET',c.rewind)).body?.targetStage,1);
 const back=await request('POST',c.rewind,owner,{expectedStage:2});
 assert.equal(back.status,200,JSON.stringify(back.body));
 assert.equal((await request('GET',c.path)).body?.state.introLine,0);
 s=(await request('GET',c.path)).body!;
 for(const action of ['continue_intro','check_ward','begin_round',
   'inspect_a','inspect_b','order_bleeding','prep_cut','dress_a','check_linen',
   'trim_end','dress_b','inspect_finished','record_linen','report_claudia',
   'continue_report','continue_report','close_round'])
   s=await stitcherCmd(c.path,action,s);
 assert.equal(s.stage,3);
 assert.equal((await request('GET',c.rewind)).body?.targetStage,2);
 const rewind=await request('POST',c.rewind,owner,{expectedStage:3});
 assert.equal(rewind.status,200);assert.equal(rewind.body?.stage,2);
 s=(await request('GET',c.path)).body!;
 assert.equal(s.state.phase,'report');
 assert.equal(s.state.reportLine,0);
 assert.equal(s.majorSkillBonuses.Medicine,3);
 assert.deepEqual(Object.keys(s.majorSkillBonuses),['Medicine']);
 assert.equal(s.coins,20);
});

test('PostgreSQL enforces 10 equipped-bag slots, 4 bare slots and full chest',async()=>{
 const c=await character();
 const path=base+c.id+'/inventory';
 await db.query(
  "UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",[c.id]);
 await db.query(
  'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
  [c.id,JSON.stringify({phase:'COMPLETE',revision:3})]);
 await db.query(
  "INSERT INTO pall_item_definitions(code,name,category,stackable,max_stack,weight_kg,volume_l,quality_min,quality_max) VALUES('test_needle','Test Needle','component',FALSE,1,.001,.001,1,1) ON CONFLICT DO NOTHING");
 for(let i=0;i<10;i++)
  await db.query(
   "INSERT INTO player_character_item_instances(character_id,item_code,location) VALUES($1,'test_needle','pack')",[c.id]);
 const waiting=randomUUID();
 await db.query(
  "INSERT INTO player_character_item_instances(id,character_id,item_code,location) VALUES($1,$2,'test_needle','home_chest')",
  [waiting,c.id]);
 const headers=await openStorageContext(c.id);
 const chestRequest=(method:'GET'|'POST'|'DELETE',url:string,account:string|null=owner,
  body?:unknown)=>request(method,url,account,body,headers);
 const state=(await chestRequest('GET',path)).body!;
 assert.equal(state.pack.slotsUsed,10);
 assert.equal(state.pack.maxSlots,10);
 const denied=await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:waiting,quantity:1,to:'pack'
 });
 assert.equal(denied.body!.error,'pack_slots_exceeded');
 const bag=state.equipment.items.find((x:any)=>x.code==='crude_small_bag');
 assert.equal((await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:bag.id,quantity:1,to:'home_chest'
 })).body!.error,'pack_slots_exceeded');
 const chestFull=await db.query(
  "INSERT INTO player_character_item_instances(character_id,item_code,location) SELECT $1,'test_needle','home_chest' FROM generate_series(1,23)",
  [c.id]);
 assert.equal(chestFull.rowCount,23);
 const outfit=state.equipment.items.find((x:any)=>x.code==='basic_clothes');
 const blocked=await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:outfit.id,quantity:1,to:'home_chest'
 });
 assert.equal(blocked.body!.error,'chest_slots_exceeded');
 assert.equal((await chestRequest('GET',path)).body!.revision,0);
});
test('Stacking still splits and merges without duplication under equipment scheme',async()=>{
 const c=await character();
 const path=base+c.id+'/inventory';
 await db.query(
  "UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",[c.id]);
 await db.query(
  'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
  [c.id,JSON.stringify({phase:'COMPLETE',revision:3})]);
 await db.query(
  "INSERT INTO pall_item_definitions(code,name,category,stackable,max_stack,weight_kg,volume_l,quality_min,quality_max) VALUES('test_rivet','Test Rivet','component',TRUE,10,.100,.020,1,1) ON CONFLICT DO NOTHING");
 const itemId=randomUUID();
 await db.query(
  "INSERT INTO player_character_item_instances(id,character_id,item_code,location,quantity) VALUES($1,$2,'test_rivet','home_chest',8)",
  [itemId,c.id]);
 const headers=await openStorageContext(c.id);
 const chestRequest=(method:'GET'|'POST'|'DELETE',url:string,account:string|null=owner,
  body?:unknown)=>request(method,url,account,body,headers);
 const part=await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:itemId,quantity:3,to:'pack'
 });
 assert.equal(part.status,200,JSON.stringify(part.body));
 assert.equal(part.body!.chest.items.find((x:any)=>x.id===itemId).quantity,5);
 assert.equal(part.body!.pack.items.find((x:any)=>x.code==='test_rivet').quantity,3);
 const second=await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:1,
  itemInstanceId:itemId,quantity:5,to:'pack'
 });
 assert.equal(second.status,200,JSON.stringify(second.body));
 assert.equal(second.body!.pack.items.find((x:any)=>x.code==='test_rivet').quantity,8);
 assert.equal((await db.query(
  "SELECT sum(quantity)::int AS total FROM player_character_item_instances WHERE character_id=$1 AND item_code='test_rivet'",
  [c.id])).rows[0].total,8);
 await db.query(
  "INSERT INTO pall_item_definitions(code,name,category,stackable,max_stack,weight_kg,volume_l,quality_min,quality_max) VALUES('test_anvil','Test Anvil','component',FALSE,1,25,1,1,1) ON CONFLICT DO NOTHING");
 const heavyId=randomUUID();
 await db.query(
  "INSERT INTO player_character_item_instances(id,character_id,item_code,location) VALUES($1,$2,'test_anvil','home_chest')",
  [heavyId,c.id]);
 const heavy=await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:2,
  itemInstanceId:heavyId,quantity:1,to:'pack'
 });
 assert.equal(heavy.body!.error,'pack_capacity_exceeded');
 assert.equal((await chestRequest('GET',path)).body!.revision,2);
});

test('Equipment protection, weapon damage and maximum weight derive from equipped records',async()=>{
 const c=await character();
 const path=base+c.id+'/inventory';
 await db.query(
  "UPDATE player_characters SET tutorial_stage=8,tutorial_status='IN_PROGRESS' WHERE id=$1",[c.id]);
 await db.query(
  'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,0,$2::jsonb)',
  [c.id,JSON.stringify({phase:'HOME',revision:0})]);
 const headers=await openStorageContext(c.id);
 const chestRequest=(method:'GET'|'POST'|'DELETE',url:string,account:string|null=owner,
  body?:unknown)=>request(method,url,account,body,headers);
 const first=(await chestRequest('GET',path)).body!;
 assert.deepEqual(first.bonuses,{
  armour:0,weaponDamage:null,pallProtection:0,ashProtection:0,
  maxWeightKg:20,inventorySlots:10,maxVolumeL:17
 });
 await db.query(
  `INSERT INTO pall_item_definitions(code,name,category,equip_slot,stackable,max_stack,
      weight_kg,volume_l,armour_rating,damage_rating,pall_protection,ash_protection,
      carry_weight_bonus_kg)
   VALUES('test_protective_mask','Protective Mask','equipment','face',FALSE,1,
      .4,.2,2,0,4,3,2) ON CONFLICT DO NOTHING`);
 await db.query(
  `INSERT INTO pall_item_definitions(code,name,category,equip_slot,stackable,max_stack,
      weight_kg,volume_l,damage_rating)
   VALUES('test_short_blade','Short Blade','weapon','primary_weapon',FALSE,1,
      .5,.2,9) ON CONFLICT DO NOTHING`);
 const mask=randomUUID(),weapon=randomUUID();
 await db.query(
  "INSERT INTO player_character_item_instances(id,character_id,item_code,location) VALUES($1,$3,'test_protective_mask','home_chest'),($2,$3,'test_short_blade','home_chest')",
  [mask,weapon,c.id]);
 const worn=await chestRequest('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:0,
  itemInstanceId:mask,slot:'face'
 });
 assert.equal(worn.status,200,JSON.stringify(worn.body));
 assert.deepEqual(worn.body!.bonuses,{
  armour:2,weaponDamage:null,pallProtection:4,ashProtection:3,
  maxWeightKg:22,inventorySlots:10,maxVolumeL:17
 });
 const armed=await chestRequest('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:1,
  itemInstanceId:weapon,slot:'primary_weapon'
 });
 assert.equal(armed.status,200,JSON.stringify(armed.body));
 assert.equal(armed.body!.bonuses.weaponDamage,9);
 assert.equal((await chestRequest('GET',path)).body!.bonuses.weaponDamage,9);
 const removed=await chestRequest('POST',path,owner,{
  kind:'transfer',requestId:randomUUID(),expectedRevision:2,
  itemInstanceId:mask,quantity:1,to:'home_chest'
 });
 assert.equal(removed.status,200,JSON.stringify(removed.body));
 assert.deepEqual(removed.body!.bonuses,{
  armour:0,weaponDamage:9,pallProtection:0,ashProtection:0,
  maxWeightKg:20,inventorySlots:10,maxVolumeL:17
 });
 const refused=await chestRequest('POST',path,owner,{
  kind:'equip',requestId:randomUUID(),expectedRevision:3,
  itemInstanceId:mask,slot:'pants'
 });
 assert.equal(refused.status,400,'Composite clothing no longer exposes separate pants slot');
});
test('Stage 8 shared home: six Millhand route/outcome combinations complete once with no rewards',async()=>{
 for(const branch of ['restamp','contracts','records']){
  for(const outcome of ['player_victory','player_defeat']){
   const c=await character();
   const route=base+c.id+'/tutorial/home';
   await db.query(
     "UPDATE player_characters SET tutorial_stage=8,tutorial_status='NOT_STARTED',coins=10,current_health=50 WHERE id=$1",
     [c.id]
   );
   await db.query(
     'INSERT INTO player_character_missing_stamp(character_id,revision,state) VALUES($1,1,$2::jsonb)',
     [c.id,JSON.stringify({phase:'SELECTED',branch})]
   );
   await db.query(
     'INSERT INTO player_character_clinic(character_id,revision,state) VALUES($1,5,$2::jsonb)',
     [c.id,JSON.stringify({phase:'LEFT',revision:5,paid:true,outcome})]
   );
   const first=await request('GET',route);
   assert.equal(first.status,200,JSON.stringify(first.body));
   assert.equal(first.body!.needsStart,true);
   const startId=randomUUID();
   const startBody={kind:'start',requestId:startId};
   const opened=await request('POST',route,owner,startBody);
   assert.equal(opened.status,200,JSON.stringify(opened.body));
   assert.equal(opened.body!.phase,'HOME');
   assert.equal(opened.body!.branch,branch);
   assert.equal(opened.body!.outcome,outcome);
   assert.equal(opened.body!.homeId,'starter-rented-room');
   assert.equal(opened.body!.coins,10);
   assert.equal(opened.body!.rent,150);
   assert.equal(opened.body!.shortfall,140);
   assert.equal(opened.body!.noticeText,c.name+', you have to pay 150 coins in rent, or you are out. No discussion.');
   assert.equal((await request('POST',route,owner,startBody)).body!.revision,0,
     'Duplicate start returns exact prior receipt');
   assert.equal((await request('GET',route,stranger)).status,404);
   assert.equal((await request('GET',route,null)).status,401);
   const spoof=await request('POST',route,owner,{
     kind:'action',requestId:randomUUID(),expectedRevision:0,
     action:'finish',rent:0
   });
   assert.equal(spoof.status,400,'No client-defined rent or action shortcut');
   assert.equal((await request('POST',route,owner,{
     kind:'action',requestId:randomUUID(),expectedRevision:0,action:'finish'
   })).status,409,'Cannot skip straight to completion');
   let state=opened.body!;
   for(const retired of ['travel','enter']){
     assert.equal((await request('POST',route,owner,{
       kind:'action',requestId:randomUUID(),expectedRevision:0,action:retired
     })).status,400,'Removed city/door actions cannot be invoked by clients');
   }
   for(const [action,phase] of [
     ['read_notice','NOTICE'],['put_down','SPEECH'],['finish','COMPLETE']
   ]){
     const requestId=randomUUID();
     const body={kind:'action',requestId,expectedRevision:state.revision,action};
     const advanced=await request('POST',route,owner,body);
     assert.equal(advanced.status,200,JSON.stringify(advanced.body));
     state=advanced.body!;
     assert.equal(state.phase,phase);
     assert.equal((await request('POST',route,owner,body)).body!.revision,state.revision,
       'Same request does not advance twice');
     assert.equal((await request('GET',route)).body!.phase,phase,
       'Phase must survive server reload');
     assert.equal((await request('POST',route,owner,{
       kind:'action',requestId:randomUUID(),expectedRevision:state.revision-1,action
     })).status,409,'Stale revision cannot advance');
   }
   assert.equal(state.completed,true);
   assert.equal(state.revision,3);
   const entry=await request('GET',base+c.id+'/free-play');
   assert.deepEqual(entry,{status:200,body:{unlocked:true,announcementSeen:false}},
     'Every Millhand branch/outcome unlocks exactly the same Free Play boundary');
   assert.equal((await request('POST',route,owner,{
     kind:'action',requestId:randomUUID(),expectedRevision:state.revision,action:'finish'
   })).status,409,'Cannot complete again');
   const finalChar=await db.query<{
     tutorial_stage:number;tutorial_status:string;coins:string|number;
     major_skill_bonuses:Record<string,number>;current_health:number
   }>('SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses,current_health FROM player_characters WHERE id=$1',[c.id]);
   assert.equal(finalChar.rows[0].tutorial_stage,8);
   assert.equal(finalChar.rows[0].tutorial_status,'COMPLETED');
   assert.equal(Number(finalChar.rows[0].coins),10,'Home makes no coin transaction');
   assert.deepEqual(finalChar.rows[0].major_skill_bonuses,{Craftsmanship:3,Industry:1});
   assert.equal(finalChar.rows[0].current_health,50,'No second healing');
   const savedClinic=await db.query<{state:Record<string,any>}>(
     'SELECT state FROM player_character_clinic WHERE character_id=$1',[c.id]);
   assert.equal(savedClinic.rows[0].state.outcome,outcome,'Clinic history is untouched');
  }
 }
});

test('J1.1 Stage VIII handoff preserves non-full fractional values and replays once',async()=>{
 const c=await character();
 const route=base+c.id+'/tutorial/home';
 const initialCondition={stamina:12.25,composure:7.5,fatigue:94.75,stress:68.125};
 const state={revision:2,phase:'SPEECH',homeId:'starter-rented-room',origin:'Millhand',branch:'restamp',outcome:'player_victory',condition:initialCondition};
 await db.query("UPDATE player_characters SET tutorial_stage=8,tutorial_status='IN_PROGRESS' WHERE id=$1",[c.id]);
 await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,2,$2::jsonb)',[c.id,JSON.stringify(state)]);
 assert.equal((await db.query('SELECT 1 FROM player_character_condition WHERE character_id=$1',[c.id])).rowCount,0);
 const command={kind:'action',requestId:randomUUID(),action:'finish',expectedRevision:2};
 const results=await Promise.all([request('POST',route,owner,command),request('POST',route,owner,command)]);
 assert.deepEqual(results[0],results[1]);assert.equal(results[0].status,200,JSON.stringify(results[0].body));
 assert.deepEqual(results[0].body?.condition,initialCondition);
 const stored=(await db.query('SELECT * FROM player_character_condition WHERE character_id=$1',[c.id])).rows[0];
 assert.equal(stored.revision,'0');
 assert.deepEqual([stored.stamina_units,stored.composure_units,stored.fatigue_units,stored.stress_units],Object.values(initialCondition).map(value=>value*CONDITION_UNITS_PER_POINT));
 assert.deepEqual((await request('GET',route)).body?.condition,initialCondition);
 assert.equal((await request('GET',route,stranger)).status,404);
 assert.equal((await db.query('SELECT 1 FROM player_character_condition WHERE character_id=$1',[c.id])).rowCount,1);
});

test('Stage 8 bed Rest is persistent, replay-safe, and available after tutorial completion',async()=>{
 const c=await character();
 const route=base+c.id+'/tutorial/home';
 const discharge={hp:43,hpMax:50,stamina:12,composure:7,fatigue:94,
   stress:68,momentum:5,bleed:2,wounds:[{type:'cut',zone:'limbs'}]};
 await db.query(
   "UPDATE player_characters SET tutorial_stage=8,tutorial_status='NOT_STARTED',coins=10,current_health=43 WHERE id=$1",
   [c.id]
 );
 await db.query(
   'INSERT INTO player_character_missing_stamp(character_id,revision,state) VALUES($1,1,$2::jsonb)',
   [c.id,JSON.stringify({phase:'SELECTED',branch:'restamp'})]
 );
 await db.query(
   'INSERT INTO player_character_clinic(character_id,revision,state) VALUES($1,5,$2::jsonb)',
   [c.id,JSON.stringify({phase:'LEFT',revision:5,paid:true,
     outcome:'player_victory',after:discharge})]
 );
 const started=await request('POST',route,owner,{kind:'start',requestId:randomUUID()});
 assert.equal(started.status,200,JSON.stringify(started.body));
 assert.equal(started.body!.phase,'HOME');
 assert.equal((await db.query('SELECT 1 FROM player_character_condition WHERE character_id=$1',[c.id])).rowCount,0);
 assert.deepEqual(started.body!.condition,
   {stamina:12,composure:7,fatigue:94,stress:68},
   'Real clinic discharge, not a fabricated reset, starts home resources');
 const spoof=await request('POST',route,owner,{
   kind:'action',requestId:randomUUID(),action:'rest',expectedRevision:0,
   stamina:999,health:999
 });
 assert.equal(spoof.status,400,'Client cannot set resource amounts');
 const key=randomUUID();
 const command={kind:'action',requestId:key,action:'rest',expectedRevision:0};
 const rested=await request('POST',route,owner,command);
 assert.equal(rested.status,200,JSON.stringify(rested.body));
 assert.deepEqual(rested.body!.condition,
   {stamina:100,composure:100,fatigue:0,stress:0});
 assert.equal(rested.body!.phase,'HOME');
 assert.equal(rested.body!.revision,1);
 assert.equal((await request('POST',route,owner,command)).body!.revision,1,
   'A replay of the same Rest request must not create an extra turn');
 assert.equal((await request('POST',route,owner,{
   ...command,requestId:randomUUID()
 })).status,409,'A stale request must never mutate saved Rest');
 assert.deepEqual((await request('GET',route)).body!.condition,
   {stamina:100,composure:100,fatigue:0,stress:0},
   'Rest must survive reload from PostgreSQL');
 assert.equal((await request('POST',route,stranger,{
   kind:'action',requestId:randomUUID(),expectedRevision:1,action:'rest'
 })).status,404,'Another account cannot rest this character');
 let rev=1;
 for(const action of ['read_notice','put_down','finish']){
   const reply=await request('POST',route,owner,{
     kind:'action',requestId:randomUUID(),action,expectedRevision:rev
   });
   assert.equal(reply.status,200,JSON.stringify(reply.body));
   rev=reply.body!.revision;
 }
 assert.equal(rev,4);
 assert.equal((await request('GET',route)).body!.completed,true);
 const handedOff=(await db.query('SELECT * FROM player_character_condition WHERE character_id=$1',[c.id])).rows[0];
 assert.equal(handedOff.stamina_units,MAX_CONDITION_UNITS);assert.equal(handedOff.revision,'0');
 // Lower condition in a test fixture so premature recovery is observable.
 const tired={stamina:21,composure:18,fatigue:55,stress:48};
 await db.query('UPDATE player_character_condition SET stamina_units=$2,composure_units=$3,fatigue_units=$4,stress_units=$5 WHERE character_id=$1',
  [c.id,...Object.values(tired).map(value=>value*CONDITION_UNITS_PER_POINT)]);
 const restCommand={kind:'action',requestId:randomUUID(),expectedRevision:rev,action:'rest'};
 const afterComplete=await request('POST',route,owner,restCommand);
 assert.equal(afterComplete.status,200,JSON.stringify(afterComplete.body));
 assert.equal(afterComplete.body!.phase,'COMPLETE');
 assert.equal(afterComplete.body!.completed,true);
 assert.equal(afterComplete.body!.revision,5);
 assert.deepEqual(afterComplete.body!.condition,tired,'Start must not restore condition');
 assert.equal(afterComplete.body!.activity.key,'home.rest');
 assert.equal(afterComplete.body!.activity.completedAt,null);
 assert.equal(Date.parse(afterComplete.body!.activity.endsAt)-Date.parse(afterComplete.body!.activity.startedAt),30000);
 assert.deepEqual((await request('POST',route,owner,restCommand)).body,afterComplete.body,'Duplicate start returns the original receipt');
 assert.equal((await request('POST',route,owner,{...restCommand,requestId:randomUUID(),expectedRevision:5})).body?.error,'activity_in_progress');
 assert.equal((await request('POST',route,owner,{...restCommand,requestId:randomUUID(),expectedRevision:5,action:'pay_rent'})).body?.error,'activity_in_progress');
 assert.deepEqual((await request('GET',route)).body!.condition,tired);
 const duringDebug=await request('GET',route,owner,undefined,{cookie:'pall_timed_actions=off'});
 assert.equal(duringDebug.body?.activity.completedAt,null,'Toggling does not change an existing activity');
 assert.equal((await request('GET',route,stranger)).status,404);
 const freePlay=base+c.id+'/free-play';
 assert.equal((await request('POST',freePlay+'/announcement',owner,{})).status,200);
 const map=await request('GET',freePlay+'/city');
 assert.equal(map.body?.activity.id,restCommand.requestId);
 assert.equal(map.body?.activity.location,'Home');
 assert.equal(map.body?.notifications.unread,0);
 assert.equal((await request('GET',freePlay+'/activity',stranger)).status,404);
 assert.equal((await request('GET',freePlay+'/activity')).body?.activity.id,restCommand.requestId);
 assert.equal((await request('GET',base+c.id+'/inventory')).status,200);
 const storage=await request('POST',base+c.id+'/inventory/storage-context',owner,{action:'open'});
 assert.equal(storage.status,200);
 const inventory=base+c.id+'/inventory';
 const inspection=await request('GET',inventory,owner,undefined,{'x-pall-storage-context':storage.body!.token});
 assert.equal(inspection.status,200);assert.equal(inspection.body?.storageEnabled,true);
 assert.equal((await request('POST',inventory,owner,{kind:'transfer',requestId:randomUUID(),expectedRevision:0,itemInstanceId:randomUUID(),quantity:1,to:'home_chest'})).body?.error,'activity_in_progress');
 assert.equal((await request('POST',inventory,owner,{kind:'equip',requestId:randomUUID(),expectedRevision:0,itemInstanceId:randomUUID(),slot:'torso'})).body?.error,'activity_in_progress');
 assert.equal((await request('POST',freePlay+'/city/travel',owner,{destinationId:'job-board',expectedRevision:0,requestId:randomUUID()})).body?.error,'activity_in_progress');
 // Only the isolated QA database clock fixture is changed; no production shortcut.
 await db.query("UPDATE player_character_activity SET started_at=NOW()-INTERVAL '40 seconds',ends_at=NOW()-INTERVAL '10 seconds' WHERE character_id=$1",[c.id]);
 const arrivals=await Promise.all([request('GET',route),request('GET',route),request('GET',freePlay+'/city')]);
 assert.deepEqual(arrivals.slice(0,2).map(r=>r.body?.revision),[6,6]);
 for(const result of arrivals.slice(0,2)){
   assert.deepEqual(result.body?.condition,{stamina:100,composure:100,fatigue:0,stress:0});
   assert.ok(result.body?.activity.completedAt);
 }
 assert.equal((await request('GET',route)).body?.revision,6,'Completion is applied once');
 const recovered=(await db.query('SELECT * FROM player_character_condition WHERE character_id=$1',[c.id])).rows[0];
 assert.equal(recovered.stamina_units,MAX_CONDITION_UNITS);assert.equal(recovered.revision,'1');
 const historical=(await db.query('SELECT state FROM player_character_tutorial_home WHERE character_id=$1',[c.id])).rows[0].state;
 assert.deepEqual(historical.condition,{stamina:100,composure:100,fatigue:0,stress:0},'Home remains a historical snapshot');
 const status=await request('GET',freePlay+'/activity');
 assert.equal(status.body?.notifications.unread,1);
 assert.equal(status.body?.notifications.items[0].id,'activity.completed:'+restCommand.requestId);
 assert.equal(status.body?.stamina,100);
 assert.equal((await request('POST',freePlay+'/notifications/read',stranger,{})).status,404);
 const read=await request('POST',freePlay+'/notifications/read',owner,{});
 assert.equal(read.body?.notifications.unread,0);
 assert.ok(read.body?.notifications.items[0].readAt);
 assert.equal((await request('GET',freePlay+'/activity')).body?.notifications.items.length,1);
 assert.equal((await request('POST',route,owner,{
   kind:'action',requestId:randomUUID(),expectedRevision:6,action:'finish'
 })).status,409,'Bed rest never reopens an already completed tutorial');
 const char=await db.query<{current_health:number;coins:string|number;
   tutorial_status:string;tutorial_stage:number}>(
   'SELECT current_health,coins,tutorial_status,tutorial_stage FROM player_characters WHERE id=$1',
   [c.id]
 );
 assert.equal(char.rows[0].current_health,43,'Rest is not Health healing');
 assert.equal(Number(char.rows[0].coins),10,'Rest has no coin side effect');
 assert.equal(char.rows[0].tutorial_status,'COMPLETED');
 assert.equal(char.rows[0].tutorial_stage,8);
 const clinic=await db.query<{state:{after:typeof discharge}}>(
   'SELECT state FROM player_character_clinic WHERE character_id=$1',[c.id]
 );
 assert.deepEqual(clinic.rows[0].state.after,discharge,
   'Rest cannot alter injuries or Stage 7 clinic history');
 // Debug completion goes through the real condition owner and normal receipt.
 await db.query('UPDATE player_character_condition SET stamina_units=$2,composure_units=$3,fatigue_units=$4,stress_units=$5 WHERE character_id=$1',
  [c.id,...Object.values(tired).map(value=>value*CONDITION_UNITS_PER_POINT)]);
 const instantCommand={kind:'action',requestId:randomUUID(),expectedRevision:6,action:'rest'};
 const debugHeaders={cookie:'pall_timed_actions=off'};
 const instant=await request('POST',route,owner,instantCommand,debugHeaders);
 assert.equal(instant.status,200,JSON.stringify(instant.body));
 assert.equal(instant.body?.revision,8);
 assert.ok(instant.body?.activity.completedAt);
 assert.deepEqual(instant.body?.condition,{stamina:100,composure:100,fatigue:0,stress:0});
 assert.deepEqual((await request('POST',route,owner,instantCommand)).body,instant.body,'Receipt remains replay-safe after time is switched back on');
 assert.equal((await db.query('SELECT revision FROM player_character_condition WHERE character_id=$1',[c.id])).rows[0].revision,'2');
 assert.equal((await request('GET',freePlay+'/activity')).body?.notifications.items.length,1,'Instant rest is below the notification threshold');
});

test('Stage 8 refuses entry without completed clinic or earlier tutorial state',async()=>{
 const c=await character();
 const route=base+c.id+'/tutorial/home';
 assert.equal((await request('GET',route)).status,409);
 await db.query(
   "UPDATE player_characters SET tutorial_stage=8,tutorial_status='NOT_STARTED' WHERE id=$1",[c.id]);
 assert.equal((await request('POST',route,owner,{kind:'start',requestId:randomUUID()})).status,409);
 assert.equal((await request('GET',route)).status,409);
});

test('Welcome is persisted per character and never unlocks tutorial gameplay itself',async()=>{
  const first=await character(owner);
  const second=await character(owner);
  const path=base+first.id+'/welcome';
  const initial=await request('GET',base+first.id);
  assert.equal(initial.status,200);
  assert.equal(initial.body!.character.welcomeSeen,false,'New character must require welcome');
  assert.equal((await request('POST',path,null,{})).status,401);
  assert.equal((await request('POST',path,stranger,{})).status,404);
  assert.equal((await request('POST',path,owner,{unexpected:true})).status,400);
  const acknowledge=await request('POST',path,owner,{});
  assert.equal(acknowledge.status,200,JSON.stringify(acknowledge.body));
  assert.equal(acknowledge.body!.welcomeSeen,true);
  assert.equal((await request('POST',path,owner,{})).status,200,
    'Retry must be safe and idempotent');
  const checked=await request('GET',base+first.id);
  assert.equal(checked.body!.character.welcomeSeen,true);
  assert.equal(checked.body!.character.tutorial.stage,6,
    'Welcome may not modify stage or give any gameplay progress');
  const other=await request('GET',base+second.id);
  assert.equal(other.body!.character.welcomeSeen,false,
    'Acknowledging one character must not dismiss another');
  // Re-running the additive migration must not silently mark newly created
  // but still unread characters as already introduced.
  await db.query(readFileSync(resolve(root,'db/migrations','0009_character_welcome.sql'),'utf8'));
  assert.equal((await request('GET',base+second.id)).body!.character.welcomeSeen,false,
    'Migration rerun must preserve an unread welcome on a new character');
  const reset=await request('POST',base+first.id+'/dev/reset-welcome',owner,{});
  assert.equal(reset.status,200,JSON.stringify(reset.body));
  assert.equal(reset.body!.welcomeSeen,false);
  assert.equal((await request('GET',base+first.id)).body!.character.welcomeSeen,false);
  assert.equal((await request('POST',path,owner,{})).body!.welcomeSeen,true,
    'Explicit reset must permit exactly one new acknowledgement');
});

test('Combat rules report exact unarmed ranges and saved Chronicle action identities',async()=>{
  const c=await character(owner,'brace');
  const initial=await start(c);
  assert.equal(initial.rules.weaponLabel,'Unarmed — fists');
  assert.equal(initial.rules.unarmed,true);
  assert.deepEqual(initial.rules.strikeDamage,{min:4,max:8});
  assert.deepEqual(initial.rules.techniqueDamage,{min:8,max:12});
  assert.deepEqual(initial.rules.accuracy,{head:40,torso:70,limbs:55});
  assert.equal(initial.rules.openingDamageBonus,0);
  assert.equal(initial.rules.guardMitigationPercent,'30–60');
  assert.equal(initial.rules.guardReductionMinPercent,30);
  assert.equal(initial.rules.guardReductionMaxPercent,60);
  assert.deepEqual(initial.rules.enemyStrikeDamage,{min:14,max:17});
  assert.deepEqual(initial.rules.guardedEnemyStrikeDamage,{min:6,max:12});
  assert.equal(initial.rules.repositionUsesDistance,true);
  const guarded=await turn(c,initial,{type:'guard'});
  assert.equal(guarded.status,200,JSON.stringify(guarded.body));
  const playerGuard=guarded.body!.turnEvents.find((e:any)=>
    e.kind==='guard'&&e.actor==='player');
  assert.equal(playerGuard?.actionType,'guard');
  const foeAction=guarded.body!.turnEvents.find((e:any)=>
    e.actor==='enemy'&&['damage','miss','guard','move','technique'].includes(e.kind));
  if(foeAction){
    assert.ok(['attack','technique','guard','move'].includes(foeAction.actionType),
      'Enemy actions need their genuine saved type, not guessed labels');
    if(foeAction.kind==='damage'||foeAction.kind==='miss')
      assert.ok(['torso','head','limbs'].includes(foeAction.actionDetail),
        'An actual enemy strike must identify its target');
  }
  const persisted=await request('GET',c.path);
  assert.equal(persisted.status,200);
  assert.deepEqual(persisted.body!.events,guarded.body!.events,
    'Action metadata and versioned story remain unchanged across reloads');
  assert.ok(guarded.body!.turnEvents.some((e:any)=>e.roundStory?.version===3),
    'Flint must persist the round Chronicle in the same turn receipt');
  assert.ok(guarded.body!.turnEvents.some((e:any)=>e.story?.version===2),
    'Flint must save the shared story inside the committed turn');
  assert.ok(guarded.body!.turnEvents.every((e:any)=>!e.story||
    typeof e.story.line==='string'),
    'Every narrated Flint event retains a readable main sentence');
  const recovered=await turn(c,guarded.body!,{type:'recover',mode:'breath'});
  assert.equal(recovered.status,200,JSON.stringify(recovered.body));
  assert.ok(recovered.body!.turnEvents.some((e:any)=>
    e.kind==='recovery'&&e.actor==='player'&&
    e.actionType==='recover'&&e.actionDetail==='breath'),
    'Recovery must carry its actual actor and option, not an inferred generic tag');
});

test('Focused Stance is an authenticated, replay-safe action with visible three-turn accuracy',async()=>{
  const c=await character(owner,'brace');
  let initial=await start(c);
  assert.equal(initial.rules.focus.cost,10);
  assert.equal(initial.rules.focus.duration,3);
  assert.equal(initial.rules.focus.accuracyBonusPercent,10);
  assert.equal(initial.rules.focus.remaining,0);
  assert.ok(initial.legalActions.includes('focus'));
  const malformed=await turn(c,initial,{type:'focus',accuracyBonusPercent:99});
  assert.equal(malformed.status,400,'No client-controlled focus duration or accuracy');
  assert.equal((await request('GET',c.path)).body!.revision,initial.revision);
  // A guarding enemy produces no attack-triggered Opening during activation.
  await db.query(
    "UPDATE player_character_flint_combat SET state=jsonb_set(state,'{intent}',$2::jsonb) WHERE character_id=$1",
    [c.id,JSON.stringify({type:'guard',speed:10,signal:'watchful',
      tell:'Flint holds his guard while watching you.'})]
  );
  initial=(await request('GET',c.path)).body!;
  const activated=await turn(c,initial,{type:'focus'});
  assert.equal(activated.status,200,JSON.stringify(activated.body));
  const focused=activated.body!;
  assert.equal(focused.player.composure,initial.player.composure-10);
  assert.equal(focused.player.stamina,initial.player.stamina);
  assert.equal(focused.rules.focus.remaining,3);
  assert.equal(focused.player.focusedTurnsRemaining,3);
  assert.equal(focused.rules.accuracy.torso,80);
  assert.ok(!focused.legalActions.includes('focus'),'Cannot restack Focused Stance');
  assert.ok(focused.turnEvents.some((e:any)=>
    e.kind==='focus'&&e.actor==='player'&&e.actionType==='focus'&&
    e.actionName===undefined),'Chronicle stores the truthful focus action type');
  assert.equal((await request('GET',c.path)).body!.rules.focus.remaining,3);
  const blocked=await turn(c,focused,{type:'focus'});
  assert.equal(blocked.status,422);
  assert.equal((await request('GET',c.path)).body!.revision,focused.revision);
  const guarded=await turn(c,focused,{type:'guard'});
  assert.equal(guarded.status,200,JSON.stringify(guarded.body));
  assert.equal(guarded.body!.rules.focus.remaining,2);
  assert.equal(guarded.body!.player.composure,focused.player.composure);
});

test('Fatigue legal actions and server accuracy match committed saves at 70, 100 and zero Stamina',async()=>{
  const c=await character(owner,'brace');
  await start(c);
  await db.query(
    "UPDATE player_character_flint_combat SET state=jsonb_set(state,'{player,fatigue}','70'::jsonb) WHERE character_id=$1",
    [c.id]
  );
  let snapshot=(await request('GET',c.path)).body!;
  assert.deepEqual(snapshot.legalActions,['move','recover'],
    'At 70 the API must not advertise Attack, Guard or Press Advantage');
  assert.equal(snapshot.rules.fatigue.currentAccuracyLoss,21);
  assert.equal(snapshot.rules.accuracy.torso,49,'70 Fatigue changes actual accuracy');
  const invalid=await turn(c,snapshot,{type:'attack',zone:'torso'});
  assert.equal(invalid.status,422);
  assert.equal((await request('GET',c.path)).body!.revision,snapshot.revision,
    'A forbidden action must not change the saved round');
  let recovered=await turn(c,snapshot,{type:'recover',mode:'breath'});
  assert.equal(recovered.status,200,JSON.stringify(recovered.body));
  assert.equal(recovered.body!.player.fatigue,40);
  assert.equal(recovered.body!.player.stamina,Math.min(100,snapshot.player.stamina+10));
  assert.equal(recovered.body!.rules.fatigue.recovery,15,
    'Below 50 Fatigue, the next recovery uses the lower-Fatigue tier');
  assert.ok(recovered.body!.legalActions.includes('guard'));
  assert.ok(recovered.body!.legalActions.includes('attack'));
  await db.query(
    "UPDATE player_character_flint_combat SET state=jsonb_set(state,'{player,fatigue}','100'::jsonb) WHERE character_id=$1",
    [c.id]
  );
  snapshot=(await request('GET',c.path)).body!;
  assert.deepEqual(snapshot.legalActions,['recover']);
  assert.equal((await turn(c,snapshot,{type:'move',to:'side'})).status,422);
  recovered=await turn(c,snapshot,{type:'recover',mode:'nerves'});
  assert.equal(recovered.status,200,JSON.stringify(recovered.body));
  assert.equal(recovered.body!.player.fatigue,70);
  assert.deepEqual(recovered.body!.legalActions,['move','recover']);

  // Old stored intent from before the lock must not execute for a tired NPC.
  await db.query(
    "UPDATE player_character_flint_combat SET state=jsonb_set(state,'{enemy,fatigue}','100'::jsonb) WHERE character_id=$1",
    [c.id]
  );
  snapshot=(await request('GET',c.path)).body!;
  assert.equal(snapshot.intentType,'exhausted');
  assert.match(snapshot.enemyIntent,/breathes hard/);
  const enemyRest=await turn(c,snapshot,{type:'recover',mode:'breath'});
  assert.equal(enemyRest.status,200,JSON.stringify(enemyRest.body));
  assert.equal(enemyRest.body!.enemy.fatigue,70);
  assert.ok(!enemyRest.body!.turnEvents.some((e:any)=>
    e.actor==='enemy'&&e.kind==='damage'),
    'An old NPC attack cannot bypass exhausted-state restrictions');

  const other=await character(owner,'brace');
  await start(other);
  await db.query(
    "UPDATE player_character_flint_combat SET state=jsonb_set(jsonb_set(state,'{player,stamina}','0'::jsonb),'{player,fatigue}','69'::jsonb) WHERE character_id=$1",
    [other.id]
  );
  snapshot=(await request('GET',other.path)).body!;
  assert.equal(snapshot.rules.fatigue.currentAccuracyLoss,18);
  const overdraft=await turn(other,snapshot,{type:'attack',zone:'torso'});
  assert.equal(overdraft.status,200,JSON.stringify(overdraft.body));
  assert.equal(overdraft.body!.player.stamina,0);
  assert.equal(overdraft.body!.player.fatigue,79,
    'Starting at zero Stamina adds 10 Fatigue to an Attack');
  assert.deepEqual(overdraft.body!.legalActions,['move','recover']);
});

test('Server projection uses the same Recover tier shown in the browser, including 49/50 boundary',async()=>{
  const c=await character(owner,'brace');
  await start(c);
  for(const [before,removed,restored] of [
    [49,15,20],[50,30,10],[100,30,10]
  ]){
    await db.query(
      "UPDATE player_character_flint_combat SET state=jsonb_set(jsonb_set(state,'{player,fatigue}',$2::jsonb),'{player,stamina}','0'::jsonb) WHERE character_id=$1",
      [c.id,JSON.stringify(before)]
    );
    const prior=(await request('GET',c.path)).body!;
    assert.equal(prior.rules.recoverStamina,restored);
    assert.equal(prior.rules.fatigue.recovery,removed);
    assert.equal(prior.rules.fatigue.recoveryThreshold,50);
    const result=await turn(c,prior,{type:'recover',mode:'breath'});
    assert.equal(result.status,200,JSON.stringify(result.body));
    assert.equal(result.body!.player.fatigue,Math.max(0,before-removed));
    assert.equal(result.body!.player.stamina,restored);
    const recovery=result.body!.turnEvents.find((e:any)=>e.kind==='recovery'&&e.actor==='player');
    assert.equal(recovery?.fatigueRemoved,removed);
    assert.equal(recovery?.staminaRestored,restored);
    assert.equal(recovery?.fatigueBefore,before);
  }
});

test('Three saved stances give distinct first-round tactical states',async()=>{
  const b=await character(owner,'brace');
  const m=await character(owner,'moving');
  const c=await character(owner,'cart');
  const [brace,moving,cart]=await Promise.all([start(b),start(m),start(c)]);
  assert.equal(brace.distance,'contact');
  assert.equal(moving.distance,'near');
  assert.equal(cart.distance,'far');
  assert.equal(brace.enemyIntent!==null,true);
  assert.equal(brace.intentType,'watchful');
  assert.equal(moving.intentType,'watchful');
  assert.equal(cart.intentType,'repositioning',
    'Flint must first get around the cart, not swing through it');
  const results=await Promise.all([
    turn(b,brace,{type:'guard'}),
    turn(m,moving,{type:'guard'}),
    turn(c,cart,{type:'guard'})
  ]);
  for(const response of results)assert.equal(response.status,200);
  // Moving retains distance if Flint commits to the originally telegraphed
  // attack; with the cart he must approach instead.
  assert.equal(results[1].body!.distance,'near');
  assert.equal(results[2].body!.distance,'contact');
  assert.ok(results[1].body!.turnEvents.some((e:any)=>e.kind==='miss'));
  assert.ok(results[2].body!.turnEvents.some((e:any)=>
    e.kind==='move'&&e.actor==='enemy'));
  assert.equal(results[2].body!.player.hp,50,'A cart opener cannot inflict a club hit');
  assert.equal(results[0].body!.round,2);
});

test('Closing distance does not collapse Moving and Cart into identical first turns',async()=>{
  const moving=await character(owner,'moving');
  const cart=await character(owner,'cart');
  const m=await start(moving);
  const c=await start(cart);
  const [moved,covered]=await Promise.all([
    turn(moving,m,{type:'move',to:'close'}),
    turn(cart,c,{type:'move',to:'close'})
  ]);
  assert.equal(moved.status,200);
  assert.equal(covered.status,200);
  assert.ok(moved.body!.turnEvents.some((event:any)=>
    event.actor==='enemy'&&(event.kind==='damage'||event.kind==='miss')),
    'Flint must resolve the committed swing if a moving player closes');
  assert.ok(covered.body!.turnEvents.some((event:any)=>
    event.actor==='enemy'&&event.kind==='move'),
    'Flint must navigate the cart instead of swinging through it');
  assert.equal(covered.body!.player.hp,50,
    'Crossing the cart does not secretly damage the player');
  assert.notDeepEqual(moved.body!.turnEvents,covered.body!.turnEvents,
    'First-turn events must remain mechanically distinct');
});

test('Unauthorized users cannot view or advance another account fight',async()=>{
  const c=await character();
  assert.equal((await request('GET',c.path,null)).status,401);
  assert.equal((await request('GET',c.path,stranger)).status,404);
  assert.equal((await request('POST',c.path,stranger,{
    kind:'start',requestId:randomUUID()
  })).status,404);
  assert.equal((await request('GET',c.path,owner)).body!.needsStart,true);
  await start(c);
  assert.equal((await request('GET',c.path,stranger)).status,404);
  assert.equal((await turn(c,{revision:0},{type:'guard'},randomUUID(),stranger)).status,404);
});

test('Start and turn receipts are replay-safe; stale and forged actions are rejected',async()=>{
  const c=await character();
  const startId=randomUUID();
  const first=await start(c,startId);
  assert.deepEqual((await request('POST',c.path,owner,{kind:'start',requestId:startId})).body,first);
  const mismatch=await request('POST',c.path,owner,{
    kind:'turn',requestId:startId,expectedRevision:0,action:{type:'guard'}
  });
  assert.equal(mismatch.status,409);
  assert.equal(mismatch.body?.error,'idempotency_key_reuse');

  const invalid=await turn(c,first,{type:'withdraw'});
  assert.equal(invalid.status,400);
  assert.equal((await request('GET',c.path,owner)).body!.revision,0);
  const key=randomUUID();
  const good=await turn(c,first,{type:'guard'},key);
  assert.equal(good.status,200);
  assert.equal(good.body!.revision,1);
  const retry=await turn(c,first,{type:'guard'},key);
  assert.equal(retry.status,200);
  assert.deepEqual(retry.body,good.body);
  const stale=await turn(c,first,{type:'recover',mode:'breath'});
  assert.equal(stale.status,409);
  assert.equal(stale.body!.error,'stale_revision');
  const loaded=await request('GET',c.path);
  assert.equal(loaded.status,200);
  assert.equal(loaded.body!.revision,1);
  assert.deepEqual(loaded.body!.events,good.body!.events);
  const receipts=await db.query<{count:string}>(
    'SELECT COUNT(*)::text AS count FROM player_character_flint_combat_receipts WHERE character_id=$1',[c.id]
  );
  assert.equal(Number(receipts.rows[0].count),2);
});

test('Two concurrent browser tabs cannot both commit the same revision',async()=>{
  const c=await character();
  const current=await start(c);
  const [left,right]=await Promise.all([
    turn(c,current,{type:'guard'}),
    turn(c,current,{type:'recover',mode:'breath'})
  ]);
  assert.deepEqual([left.status,right.status].sort(),[200,409]);
  const chosen=left.status===200?left:right;
  const saved=await request('GET',c.path);
  assert.equal(saved.body!.revision,1);
  assert.deepEqual(saved.body!.events,chosen.body!.events);
  const health=await db.query<{current_health:number}>(
    'SELECT current_health FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(health.rows[0].current_health,saved.body!.player.hp);
  const receipts=await db.query<{count:string}>(
    'SELECT COUNT(*)::text AS count FROM player_character_flint_combat_receipts WHERE character_id=$1',[c.id]
  );
  assert.equal(Number(receipts.rows[0].count),2);
});

test('A victory saves its actual Health and never awards coins, XP or Stage 7',async()=>{
  const {state}=await outcomeWith(()=>({type:'attack',zone:'torso'}),1);
  assert.equal(state.outcome,'player_victory');
});

test('A defeat at zero Health is committed and does not falsely heal the character',async()=>{
  const {state}=await outcomeWith(()=>({type:'guard'}));
  assert.equal(state.outcome,'player_defeat');
  assert.equal(state.player.hp,0);
});

test('Account-owned deletion removes Stage 5/6 records, receipts and old chapters atomically',async()=>{
  const c=await character();
  const other=await character(stranger);
  let fight=await start(c);
  const action=await turn(c,fight,{type:'guard'});
  assert.equal(action.status,200);
  fight=action.body!;
  await db.query(
    'INSERT INTO player_character_wage_claim_receipts(character_id,request_id,request_hash,result) VALUES($1,$2,$3,$4::jsonb)',
    [c.id,randomUUID(),'hash','{}']
  );
  await db.query(
    'INSERT INTO player_character_second_job(character_id,revision,state) VALUES($1,0,$2::jsonb)',
    [c.id,'{"phase":"DONE","branch":"restamp"}']
  );
  await db.query(
    'INSERT INTO player_character_second_job_receipts(character_id,request_id,request_hash,result) VALUES($1,$2,$3,$4::jsonb)',
    [c.id,randomUUID(),'hash','{}']
  );
  await db.query(
    'INSERT INTO player_character_create_receipts(account_id,request_id,request_hash,character_id,result) VALUES($1,$2,$3,$4,$5::jsonb)',
    [owner,randomUUID(),'hash',c.id,'{}']
  );
  const path=base+c.id;
  const body={confirmedName:c.name,expectedRevision:0};
  assert.equal((await request('DELETE',path,stranger,body)).status,404);
  assert.equal((await request('DELETE',path,owner,{
    ...body,confirmedName:'wrong'
  })).status,400);
  assert.equal((await request('DELETE',path,owner,{
    ...body,expectedRevision:5
  })).status,409);
  assert.equal((await request('GET',c.path,owner)).body!.revision,fight.revision);

  const deletion=await request('DELETE',path,owner,body);
  assert.equal(deletion.status,200,JSON.stringify(deletion.body));
  assert.equal(deletion.body?.deleted,true);
  assert.equal(deletion.body?.revision,1);
  assert.equal((await request('GET',path,owner)).status,404);
  assert.equal((await request('GET',other.path,stranger)).body!.needsStart,true);
  for(const table of [
    'player_character_create_receipts',
    'player_character_second_job_receipts','player_character_second_job',
    'player_character_wage_claim_receipts','player_character_wage_claim',
    'player_character_flint_combat_receipts','player_character_flint_combat',
    'player_character_clinic_receipts','player_character_clinic'
  ]){
    const result=await db.query<{count:string}>(
      'SELECT COUNT(*)::text AS count FROM '+table+' WHERE character_id=$1',[c.id]
    );
    assert.equal(Number(result.rows[0].count),0,'Orphaned row in '+table);
  }
  const account=await db.query<{revision:string}>(
    'SELECT revision FROM player_character_account_state WHERE account_id=$1',[owner]
  );
  assert.equal(Number(account.rows[0].revision),1);
});


async function clinicCommand(
  c:Awaited<ReturnType<typeof character>>,
  kind:'start'|'action',action?:string,revision?:number,requestId=randomUUID(),
  account:string|null=owner
){
  return request('POST',base+c.id+'/millhand/clinic',account,
    kind==='start'?{kind,requestId}
      :{kind,action,expectedRevision:revision,requestId});
}
async function clinicAdvance(
  c:Awaited<ReturnType<typeof character>>,
  state:Record<string,any>,action:string,requestId=randomUUID()
){
  const response=await clinicCommand(c,'action',action,state.revision,requestId);
  assert.equal(response.status,200,JSON.stringify(response.body));
  return response.body!;
}
async function completeExamination(c:Awaited<ReturnType<typeof character>>){
  const begin=await clinicCommand(c,'start');
  assert.equal(begin.status,200,JSON.stringify(begin.body));
  let state=begin.body!;
  for(const action of ['examine','speak','review_price'])
    state=await clinicAdvance(c,state,action);
  return state;
}

// Bellrunner reuses the Millhand clinic tables, state reducer and fee service.
// Stage IV route is a predecessor fact, not a new medical branch.
async function bellrunnerClinicFixture(
  branch:'contracts'|'trauma'|'machinery',
  outcome:'player_victory'|'player_defeat',
  health:number
){
  const id=randomUUID();
  const major={Industry:3,[branch==='contracts'?'Commerce':branch==='trauma'?'Medicine':'Mechanics']:1};
  await db.query(
    "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,current_health) VALUES($1,$2,$3,$4,'Female','Bellrunner',$5::jsonb,'[]'::jsonb,'Dispatch House',6,'NOT_STARTED',50)",
    [id,owner,'Clinic Bellrunner '+id.slice(0,8),'clinic-bell-'+id,JSON.stringify(major)]);
  await db.query('INSERT INTO player_character_bellrunner_second_job(character_id,revision,state) VALUES($1,10,$2::jsonb)',
    [id,JSON.stringify({revision:10,branch,phase:'exited'})]);
  await db.query('INSERT INTO player_character_bellrunner_dogman(character_id,revision,state) VALUES($1,11,$2::jsonb)',
    [id,JSON.stringify({revision:11,branch,phase:'done',line:0,reply:'tell_him',stance:'defend'})]);
  const fightPath=base+id+'/bellrunner/combat',clinicPath=base+id+'/bellrunner/clinic';
  const start=await request('POST',fightPath,owner,{kind:'start',requestId:randomUUID()});
  assert.equal(start.status,200,JSON.stringify(start.body));
  const raw=(await db.query<{state:Record<string,any>}>(
    'SELECT state FROM player_character_dogman_combat WHERE character_id=$1',[id])).rows[0].state;
  const finished={...raw,status:'finished',outcome,events:[],intent:null};
  finished.player.hp=health;
  if(health===50){finished.player.wounds=[];finished.player.bleed=0;}
  await db.query(
    'UPDATE player_character_dogman_combat SET state=$2::jsonb,outcome=$3 WHERE character_id=$1',
    [id,JSON.stringify(finished),outcome]);
  await db.query(
    "UPDATE player_characters SET tutorial_status='COMPLETED',current_health=$2 WHERE id=$1",
    [id,health]);
  return {id,branch,outcome,health,major,fightPath,clinicPath,original:finished};
}
async function bellClinicCommand(path:string,kind:'start'|'action',action?:string,revision?:number,key=randomUUID(),
  account:string|null=owner){
  return request('POST',path,account,kind==='start'?{kind,requestId:key}:
    {kind,requestId:key,action,expectedRevision:revision});
}
async function bellClinicStep(path:string,state:Record<string,any>,action:string){
  const response=await bellClinicCommand(path,'action',action,state.revision);
  assert.equal(response.status,200,JSON.stringify(response.body));
  return response.body!;
}
test('Bellrunner: three Stage IV routes, both Dogman outcomes, shared paid clinic and exact saved condition',async()=>{
 for(const branch of ['contracts','trauma','machinery'] as const){
  for(const outcome of ['player_victory','player_defeat'] as const){
   // Also exercise an unhurt result on one route; no fabricated dressing.
   const health=outcome==='player_defeat'?0:branch==='contracts'?50:31;
   const f=await bellrunnerClinicFixture(branch,outcome,health);
   assert.equal((await request('GET',f.clinicPath,null)).status,401);
   assert.equal((await request('GET',f.clinicPath,stranger)).status,404);
   assert.equal((await bellClinicCommand(f.clinicPath,'start',undefined,undefined,randomUUID(),stranger)).status,404);
   assert.equal((await request('GET',base+f.id+'/millhand/clinic')).status,404,
      'Cannot use the other origin to change the clinic');
   assert.equal((await request('GET',f.clinicPath)).body?.needsStart,true);
   const started=await bellClinicCommand(f.clinicPath,'start');
   assert.equal(started.status,200,JSON.stringify(started.body));
   let s=started.body!;
   assert.equal(s.phase,'ARRIVAL');assert.equal(s.before.hp,health);
   assert.equal(s.outcome,outcome);assert.equal(s.coins,20);
   assert.equal(s.conditionType==='unhurt',health===50);
   assert.equal(s.before.wounds.length,0);
   // All subsequent actions are handled by the same Millhand reducer.
   for(const action of ['examine','speak','review_price'])
     s=await bellClinicStep(f.clinicPath,s,action);
   assert.equal(s.phase,'PRICED');assert.equal(s.fee,10);assert.equal(s.paid,false);
   const early=await bellClinicCommand(f.clinicPath,'action','leave',s.revision);
   assert.equal(early.status,409);
   const paymentKey=randomUUID();
   const pay=await bellClinicCommand(f.clinicPath,'action','pay',s.revision,paymentKey);
   assert.equal(pay.status,200,JSON.stringify(pay.body));
   assert.equal(pay.body?.coins,10);assert.equal(pay.body?.paid,true);
   assert.equal(pay.body?.after?.hp,50);
   assert.equal(pay.body?.after?.fatigue,0);assert.equal(pay.body?.after?.bleed,0);
   assert.deepEqual(pay.body?.after?.wounds,[]);
   assert.equal(pay.body?.before?.hp,health,'Original combat condition remains inspectable');
   const repeated=await bellClinicCommand(f.clinicPath,'action','pay',s.revision,paymentKey);
   assert.deepEqual(repeated.body,pay.body);
   assert.equal((await bellClinicCommand(f.clinicPath,'action','pay',s.revision)).status,409);
   const left=await bellClinicStep(f.clinicPath,pay.body!,'leave');
   assert.equal(left.phase,'LEFT');assert.equal(left.nextStage,8);
   const saved=(await db.query<{tutorial_stage:number;tutorial_status:string;coins:string|number;
      current_health:number;major_skill_bonuses:Record<string,number>}>(
      'SELECT tutorial_stage,tutorial_status,coins,current_health,major_skill_bonuses FROM player_characters WHERE id=$1',[f.id])).rows[0];
   assert.equal(saved.tutorial_stage,8);assert.equal(saved.tutorial_status,'NOT_STARTED');
   assert.equal(Number(saved.coins),10);assert.equal(saved.current_health,50);
   assert.deepEqual((await request('GET',base+f.id+'/dev/rewind-stage')).body,{
     enabled:true,canRewind:true,stage:8,targetStage:6
   },'Back to Stage 6 must remain visible on the final LEFT clinic screen');
   assert.deepEqual(saved.major_skill_bonuses,f.major);
   const fight=(await db.query<{state:Record<string,any>}>(
      'SELECT state FROM player_character_dogman_combat WHERE character_id=$1',[f.id])).rows[0].state;
   assert.deepEqual(fight,f.original,'Clinic must not modify the original Dogman fight');
   const secondJob=(await db.query<{state:{branch:string;phase:string}}>(
      'SELECT state FROM player_character_bellrunner_second_job WHERE character_id=$1',[f.id])).rows[0].state;
   assert.equal(secondJob.branch,branch);assert.equal(secondJob.phase,'exited');
  }
 }
});
test('Bellrunner final clinic: Back to Stage 6 rewinds LEFT, refunds once, and preserves earlier decisions',async()=>{
 for(const outcome of ['player_victory','player_defeat'] as const){
  const f=await bellrunnerClinicFixture('contracts',outcome,outcome==='player_defeat'?0:35);
  let state=(await bellClinicCommand(f.clinicPath,'start')).body!;
  for(const action of ['examine','speak','review_price','pay','leave'])
    state=await bellClinicStep(f.clinicPath,state,action);
  assert.equal(state.phase,'LEFT');
  const endpoint=base+f.id+'/dev/rewind-stage';
  assert.deepEqual((await request('GET',endpoint)).body,{
    enabled:true,canRewind:true,stage:8,targetStage:6
  });
  assert.equal((await request('POST',endpoint,owner,{expectedStage:7})).status,409,
    'The stored tutorial stage, not the displayed clinic heading, controls the rewind');
  const reset=await request('POST',endpoint,owner,{expectedStage:8});
  assert.equal(reset.status,200,JSON.stringify(reset.body));
  assert.equal(reset.body?.stage,6);
  assert.equal(reset.body?.route,'/characters/'+f.id+'/bellrunner/combat');
  assert.equal(reset.body?.coinDelta,10);
  assert.equal((await request('POST',endpoint,owner,{expectedStage:8})).status,409,
    'Replaying the same LEFT reset cannot refund twice');
  assert.equal((await db.query('SELECT 1 FROM player_character_clinic WHERE character_id=$1',[f.id])).rowCount,0);
  assert.equal((await db.query('SELECT 1 FROM player_character_clinic_receipts WHERE character_id=$1',[f.id])).rowCount,0);
  assert.equal((await db.query('SELECT 1 FROM player_character_dogman_combat WHERE character_id=$1',[f.id])).rowCount,0);
  assert.equal((await db.query('SELECT 1 FROM player_character_dogman_combat_receipts WHERE character_id=$1',[f.id])).rowCount,0);
  const person=(await db.query<{tutorial_stage:number;tutorial_status:string;current_health:number;coins:string|number;major_skill_bonuses:Record<string,number>}>(
    'SELECT tutorial_stage,tutorial_status,current_health,coins,major_skill_bonuses FROM player_characters WHERE id=$1',[f.id])).rows[0];
  assert.equal(person.tutorial_stage,6);
  assert.equal(person.tutorial_status,'NOT_STARTED');
  assert.equal(person.current_health,50);
  assert.equal(Number(person.coins),20);
  assert.deepEqual(person.major_skill_bonuses,f.major);
  const reopened=await request('POST',f.fightPath,owner,{kind:'start',requestId:randomUUID()});
  assert.equal(reopened.status,200,JSON.stringify(reopened.body));
  assert.equal(reopened.body?.revision,0);
  assert.equal(reopened.body?.player.hp,50);
 }
});
test('Bellrunner clinic payment races are serialized and an earlier defeat can be replayed safely',async()=>{
 const f=await bellrunnerClinicFixture('machinery','player_defeat',0);
 const opened=(await bellClinicCommand(f.clinicPath,'start')).body!;
 let s=opened;
 for(const action of ['examine','speak','review_price'])s=await bellClinicStep(f.clinicPath,s,action);
 const [a,b]=await Promise.all([
    bellClinicCommand(f.clinicPath,'action','pay',s.revision),
    bellClinicCommand(f.clinicPath,'action','pay',s.revision)
 ]);
 assert.deepEqual([a.status,b.status].sort(),[200,409]);
 const paid=a.status===200?a.body!:b.body!;
 assert.equal(paid.coins,10);
 assert.equal((await request('GET',base+f.id+'/dev/rewind-stage')).body?.canRewind,true);
 const rewound=await request('POST',base+f.id+'/dev/rewind-stage',owner,{expectedStage:7});
 assert.equal(rewound.status,200,JSON.stringify(rewound.body));
 assert.equal(rewound.body?.stage,6);assert.equal(rewound.body?.coinDelta,10);
 assert.equal(rewound.body?.route,'/characters/'+f.id+'/bellrunner/combat');
 assert.equal((await db.query('SELECT 1 FROM player_character_clinic WHERE character_id=$1',[f.id])).rowCount,0);
 assert.equal((await db.query('SELECT 1 FROM player_character_dogman_combat WHERE character_id=$1',[f.id])).rowCount,0);
 const ch=(await db.query<{current_health:number;coins:string|number;tutorial_stage:number}>(
   'SELECT current_health,coins,tutorial_stage FROM player_characters WHERE id=$1',[f.id])).rows[0];
 assert.equal(ch.current_health,50);assert.equal(Number(ch.coins),20);assert.equal(ch.tutorial_stage,6);
 const fresh=await request('POST',f.fightPath,owner,{kind:'start',requestId:randomUUID()});
 assert.equal(fresh.status,200);
 assert.equal(fresh.body?.revision,0);
 assert.equal(fresh.body?.player?.hp,50);
});

test('Bellrunner final Stage VIII shares rented-room notice, exact speech and branch-only journal prerequisites',async()=>{
 for(const branch of ['contracts','trauma','machinery'] as const){
  for(const outcome of ['player_victory','player_defeat'] as const){
   const f=await bellrunnerClinicFixture(branch,outcome,outcome==='player_defeat'?0:33);
   const path=base+f.id+'/tutorial/home';
   assert.equal((await request('GET',path)).status,409,'Cannot enter home before clinic leaves');
   await db.query(
     'INSERT INTO player_character_bellrunner_wrong_bell(character_id,revision,state) VALUES($1,8,$2::jsonb)',
     [f.id,JSON.stringify({revision:8,phase:'committed',branch})]);
   let clinic=(await bellClinicCommand(f.clinicPath,'start')).body!;
   for(const action of ['examine','speak','review_price','pay','leave'])
     clinic=await bellClinicStep(f.clinicPath,clinic,action);
   assert.equal(clinic.phase,'LEFT');
   assert.equal((await request('GET',path,null)).status,401);
   assert.equal((await request('GET',path,stranger)).status,404);
   const ready=await request('GET',path);
   assert.equal(ready.status,200,JSON.stringify(ready.body));
   assert.equal(ready.body?.needsStart,true);
   assert.deepEqual((await request('GET',base+f.id+'/dev/rewind-stage')).body,{
     enabled:true,canRewind:true,stage:8,targetStage:6
   },'Clinic screen still rewinds to Dogman before the first home action');
   const key=randomUUID();
   const created=await request('POST',path,owner,{kind:'start',requestId:key});
   assert.equal(created.status,200,JSON.stringify(created.body));
   assert.equal(created.body?.phase,'HOME');
   assert.equal(created.body?.homeId,'starter-rented-room');
   assert.equal(created.body?.origin,'Bellrunner');
   assert.equal(created.body?.branch,branch);
   assert.equal(created.body?.outcome,outcome);
   assert.equal(created.body?.rent,150);
   assert.equal(created.body?.coins,10);
   assert.equal(created.body?.shortfall,140);
   assert.equal(created.body?.noticeTitle,'FINAL NOTICE');
   assert.equal(created.body?.noticeText,
     'Clinic Bellrunner '+f.id.slice(0,8)+', you have to pay 150 coins in rent, or you are out. No discussion.');
   assert.equal(created.body?.closingSpeech,
     "Ah, hell. Need a place of my own. First I've got this rent to pay. More jobs... or I could make something to sell.");
   assert.deepEqual((await request('POST',path,owner,{kind:'start',requestId:key})).body,created.body);
   assert.deepEqual((await request('GET',base+f.id+'/dev/rewind-stage')).body,{
     enabled:true,canRewind:true,stage:8,targetStage:7
   },'Once the shared home opens, Back to Stage VII must replace clinic-to-combat rewind');
   let s=created.body!;
   for(const [action,phase] of [['read_notice','NOTICE'],['put_down','SPEECH'],['finish','COMPLETE']] as const){
     const result=await request('POST',path,owner,{
       kind:'action',action,expectedRevision:s.revision,requestId:randomUUID()});
     assert.equal(result.status,200,JSON.stringify(result.body));
     s=result.body!;
     assert.equal(s.phase,phase);
   }
   assert.equal(s.completed,true);
   assert.deepEqual((await request('GET',base+f.id+'/free-play')).body,
     {unlocked:true,announcementSeen:false},
     'Every Bellrunner branch/outcome unlocks Free Play without new rewards');
   assert.equal((await request('POST',path,owner,{
     kind:'action',action:'finish',expectedRevision:s.revision,requestId:randomUUID()
   })).status,409,'Completion cannot be granted twice');
   assert.equal((await request('GET',path)).body?.phase,'COMPLETE');
   const saved=await db.query<{tutorial_stage:number;tutorial_status:string;
     major_skill_bonuses:Record<string,number>;coins:string|number;current_health:number}>(
     'SELECT tutorial_stage,tutorial_status,major_skill_bonuses,coins,current_health FROM player_characters WHERE id=$1',[f.id]);
   assert.equal(saved.rows[0].tutorial_stage,8);
   assert.equal(saved.rows[0].tutorial_status,'COMPLETED');
   assert.deepEqual(saved.rows[0].major_skill_bonuses,f.major);
   assert.equal(Number(saved.rows[0].coins),10);
   assert.equal(saved.rows[0].current_health,50);
   assert.equal((await db.query('SELECT 1 FROM player_character_dogman_combat WHERE character_id=$1',[f.id])).rowCount,1);
  }
 }
});
test('Bellrunner Back to Stage 7 from completed home restores PAID clinic, preserves coins and Dogman',async()=>{
 for(const outcome of ['player_victory','player_defeat'] as const){
  const f=await bellrunnerClinicFixture('machinery',outcome,outcome==='player_defeat'?0:25);
  await db.query(
    'INSERT INTO player_character_bellrunner_wrong_bell(character_id,revision,state) VALUES($1,8,$2::jsonb)',
    [f.id,JSON.stringify({revision:8,phase:'committed',branch:'machinery'})]);
  let clinic=(await bellClinicCommand(f.clinicPath,'start')).body!;
  for(const action of ['examine','speak','review_price','pay','leave'])
    clinic=await bellClinicStep(f.clinicPath,clinic,action);
  const path=base+f.id+'/tutorial/home';
  let home=(await request('POST',path,owner,{kind:'start',requestId:randomUUID()})).body!;
  for(const action of ['read_notice','put_down','finish']){
    const result=await request('POST',path,owner,{
      kind:'action',action,expectedRevision:home.revision,requestId:randomUUID()});
    assert.equal(result.status,200,JSON.stringify(result.body));
    home=result.body!;
  }
  assert.equal(home.phase,'COMPLETE');
  const freePlay=base+f.id+'/free-play';
  assert.equal((await request('POST',freePlay+'/announcement',owner,{})).status,200);
  assert.deepEqual((await request('GET',freePlay)).body,{unlocked:true,announcementSeen:true});
  const endpoint=base+f.id+'/dev/rewind-stage';
  assert.deepEqual((await request('GET',endpoint)).body,{
    enabled:true,canRewind:true,stage:8,targetStage:7
  });
  const reset=await request('POST',endpoint,owner,{expectedStage:8});
  assert.equal(reset.status,200,JSON.stringify(reset.body));
  assert.equal(reset.body?.stage,7);
  assert.equal(reset.body?.route,'/characters/'+f.id+'/bellrunner/clinic');
  assert.equal(reset.body?.coinDelta,0);
  assert.equal((await request('POST',endpoint,owner,{expectedStage:8})).status,409);
  const retained=(await db.query<{tutorial_stage:number;tutorial_status:string;coins:string|number;
    current_health:number;major_skill_bonuses:Record<string,number>}>(
    'SELECT tutorial_stage,tutorial_status,coins,current_health,major_skill_bonuses FROM player_characters WHERE id=$1',[f.id])).rows[0];
  assert.equal(retained.tutorial_stage,7);
  assert.equal(retained.tutorial_status,'IN_PROGRESS');
  assert.equal(Number(retained.coins),10,'Never refund/charge again at home rewind');
  assert.equal(retained.current_health,50);
  assert.deepEqual(retained.major_skill_bonuses,f.major);
  assert.equal((await db.query('SELECT 1 FROM player_character_tutorial_home WHERE character_id=$1',[f.id])).rowCount,0);
  assert.equal((await db.query('SELECT 1 FROM player_character_tutorial_home_receipts WHERE character_id=$1',[f.id])).rowCount,0);
  const priorClinic=(await request('GET',f.clinicPath)).body!;
  assert.equal(priorClinic.phase,'PAID');
  assert.equal(priorClinic.paid,true);
  assert.equal(priorClinic.coins,10);
  const fight=(await db.query<{state:Record<string,any>}>(
    'SELECT state FROM player_character_dogman_combat WHERE character_id=$1',[f.id])).rows[0].state;
  assert.deepEqual(fight,f.original,'Rewind must never discard the recorded Dogman battle');
  const left=await bellClinicStep(f.clinicPath,priorClinic,'leave');
  assert.equal(left.phase,'LEFT');
  const newHome=await request('POST',path,owner,{kind:'start',requestId:randomUUID()});
  assert.equal(newHome.status,200);
  assert.equal(newHome.body?.phase,'HOME');
  assert.equal(newHome.body?.branch,'machinery');
  assert.equal(newHome.body?.outcome,outcome);
  let replay=newHome.body!;
  for(const action of ['read_notice','put_down','finish']){
    const result=await request('POST',path,owner,{kind:'action',action,expectedRevision:replay.revision,requestId:randomUUID()});
    assert.equal(result.status,200,JSON.stringify(result.body));
    replay=result.body!;
  }
  assert.deepEqual((await request('GET',freePlay)).body,{unlocked:true,announcementSeen:false});
  assert.equal((await request('GET',freePlay+'/city')).status,409);
 }
});

test('Stage 7 enforces the finished-fight boundary and account ownership',async()=>{
  const c=await character();
  await start(c);
  const route=base+c.id+'/millhand/clinic';
  assert.equal((await request('GET',route,null)).status,401);
  assert.equal((await request('GET',route,stranger)).status,404);
  assert.equal((await clinicCommand(c,'start',undefined,undefined,randomUUID(),stranger)).status,404);
  const early=await clinicCommand(c,'start');
  assert.equal(early.status,409);
  assert.equal(early.body?.error,'combat_not_finished');
  assert.equal((await request('GET',route)).status,409);
});

test('Victory clinic charges once, preserves the battle and advances only after leaving',async()=>{
  const {c,state:fight}=await outcomeWith(()=>({type:'attack',zone:'torso'}));
  const combatBefore=await db.query<{state:any;history:any[]}>(
    'SELECT state,history FROM player_character_flint_combat WHERE character_id=$1',[c.id]
  );
  const price=await completeExamination(c);
  assert.equal(price.conditionType==='unhurt',fight.player.hp===fight.player.hpMax
    &&fight.player.wounds.length===0&&fight.player.bleed===0);
  assert.equal(price.coins,20);
  assert.equal(price.fee,10);
  assert.equal(price.paid,false);
  const earlyLeave=await clinicCommand(c,'action','leave',price.revision);
  assert.equal(earlyLeave.status,409);
  assert.equal(earlyLeave.body?.error,'wrong_clinic_phase');
  const requestId=randomUUID();
  const paid=await clinicAdvance(c,price,'pay',requestId);
  assert.equal(paid.coins,10);
  assert.equal(paid.after.hp,50);
  assert.equal(paid.after.stamina,90);
  assert.equal(paid.after.composure,80);
  assert.equal(paid.after.fatigue,0);
  assert.equal(paid.after.momentum,0);
  assert.equal(paid.after.wounds.length,0);
  assert.equal(paid.after.bleed,0);
  assert.equal(paid.paid,true);
  const retry=await clinicCommand(c,'action','pay',price.revision,requestId);
  assert.equal(retry.status,200);
  assert.deepEqual(retry.body,paid,'Receipt must replay identical payment response');
  const second=await clinicCommand(c,'action','pay',paid.revision);
  assert.equal(second.status,409,'A second fee must never be permitted');
  const readback=await request('GET',base+c.id+'/millhand/clinic');
  assert.equal(readback.status,200);
  assert.deepEqual(readback.body,paid);
  const beforeLeaving=await db.query<{tutorial_stage:number;current_health:number;coins:string}>(
    'SELECT tutorial_stage,current_health,coins FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(beforeLeaving.rows[0].tutorial_stage,7);
  assert.equal(Number(beforeLeaving.rows[0].coins),10);
  assert.equal(beforeLeaving.rows[0].current_health,50);
  const left=await clinicAdvance(c,paid,'leave');
  assert.equal(left.completed,true);
  assert.equal(left.nextStage,8);
  const finished=await db.query<{
    tutorial_stage:number;tutorial_status:string;current_health:number;
    coins:string;major_skill_bonuses:Record<string,number>
  }>('SELECT tutorial_stage,tutorial_status,current_health,coins,major_skill_bonuses FROM player_characters WHERE id=$1',[c.id]);
  assert.equal(finished.rows[0].tutorial_stage,8);
  assert.equal(finished.rows[0].tutorial_status,'NOT_STARTED');
  assert.equal(finished.rows[0].current_health,50);
  assert.equal(Number(finished.rows[0].coins),10);
  assert.deepEqual(finished.rows[0].major_skill_bonuses,{Craftsmanship:3,Industry:1});
  const combatAfter=await db.query<{state:any;history:any[]}>(
    'SELECT state,history FROM player_character_flint_combat WHERE character_id=$1',[c.id]
  );
  assert.deepEqual(combatAfter.rows[0],combatBefore.rows[0],
    'Clinic must not rewrite outcome, wound history or original combat state');
  assert.equal((await request('GET',base+c.id+'/millhand/clinic')).body!.completed,true);
  assert.equal((await clinicCommand(c,'action','pay',paid.revision)).status,409);
});

test('Defeat at zero Health still enters clinic and finishes at full starting condition',async()=>{
  const {c,state:fight}=await outcomeWith(()=>({type:'guard'}));
  assert.equal(fight.player.hp,0);
  const price=await completeExamination(c);
  assert.equal(price.outcome,'player_defeat');
  assert.equal(price.before.hp,0);
  assert.equal(price.conditionType==='unhurt',false);
  const paid=await clinicAdvance(c,price,'pay');
  assert.equal(paid.after.hp,50);
  assert.equal(paid.before.hp,0,'The original injury condition is retained');
  const left=await clinicAdvance(c,paid,'leave');
  assert.equal(left.coins,10);
  assert.equal(left.nextStage,8);
});

test('Paid examination is serialized between browser tabs and cannot charge twice',async()=>{
  const {c}=await outcomeWith(()=>({type:'guard'}));
  const price=await completeExamination(c);
  const [a,b]=await Promise.all([
    clinicCommand(c,'action','pay',price.revision),
    clinicCommand(c,'action','pay',price.revision)
  ]);
  assert.deepEqual([a.status,b.status].sort(),[200,409]);
  const row=await db.query<{coins:string;current_health:number}>(
    'SELECT coins,current_health FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(Number(row.rows[0].coins),10);
  assert.equal(row.rows[0].current_health,50);
  const receipts=await db.query<{count:string}>(
    'SELECT COUNT(*)::text count FROM player_character_clinic_receipts WHERE character_id=$1',[c.id]
  );
  assert.equal(Number(receipts.rows[0].count),5,
    'Start, Examine, Speak, Review and one successful Pay receipt');
});

test('Unhurt full-Health encounter receives examination without fabricated injury',async()=>{
  const c=await character();
  await start(c);
  const row=await db.query<{state:any}>(
    'SELECT state FROM player_character_flint_combat WHERE character_id=$1',[c.id]
  );
  // Synthetic zero-damage victory fixture tests the clinic gate only.
  const combat={...row.rows[0].state,status:'finished',outcome:'player_victory'};
  combat.player.hp=50;
  combat.player.bleed=0;combat.player.wounds=[];
  await db.query(
    "UPDATE player_character_flint_combat SET state=$2::jsonb,outcome='player_victory' WHERE character_id=$1",
    [c.id,JSON.stringify(combat)]
  );
  await db.query(
    "UPDATE player_characters SET tutorial_status='COMPLETED' WHERE id=$1",[c.id]
  );
  const price=await completeExamination(c);
  assert.equal(price.conditionType,'unhurt');
  assert.equal(price.before.wounds.length,0);
  const paid=await clinicAdvance(c,price,'pay');
  assert.deepEqual(paid.before.wounds,[]);
  assert.deepEqual(paid.after.wounds,[]);
  assert.equal(paid.before.hp,paid.after.hp);
  assert.equal(paid.coins,10);
});

test('Insufficient coins leaves the medical bill unpaid and all records untouched',async()=>{
  const {c}=await outcomeWith(()=>({type:'guard'}));
  const price=await completeExamination(c);
  await db.query('UPDATE player_characters SET coins=9 WHERE id=$1',[c.id]);
  const no=await clinicCommand(c,'action','pay',price.revision);
  assert.equal(no.status,409);
  assert.equal(no.body?.error,'insufficient_coins');
  const state=await request('GET',base+c.id+'/millhand/clinic');
  assert.equal(state.body!.phase,'PRICED');
  assert.equal(state.body!.paid,false);
  assert.equal(state.body!.coins,9);
  const original=await db.query<{current_health:number}>(
    'SELECT current_health FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(original.rows[0].current_health,state.body!.before.hp);
});



async function devRewind(c:Awaited<ReturnType<typeof character>>,stage:number,account:string|null=owner){
  return request('POST',base+c.id+'/dev/rewind-stage',account,{expectedStage:stage});
}

test('Unpaid Stage 7 rewind returns to a fresh Flint fight with original Health and no charge',async()=>{
  const {c}=await outcomeWith(()=>({type:'attack',zone:'torso'}));
  const original=await db.query<{response:Record<string,any>}>(
    "SELECT response FROM player_character_flint_combat_receipts WHERE character_id=$1 AND response->>'revision'='0' LIMIT 1",
    [c.id]
  );
  const originalHP=original.rows[0].response.player.hp;
  const opened=await clinicCommand(c,'start');
  assert.equal(opened.status,200);
  await clinicAdvance(c,opened.body!,'examine');
  const endpoint=base+c.id+'/dev/rewind-stage';
  assert.deepEqual((await request('GET',endpoint)).body,{
    enabled:true,canRewind:true,stage:7,targetStage:6
  });
  assert.equal((await devRewind(c,7,stranger)).status,404);
  assert.equal((await devRewind(c,6)).status,409);
  const rewind=await devRewind(c,7);
  assert.equal(rewind.status,200,JSON.stringify(rewind.body));
  assert.equal(rewind.body!.stage,6);
  assert.equal(rewind.body!.route,'/characters/'+c.id+'/millhand/combat');
  assert.equal(rewind.body!.coinDelta,0,'Unpaid rewind must not generate a coin cue');
  const player=await db.query<{tutorial_stage:number;tutorial_status:string;current_health:number;coins:string}>(
    'SELECT tutorial_stage,tutorial_status,current_health,coins FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(player.rows[0].tutorial_stage,6);
  assert.equal(player.rows[0].tutorial_status,'NOT_STARTED');
  assert.equal(player.rows[0].current_health,originalHP);
  assert.equal(Number(player.rows[0].coins),20);
  for(const table of [
    'player_character_clinic_receipts','player_character_clinic',
    'player_character_flint_combat_receipts','player_character_flint_combat'
  ]){
    const rows=await db.query<{count:string}>(
      'SELECT count(*)::text count FROM '+table+' WHERE character_id=$1',[c.id]
    );
    assert.equal(Number(rows.rows[0].count),0,table+' must be cleared atomically');
  }
  const replay=await start(c);
  assert.equal(replay.revision,0);
  assert.equal(replay.player.hp,originalHP);
});

test('Paid Stage 7 rewind refunds exactly one fee and does not replay old payment',async()=>{
  const {c}=await outcomeWith(()=>({type:'guard'}));
  const price=await completeExamination(c);
  const paymentKey=randomUUID();
  const paid=await clinicAdvance(c,price,'pay',paymentKey);
  assert.equal(paid.coins,10);
  assert.equal(paid.after.hp,50);
  const rewind=await devRewind(c,7);
  assert.equal(rewind.status,200,JSON.stringify(rewind.body));
  assert.equal(rewind.body!.coinDelta,10,'Paid replay reports exactly one real refund');
  assert.equal((await devRewind(c,7)).status,409,'Cannot refund twice');
  const beforeReplay=await db.query<{coins:string;tutorial_stage:number;current_health:number}>(
    'SELECT coins,tutorial_stage,current_health FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(Number(beforeReplay.rows[0].coins),20);
  assert.equal(beforeReplay.rows[0].tutorial_stage,6);
  assert.equal(beforeReplay.rows[0].current_health,50);
  const oldPayment=await clinicCommand(c,'action','pay',price.revision,paymentKey);
  assert.equal(oldPayment.status,409,'Old clinic receipts must never pay again');
  const restarted=await start(c);
  assert.equal(restarted.status,'active');
  assert.equal(restarted.revision,0);
  assert.equal(restarted.player.hp,50);
});

test('Stage 7 rewind blocks inconsistent character Health without partial deletion or refund',async()=>{
  const {c}=await outcomeWith(()=>({type:'guard'}));
  const price=await completeExamination(c);
  await clinicAdvance(c,price,'pay');
  await db.query('UPDATE player_characters SET current_health=49 WHERE id=$1',[c.id]);
  const bad=await devRewind(c,7);
  assert.equal(bad.status,409);
  assert.equal(bad.body?.error,'unsafe_clinic_health_state');
  const state=await request('GET',base+c.id+'/millhand/clinic');
  assert.equal(state.status,200);
  assert.equal(state.body!.paid,true);
  assert.equal(state.body!.coins,10);
  const fight=await request('GET',c.path);
  assert.equal(fight.status,200);
  assert.equal(fight.body!.status,'finished');
});


async function seedStageThreeRouteForHome(c:{id:string}){
  // The generic Stage 6 combat fixture starts at combat and has no genuine
  // Stage 3 investigation; the home API correctly requires a saved choice.
  await db.query(
    'INSERT INTO player_character_missing_stamp(character_id,revision,state) VALUES($1,1,$2::jsonb)',
    [c.id,JSON.stringify({phase:'SELECTED',branch:'restamp'})]
  );
}

test('Back to Stage 7 preserves the 10-coin clinic fee and Flint fight',async()=>{
  const {c}=await outcomeWith(()=>({type:'guard'}));
  const priced=await completeExamination(c);
  const paid=await clinicAdvance(c,priced,'pay');
  const left=await clinicAdvance(c,paid,'leave');
  assert.equal(left.phase,'LEFT');
  const endpoint=base+c.id+'/dev/rewind-stage';
  const options=await request('GET',endpoint);
  assert.equal(options.status,200);
  assert.deepEqual(options.body,{
    enabled:true,canRewind:true,stage:8,targetStage:7
  });
  assert.equal((await devRewind(c,7)).status,409,
    'An outdated Stage 7 request cannot bypass the completed clinic boundary');
  const rewind=await devRewind(c,8);
  assert.equal(rewind.status,200,JSON.stringify(rewind.body));
  assert.equal(rewind.body!.stage,7);
  assert.equal(rewind.body!.route,'/characters/'+c.id+'/millhand/clinic');
  assert.equal(rewind.body!.coinDelta,0,'A paid clinic must not be refunded');
  assert.equal((await devRewind(c,8)).status,409,'Rewinding cannot happen twice');
  const char=await db.query<{coins:string;current_health:number;tutorial_status:string;tutorial_stage:number}>(
    'SELECT coins,current_health,tutorial_status,tutorial_stage FROM player_characters WHERE id=$1',[c.id]
  );
  assert.equal(Number(char.rows[0].coins),10);
  assert.equal(char.rows[0].current_health,50);
  assert.equal(char.rows[0].tutorial_status,'IN_PROGRESS');
  assert.equal(char.rows[0].tutorial_stage,7);
  assert.equal((await request('GET',c.path)).body!.status,'finished',
    'Flint combat remains immutable');
  const clinic=await request('GET',base+c.id+'/millhand/clinic');
  assert.equal(clinic.status,200);
  assert.equal(clinic.body!.phase,'PAID','Travel Home must be available again');
  assert.equal(clinic.body!.paid,true);
  assert.equal(clinic.body!.coins,10);
  const travel=await clinicAdvance(c,clinic.body!,'leave');
  assert.equal(travel.phase,'LEFT');
  await seedStageThreeRouteForHome(c);
  const home=await request('POST',base+c.id+'/tutorial/home',owner,{
    kind:'start',requestId:randomUUID()
  });
  assert.equal(home.status,200,JSON.stringify(home.body));
  assert.equal(home.body!.phase,'HOME','Home always opens directly in the room');
});

test('Stage 8 rewind blocks mismatched progress or clinic records without changing coins',async()=>{
  const {c}=await outcomeWith(()=>({type:'guard'}));
  const priced=await completeExamination(c);
  const paid=await clinicAdvance(c,priced,'pay');
  await clinicAdvance(c,paid,'leave');
  const endpoint=base+c.id+'/dev/rewind-stage';
  // Missing Stage 8 state cannot be presented as an in-progress scene.
  await db.query(
    "UPDATE player_characters SET tutorial_status='IN_PROGRESS' WHERE id=$1",[c.id]
  );
  assert.equal((await request('GET',endpoint)).body!.canRewind,true,
    'Capability is visible but actual saved-state consistency is checked under the transaction lock');
  const invalid=await devRewind(c,8);
  assert.equal(invalid.status,409);
  assert.equal(invalid.body?.error,'unsafe_home_state');
  await db.query(
    "UPDATE player_characters SET tutorial_status='NOT_STARTED' WHERE id=$1",[c.id]
  );
  await db.query(
    "UPDATE player_character_clinic SET state=jsonb_set(state,'{phase}','\"PAID\"'::jsonb) WHERE character_id=$1",
    [c.id]
  );
  assert.equal((await request('GET',endpoint)).body!.canRewind,false);
  const blocked=await devRewind(c,8);
  assert.equal(blocked.status,409);
  assert.equal(blocked.body?.error,'unsafe_clinic_state');
  assert.equal((await request('GET',c.path)).body!.status,'finished');
  assert.equal((await request('GET',base+c.id+'/millhand/clinic')).body!.coins,10);
});

test('Stage 8 Back to Stage 7 works during notice reading and after completion',async()=>{
 for(const complete of [false,true]){
   const {c}=await outcomeWith(()=>({type:'guard'}));
   const priced=await completeExamination(c);
   const paid=await clinicAdvance(c,priced,'pay');
   await clinicAdvance(c,paid,'leave');
   const route=base+c.id+'/tutorial/home';
   await seedStageThreeRouteForHome(c);
   const initial=await request('POST',route,owner,{kind:'start',requestId:randomUUID()});
   assert.equal(initial.status,200);
   const noticed=await request('POST',route,owner,{
     kind:'action',requestId:randomUUID(),expectedRevision:0,action:'read_notice'
   });
   assert.equal(noticed.body!.phase,'NOTICE');
   if(complete){
     const spoken=await request('POST',route,owner,{
       kind:'action',requestId:randomUUID(),expectedRevision:1,action:'put_down'
     });
     assert.equal(spoken.body!.phase,'SPEECH');
     const finished=await request('POST',route,owner,{
       kind:'action',requestId:randomUUID(),expectedRevision:2,action:'finish'
     });
     assert.equal(finished.body!.phase,'COMPLETE');
   }
   const cap=await request('GET',base+c.id+'/dev/rewind-stage');
   assert.equal(cap.body!.targetStage,7);
   assert.equal(cap.body!.canRewind,true);
   const res=await devRewind(c,8);
   assert.equal(res.status,200,JSON.stringify(res.body));
   assert.equal(res.body!.stage,7);
   const char=await db.query<{coins:string;tutorial_status:string}>(
     'SELECT coins,tutorial_status FROM player_characters WHERE id=$1',[c.id]
   );
   assert.equal(Number(char.rows[0].coins),10);
   assert.equal(char.rows[0].tutorial_status,'IN_PROGRESS');
   assert.equal((await request('GET',c.path)).body!.status,'finished');
   const fromClinic=await request('GET',base+c.id+'/millhand/clinic');
   assert.equal(fromClinic.body!.phase,'PAID');
   assert.equal((await request('GET',route)).status,409,
     'Old completed Stage 8 is erased and inaccessible until clinic departure');
 }
});


async function stitcherAtNightDoor(
 preparation:'reason'|'cart'|'brace',branch:'trolley'|'consent'|'notes'='trolley',
 ready=true,health=50
){
 const id=randomUUID();
 await db.query(
  "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,current_health,max_health) VALUES($1,$2,'Stage VI Stitcher',$3,'Female','Stitcher',$4::jsonb,'[]'::jsonb,'Cinder Row Infirmary',5,'IN_PROGRESS',$5,50)",
  [id,owner,'owler-'+id,JSON.stringify({Medicine:3,
    [branch==='trolley'?'Industry':branch==='consent'?'Commerce':'Scholarship']:1}),health]
 );
 const ward={...INITIAL_STITCHER,revision:37,stage:5,
  phase:ready?'fight_ready':'prepare_door',branch,
  stage5Witnessed:ready,stage5Hold:ready,stage5Preparation:preparation};
 await db.query(
  'INSERT INTO player_character_stitcher_ward(character_id,revision,state) VALUES($1,$2,$3::jsonb)',
  [id,37,JSON.stringify(ward)]
 );
 return {id,path:base+id+'/stitcher/combat',ward:base+id+'/stitcher/ward'};
}

test('Owler Stage VI rejects unwitnessed start, strangers, and invalid commands',async()=>{
 const c=await stitcherAtNightDoor('reason','consent',false);
 assert.equal((await request('GET',c.path,null)).status,401);
 assert.equal((await request('GET',c.path,stranger)).status,404);
 assert.equal((await request('GET',c.path)).status,409);
 const blocked=await request('POST',c.path,owner,{kind:'start',requestId:randomUUID()});
 assert.equal(blocked.status,409);
 assert.equal(Number((await db.query(
  'SELECT count(*)::int n FROM player_character_owler_combat WHERE character_id=$1',
  [c.id])).rows[0].n),0);
 assert.equal((await request('POST',c.path,owner,{kind:'turn',
  expectedRevision:0,requestId:randomUUID(),action:{type:'attack',zone:'heart'}})).status,400);
 assert.equal((await request('POST',c.path,owner,{kind:'start',requestId:'not-a-uuid'})).status,400);
});

test('Owler three door preparations start a real saved encounter once, without rewards',async()=>{
 for(const [prep,branch] of [
  ['reason','trolley'],['cart','consent'],['brace','notes']
 ] as const){
  const c=await stitcherAtNightDoor(prep,branch);
  const first=await request('GET',c.path);
  assert.equal(first.status,200);
  assert.deepEqual(first.body,{needsStart:true,stage:6});
  const requestId=randomUUID();
  const begun=await request('POST',c.path,owner,{kind:'start',requestId});
  assert.equal(begun.status,200,JSON.stringify(begun.body));
  assert.equal(begun.body?.stage,6);
  assert.equal(begun.body?.preparation,prep);
  assert.equal(begun.body?.branch,branch);
  assert.equal(begun.body?.enemy.name,'Owler');
  assert.equal(begun.body?.status,'active');
  assert.equal(begun.body?.patientSafe,false);
  assert.equal(begun.body?.transferCancelled,false);
  assert.equal(begun.body?.distance,prep==='cart'?'far':'contact');
  assert.equal(begun.body?.player.hp,50);
  if(prep==='cart')assert.match(begun.body?.enemyIntent||'',/ward cart/);
  assert.deepEqual((await request('POST',c.path,owner,{kind:'start',requestId})).body,begun.body);
  assert.deepEqual((await request('GET',c.path)).body,begun.body);
  const saved=await db.query(
   'SELECT preparation,branch,history,patient_safe,transfer_cancelled FROM player_character_owler_combat WHERE character_id=$1',
   [c.id]);
  assert.equal(saved.rows[0].preparation,prep);
  assert.equal(saved.rows[0].branch,branch);
  assert.deepEqual(saved.rows[0].history,[]);
  assert.equal(saved.rows[0].patient_safe,false);
  const character=await db.query(
   'SELECT tutorial_stage,tutorial_status,coins,major_skill_bonuses FROM player_characters WHERE id=$1',
   [c.id]);
  assert.equal(character.rows[0].tutorial_stage,6);
  assert.equal(character.rows[0].tutorial_status,'IN_PROGRESS');
  assert.equal(Number(character.rows[0].coins),20);
  assert.equal(character.rows[0].major_skill_bonuses.Medicine,3);
  assert.equal(Object.values(character.rows[0].major_skill_bonuses).filter(x=>x===1).length,1);
  assert.equal((await request('POST',c.ward,owner,
   {action:'continue_door',requestId:randomUUID(),expectedRevision:37})).status,409);
 }
});

test('Owler turn is owner-scoped, replay-safe and preserves the Chronicle event stream',async()=>{
 const c=await stitcherAtNightDoor('brace');
 let state=(await request('POST',c.path,owner,{kind:'start',requestId:randomUUID()})).body!;
 const cmd={kind:'turn',expectedRevision:state.revision,
   requestId:randomUUID(),action:{type:'guard'}};
 assert.equal((await request('POST',c.path,stranger,cmd)).status,404);
 const resolved=await request('POST',c.path,owner,cmd);
 assert.equal(resolved.status,200,JSON.stringify(resolved.body));
 state=resolved.body!;
 assert.equal(state.revision,1);
 assert.ok(state.turnEvents.length>0);
 assert.ok(state.events.length>0);
 assert.equal(state.events.at(-1).roundStory.version,3);
 assert.deepEqual((await request('POST',c.path,owner,cmd)).body,state);
 assert.equal((await request('POST',c.path,owner,
   {...cmd,action:{type:'attack',zone:'torso'}})).status,409);
 assert.equal((await request('POST',c.path,owner,
   {...cmd,requestId:randomUUID()})).status,409);
 assert.deepEqual((await request('GET',c.path)).body,state);
 const stored=await db.query('SELECT revision,state,history FROM player_character_owler_combat WHERE character_id=$1',[c.id]);
 assert.equal(Number(stored.rows[0].revision),state.revision);
 assert.deepEqual(stored.rows[0].history,state.events);
 assert.deepEqual(stored.rows[0].state.events,state.turnEvents);
});

test('Owler victory and defeat are real, and either outcome saves the patient',async()=>{
 for(const [mode,health] of [['victory',50],['defeat',1]] as const){
  const c=await stitcherAtNightDoor('reason','notes',true,health);
  let state=(await request('POST',c.path,owner,{kind:'start',requestId:randomUUID()})).body!;
  if(mode==='victory'){
   await db.query(
    "UPDATE player_character_owler_combat SET state=jsonb_set(state,'{enemy,hp}','1'::jsonb) WHERE character_id=$1",
    [c.id]
   );
   state=(await request('GET',c.path)).body!;
  }
  for(let i=0;i<85&&state.status==='active';i++){
   const action=mode==='victory'
     ?state.player.fatigue>=70?{type:'recover',mode:'breath'}
      :state.distance==='contact'?{type:'attack',zone:'torso'}:{type:'move',to:'close'}
     :{type:'guard'};
   const res=await request('POST',c.path,owner,{kind:'turn',requestId:randomUUID(),
      expectedRevision:state.revision,action});
   assert.equal(res.status,200,JSON.stringify(res.body));
   state=res.body!;
  }
  assert.equal(state.status,'finished');
  assert.equal(state.outcome,mode==='victory'?'player_victory':'player_defeat');
  assert.equal(state.patientSafe,true);
  assert.equal(state.transferCancelled,true);
  assert.deepEqual((await request('GET',c.path)).body,state);
  const stored=await db.query(
   'SELECT outcome,patient_safe,transfer_cancelled,history FROM player_character_owler_combat WHERE character_id=$1',[c.id]);
  assert.equal(stored.rows[0].outcome,state.outcome);
  assert.equal(stored.rows[0].patient_safe,true);
  assert.equal(stored.rows[0].transfer_cancelled,true);
  assert.equal(stored.rows[0].history.at(-1).roundStory.version,3);
  const person=await db.query(
    'SELECT current_health,coins,tutorial_stage,tutorial_status,major_skill_bonuses FROM player_characters WHERE id=$1',[c.id]);
  assert.equal(person.rows[0].current_health,state.player.hp);
  assert.equal(person.rows[0].tutorial_stage,6);
  assert.equal(person.rows[0].tutorial_status,'COMPLETED');
  assert.equal(Number(person.rows[0].coins),20);
  assert.equal(person.rows[0].major_skill_bonuses.Medicine,3);
 }
});


test('Stitcher Stage VI rewind restores the witnessed Stage V preparations and real pre-fight Health',async()=>{
 for(const [mode,health] of [['ongoing',50],['defeat',1]] as const){
  const c=await stitcherAtNightDoor('brace','consent',true,health);
  const rewind=base+c.id+'/dev/rewind-stage';
  const originalStart=randomUUID();
  let state=(await request('POST',c.path,owner,{kind:'start',requestId:originalStart})).body!;
  assert.deepEqual((await request('GET',rewind)).body,
   {enabled:true,canRewind:true,stage:6,targetStage:5});
  assert.equal((await request('GET',rewind,stranger)).status,404);
  assert.equal((await request('POST',rewind,stranger,{expectedStage:6})).status,404);
  assert.equal((await request('POST',rewind,owner,{expectedStage:5})).status,409);
  if(mode==='defeat'){
   for(let round=0;round<80&&state.status==='active';round++){
    const turn=await request('POST',c.path,owner,{
     kind:'turn',requestId:randomUUID(),expectedRevision:state.revision,
     action:{type:'guard'}});
    assert.equal(turn.status,200,JSON.stringify(turn.body));
    state=turn.body!;
   }
   assert.equal(state.status,'finished');
   assert.equal(state.outcome,'player_defeat');
   assert.equal((await request('GET',rewind)).body?.canRewind,true);
  }else{
   const turn=await request('POST',c.path,owner,{
    kind:'turn',requestId:randomUUID(),expectedRevision:state.revision,
    action:{type:'guard'}});
   assert.equal(turn.status,200,JSON.stringify(turn.body));
   state=turn.body!;
  }
  // A changed Health total must block erasure rather than invent healing.
  const changedHealth=state.player.hp===50?49:state.player.hp+1;
  await db.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',
   [c.id,changedHealth]);
  assert.equal((await request('GET',rewind)).body?.canRewind,false);
  const unsafe=await request('POST',rewind,owner,{expectedStage:6});
  assert.equal(unsafe.status,409);
  assert.equal(unsafe.body?.error,'unsafe_combat_health_state');
  assert.equal(Number((await db.query(
   'SELECT count(*)::int n FROM player_character_owler_combat WHERE character_id=$1',
   [c.id])).rows[0].n),1,'Unsafe rewind may not erase combat');
  await db.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',
   [c.id,state.player.hp]);
  const back=await request('POST',rewind,owner,{expectedStage:6});
  assert.equal(back.status,200,JSON.stringify(back.body));
  assert.equal(back.body?.stage,5);
  assert.equal(back.body?.route,'/characters/'+c.id+'/stitcher/ward');
  assert.equal((await request('POST',rewind,owner,{expectedStage:6})).status,409);
  const ward=(await request('GET',c.ward)).body!;
  assert.equal(ward.stage,5);
  assert.equal(ward.state.phase,'prepare_door');
  assert.equal(ward.state.stage5Witnessed,true);
  assert.equal(ward.state.stage5Hold,true);
  assert.equal(ward.state.stage5Preparation,null);
  assert.equal(ward.state.branch,'consent');
  assert.ok(ward.availableActions.includes('reason_owler'));
  assert.ok(ward.availableActions.includes('move_cart'));
  assert.ok(ward.availableActions.includes('brace_door'));
  const char=(await db.query<{current_health:number;coins:string;
   tutorial_stage:number;tutorial_status:string;major_skill_bonuses:Record<string,number>}>(
   'SELECT current_health,coins,tutorial_stage,tutorial_status,major_skill_bonuses FROM player_characters WHERE id=$1',
   [c.id])).rows[0];
  assert.equal(char.current_health,health,'Restore original HP, not current or maximum');
  assert.equal(char.tutorial_stage,5);
  assert.equal(char.tutorial_status,'IN_PROGRESS');
  assert.equal(Number(char.coins),20);
  assert.equal(char.major_skill_bonuses.Medicine,3);
  assert.equal(char.major_skill_bonuses.Commerce,1);
  for(const table of ['player_character_owler_combat','player_character_owler_combat_receipts',
   'player_character_stitcher_ward_receipts']){
   const rows=await db.query('SELECT count(*)::int n FROM '+table+' WHERE character_id=$1',[c.id]);
   assert.equal(rows.rows[0].n,0,'Rewind must discard old state/receipts: '+table);
  }
  assert.equal((await request('POST',c.path,owner,
   {kind:'start',requestId:originalStart})).status,409,
   'Old start command cannot silently replay the erased Stage VI');
  assert.equal((await request('GET',rewind)).body?.targetStage,4,
   'Stage 5 now uses the existing previous-stage rewind contract');
 }
});


test('Personal Journal strictly isolates one account\'s Stitcher and Millhand journals',async()=>{
  const a=await stitcherFixture();
  const empty=(await request('GET',base+a.id+'/journal')).body!;
  assert.deepEqual(empty,{characterId:a.id,completed:[],nextCursor:null});
  let st=(await request('GET',a.path)).body!;
  for(const action of ['start','ask_linen','continue_intro','continue_intro',
    'check_ward','begin_round','inspect_b','inspect_a','order_dirty',
    'prep_ready','dress_b','check_linen','discard_end','dress_a',
    'inspect_finished','record_linen','report_claudia',
    'continue_report','continue_report','close_round',
    'observe_bed','ask_patient','read_chart','confront_claudia'] as const)
    st=await stitcherCmd(a.path,action,st);
  for(let k=0;k<STITCHER_CLAUDIA_LINES.length;k++)
    st=await stitcherCmd(a.path,'continue_claudia',st);
  st=await stitcherCmd(a.path,'choose_notes',st);
  for(const action of ['continue_opening','continue_opening',
    'compare_admission','match_schedule','cross_reference','record_difference'] as const)
    st=await stitcherCmd(a.path,action,st);
  for(let k=0;k<STITCHER_LINES.notes.length;k++)
    st=await stitcherCmd(a.path,'continue_dialogue',st);
  st=await stitcherCmd(a.path,'finish_job',st);
  assert.equal(st.stage,5);

  // Separate character, SAME account, SAME task-instance IDs.
  const b=randomUUID();
  await db.query(
    "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,current_health) VALUES($1,$2,'Millhand Journal Test',$3,'Male','Millhand','{\"Craftsmanship\":3,\"Industry\":1}'::jsonb,'[]'::jsonb,'Smithing workshop',1,'NOT_STARTED',50)",
    [b,owner,'millhand-journal-'+b]
  );
  // Run the actual saved-state reducers. The Millhand work routes use their
  // own auth pool, so this harness persists their verified outputs and runs
  // the same idempotent archive/backfill function as the migration.
  let plate={...INITIAL_PLATEWORK};
  for(let count=0;count<24&&plate.phase!=='COMPLETE';count++){
   const actions=availableActions(plate);
   assert.ok(actions.length,'Platework must expose a legal next step');
   const action=actions.includes('straighten')?'straighten'
     :actions.includes('fix_mark')?'fix_mark':actions[0];
   plate=advancePlatework(plate,action);
  }
  assert.equal(plate.phase,'COMPLETE');
  let stamp={...INITIAL_MISSING_STAMP};
  for(let count=0;count<75&&stamp.phase!=='SELECTED';count++){
   const actions=availableMissingStampActions(stamp,AUTHORED_MISSING_STAMP_EVIDENCE);
   assert.ok(actions.length,'Missing Stamp must expose a legal next step');
   const action=actions.includes('choose_contracts')?'choose_contracts':actions[0];
   stamp=advanceMissingStamp(stamp,action,AUTHORED_MISSING_STAMP_EVIDENCE);
  }
  assert.equal(stamp.phase,'SELECTED');
  assert.equal(stamp.branch,'contracts');
  const client=await db.connect();
  try{
   await client.query('BEGIN');
   await client.query('INSERT INTO player_character_platework(character_id,revision,state) VALUES($1,$2,$3::jsonb)',
    [b,plate.revision,JSON.stringify(plate)]);
   await client.query('INSERT INTO player_character_missing_stamp(character_id,revision,state) VALUES($1,$2,$3::jsonb)',
    [b,stamp.revision,JSON.stringify(stamp)]);
   await client.query("UPDATE player_characters SET tutorial_stage=4,tutorial_status='NOT_STARTED' WHERE id=$1",[b]);
   await backfillCharacterJournal(client,{id:b,origin:'Millhand',tutorial_stage:4});
   await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}

  // The generic archive contract permits identical task IDs and instance
  // IDs across characters without collisions, even under one account.
  const shared=await db.connect();
  try{
   await shared.query('BEGIN');
   for(const id of [a.id,b]){
    await archiveJournalTask(shared,{
      characterId:id,taskId:'test.shared-repair',taskInstanceId:'test:shared-repair',
      stage:2,title:'Shared Repair',paragraphs:['I finished my own repair.']
    });
   }
   // Repeated completion cannot edit the first immutable diary snapshot.
   await archiveJournalTask(shared,{
    characterId:a.id,taskId:'test.shared-repair',taskInstanceId:'test:shared-repair',
    stage:2,title:'Should Never Replace',paragraphs:['This must not overwrite.']
   });
   await shared.query('COMMIT');
  }catch(error){await shared.query('ROLLBACK');throw error;}
  finally{shared.release();}
    const fetchJournal=async(id:string,principal:string|null=owner)=>
    request('GET',base+id+'/journal?limit=20',principal);
  const aa=await fetchJournal(a.id),bb=await fetchJournal(b);
  assert.equal(aa.status,200);assert.equal(bb.status,200);
  const ae=aa.body!.completed,be=bb.body!.completed;
  assert.ok(ae.some((x:any)=>x.title==='Morning Dressings'));
  assert.ok(ae.some((x:any)=>x.title==='The Teaching Bed'));
  assert.ok(ae.some((x:any)=>x.title==='Notes for the Living'));
  assert.ok(be.some((x:any)=>x.title==='Marking the Plates'));
  assert.ok(be.some((x:any)=>x.title==='The Missing Stamp'));
  assert.ok(ae.every((x:any)=>!['Marking the Plates','The Missing Stamp'].includes(x.title)));
  assert.ok(be.every((x:any)=>!['Morning Dressings','The Teaching Bed',
    'Notes for the Living'].includes(x.title)));
  assert.ok(ae.find((x:any)=>x.title==='Notes for the Living').paragraphs
    .join(' ').includes('teaching schedule'));
  assert.ok(!ae.some((x:any)=>x.title==='The Night Trolley'));
  assert.ok(!ae.some((x:any)=>x.title==='The Signed Consent'));
  assert.ok(be.find((x:any)=>x.title==='The Missing Stamp').paragraphs
    .join(' ').includes("Contracts office"));
  assert.ok(ae.some((x:any)=>x.taskInstanceId==='tutorial:stage:2'));
  assert.ok(be.some((x:any)=>x.taskInstanceId==='tutorial:stage:2'),
    'Two characters can complete the same task instance without collision');
  assert.equal(ae.filter((x:any)=>x.taskId==='test.shared-repair').length,1);
  assert.equal(be.filter((x:any)=>x.taskId==='test.shared-repair').length,1);
  assert.equal(ae.find((x:any)=>x.taskId==='test.shared-repair').title,'Shared Repair');

  // Change characters repeatedly, then "reload" from the persisted database.
  assert.deepEqual((await fetchJournal(b)).body!.completed,be);
  assert.deepEqual((await fetchJournal(a.id)).body!.completed,ae);
  assert.equal((await fetchJournal(a.id,stranger)).status,404);
  assert.equal((await fetchJournal(b,stranger)).status,404);
  assert.equal((await fetchJournal(a.id,null)).status,401);
  const first=(await request('GET',base+a.id+'/journal?limit=1')).body!;
  assert.equal(first.completed.length,1);
  assert.ok(first.nextCursor);
  const second=(await request('GET',base+a.id+'/journal?limit=1&after='+first.nextCursor)).body!;
  assert.equal(second.completed.length,1);
  assert.notEqual(first.completed[0].taskInstanceId,second.completed[0].taskInstanceId);
  assert.equal((await request('GET',base+a.id+'/journal?limit=101')).status,400);

  // Rewind A's Stage V after archiving Stage IV. B's entire history survives.
  const rewound=await request('POST',a.rewind,owner,{expectedStage:5});
  assert.equal(rewound.status,200,JSON.stringify(rewound.body));
  const newer=(await fetchJournal(a.id)).body!.completed;
  assert.ok(!newer.some((x:any)=>x.title==='Notes for the Living'));
  assert.ok(newer.some((x:any)=>x.title==='Morning Dressings'));
  assert.deepEqual((await fetchJournal(b)).body!.completed,be);

  // Reaching Stage VIII does not erase B's earlier Stage II diary.
  await db.query("UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",[b]);
  assert.deepEqual((await fetchJournal(b)).body!.completed,be);
});


test('Shared Stitcher Clinic/Home: paid once, saved branch, two-character archive isolation',async()=>{
 const characters=[] as {id:string;branch:string;clinicPath:string;homePath:string}[];
 for(const branch of ['notes','consent','trolley'] as const){
  const c=await stitcherAtNightDoor('reason',branch,true,1);
  const clinicPath=base+c.id+'/stitcher/clinic';
  const homePath=base+c.id+'/tutorial/home';
  assert.equal((await request('GET',clinicPath)).status,409,'Cannot skip combat');
  let fight=(await request('POST',c.path,owner,{kind:'start',requestId:randomUUID()})).body!;
  for(let turn=0;turn<85&&fight.status==='active';turn++){
   const step=await request('POST',c.path,owner,{kind:'turn',expectedRevision:fight.revision,
    requestId:randomUUID(),action:{type:'guard'}});
   assert.equal(step.status,200,JSON.stringify(step.body));
   fight=step.body!;
  }
  assert.equal(fight.status,'finished');assert.equal(fight.outcome,'player_defeat');
  assert.equal(fight.patientSafe,true);assert.equal(fight.transferCancelled,true);
  assert.equal((await request('GET',clinicPath,null)).status,401);
  assert.equal((await request('GET',clinicPath,stranger)).status,404);
  assert.equal((await request('POST',clinicPath,stranger,{kind:'start',requestId:randomUUID()})).status,404);
  assert.deepEqual((await request('GET',clinicPath)).body,{needsStart:true,stage:7});
  let visit=(await request('POST',clinicPath,owner,{kind:'start',requestId:randomUUID()})).body!;
  assert.equal(visit.phase,'ARRIVAL');
  const go=async(action:string)=>{
   const result=await request('POST',clinicPath,owner,{
    kind:'action',action,expectedRevision:visit.revision,requestId:randomUUID()
   });
   assert.equal(result.status,200,action+': '+JSON.stringify(result.body));
   visit=result.body!;return visit;
  };
  for(const action of ['examine','speak','review_price'])await go(action);
  const feeKey=randomUUID();
  const feeCommand={kind:'action',action:'pay',expectedRevision:visit.revision,requestId:feeKey};
  const paid=await request('POST',clinicPath,owner,feeCommand);
  assert.equal(paid.status,200,JSON.stringify(paid.body));
  assert.equal(paid.body!.coins,10);
  assert.equal(paid.body!.paid,true);
  assert.deepEqual((await request('POST',clinicPath,owner,feeCommand)).body,paid.body,
   'An idempotent request cannot charge the same person twice');
  visit=paid.body!;
  assert.equal((await request('POST',clinicPath,owner,{
    ...feeCommand,requestId:randomUUID()
  })).status,409,'A second payment at the next revision is forbidden');
  await go('leave');
  assert.equal(visit.phase,'LEFT');
  const journal=base+c.id+'/journal';
  const completed=(await request('GET',journal)).body!.completed;
  const clinic=completed.find((entry:any)=>entry.stage===7);
  assert.equal(clinic.taskId,'shared.clinic');
  assert.ok(clinic.paragraphs.join(' ').includes('Owler'));
  assert.equal((await request('GET',journal,stranger)).status,404);
  assert.equal((await request('GET',homePath)).body!.needsStart,true);
  let home=(await request('POST',homePath,owner,{kind:'start',requestId:randomUUID()})).body!;
  assert.equal(home.homeId,'starter-rented-room');
  assert.equal(home.branch,branch,'Only the actual saved Stitcher work branch is used');
  assert.equal(home.coins,10);
  assert.equal(home.noticeText.includes('150 coins'),true);
  for(const action of ['read_notice','put_down','finish']){
   const result=await request('POST',homePath,owner,{
    kind:'action',action,expectedRevision:home.revision,requestId:randomUUID()
   });
   assert.equal(result.status,200,action+': '+JSON.stringify(result.body));
   home=result.body!;
  }
  assert.equal(home.phase,'COMPLETE');
  assert.deepEqual((await request('GET',base+c.id+'/free-play')).body,
    {unlocked:true,announcementSeen:false},
    'Completed Stitcher ward/clinic/home history unlocks Free Play');
  const tasks=(await request('GET',journal)).body!.completed;
  const savedHome=tasks.find((entry:any)=>entry.stage===8);
  assert.equal(savedHome.taskId,'shared.rented-home');
  assert.equal(savedHome.taskInstanceId,'tutorial:stage:8');
  assert.ok(savedHome.paragraphs.some((p:string)=>p.includes('150 coins')));
  assert.equal((await request('GET',homePath,stranger)).status,404);
  assert.equal((await request('POST',homePath,stranger,{
   kind:'start',requestId:randomUUID()
  })).status,404);
  characters.push({id:c.id,branch,clinicPath,homePath});
 }
 // Distinct characters owned by the SAME account have identical stage task IDs,
 // but their final Journal descriptions retain only their own branch/outcome.
 const snapshots=await Promise.all(characters.map(async c=>
  (await request('GET',base+c.id+'/journal')).body!.completed));
 for(const [i,entries] of snapshots.entries()){
  assert.equal(entries.filter((e:any)=>e.stage===7).length,1);
  assert.equal(entries.filter((e:any)=>e.stage===8).length,1);
  assert.deepEqual(entries.filter((e:any)=>e.stage>=7).map((e:any)=>e.taskInstanceId).sort(),
   ['tutorial:stage:7','tutorial:stage:8']);
  assert.equal(entries.find((e:any)=>e.stage===8).choices.route,characters[i].branch);
 }
 const before=JSON.stringify(snapshots[1]);
 const dbClient=await db.connect();
 try{
  await dbClient.query('BEGIN');
  await backfillCharacterJournal(dbClient,{
   id:characters[0].id,origin:'Stitcher',tutorial_stage:8
  });
  await dbClient.query('COMMIT');
 }catch(error){await dbClient.query('ROLLBACK');throw error;}finally{dbClient.release();}
 assert.equal(JSON.stringify((await request('GET',base+characters[1].id+'/journal')).body!.completed),before,
  'Backfilling one character cannot mutate a sibling character Journal');

 // Shared Stage VIII -> VII rewind removes only the selected Home state.
 // A subsequent Stage VII -> VI rewind refunds only that character's 10-coin
 // clinic fee and restores the true pre-fight HP from its original receipt.
 const selected=characters[0];
 const rewind=base+selected.id+'/dev/rewind-stage';
 const sibling=characters[1];
 const siblingSnapshot=JSON.stringify((await request('GET',base+sibling.id+'/journal')).body!.completed);
 assert.equal((await request('GET',rewind)).body!.targetStage,7);
 assert.equal((await request('POST',rewind,stranger,{expectedStage:8})).status,404);
 const selectedEntry=base+selected.id+'/free-play';
 const siblingEntry=base+sibling.id+'/free-play';
 assert.equal((await request('POST',selectedEntry+'/announcement',owner,{})).status,200);
 assert.equal((await request('POST',siblingEntry+'/announcement',owner,{})).status,200);
 const backHome=await request('POST',rewind,owner,{expectedStage:8});
 assert.equal(backHome.status,200,JSON.stringify(backHome.body));
 assert.equal(backHome.body!.route,'/characters/'+selected.id+'/stitcher/clinic');
 assert.equal(backHome.body!.coinDelta,0);
 const resetAnnouncement=(await db.query<{free_play_intro_seen_at:Date|null}>(
   'SELECT free_play_intro_seen_at FROM player_characters WHERE id=$1',[selected.id])).rows[0];
 assert.equal(resetAnnouncement.free_play_intro_seen_at,null);
 assert.equal((await db.query('SELECT 1 FROM player_character_condition WHERE character_id=$1',[selected.id])).rowCount,0);
 assert.equal((await db.query('SELECT 1 FROM player_character_condition WHERE character_id=$1',[sibling.id])).rowCount,1);
 assert.deepEqual((await request('GET',siblingEntry)).body,{unlocked:true,announcementSeen:true});
 assert.equal((await request('GET',rewind)).body!.targetStage,6);
 assert.equal((await request('GET',selected.clinicPath)).body!.phase,'PAID');
 assert.equal((await request('GET',selected.homePath)).status,409);
 const backFight=await request('POST',rewind,owner,{expectedStage:7});
 assert.equal(backFight.status,200,JSON.stringify(backFight.body));
 assert.equal(backFight.body!.stage,6);
 assert.equal(backFight.body!.route,'/characters/'+selected.id+'/stitcher/combat');
 assert.equal(backFight.body!.coinDelta,10);
 assert.equal((await request('GET',selected.clinicPath)).status,409);
 const person=(await db.query<{coins:number;current_health:number;tutorial_stage:number}>(
  'SELECT coins,current_health,tutorial_stage FROM player_characters WHERE id=$1',
  [selected.id])).rows[0];
 assert.equal(Number(person.coins),20,'Exactly one paid examination was refunded');
 assert.equal(person.current_health,1,'Rewind restores saved pre-fight Health, not full Health');
 assert.equal(person.tutorial_stage,6);
 // Stage VII → VI deliberately deletes the old Owler encounter. The saved
 // witnessed hold still authorizes a fresh Stage VI combat start without
 // replaying Stage V or recharging the clinic examination.
 const replayCombat=base+selected.id+'/stitcher/combat';
 assert.deepEqual((await request('GET',replayCombat)).body,{needsStart:true,stage:6},
  'A legitimate rewind must show an unstarted fight, not reject the witnessed hold');
 assert.equal((await request('GET',replayCombat,stranger)).status,404);
 const startKey=randomUUID();
 const startCommand={kind:'start',requestId:startKey};
 const restarted=await request('POST',replayCombat,owner,startCommand);
 assert.equal(restarted.status,200,JSON.stringify(restarted.body));
 assert.equal(restarted.body!.status,'active');
 assert.equal(restarted.body!.revision,0);
 assert.equal(restarted.body!.preparation,'reason');
 assert.equal(restarted.body!.branch,selected.branch);
 assert.equal(restarted.body!.player.hp,1,'Replay uses refunded pre-fight Health');
 assert.deepEqual((await request('POST',replayCombat,owner,startCommand)).body,restarted.body,
   'Repeating the same start request cannot create another encounter');
 assert.equal((await request('GET',replayCombat)).body!.revision,0);
 const replayOwner=(await db.query<{tutorial_stage:number;tutorial_status:string;coins:number;current_health:number}>(
   'SELECT tutorial_stage,tutorial_status,coins,current_health FROM player_characters WHERE id=$1',
   [selected.id])).rows[0];
 assert.equal(replayOwner.tutorial_stage,6);
 assert.equal(replayOwner.tutorial_status,'IN_PROGRESS');
 assert.equal(Number(replayOwner.coins),20,'Replaying the fight must not debit coins');
 assert.equal(replayOwner.current_health,1);
 assert.equal((await request('POST',rewind,owner,{expectedStage:7})).status,409);
 assert.equal(JSON.stringify((await request('GET',base+sibling.id+'/journal')).body!.completed),siblingSnapshot,
  'Rewinding Stitcher must not touch another character on the same account');
 assert.equal((await request('GET',sibling.homePath)).body!.phase,'COMPLETE');
});


test('Creation rejects unfinished backgrounds without changing the roster',async()=>{
 const roster=await request('GET','/api/characters',owner);
 assert.equal(roster.status,200);
 const revision=roster.body!.revision;
 const before=roster.body!.slots.used;
 for(const origin of ['Squatter','Scrapper','Inkbound']){
  const result=await request('POST','/api/characters',owner,{
   name:'Unavailable '+origin,origin,sex:'Female',avatarId:'female-01',
   expectedRevision:revision,requestId:randomUUID()
  });
  assert.equal(result.status,400,origin+': '+JSON.stringify(result.body));
  assert.equal(result.body?.error,'origin_coming_soon');
 }
 const after=await request('GET','/api/characters',owner);
 assert.equal(after.body!.revision,revision);
 assert.equal(after.body!.slots.used,before);
});

test('Deletion clears completed character records across Millhand, Bellrunner and Stitcher',async()=>{
 const cases=[
  {origin:'Millhand',combat:'player_character_flint_combat',
   receipts:'player_character_flint_combat_receipts',columns:',stance',values:",'brace'"},
  {origin:'Bellrunner',combat:'player_character_dogman_combat',
   receipts:'player_character_dogman_combat_receipts',
   columns:',stance',values:",'defend'"},
  {origin:'Stitcher',combat:'player_character_owler_combat',
   receipts:'player_character_owler_combat_receipts',
   columns:',preparation,branch',values:",'reason','notes'"}
 ] as const;
 for(const entry of cases){
  const id=randomUUID(),name='Removal '+entry.origin+' '+id.slice(0,8);
  await db.query(
   "INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status) "+
   "VALUES($1,$2,$3,$4,'Female',$5,'{}'::jsonb,'[]'::jsonb,'Clinic',8,'COMPLETED')",
   [id,owner,name,'removal-'+id,entry.origin]);
  await db.query(
   'INSERT INTO '+entry.combat+'(character_id,state'+entry.columns+
   ") VALUES($1,$2::jsonb"+entry.values+')',[id,'{}']);
  const field='response';
  await db.query(
   'INSERT INTO '+entry.receipts+'(character_id,request_id,request_hash,'+field+
   ') VALUES($1,$2,$3,$4::jsonb)',[id,randomUUID(),'receipt','{}']);
  if(entry.origin==='Bellrunner'){
   await db.query(
    'INSERT INTO player_character_bellrunner_dogman(character_id,state) VALUES($1,$2::jsonb)',
    [id,'{}']);
   await db.query(
    'INSERT INTO player_character_bellrunner_dogman_receipts(character_id,request_id,request_hash,result) VALUES($1,$2,$3,$4::jsonb)',
    [id,randomUUID(),'receipt','{}']);
  }
  if(entry.origin==='Stitcher'){
   await db.query(
    'INSERT INTO player_character_stitcher_ward(character_id,revision,state) VALUES($1,0,$2::jsonb)',
    [id,'{}']);
   await db.query(
    'INSERT INTO player_character_stitcher_ward_receipts(character_id,request_id,request_hash,result) VALUES($1,$2,$3,$4::jsonb)',
    [id,randomUUID(),'receipt','{}']);
  }
  await db.query(
   'INSERT INTO player_character_clinic(character_id,revision,state) VALUES($1,0,$2::jsonb)',[id,'{}']);
  await db.query(
   'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,0,$2::jsonb)',[id,JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:entry.origin,revision:0})]);
  await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[id]);
  await db.query(
   'INSERT INTO player_character_journal(character_id,task_instance_id,task_id,stage,title,paragraphs,content_version) VALUES($1,$2,$3,8,$4,$5::jsonb,1)',
   [id,'tutorial:stage:8','shared.rented-home','Rented Home',JSON.stringify(['Done'])]);
  const before=await request('GET','/api/characters',owner);
  const body={confirmedName:name,expectedRevision:before.body!.revision};
  assert.equal((await request('DELETE',base+id,stranger,body)).status,404);
  const removed=await request('DELETE',base+id,owner,body);
  assert.equal(removed.status,200,entry.origin+': '+JSON.stringify(removed.body));
  assert.equal(removed.body?.deleted,true);
  assert.equal((await request('GET',base+id,owner)).status,404);
  const dependentTables=[entry.combat,entry.receipts,
   'player_character_clinic','player_character_tutorial_home','player_character_journal','player_character_condition',
   ...(entry.origin==='Stitcher'?[
    'player_character_stitcher_ward','player_character_stitcher_ward_receipts'
   ]:entry.origin==='Bellrunner'?[
    'player_character_bellrunner_dogman','player_character_bellrunner_dogman_receipts'
   ]:[])];
  for(const table of dependentTables){
   const found=await db.query<{remaining:string}>(
    'SELECT COUNT(*)::text AS remaining FROM '+table+' WHERE character_id=$1',[id]);
   assert.equal(Number(found.rows[0].remaining),0,entry.origin+' orphan in '+table);
  }
 }
});

test('Free Play is owner-scoped, phase-checked, idempotent and has no economic effects',async()=>{
 const c=await character();
 const url=base+c.id+'/free-play';
 const ack=url+'/announcement';
 const city=url+'/city';
 assert.equal((await request('GET',url,null)).status,401);
 assert.equal((await request('GET',url,stranger)).status,404);
 assert.equal((await request('GET',city,null)).status,401);
 assert.equal((await request('GET',city,stranger)).status,404);
 assert.equal((await request('GET',city)).status,409);
 assert.equal((await request('GET',base+'not-a-uuid/free-play/city')).status,404);
 assert.equal((await request('POST',ack,stranger,{})).status,404);
 assert.equal((await request('GET',base+'not-a-uuid/free-play')).status,404);
 assert.equal((await request('POST',ack,owner,{} ,{'origin':'https://untrusted.example'})).status,403);
 assert.equal((await request('POST',ack,owner,{extra:true})).status,400);
 assert.equal((await request('GET',url)).body?.error,'free_play_not_unlocked');
 assert.equal((await request('POST',ack,owner,{})).body?.error,'free_play_not_unlocked');

 await db.query(
  "UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",
  [c.id]);
 assert.equal((await request('GET',url)).status,409,'Status alone cannot unlock Free Play');
 const save=(phase:string,homeId='starter-rented-room',origin='Millhand')=>
   JSON.stringify({phase,homeId,origin,revision:3});
 await db.query(
  'INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
  [c.id,save('NOTICE')]);
 assert.equal((await request('GET',url)).status,409,'An unread notice is not completion');
 for(const [phase,homeId,origin] of [
  ['COMPLETE','another-room','Millhand'],
  ['COMPLETE','starter-rented-room','Bellrunner']
 ]){
  await db.query('UPDATE player_character_tutorial_home SET state=$2::jsonb WHERE character_id=$1',
    [c.id,save(phase,homeId,origin)]);
  assert.equal((await request('GET',url)).status,409,
    'Mismatched home identity or origin must remain locked');
  assert.equal((await request('GET',city)).status,409);
 }
 await db.query('UPDATE player_character_tutorial_home SET state=$2::jsonb WHERE character_id=$1',
  [c.id,save('COMPLETE')]);
 // A completed save without the new row must fail closed, not silently read Home.
 assert.equal((await request('GET',base+c.id+'/tutorial/home')).body?.error,'character_condition_missing');
 await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[c.id]);
 const before=(await db.query<{
  coins:string|number;major_skill_bonuses:Record<string,number>;
  current_health:number;free_play_intro_seen_at:Date|null
 }>('SELECT coins,major_skill_bonuses,current_health,free_play_intro_seen_at FROM player_characters WHERE id=$1',
  [c.id])).rows[0];
 assert.equal(before.free_play_intro_seen_at,null);
 assert.deepEqual((await request('GET',url)).body,{unlocked:true,announcementSeen:false});
 assert.deepEqual(await request('GET',city),{status:409,body:{error:'free_play_announcement_required'}});
 const replies=await Promise.all([
  request('POST',ack,owner,{}),request('POST',ack,owner,{})
 ]);
 assert.deepEqual(replies.map(x=>x.status),[200,200],
  'Two-tab acknowledgements must be safe and idempotent');
 assert.deepEqual(replies[0].body,{unlocked:true,announcementSeen:true});
 assert.deepEqual(replies[1].body,replies[0].body);
 assert.deepEqual((await request('GET',url)).body,{unlocked:true,announcementSeen:true});
 const snapshot=await request('GET',city);
 assert.equal(snapshot.status,200);
 assert.equal(snapshot.body?.cityId,'grand-cylinder-city');
 assert.equal(snapshot.body?.currentLocationId,'starter-rented-room');
 assert.equal(snapshot.body?.journey,null);
 assert.equal(snapshot.body?.pointsOfInterest.length,16);
 assert.equal(snapshot.body?.pointsOfInterest.filter((p:any)=>p.availability==='available').length,3);
 const travel=city+'/travel';
 const command={destinationId:'job-board',expectedRevision:0,requestId:randomUUID()};
 assert.equal((await request('POST',travel,stranger,command)).status,404);
 assert.equal((await request('POST',travel,owner,{...command,destinationId:'inn'})).body?.error,'destination_unavailable');
 assert.equal((await request('POST',travel,owner,{...command,destinationId:'starter-rented-room'})).body?.error,'already_at_destination');
 assert.equal((await request('GET',city)).body?.revision,0);
 assert.equal((await request('GET',city,stranger)).status,404);
 const seen=(await db.query<{
  coins:string|number;major_skill_bonuses:Record<string,number>;
  current_health:number;free_play_intro_seen_at:Date|null
 }>('SELECT coins,major_skill_bonuses,current_health,free_play_intro_seen_at FROM player_characters WHERE id=$1',
  [c.id])).rows[0];
 assert.ok(seen.free_play_intro_seen_at,'Acknowledgement is persisted server-side');
 assert.equal(Number(seen.coins),Number(before.coins));
 assert.deepEqual(seen.major_skill_bonuses,before.major_skill_bonuses);
 assert.equal(seen.current_health,before.current_health);
 await request('POST',ack,owner,{});
 const repeated=(await db.query<{free_play_intro_seen_at:Date}>(
  'SELECT free_play_intro_seen_at FROM player_characters WHERE id=$1',[c.id])).rows[0];
 assert.equal(repeated.free_play_intro_seen_at.getTime(),
  seen.free_play_intro_seen_at.getTime(),'Repeat calls never reset the acknowledgement timestamp');
 const sibling=await character();
 assert.equal((await request('GET',base+sibling.id+'/free-play')).status,409);
 await db.query(
  "UPDATE player_characters SET tutorial_stage=7,tutorial_status='IN_PROGRESS' WHERE id=$1",
  [c.id]);
 assert.equal((await request('GET',url)).status,409,
  'Development rewind must immediately revoke Free Play entry');
 assert.equal((await request('GET',city)).status,409);
 assert.equal((await request('POST',ack,owner,{})).status,409);
 assert.equal((await request('GET',base+c.id+'/tutorial/home')).status,409);
});

test('City travel starts and arrives once across duplicate requests and owner-scoped reloads (test-only destination)',async()=>{
 const c=await character();
 await db.query("UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",[c.id]);
 await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
  [c.id,JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',revision:3})]);
 await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[c.id]);
 const city=base+c.id+'/free-play/city';
 assert.equal((await request('POST',base+c.id+'/free-play/announcement',owner,{})).status,200);
 const fixture=Fastify({logger:false});
 const points=CITY_OVERVIEW.pointsOfInterest.map(p=>p.id==='job-board'?{...p,availability:'available' as const,destination:'qa-only'}:p);
 registerFreePlayRoutes(fixture,{pool:db,resolveSession,cityCatalogue:{...CITY_OVERVIEW,pointsOfInterest:points,config:{...CITY_OVERVIEW.config,minimumSeconds:60}}});
 await fixture.ready();
 const call=async(method:'GET'|'POST',url:string,body?:unknown,principal=owner)=>{
  const response=await fixture.inject({method,url,headers:{'x-test-principal':principal,...(body?{'content-type':'application/json',origin:'http://127.0.0.1:5173'}:{})},...(body?{payload:JSON.stringify(body)}:{})});
  return {status:response.statusCode,body:JSON.parse(response.body)};
 };
 try{
  const start={destinationId:'job-board',expectedRevision:0,requestId:randomUUID()};
  const first=await Promise.all([call('POST',city+'/travel',start),call('POST',city+'/travel',start)]);
  assert.deepEqual(first.map(x=>x.status),[200,200]);
  assert.equal(first[0].body.journey.arrivesAt,first[1].body.journey.arrivesAt);
  assert.equal(first[0].body.currentLocationId,'starter-rented-room');
  assert.equal(first[0].body.revision,1);
  assert.equal((await call('POST',city+'/travel',{...start,requestId:randomUUID(),expectedRevision:1})).body.error,'travel_in_progress');
  assert.equal((await call('GET',city,undefined,stranger)).status,404);
  assert.equal((await call('GET',city)).body.journey.destinationId,'job-board');
  assert.equal((await request('GET',base+c.id+'/tutorial/home')).body?.error,'not_at_home');
  // Move only the disposable fixture's clock into the past; no sleep or browser timer authority.
  await db.query("UPDATE player_character_city_travel SET started_at=NOW()-INTERVAL '120 seconds',arrives_at=NOW()-INTERVAL '60 seconds' WHERE character_id=$1",[c.id]);
  const arrival=await Promise.all([call('GET',city),call('GET',city)]);
  assert.deepEqual(arrival.map(x=>x.body.currentLocationId),['job-board','job-board']);
  assert.deepEqual(arrival.map(x=>x.body.revision),[2,2]);
  assert.equal(arrival.filter(x=>x.body.arrived).length,1);
  assert.equal((await call('POST',city+'/travel',start)).body.revision,2);
  assert.equal((await call('POST',city+'/travel',{...start,requestId:randomUUID()})).body.error,'stale_city_revision');
 }finally{await fixture.close();}
});

test('Developer time switch instant city travel retains location, ownership and revision guards',async()=>{
 const c=await character();
 await db.query("UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED' WHERE id=$1",[c.id]);
 await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
  [c.id,JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',revision:3})]);
 await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[c.id]);
 const root=base+c.id+'/free-play';
 assert.equal((await request('POST',root+'/announcement',owner,{})).status,200);
 const debug={cookie:'pall_timed_actions=off'};
 const start={destinationId:'job-board',expectedRevision:0,requestId:randomUUID()};
 assert.equal((await request('POST',root+'/city/travel',stranger,start,debug)).status,404);
 assert.equal((await request('POST',root+'/city/travel',owner,{...start,destinationId:'inn'},debug)).body?.error,'destination_unavailable');
 const result=await request('POST',root+'/city/travel',owner,start,debug);
 assert.equal(result.status,200,JSON.stringify(result.body));
 assert.equal(result.body?.currentLocationId,'job-board');
 assert.equal(result.body?.revision,2);
 assert.equal(result.body?.journey,null);
 assert.equal(result.body?.arrived,true);
 const replay=await request('POST',root+'/city/travel',owner,start);
 assert.equal(replay.body?.revision,2);
 assert.equal(replay.body?.currentLocationId,'job-board');
 assert.equal((await request('GET',base+c.id+'/tutorial/home')).body?.error,'not_at_home');
 const back=await request('POST',root+'/city/travel',owner,{destinationId:'starter-rented-room',expectedRevision:2,requestId:randomUUID()},{cookie:'pall_timed_actions=on'});
 assert.equal(back.status,200,JSON.stringify(back.body));
 assert.ok(back.body?.journey);
 assert.equal(back.body?.currentLocationId,'job-board');
 assert.equal((await request('GET',root+'/city',owner,undefined,debug)).body?.journey.arrivesAt,back.body?.journey.arrivesAt,'Debug does not fast-forward an already running journey');
});

test('Initial rent is owner-only, affordable, atomic and persists independently of tutorial replay',async()=>{
 const c=await character();
 const route=base+c.id+'/tutorial/home';
 await db.query("UPDATE player_characters SET tutorial_stage=8,tutorial_status='IN_PROGRESS',coins=149 WHERE id=$1",[c.id]);
 const state={revision:2,phase:'SPEECH',homeId:'starter-rented-room',origin:'Millhand',branch:'restamp',outcome:'player_victory'};
 await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,2,$2::jsonb)',[c.id,JSON.stringify(state)]);
 const command=(revision:number,requestId=randomUUID())=>({kind:'action',action:'pay_rent',expectedRevision:revision,requestId});
 assert.equal((await request('POST',route,owner,command(2))).body?.error,'rent_not_ready');
 await db.query("UPDATE player_characters SET tutorial_status='COMPLETED' WHERE id=$1",[c.id]);
 await db.query("UPDATE player_character_tutorial_home SET revision=3,state=$2::jsonb WHERE character_id=$1",[c.id,JSON.stringify({...state,phase:'COMPLETE',revision:3})]);
 await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[c.id]);
 assert.equal((await request('GET',route)).body?.rentDue,150);
 assert.equal((await request('POST',route,stranger,command(3))).status,404);
 assert.equal((await request('POST',route,null,command(3))).status,401);
 assert.equal((await request('POST',route,owner,command(3))).body?.error,'insufficient_coins');
 assert.equal(Number((await db.query('SELECT coins FROM player_characters WHERE id=$1',[c.id])).rows[0].coins),149);
 await db.query('UPDATE player_characters SET coins=200 WHERE id=$1',[c.id]);
 const pay=command(3);
 assert.equal((await request('POST',route,owner,{...pay,amount:1})).status,400);
 const responses=await Promise.all([request('POST',route,owner,pay),request('POST',route,owner,pay)]);
 for(const r of responses){assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body?.coins,50);assert.equal(r.body?.rentPaid,true);assert.equal(r.body?.revision,4);}
 assert.deepEqual(responses[0].body,responses[1].body);
 assert.equal((await request('POST',route,owner,command(4))).body?.error,'rent_already_paid');
 const saved=await request('GET',route);
 assert.equal(saved.body?.rentDue,0);assert.equal(saved.body?.shortfall,0);assert.equal(saved.body?.coins,50);
 // Developer rewind discards the tutorial state, not the character-owned rent receipt.
 await db.query('DELETE FROM player_character_tutorial_home_receipts WHERE character_id=$1',[c.id]);
 await db.query('DELETE FROM player_character_tutorial_home WHERE character_id=$1',[c.id]);
 await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',[c.id,JSON.stringify({...state,phase:'COMPLETE',revision:3})]);
 assert.equal((await request('GET',route)).body?.rentPaid,true);
 assert.equal((await request('POST',route,owner,command(3))).body?.error,'rent_already_paid');
 assert.equal(Number((await db.query('SELECT coins FROM player_characters WHERE id=$1',[c.id])).rows[0].coins),50);
});

/** Runtime-specific fixtures are activated only after the existing J1.1
 * regression scenarios. No global cutover of the other fixture characters. */
async function runtimeFixture(values={stamina:20,composure:30,fatigue:60,stress:40}){
 await db.query(readFileSync(resolve(root,'db/migrations/0030_character_condition_runtime.sql'),'utf8'));
 const c=await character();
 const id=c.id;
 const state={revision:3,phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',branch:'restamp',outcome:'player_victory',condition:values};
 await db.query("UPDATE player_characters SET tutorial_stage=8,tutorial_status='COMPLETED',free_play_intro_seen_at=clock_timestamp() WHERE id=$1",[id]);
 await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',[id,JSON.stringify(state)]);
 await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[id]);
 await db.query('UPDATE player_character_condition SET runtime_active=TRUE WHERE character_id=$1',[id]);
 const home=base+id+'/tutorial/home',free=base+id+'/free-play';
 return {id,home,free};
}
async function offeredRest(f:Awaited<ReturnType<typeof runtimeFixture>>){
 const result=await request('GET',f.home);
 assert.equal(result.status,200,JSON.stringify(result.body));
 const offer=result.body!.restOffer;
 assert.ok(offer&&offer.durationMs>0);
 return {kind:'action',action:'rest',expectedRevision:result.body!.revision,
  offeredDurationMs:offer.durationMs,confirmed:true,requestId:randomUUID()};
}
async function shiftRest(id:string,milliseconds:number){
 // Move the fixture's clock boundary AND persisted cursor together; no
 // gameplay API or production time bypass is introduced.
 const client=await db.connect();
 try{
  await client.query('BEGIN');
  await client.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[id]);
  await client.query("UPDATE player_character_activity SET started_at=started_at-$2*INTERVAL '1 millisecond',ends_at=ends_at-$2*INTERVAL '1 millisecond' WHERE character_id=$1",[id,milliseconds]);
  await client.query("UPDATE player_character_condition SET reconciled_at=reconciled_at-$2*INTERVAL '1 millisecond' WHERE character_id=$1",[id,milliseconds]);
  await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}
 finally{client.release();}
}

test('J1.3 runtime: computed offer, stale confirmation, authenticated stop, receipt replay, and released slot',async()=>{
 const f=await runtimeFixture();
 const cmd=await offeredRest(f);
 assert.ok(cmd.offeredDurationMs>500000&&cmd.offeredDurationMs<=540000);
 const bad=await request('POST',f.home,owner,{...cmd,offeredDurationMs:1000});
 assert.equal(bad.status,409);assert.equal(bad.body?.error,'rest_confirmation_required');
 const started=await request('POST',f.home,owner,cmd,{cookie:'pall_timed_actions=on'});
 assert.equal(started.status,200,JSON.stringify(started.body));
 const run=started.body!.activity;
 assert.equal(run.accountingPolicy,'gradual_rest');
 assert.equal(run.completedAt,null);assert.equal(run.stoppedAt,null);
 assert.ok(Date.parse(run.endsAt)-Date.parse(run.startedAt)<=cmd.offeredDurationMs);
 assert.deepEqual((await request('POST',f.home,owner,cmd)).body,started.body);
 const status=await request('GET',f.free+'/activity');
 assert.equal(status.body?.conditionSample.context,'bedRest');
 assert.equal((await request('POST',f.free+'/city/travel',owner,{destinationId:'job-board',expectedRevision:0,requestId:randomUUID()})).body?.error,'activity_in_progress');
 await shiftRest(f.id,60000);
 const stop={requestId:randomUUID(),runId:run.id,expectedRevision:started.body!.revision};
 assert.equal((await request('POST',f.free+'/activity/stop-rest',stranger,stop)).status,404);
 assert.equal((await request('POST',f.free+'/activity/stop-rest',null,stop)).status,401);
 assert.equal((await request('POST',f.free+'/activity/stop-rest',owner,{...stop,runId:randomUUID()})).status,409);
 const both=await Promise.all([request('POST',f.free+'/activity/stop-rest',owner,stop),request('POST',f.free+'/activity/stop-rest',owner,stop)]);
 for(const response of both){
  assert.equal(response.status,200,JSON.stringify(response.body));
  assert.equal(response.body?.outcome,'stopped');
  assert.ok(response.body?.activity.stoppedAt);
  assert.equal(response.body?.activity.completedAt,null);
  assert.equal(response.body?.conditionSample.context,'passive');
  assert.ok(response.body?.conditionSample.values.stamina>30&&response.body?.conditionSample.values.stamina<100);
  assert.ok(response.body?.conditionSample.values.fatigue<60&&response.body?.conditionSample.values.fatigue>0);
  assert.equal(response.body?.notifications.unread,0);
 }
 assert.deepEqual(both[0].body,both[1].body);
 assert.equal((await request('POST',f.free+'/activity/stop-rest',owner,{...stop,expectedRevision:0})).body?.error,'idempotency_key_reuse');
 const second=await offeredRest(f);
 const startedAgain=await request('POST',f.home,owner,second,{cookie:'pall_timed_actions=on'});
 assert.equal(startedAgain.status,200,JSON.stringify(startedAgain.body));
 assert.notEqual(startedAgain.body?.activity.id,run.id);
 assert.equal((await request('POST',f.free+'/activity/stop-rest',owner,{...stop,requestId:randomUUID()})).status,409);
});

test('J1.3 runtime: natural deadline wins a stop race, one notification, no unnecessary rest',async()=>{
 const f=await runtimeFixture();
 const cmd=await offeredRest(f);
 const started=await request('POST',f.home,owner,cmd,{cookie:'pall_timed_actions=on'});
 assert.equal(started.status,200,JSON.stringify(started.body));
 const run=started.body!.activity;
 await shiftRest(f.id,Date.parse(run.endsAt)-Date.parse(run.startedAt)+10000);
 const stop={requestId:randomUUID(),runId:run.id,expectedRevision:started.body!.revision};
 const responses=await Promise.all([request('POST',f.free+'/activity/stop-rest',owner,stop),request('GET',f.free+'/activity')]);
 assert.equal(responses[0].status,200,JSON.stringify(responses[0].body));
 assert.equal(responses[0].body?.outcome,'completed');
 for(const response of responses){
  assert.equal(response.body?.activity.completedAt,response.body?.activity.endsAt);
  assert.equal(response.body?.activity.stoppedAt,null);
  assert.deepEqual(response.body?.conditionSample.values,{stamina:100,composure:100,fatigue:0,stress:0});
  assert.equal(response.body?.notifications.items.length,1);
 }
 const full=await request('GET',f.home);
 assert.equal(full.body?.restOffer.durationMs,0);
 const noop=await request('POST',f.home,owner,{kind:'action',action:'rest',expectedRevision:full.body!.revision,requestId:randomUUID(),offeredDurationMs:0,confirmed:false});
 assert.equal(noop.status,200,JSON.stringify(noop.body));
 assert.equal(noop.body?.revision,full.body?.revision);
 assert.equal(noop.body?.activity.id,run.id);
});

test('J1.3 runtime: debug rest restores via normal receipt without future condition cursor or notification',async()=>{
 const f=await runtimeFixture();
 const cmd=await offeredRest(f);
 const result=await request('POST',f.home,owner,cmd,{cookie:'pall_timed_actions=off'});
 assert.equal(result.status,200,JSON.stringify(result.body));
 assert.ok(result.body?.activity.completedAt);
 assert.equal(Date.parse(result.body!.activity.endsAt)-Date.parse(result.body!.activity.startedAt),1);
 assert.deepEqual(result.body?.conditionSample.values,{stamina:100,composure:100,fatigue:0,stress:0});
 assert.equal(result.body?.conditionSample.reconciledAt,result.body?.serverNow);
 assert.equal(result.body?.notifications.items.length,0);
 assert.deepEqual((await request('POST',f.home,owner,cmd)).body,result.body);
});

test('J1.3 runtime: ordinary and debug travel only award actual elapsed passive recovery',async()=>{
 const f=await runtimeFixture();
 const before=await request('GET',f.free+'/city');
 assert.equal(before.status,200,JSON.stringify(before.body));
 const result=await request('POST',f.free+'/city/travel',owner,{destinationId:'job-board',expectedRevision:before.body!.revision,requestId:randomUUID()},{cookie:'pall_timed_actions=off'});
 assert.equal(result.status,200,JSON.stringify(result.body));
 assert.equal(result.body?.currentLocationId,'job-board');
 assert.equal(result.body?.conditionSample.context,'passive');
 assert.ok(result.body?.stamina>=before.body!.stamina);
 assert.ok(result.body?.stamina-before.body!.stamina<1,'Instant travel must not mint journey-duration recovery');
 assert.equal(result.body?.conditionSample.sampledAt,result.body?.serverNow);
});

test('J1.4 completed character detail exposes the authoritative sample to its owner',async()=>{
 const f=await runtimeFixture();
 const detail=await request('GET',base+f.id);
 assert.equal(detail.status,200,JSON.stringify(detail.body));
 const status=detail.body?.activityStatus;
 assert.ok(status?.conditionSample);
 assert.equal(status.conditionSample.context,'passive');
 assert.equal(status.conditionSample.sampledAt,status.serverNow);
 assert.equal((await request('GET',base+f.id,stranger)).status,404);
 assert.equal((await request('GET',base+f.id,null)).status,401);
 const cmd=await offeredRest(f);
 const started=await request('POST',f.home,owner,cmd,{cookie:'pall_timed_actions=on'});
 assert.equal(started.status,200,JSON.stringify(started.body));
 await shiftRest(f.id,60000);
 const reading=await request('GET',base+f.id);
 assert.equal(reading.status,200,JSON.stringify(reading.body));
 const sample=reading.body?.activityStatus;
 assert.equal(sample.activity.id,started.body?.activity.id);
 assert.equal(sample.conditionSample.context,'bedRest');
 assert.equal(sample.conditionSample.deadline,sample.activity.endsAt);
 assert.ok(sample.conditionSample.values.stamina>30&&sample.conditionSample.values.stamina<100);
 assert.ok(sample.conditionSample.values.fatigue<60&&sample.conditionSample.values.fatigue>0);
 const stop=await request('POST',f.free+'/activity/stop-rest',owner,{
   requestId:randomUUID(),runId:sample.activity.id,expectedRevision:sample.activityRevision});
 assert.equal(stop.status,200,JSON.stringify(stop.body));
 const stopped=(await request('GET',base+f.id)).body?.activityStatus;
 assert.ok(stopped.activity.stoppedAt);
 assert.equal(stopped.conditionSample.context,'passive');
 assert.equal(stopped.notifications.unread,0);
});


test('Local debug resource controls isolate each target, enforce ownership and preserve rest commitments',async()=>{
 const f=await runtimeFixture({stamina:100,composure:100,fatigue:0,stress:0});
 const route=base+f.id+'/dev/condition';
 const cmd=(action:string)=>({action,requestId:randomUUID()});
 const status=async()=>(await request('GET',f.free+'/activity')).body!.conditionSample.values;
 const health=async()=>(await db.query('SELECT current_health,max_health FROM player_characters WHERE id=$1',[f.id])).rows[0];
 const original=await health();
 const stamina=cmd('stamina');
 assert.equal((await request('POST',route,null,stamina)).status,401);
 assert.equal((await request('POST',route,stranger,stamina)).status,404);
 assert.equal((await request('POST',route,owner,{...stamina,amount:999})).status,400);
 assert.equal((await request('POST',route,owner,cmd('fatigue'))).status,400);
 const tutorial=await character();
 assert.equal((await request('POST',base+tutorial.id+'/dev/condition',owner,cmd('health'))).status,409);
 const first=await Promise.all([request('POST',route,owner,stamina),request('POST',route,owner,stamina)]);
 for(const r of first)assert.equal(r.status,200,JSON.stringify(r.body));
 assert.deepEqual(first[0].body,first[1].body);
 assert.equal((await request('POST',route,owner,{...stamina,action:'composure'})).body?.error,'idempotency_key_reuse');
 const a=await status();
 assert.ok(a.stamina>=40&&a.stamina<41);
 assert.equal(a.composure,100);assert.equal(a.fatigue,0);assert.equal(a.stress,0);
 assert.deepEqual(await health(),original);
 assert.equal((await request('POST',route,owner,cmd('composure'))).status,200);
 const b=await status();
 assert.ok(b.composure>=40&&b.composure<41);
 assert.ok(b.stamina>=a.stamina&&b.stamina<41);
 assert.equal(b.fatigue,0);assert.equal(b.stress,0);
 assert.equal((await request('POST',route,owner,cmd('health'))).status,200);
 assert.equal(Number((await health()).current_health),Math.min(Number(original.current_health),Math.max(1,Math.floor(Number(original.max_health)/2))));
 const h=await status();
 assert.ok(h.stamina>=b.stamina&&h.composure>=b.composure);
 assert.equal(h.fatigue,0);assert.equal(h.stress,0);
 assert.equal((await request('POST',route,owner,cmd('restore_health'))).status,200);
 assert.equal((await health()).current_health,original.max_health);
 const setCoins=(coins:number)=>({...cmd('set_coins'),coins});
 const wallet=async()=>Number((await db.query('SELECT coins FROM player_characters WHERE id=$1',[f.id])).rows[0].coins);
 const balance=await wallet();
 const add=setCoins(12345);
 const capability=base+f.id+'/dev/rewind-stage';
 assert.equal((await request('GET',capability,null)).status,401);
 assert.equal((await request('GET',capability,stranger)).status,404);
 const allowed=await request('GET',capability,owner);
 assert.equal(allowed.status,200);assert.equal(allowed.body?.enabled,true);
 assert.equal((await request('POST',route,null,add)).status,401);
 assert.equal((await request('POST',route,stranger,add)).status,404);
 assert.equal((await request('POST',route,owner,add,{origin:'https://invalid.example'})).status,403);
 assert.equal((await request('POST',base+tutorial.id+'/dev/condition',owner,add)).status,409);
 for(const invalid of [-1,1.5,1000000001,'123',null]){
  assert.equal((await request('POST',route,owner,{...add,coins:invalid})).status,400);
 }
 assert.equal((await request('POST',route,owner,cmd('set_coins'))).status,400);
 assert.equal((await request('POST',route,owner,{...cmd('health'),coins:50})).status,400);
 assert.equal(await wallet(),balance);
 const added=await request('POST',route,owner,add);
 assert.equal(added.status,200,JSON.stringify(added.body));
 assert.deepEqual(added.body,{ok:true,action:'set_coins',coins:12345});
 assert.equal(await wallet(),12345);
 assert.equal((await request('GET',base+f.id)).body?.character.coins,12345);
 assert.equal((await request('GET',f.home)).body?.coins,12345);
 assert.equal((await request('POST',route,owner,{...add,coins:10})).body?.error,'idempotency_key_reuse');
 const zero=await request('POST',route,owner,setCoins(0));
 assert.equal(zero.status,200,JSON.stringify(zero.body));
 assert.equal(await wallet(),0);
 assert.equal((await request('GET',base+f.id)).body?.character.coins,0);
 assert.deepEqual((await request('POST',route,owner,add)).body,added.body);
 assert.equal(await wallet(),0,'Replaying a previous debug request must not restore the old balance');
 assert.deepEqual(await health(),original);
 const rest=await offeredRest(f);
 const started=await request('POST',f.home,owner,rest,{cookie:'pall_timed_actions=on'});
 assert.equal(started.status,200,JSON.stringify(started.body));
 assert.equal((await request('POST',route,owner,setCoins(100))).body?.error,'activity_in_progress');
 assert.equal(await wallet(),0);
 assert.equal((await request('POST',route,owner,cmd('stamina'))).body?.error,'activity_in_progress');
 assert.equal((await request('POST',route,owner,cmd('health'))).body?.error,'activity_in_progress');
 assert.equal((await request('GET',f.free+'/activity')).body?.activity.endsAt,started.body?.activity.endsAt);
});


test('J2.5 local workload HTTP boundary, lifecycle, replay, real-time policy and shared status',async()=>{
 const f=await runtimeFixture({stamina:40,composure:40,fatigue:0,stress:0});
 const route=base+f.id+'/dev/work';
 const before=await request('GET',route);
 assert.equal(before.status,503);
 // Isolated database schema fixture. Physical rehearsal exercises guarded migration.
 for(const name of ['0031_productive_work_persistence.sql','0032_productive_work_accounting.sql'])
   await db.query(readFileSync(resolve(root,'db/migrations',name),'utf8'));
 assert.equal((await request('GET',route,null)).status,401);
 assert.equal((await request('GET',route,stranger)).status,404);
 const offers=await request('GET',route);
 assert.equal(offers.status,200,JSON.stringify(offers.body));
 assert.equal(offers.body?.offers.length,3);
 const physical=offers.body!.offers.find((x:any)=>x.fixture==='physical');
 const cmd={kind:'start',fixture:'physical',requestId:randomUUID(),offeredDurationMs:physical.durationMs,confirmed:true};
 // Identical request ID in the separate tutorial namespace must neither
 // conflict with productive work nor be overwritten by it.
 await db.query("INSERT INTO player_character_work_receipts(character_id,request_id,request_hash,result) VALUES($1,$2,'tutorial-receipt',$3::jsonb)",[f.id,cmd.requestId,JSON.stringify({tutorial:true})]);
 const legacyReceipt=(await db.query('SELECT * FROM player_character_work_receipts WHERE character_id=$1 AND request_id=$2',[f.id,cmd.requestId])).rows[0];
 assert.equal((await request('POST',route,owner,cmd,{origin:'https://invalid.example'})).status,403);
 assert.equal((await request('POST',route,owner,{...cmd,costs:{stamina:0}})).status,400);
 assert.equal((await request('POST',route,owner,{...cmd,confirmed:false})).status,409);
 const started=await request('POST',route,owner,cmd,{cookie:'pall_timed_actions=off'});
 assert.equal(started.status,200,JSON.stringify(started.body));
 assert.equal(started.body?.work.state.phase,'working');
 assert.equal(started.body?.work.state.progressMs,0);
 assert.equal(started.body?.work.plan.durationMs,180000);
 assert.deepEqual((await request('POST',route,owner,cmd)).body,started.body);
 const status=async()=>{
   const s=await request('GET',f.free+'/activity');
   assert.equal(s.status,200,JSON.stringify(s.body));return s.body!;
 };
 const working=await status();
 assert.equal(working.activity.accountingPolicy,'productive_work');
 assert.equal(working.conditionSample.context,'productiveWork');
 assert.equal(working.restOffer,null);
 assert.equal((await request('GET',route)).body?.offers.length,0);
 assert.equal((await request('POST',f.free+'/city/travel',owner,{destinationId:'job-board',expectedRevision:0,requestId:randomUUID()})).body?.error,'activity_in_progress');
 const detail=await request('GET',base+f.id);
 assert.equal(detail.body?.activityStatus.activity.id,working.activity.id);
 const control=(kind:string,s:Record<string,any>,extra={})=>({kind,requestId:randomUUID(),runId:s.activity.id,expectedRevision:s.activity.work.revision,...extra});
 const pause=control('break',working);
 assert.equal((await request('POST',route,owner,pause)).status,200);
 const paused=await status();
 assert.equal(paused.activity.work.state.phase,'break');
 assert.equal(paused.activity.work.nextBoundaryAt,null);
 assert.equal(paused.conditionSample.context,'passive');
 assert.equal((await request('POST',route,owner,control('resume',paused))).status,200);
 // Shift all timestamps coherently inside the isolated fixture to exercise
 // offline boundaries without waiting three real minutes in CI.
 async function shiftWork(ms:number){
   const client=await db.connect();
   try{
    await client.query('BEGIN');
    await client.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[f.id]);
    await client.query("UPDATE player_character_activity SET started_at=started_at-$2*INTERVAL '1 millisecond',ends_at=ends_at-$2*INTERVAL '1 millisecond' WHERE character_id=$1",[f.id,ms]);
    await client.query('UPDATE player_character_work_detail SET cursor_ms=cursor_ms-$2,resolution_end_ms=resolution_end_ms-$2 WHERE character_id=$1',[f.id,ms]);
    await client.query("UPDATE player_character_condition SET reconciled_at=reconciled_at-$2*INTERVAL '1 millisecond' WHERE character_id=$1",[f.id,ms]);
    await client.query('COMMIT');
   }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }
 await shiftWork(61000);
 const prompt=await status();
 assert.equal(prompt.activity.work.state.phase,'awaiting_decision');
 assert.equal(prompt.activity.work.state.progressMs,60000);
 const resolveCommand=control('resolve',prompt,{checkpointId:prompt.activity.work.checkpointId});
 const resolved=await request('POST',route,owner,resolveCommand);
 assert.equal(resolved.status,200,JSON.stringify(resolved.body));
 assert.equal(resolved.body?.work.state.phase,'resolving_incident');
 assert.deepEqual((await request('POST',route,owner,resolveCommand)).body,resolved.body);
 await shiftWork(200000);
 const complete=await status();
 assert.equal(complete.activity.work.state.phase,'completed');
 assert.equal(complete.notifications.items.filter((n:any)=>n.id==='activity.completed:'+working.activity.id).length,1);
 assert.ok(complete.restOffer);
 const mental=(await request('GET',route)).body!.offers.find((x:any)=>x.fixture==='mental');
 const again=await request('POST',route,owner,{kind:'start',fixture:'mental',requestId:randomUUID(),offeredDurationMs:mental.durationMs,confirmed:true});
 assert.equal(again.status,200,JSON.stringify(again.body));
 const mentalStatus=await status();
 const abandon=control('abandon',mentalStatus,{confirmed:true});
 assert.equal((await request('POST',route,owner,abandon)).status,200);
 assert.equal((await status()).activity.work.state.phase,'abandoned');
 assert.deepEqual((await db.query('SELECT * FROM player_character_work_receipts WHERE character_id=$1 AND request_id=$2',[f.id,cmd.requestId])).rows[0],legacyReceipt);
 assert.equal((await db.query('SELECT 1 FROM player_character_productive_work_receipts WHERE character_id=$1 AND request_id=$2',[f.id,cmd.requestId])).rowCount,1);
 for(const env of [{NODE_ENV:'production',API_HOST:'127.0.0.1'},{NODE_ENV:'development',API_HOST:'0.0.0.0'}]){
   const previous={NODE_ENV:process.env.NODE_ENV,API_HOST:process.env.API_HOST};
   const isolated=Fastify({logger:false});
   try{
    Object.assign(process.env,env);
    registerFreePlayRoutes(isolated,{pool:db,resolveSession});
    registerMillhandStageRewindRoutes(isolated,{pool:db,resolveSession});
    assert.equal((await isolated.inject({method:'GET',url:base+f.id+'/dev/rewind-stage',headers:{'x-test-principal':owner}})).statusCode,404);
    for(const method of ['GET','POST'] as const)
      assert.equal((await isolated.inject({method,url:route})).statusCode,404);
    assert.equal((await isolated.inject({method:'POST',url:base+f.id+'/dev/condition',
      headers:{'x-test-principal':owner,'content-type':'application/json',origin:'http://127.0.0.1:5173'},
      payload:{action:'set_coins',coins:500,requestId:randomUUID()}})).statusCode,404);
   }finally{
    await isolated.close();
    for(const key of ['NODE_ENV','API_HOST'] as const){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}
   }
 }
});

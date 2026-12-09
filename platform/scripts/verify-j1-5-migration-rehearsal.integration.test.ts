/** J1.5 committed cutover + physical backup/restore rehearsal.
 * Runs only against disposable PostgreSQL databases inside the CI service.
 * It never alters the main integration database or an owner's local database. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {settleActivity} from '../apps/api/src/activity-engine.ts';
import {migrateProductiveWork} from '../apps/api/src/productive-work-migration.ts';
import {CONDITION_UNITS_PER_POINT as U} from '@the-pall/game-core';

const connection=process.env.STAGE6_TEST_DATABASE_URL;
const container=process.env.J15_POSTGRES_CONTAINER;
if(process.env.GITHUB_ACTIONS!=='true'||!connection||new URL(connection).pathname!=='/pall_stage6_test'||
  !container||!/^[a-f0-9]{64}$/.test(container))throw Error('J1.5 backup rehearsal requires the isolated GitHub Actions PostgreSQL service');
const prefix='pall_j15_'+randomUUID().replaceAll('-','').slice(0,16);
const sourceName=prefix+'_source',restoreName=prefix+'_restore',workRestoreName=prefix+'_workrestore';
const root=resolve(import.meta.dirname,'../db/migrations');
const sql=(name:string)=>readFileSync(resolve(root,name),'utf8');
const legacy=sql('0029_character_condition.sql'),runtime=sql('0030_character_condition_runtime.sql');
const docker=(args:string[],input?:Buffer)=>execFileSync('docker',['exec','-i',container,...args],{input,maxBuffer:32*1024*1024});
function connectionFor(name:string){
 const url=new URL(connection!);url.pathname='/'+name;return url.toString();
}
async function transaction<T>(pool:pg.Pool,fn:(db:pg.PoolClient)=>Promise<T>){
 const db=await pool.connect();
 try{await db.query('BEGIN');const result=await fn(db);await db.query('COMMIT');return result;}
 catch(error){await db.query('ROLLBACK');throw error;}
 finally{db.release();}
}
const tables=['"user"','player_character_account_state','player_characters',
 'player_character_create_receipts','player_character_platework','player_character_work_receipts','player_character_tutorial_home','player_character_tutorial_home_receipts',
 'player_character_city_travel','player_character_activity','player_character_notifications','player_character_condition'];
async function snapshot(pool:pg.Pool){
 const rows:Record<string,unknown>={};
 for(const table of tables){
   rows[table]=(await pool.query('SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),\'[]\'::jsonb) AS data FROM '+table+' t')).rows[0].data;
 }
 const columns=(await pool.query(`SELECT table_name,column_name,column_default,data_type,is_nullable
   FROM information_schema.columns WHERE table_schema='public'
   ORDER BY table_name,ordinal_position`)).rows;
 return {rows,columns};
}
const cutover=(pool:pg.Pool)=>transaction(pool,db=>migrateConditionRuntime(db,legacy,runtime));

test('J1.5 CI backup rehearsal: committed cutover, retry and restore pre-cutover schema and records',async()=>{
 const created:string[]=[];
 let source:pg.Pool|undefined,restored:pg.Pool|undefined,workRestored:pg.Pool|undefined;
 try{
  for(const name of [sourceName,restoreName,workRestoreName]){
   docker(['createdb','-U','postgres',name]);created.push(name);
  }
  source=new pg.Pool({connectionString:connectionFor(sourceName)});
  restored=new pg.Pool({connectionString:connectionFor(restoreName)});
  workRestored=new pg.Pool({connectionString:connectionFor(workRestoreName)});
  const complete=randomUUID(),other=randomUUID(),tutorial=randomUUID();
  const run=randomUUID();
  await transaction(source,async db=>{
   await db.query('CREATE TABLE "user"(id TEXT PRIMARY KEY)');
   await db.query('INSERT INTO "user"(id) VALUES($1)',['j15-rehearsal']);
   for(const file of ['0002_characters.sql','0003_millhand_platework.sql','0010_tutorial_home.sql','0025_city_travel.sql','0027_activity_engine.sql','0028_character_notifications.sql','0029_character_condition.sql'])
    await db.query(sql(file));
   for(const [id,origin,stage,status] of [[complete,'Millhand',8,'COMPLETED'],[other,'Stitcher',8,'COMPLETED'],[tutorial,'Bellrunner',2,'IN_PROGRESS']]){
    await db.query(`INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,coins,current_health)
       VALUES($1,'j15-rehearsal',$2,$2,'Male',$3,'{}','[]','Home',$4,$5,137,42)`,[id,'QA '+id,origin,stage,status]);
   }
   for(const [id,origin] of [[complete,'Millhand'],[other,'Stitcher']]){
    await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',
      [id,JSON.stringify({phase:'COMPLETE',origin,homeId:'starter-rented-room',revision:3,condition:{stamina:40.125,composure:50,fatigue:30,stress:20}})]);
   }
   // Production already owns this tutorial table, with a different payload
   // column and FK. Preserve its existing receipt through install and restore.
   await db.query("INSERT INTO player_character_work_receipts(character_id,request_id,request_hash,result) VALUES($1,$2,'legacy-millhand',$3::jsonb)",[complete,randomUUID(),JSON.stringify({tutorial:true,revision:7})]);
   await db.query('SELECT pall_initialize_character_condition($1,clock_timestamp())',[complete]);
   // A committed legacy rest due at cutover; second character requires backfill.
   await db.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at)
      VALUES($1,$2,'home.rest',clock_timestamp()-INTERVAL '40 seconds',clock_timestamp()-INTERVAL '10 seconds')`,[complete,run]);
   await db.query("INSERT INTO player_character_city_travel(character_id,current_location_id) VALUES($1,'starter-rented-room')",[other]);
   await db.query("INSERT INTO player_character_tutorial_home_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,'precutover','{}')",[other,randomUUID()]);
  });
  const before=await snapshot(source);
  const dump=docker(['pg_dump','-U','postgres','--format=custom','--no-owner','--no-acl',sourceName]);
  assert.ok(dump.length>0);
  // Commit the actual migration function, not merely a savepoint.
  const report=await cutover(source);
  assert.equal(report.activated,2);assert.equal(report.alreadyActive,false);
  const active=await snapshot(source);
  assert.deepEqual(active.rows.player_characters,before.rows.player_characters);
  assert.deepEqual(active.rows.player_character_city_travel,before.rows.player_character_city_travel);
  assert.deepEqual(active.rows.player_character_tutorial_home_receipts,before.rows.player_character_tutorial_home_receipts);
  const rows=(await source.query('SELECT * FROM player_character_condition ORDER BY character_id')).rows;
  assert.equal(rows.length,2);
  assert.ok(rows.every(r=>r.runtime_active));
  assert.equal(rows.find(r=>r.character_id===other).stamina_units,40.125*U);
  assert.equal(rows.find(r=>r.character_id===complete).stamina_units,100*U);
  assert.equal((await source.query('SELECT event_id FROM player_character_notifications WHERE character_id=$1',[complete])).rows[0].event_id,'activity.completed:'+run);
  assert.equal((await cutover(source)).alreadyActive,true);
  assert.deepEqual(await snapshot(source),active);
  // Restore the verified backup into a SEPARATE database. Never drop the source
  // to simulate rollback and never revert a schema while new writes exist.
  docker(['pg_restore','-U','postgres','--exit-on-error','--no-owner','--no-acl','-d',restoreName],dump);
  assert.deepEqual(await snapshot(restored),before,'Physical restore must reproduce the old schema and data');
  await transaction(restored,async db=>{
   await db.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[complete]);
   const status=await settleActivity(db,complete);
   assert.ok(status.activity?.completedAt,'Restored legacy application path remains operable');
   assert.equal(status.conditionSample,undefined);
  });
  assert.equal((await restored.query('SELECT event_id FROM player_character_notifications WHERE character_id=$1',[complete])).rowCount,1);
  console.log('PASS: committed condition cutover, no-op retry, pg_dump/pg_restore into a separate database, legacy reconciliation after restore');
  // J2.2 rehearsal: back up the activated J1 schema before installing dormant
  // work storage; restore into a third disposable database, not the owner DB.
  const j2Before=await snapshot(source);
  const j2Dump=docker(['pg_dump','-U','postgres','--format=custom','--no-owner','--no-acl',sourceName]);
  assert.ok(j2Dump.length>0);
  const workSql=sql('0031_productive_work_persistence.sql'),accountingSql=sql('0032_productive_work_accounting.sql');
  const installWork=()=>transaction(source!,db=>migrateProductiveWork(db,workSql,accountingSql));
  await assert.rejects(transaction(source,async db=>{
    await migrateProductiveWork(db,workSql,accountingSql);throw Error('combined_work_migration_rollback');
  }),/combined_work_migration_rollback/);
  assert.deepEqual(await snapshot(source),j2Before);
  assert.deepEqual(await installWork(),{persistence:{installed:true,workActivated:false},accounting:{installed:true,workActivated:false}});
  const j2After=await snapshot(source);
  for(const table of tables){
    const expected=table==='player_character_activity'
      ?(j2Before.rows[table] as Record<string,unknown>[]).map(row=>({...row,work_abandoned_at:null}))
      :j2Before.rows[table];
    assert.deepEqual(j2After.rows[table],expected,table);
  }
  assert.equal((await source.query('SELECT 1 FROM player_character_work_detail')).rowCount,0);
  for(const table of ['player_character_productive_work_receipts','player_character_work_effects'])
    assert.equal((await source.query('SELECT 1 FROM '+table)).rowCount,0);
  assert.deepEqual(await installWork(),{persistence:{installed:false,workActivated:false},accounting:{installed:false,workActivated:false}});
  assert.deepEqual(await snapshot(source),j2After);
  docker(['pg_restore','-U','postgres','--exit-on-error','--no-owner','--no-acl','-d',workRestoreName],j2Dump);
  assert.deepEqual(await snapshot(workRestored),j2Before,'Restore pre-0031 schema and records exactly');
  assert.equal((await workRestored.query("SELECT to_regclass('player_character_work_detail') AS name")).rows[0].name,null);
  assert.equal((await workRestored.query("SELECT to_regclass('player_character_productive_work_receipts') AS name")).rows[0].name,null);
  assert.equal((await workRestored.query("SELECT to_regclass('player_character_work_effects') AS name")).rows[0].name,null);
  console.log('PASS: J2.5 atomic work persistence/accounting preserves activated J1 data and physical backup/restore');
 }finally{
  try{await source?.end();await restored?.end();await workRestored?.end();}
  finally{for(const name of created.reverse())docker(['dropdb','-U','postgres',name]);}
 }
});

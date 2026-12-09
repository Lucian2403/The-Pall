/** J2.2 real PostgreSQL storage tests. No live routes or owner database.
 * Synthetic condition cursor advances here are storage fixtures, NOT proof
 * of expenditure accounting; that atomic integration is J2.3. */
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import pg from 'pg';
import {CONDITION_UNITS_PER_POINT as U,type WorkPlan,type WorkState} from '@the-pall/game-core';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {migrateWorkPersistence} from '../apps/api/src/productive-work-migration.ts';
import {insertPersistedWork,loadPersistedWork,savePersistedWork,workPersistenceReady} from '../apps/api/src/productive-work-store.ts';
import {settleActivity,settleLegacyActivity} from '../apps/api/src/activity-engine.ts';

const connectionString=process.env.STAGE6_TEST_DATABASE_URL;
if(!connectionString||new URL(connectionString).pathname!=='/pall_stage6_test')throw Error('Use only pall_stage6_test');
const pool=new pg.Pool({connectionString,max:4});
const schema='j22_'+randomUUID().replaceAll('-','');
const root=resolve(import.meta.dirname,'../db/migrations');
const sql=(name:string)=>readFileSync(resolve(root,name),'utf8');
const legacy=sql('0029_character_condition.sql'),runtime=sql('0030_character_condition_runtime.sql'),
  work=sql('0031_productive_work_persistence.sql');
const base=Date.parse('2026-01-01T00:00:00Z');
const owner='j22-owner',stranger='j22-stranger';
const plan:WorkPlan={durationMs:180000,costs:{stamina:15*U,composure:0},context:'physical',checkpointMs:60000};
const date=(ms:number)=>new Date(ms);

async function tx<T>(fn:(db:pg.PoolClient)=>Promise<T>):Promise<T>{
 const db=await pool.connect();
 try{await db.query('BEGIN');await db.query('SET LOCAL search_path TO '+schema);const value=await fn(db);await db.query('COMMIT');return value;}
 catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function lock(db:pg.PoolClient,id:string,account=owner){
 const r=await db.query('SELECT id FROM player_characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,account]);
 if(!r.rowCount)throw Error('not_owned');
}
async function cursor(db:pg.PoolClient,id:string,ms:number){
 // Storage-only fixture: J2.3 replaces this with ConditionSession.flush.
 await db.query('UPDATE player_character_condition SET reconciled_at=$2 WHERE character_id=$1',[id,date(ms)]);
}
async function fixture(){
 const id=randomUUID();
 await tx(async db=>{
  await db.query(`INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status)
    VALUES($1,$2,'Work fixture',$3,'Male','Millhand','{}','[]','Home',8,'COMPLETED')`,[id,owner,id]);
  await lock(db,id);
  await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',[id,
    JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',revision:3,condition:{stamina:60,composure:80,fatigue:0,stress:0}})]);
  await db.query('SELECT pall_initialize_character_condition($1,$2)',[id,date(base)]);
 });
 return id;
}
const read=(id:string)=>tx(async db=>{await lock(db,id);return loadPersistedWork(db,id);});
const install=()=>tx(db=>migrateWorkPersistence(db,work));
const create=(id:string,run=randomUUID())=>tx(async db=>{
 await lock(db,id);return insertPersistedWork(db,id,run,plan,randomUUID(),base);
});
const slot=(id:string)=>tx(async db=>(await db.query('SELECT * FROM player_character_activity WHERE character_id=$1',[id])).rows[0]);
const update=(id:string,current:NonNullable<Awaited<ReturnType<typeof read>>>,next:WorkState)=>tx(async db=>{
 await lock(db,id);await cursor(db,id,next.cursorMs);return savePersistedWork(db,id,current,next);
});
before(async()=>{
 await pool.query('CREATE SCHEMA '+schema);
 await tx(async db=>{
  await db.query('CREATE TABLE "user"(id TEXT PRIMARY KEY)');
  await db.query('INSERT INTO "user"(id) VALUES($1),($2)',[owner,stranger]);
  for(const name of ['0002_characters.sql','0010_tutorial_home.sql','0025_city_travel.sql','0027_activity_engine.sql','0028_character_notifications.sql','0029_character_condition.sql'])
   await db.query(sql(name));
  await db.query(runtime);
 });
});
after(async()=>{try{await pool.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');}finally{await pool.end();}});

test('J2.2 migration rejects inactive J1, rolls back schema, preserves rest and condition, and repeats while dormant',async()=>{
 await assert.rejects(install(),/condition_runtime_not_activated/);
 assert.equal(await tx(workPersistenceReady),false);
 await tx(db=>migrateConditionRuntime(db,legacy,runtime));
 const id=await fixture(),run=randomUUID();
 await tx(async db=>{
  await lock(db,id);
  await db.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at)
   VALUES($1,$2,'home.rest',$3,$4)`,[id,run,date(base),date(base+30000)]);
 });
 const original=await slot(id);
 const conditionBefore=await tx(async db=>(await db.query('SELECT * FROM player_character_condition WHERE character_id=$1',[id])).rows[0]);
 await assert.rejects(tx(async db=>{await migrateWorkPersistence(db,work);assert.equal(await workPersistenceReady(db),true);throw Error('simulated_migration_failure');}),/simulated_migration_failure/);
 assert.equal(await tx(workPersistenceReady),false);
 assert.deepEqual(await slot(id),original);
 assert.deepEqual(await install(),{installed:true,workActivated:false});
 assert.deepEqual(await install(),{installed:false,workActivated:false});
 // Existing runtime installer remains compatible with 0031's policy check.
 assert.equal((await tx(db=>migrateConditionRuntime(db,legacy,runtime))).alreadyActive,true);
 assert.deepEqual(await slot(id),{...original,work_abandoned_at:null});
 assert.deepEqual(await tx(async db=>(await db.query('SELECT * FROM player_character_condition WHERE character_id=$1',[id])).rows[0]),conditionBefore);
 assert.equal(await read(id),null);
 await assert.rejects(create(id),/activity_slot_unavailable/);
 await assert.rejects(tx(async db=>db.query('UPDATE player_character_activity SET ends_at=NULL WHERE character_id=$1',[id])),{code:'23514'});
 await assert.rejects(tx(async db=>db.query('UPDATE player_character_activity SET completed_at=$2 WHERE character_id=$1',[id,date(base+1)])),{code:'23514'});
 const settled=await tx(async db=>{await lock(db,id);return settleActivity(db,id,date(base+30001));});
 assert.equal(settled.activity?.completedAt,date(base+30000).toISOString());
 assert.equal(settled.conditionSample?.values.stamina,100);
});

test('J2.2 work round-trip: progress revision, break/prompt without deadline, resume, resolution and terminal replacement',async()=>{
 const id=await fixture();
 let current=await create(id);
 assert.deepEqual(await read(id),current);
 assert.equal(current.revision,'0');
 assert.equal((await slot(id)).ends_at.getTime(),base+180000);
 current=await update(id,current,{...current.state,progressMs:20000,cursorMs:base+20000});
 assert.equal(current.revision,'0','Progress sample is not a command revision');
 const stale=current;
 current=await update(id,current,{...current.state,phase:'break',cursorMs:base+20000});
 assert.equal(current.revision,'1');assert.equal((await slot(id)).ends_at,null);
 await assert.rejects(create(id),/work_condition_not_reconciled|activity_slot_unavailable/);
 await assert.rejects(update(id,stale,{...stale.state,progressMs:21000,cursorMs:base+21000}),/work_revision_conflict/);
 assert.deepEqual(await read(id),current);
 current=await update(id,current,{...current.state,phase:'working',cursorMs:base+320000});
 assert.equal((await slot(id)).ends_at.getTime(),base+480000);
 current=await update(id,current,{...current.state,phase:'awaiting_decision',progressMs:60000,cursorMs:base+360000});
 assert.equal((await slot(id)).ends_at,null);assert.equal(current.revision,'3');
 current=await update(id,current,{...current.state,phase:'resolving_incident',checkpointResolved:true,
  resolution:{endsAtMs:base+370000,context:'physical'}});
 assert.equal((await slot(id)).ends_at.getTime(),base+370000);
 current=await update(id,current,{...current.state,phase:'working',resolution:null,cursorMs:base+370000});
 current=await update(id,current,{...current.state,phase:'completed',progressMs:180000,cursorMs:base+490000,terminalAtMs:base+490000});
 assert.equal((await slot(id)).completed_at.getTime(),base+490000);
 assert.equal((await slot(id)).ends_at,null);assert.equal((await slot(id)).work_abandoned_at,null);
 const newRun=await tx(async db=>{
  await lock(db,id);return insertPersistedWork(db,id,randomUUID(),plan,randomUUID(),base+490000);
 });
 assert.notEqual(newRun.runId,current.runId);
 assert.equal(newRun.state.progressMs,0);
 await assert.rejects(update(id,current,current.state),/invalid_work_transition/);
 assert.equal((await tx(async db=>db.query('SELECT 1 FROM player_character_work_detail WHERE character_id=$1',[id]))).rowCount,1);
});

test('J2.2 ownership lock, rollback, shared slot and inactive dispatch',async()=>{
 const id=await fixture();
 await assert.rejects(tx(async db=>{await lock(db,id,stranger);await insertPersistedWork(db,id,randomUUID(),plan,randomUUID(),base);}),/not_owned/);
 assert.equal(await read(id),null);
 await assert.rejects(tx(async db=>{
  await lock(db,id);await insertPersistedWork(db,id,randomUUID(),plan,randomUUID(),base);throw Error('simulated_write_failure');
 }),/simulated_write_failure/);
 assert.equal(await read(id),null);assert.equal(await slot(id),undefined);
 const results=await Promise.allSettled([create(id),create(id)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.filter(r=>r.status==='rejected').length,1);
 const current=(await read(id))!;
 await assert.rejects(tx(async db=>{await lock(db,id);return settleActivity(db,id,date(base+200000));}),/productive_work_runtime_inactive/);
 await assert.rejects(tx(async db=>{await lock(db,id);return settleLegacyActivity(db,id,date(base+200000));}),/productive_work_runtime_inactive/);
 assert.deepEqual(await read(id),current);
 await assert.rejects(install(),/productive_work_records_present/);
 // Cross-table constraints reject incomplete slots and incompatible rest
 // details at commit, even when SQL bypasses the store.
 await assert.rejects(tx(async db=>db.query('DELETE FROM player_character_work_detail WHERE character_id=$1',[id])),{code:'23514'});
 await assert.rejects(tx(async db=>db.query('UPDATE player_character_activity SET ends_at=NULL WHERE character_id=$1',[id])),{code:'23514'});
 await assert.rejects(tx(async db=>db.query('UPDATE player_character_work_detail SET progress_ms=duration_ms WHERE character_id=$1',[id])),{code:'23514'});
 await assert.rejects(tx(async db=>db.query("UPDATE player_character_work_detail SET accounting_policy='legacy' WHERE character_id=$1",[id])),{code:'23514'});
 // Slot is the only activity owner; existing rewind deletes it and cascades.
 await tx(async db=>{await lock(db,id);await db.query('DELETE FROM player_character_condition WHERE character_id=$1',[id]);await db.query('DELETE FROM player_character_activity WHERE character_id=$1',[id]);});
 assert.equal(await read(id),null);
 assert.equal((await tx(db=>db.query('SELECT 1 FROM player_character_work_detail WHERE character_id=$1',[id]))).rowCount,0);
});

test('J2.2 abandonment is distinct from rest stop/completion; character deletion cascades',async()=>{
 const id=await fixture();let current=await create(id);
 current=await update(id,current,{...current.state,phase:'abandoned',progressMs:15000,cursorMs:base+15000,terminalAtMs:base+15000});
 const a=await slot(id);
 assert.equal(a.work_abandoned_at.getTime(),base+15000);assert.equal(a.completed_at,null);assert.equal(a.stopped_at,null);
 assert.equal(current.state.progressMs,15000);
 await tx(async db=>{
  await lock(db,id);
  // The existing deletion route deletes direct character-dependent records;
  // work detail has only the activity-slot FK and cascades from that row.
  await db.query('DELETE FROM player_character_tutorial_home WHERE character_id=$1',[id]);
  await db.query('DELETE FROM player_characters WHERE id=$1',[id]);
 });
 assert.equal((await tx(db=>db.query('SELECT 1 FROM player_character_work_detail WHERE character_id=$1',[id]))).rowCount,0);
});

/** Coal uses the real HTTP route, shared work timeline and PostgreSQL.
 * All test data lives in an isolated schema, not an owner database. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import pg from 'pg';
import Fastify from 'fastify';
import {registerFreePlayRoutes} from '../apps/api/src/free-play-routes.ts';
import {registerCharacterRoutes} from '../apps/api/src/character-routes.ts';
import {registerMillhandStageRewindRoutes} from '../apps/api/src/millhand-stage-rewind-routes.ts';
import {developerToolsEnabled} from '../apps/api/src/developer-timing.ts';
import {registerPersonalJournalRoutes} from '../apps/api/src/personal-journal-routes.ts';
import {migrateEmployment} from '../apps/api/src/employment-migration.ts';
import {employmentStructuralReady,employmentContentReady,syncApprovedEmploymentRegistries,requireProductionRegistryReadOnly} from '../apps/api/src/employment-registry.ts';
import {migrateProgression} from '../apps/api/src/character-progression-migration.ts';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {migrateWorkPersistence,migrateWorkAccounting} from '../apps/api/src/productive-work-migration.ts';
import {insertProgression} from '../apps/api/src/character-progression-store.ts';
import {employmentWorkloadXp,employmentActionXp,employmentIncidentDistribution,employmentDarkIncident,evaluateEmploymentSettlement,REFERENCE_JOBS,exactXp,accumulateXp,PLAYER_DIALOGUE,activityRunning,initialEmploymentOffers,snapshotContract,CONDITION_UNITS_PER_POINT as U,type EmploymentApproach,type EquipmentId} from '@the-pall/game-core';
import {runCoalBrowser} from './verify-coal-browser.mjs';
import {runRandomIncidentAudit} from './verify-coal-incident-audit.ts';

const connection=process.env.STAGE6_TEST_DATABASE_URL;
if(!connection||new URL(connection).pathname!=='/pall_stage6_test')throw Error('Use only pall_stage6_test');
const root=resolve(import.meta.dirname,'../db/migrations');
const sql=(name:string)=>{
 const source=readFileSync(resolve(root,name),'utf8');
 // The historical welcome migration explicitly targets public. Apply its
 // unchanged DDL to this test's isolated schema, not the shared CI schema.
 return name==='0009_character_welcome.sql'
  ?source.replace("table_schema='public'","table_schema=current_schema()")
  :source;
};
const owner='coal-qa-owner',stranger='coal-qa-stranger';
const origin='http://127.0.0.1:5173';
const schema='coal_'+randomUUID().replaceAll('-','');
const admin=new pg.Pool({connectionString:connection,max:1});
const pool=new pg.Pool({connectionString:connection,options:'-c search_path='+schema,max:8});
const app=Fastify({logger:false});
function migrationCli(flags:string[],overrides:Record<string,string>={}){
 const url=new URL(connection!);
 url.searchParams.set('options','-c search_path='+schema);
 const r=spawnSync(process.execPath,['--import','tsx',resolve(import.meta.dirname,'employment-migrate.ts'),...flags],{
  cwd:resolve(import.meta.dirname,'..'),
  env:{...process.env,NODE_ENV:'development',API_HOST:'127.0.0.1',DATABASE_URL:url.href,...overrides},
  encoding:'utf8',timeout:20000
 });
 if(r.error)throw r.error;
 return {status:r.status,output:r.stdout+r.stderr};
}
/** Verify a real PostgreSQL backup in a fresh, disposable CI database. */
async function verifyBackupRestore(tables:string[]){
 const container=process.env.J15_POSTGRES_CONTAINER;
 if(process.env.GITHUB_ACTIONS!=='true'||!container||!(/^[a-f0-9]{64}$/).test(container))throw Error('Coal backup rehearsal requires isolated CI PostgreSQL');
 const name='pall_coal_restore_'+randomUUID().replaceAll('-','').slice(0,16);
 const docker=(args:string[],input?:Buffer)=>execFileSync('docker',['exec','-i',container,...args],{input,maxBuffer:32*1024*1024});
 const url=new URL(connection!);url.pathname='/'+name;
 const snapshot=async(db:pg.Pool)=>{
  const rows:Record<string,unknown>={};
  for(const table of tables){
   if(!/^[a-z_]+$/.test(table))throw Error('invalid backup table');
   rows[table]=(await db.query('SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),\'[]\'::jsonb) data FROM "'+table+'" t')).rows[0].data;
  }
  return rows;
 };
 const before=await snapshot(pool);
 const dump=docker(['pg_dump','-U','postgres','--format=custom','--no-owner','--no-acl','--schema='+schema,'pall_stage6_test']);
 assert.ok(dump.length>0);
 docker(['createdb','-U','postgres',name]);
 const restored=new pg.Pool({connectionString:url.href,options:'-c search_path='+schema});
 try{
  docker(['pg_restore','-U','postgres','--exit-on-error','--no-owner','--no-acl','-d',name],dump);
  assert.deepEqual(await snapshot(restored),before);
 }finally{await restored.end();docker(['dropdb','-U','postgres',name]);}
}
const backupTables=['player_characters','player_character_employment','player_character_employment_receipts','player_character_journal','player_character_progression','player_character_condition','player_character_activity','player_character_work_detail','player_character_work_effects','player_character_notifications'];
let now=Date.now()+600000,drawMode:'torn'|'none'|'dark'='torn';
let actionFixtureEntropy:((upper:bigint)=>bigint)|null=null;
const advance=(ms:number)=>{now+=ms;};
async function tx<T>(fn:(db:pg.PoolClient)=>Promise<T>){
 const db=await pool.connect();
 try{await db.query('BEGIN');const result=await fn(db);await db.query('COMMIT');return result;}
 catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function seed(){
 const id=randomUUID();
 await tx(async db=>{
  await db.query(`INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status,free_play_intro_seen_at,welcome_seen_at)
    VALUES($1,$2,'Coal QA',$4,'Male','Millhand','{"Craftsmanship":3}','[]','Home',8,'COMPLETED',$3,$3)`,[id,owner,new Date(now),id]);
  await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,0,$2::jsonb)',[id,JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',revision:0,condition:{stamina:100,composure:100,fatigue:0,stress:0}})]);
  await db.query('SELECT pall_initialize_character_condition($1,$2)',[id,new Date(now)]);
  await insertProgression(db,id,'Millhand',{Craftsmanship:3});
 });
 return id;
}
const base=(id:string)=>'/api/characters/'+id+'/free-play';
async function req(id:string,suffix:string,payload?:unknown,account=owner,expected=200,timed=false){
 const r=await app.inject({method:payload===undefined?'GET':'POST',url:base(id)+suffix,headers:{'x-test-owner':account,origin,cookie:timed?'':'pall_timed_actions=off',...(payload===undefined?{}:{'content-type':'application/json'})},payload:payload===undefined?undefined:JSON.stringify(payload)});
 assert.equal(r.statusCode,expected,r.body);
 return r.json();
}
async function travel(id:string,to:string){
 const city=await req(id,'/city');
 if(city.currentLocationId===to&&!city.journey)return;
 const result=await req(id,'/city/travel',{destinationId:to,expectedRevision:city.revision,requestId:randomUUID()});
 assert.equal(result.currentLocationId,to);
}
async function act(id:string,s:any,kind:string,extra:Record<string,unknown>={},contractId=s.accepted?.contract.identity.contractId){
 const command={kind,requestId:randomUUID(),revision:s.revision,contractId,...extra};
 return {command,s:await req(id,'/employment',command)};
}
const storedDirect=async(id:string)=>(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state.offers.directOffers['depot-foreman'];
async function request(id:string,s:any,kind='request-work',employerId?:string){
 const command={kind,requestId:randomUUID(),revision:s.revision,employerId:employerId??s.requestWork?.employerId??'depot-foreman'};
 return {command,s:await req(id,'/employment',command)};
}
const control=(s:any)=>({runId:s.activity.id,workRevision:s.activity.work.revision});
async function prepare(id:string,s:any,contractId:string){
 const previousActivity=s.activity?.id??null;
 s=(await act(id,s,'accept',{},contractId)).s;
 const city=await req(id,'/city');
 const workplace=s.accepted.contract.workplace;
 if(city.currentLocationId!==workplace){
  assert.equal(s.accepted.phase,'accepted');
  assert.equal(s.employerLine,null);
  const report={kind:'report',requestId:randomUUID(),revision:s.revision,contractId};
  await req(id,'/employment',report,owner,409);
  await req(id,'/employment',{...report,requestId:randomUUID(),kind:'inspect'},owner,409);
  const travel=await req(id,'/city/travel',{destinationId:workplace,expectedRevision:city.revision,requestId:randomUUID()},owner,200,true);
  assert.ok(travel.journey);
  assert.equal((await req(id,'/employment')).accepted.phase,'accepted');
  advance(Date.parse(travel.journey.arrivesAt)-now+1);
  await req(id,'/city');
  // Prove the city arrival itself persists reporting, before another employment GET.
  const arrived=(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state;
  assert.equal(arrived.offers.accepted.phase,'reported');
  assert.equal(arrived.offers.accepted.preparation,null);
  assert.equal(arrived.active,null);
 }
 s=await req(id,'/employment');
 assert.equal(s.accepted.phase,'reported');
 assert.equal(s.accepted.preparation,null);
 assert.equal(s.quote,null);
 // A completed run remains visible in the activity slot. Reporting must
 // neither start productive work nor replace a retained terminal run.
 assert.equal(activityRunning(s.activity),false);
 assert.equal(s.activity?.id??null,previousActivity);
 assert.ok(s.employerLine);
 assert.ok(PLAYER_DIALOGUE['Report for work'].includes(s.playerLine));
 const revision=s.revision,line=s.playerLine;
 const refreshed=await req(id,'/employment');
 assert.equal(refreshed.revision,revision);assert.equal(refreshed.playerLine,line);
 await req(id,'/employment',undefined,stranger,404);
 const legacy=await act(id,s,'report');
 assert.equal(legacy.s.revision,revision);assert.equal(legacy.s.playerLine,line);
 s=legacy.s;
 s=(await act(id,s,'inspect')).s;
 s=(await act(id,s,'prepare',{equipment:s.accepted.contract.equipmentOptions.at(-1).id,approach:'standard'})).s;
 return s;
}

test('Coal migration, authenticated HTTP lifecycle, correction, offline settlement and browser',async()=>{
 try{
  await admin.query('CREATE SCHEMA '+schema);
  await tx(async db=>{
   await db.query('CREATE TABLE "user"(id TEXT PRIMARY KEY)');
   await db.query('INSERT INTO "user"(id) VALUES($1),($2)',[owner,stranger]);
   for(const name of ['0002_characters.sql','0006_character_portraits.sql','0008_millhand_clinic.sql','0009_character_welcome.sql','0010_tutorial_home.sql','0022_personal_journal.sql','0024_free_play_entry.sql','0025_city_travel.sql','0026_starter_rent.sql','0027_activity_engine.sql','0028_character_notifications.sql','0029_character_condition.sql'])await db.query(sql(name));
   await migrateConditionRuntime(db,sql('0029_character_condition.sql'),sql('0030_character_condition_runtime.sql'));
   await migrateWorkPersistence(db,sql('0031_productive_work_persistence.sql'));
   await migrateWorkAccounting(db,sql('0032_productive_work_accounting.sql'));
   await migrateProgression(db,sql('0033_authoritative_progression.sql'),true);
  });
  const id=await seed();
  const migration=sql('0034_coal_employment.sql'),closure=sql('0035_employment_closure.sql'),universal=sql('0036_universal_employment.sql'),recordsSchema=sql('0037_delivery_records.sql'),salvageSchema=sql('0038_rust_yard_salvage.sql'),dressingsSchema=sql('0039_morning_dressings.sql'),foundationSchema=sql('0040_employment_registries.sql');
  const activation=['--activate','--writers-stopped-backup-verified'];
  const production=migrationCli(activation,{NODE_ENV:'production'});
  assert.notEqual(production.status,0);assert.match(production.output,/Local non-production/);
  const remote=migrationCli(activation,{DATABASE_URL:'postgres://qa:qa@example.invalid/pall_stage6_test'});
  assert.notEqual(remote.status,0);assert.match(remote.output,/Local PostgreSQL target required/);
  const override=new URL(connection);override.searchParams.set('host','example.invalid');
  const ambiguous=migrationCli(activation,{DATABASE_URL:override.href});
  assert.notEqual(ambiguous.status,0);assert.match(ambiguous.output,/not query overrides/);
  const unconfirmed=migrationCli(['--activate']);
  assert.notEqual(unconfirmed.status,0);assert.match(unconfirmed.output,/writers-stopped-backup-verified/);
  const preflight=migrationCli(['--check']);
  assert.equal(preflight.status,0,preflight.output);assert.match(preflight.output,/active: false, installed: false/);
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('rollback_probe');}),/rollback_probe/);
  assert.equal((await pool.query("SELECT to_regclass('player_character_employment') AS name")).rows[0].name,null);
  // Upgrade an actual 0034-only installation with old history and receipts.
  const legacyId=await seed(),legacyContract=randomUUID(),legacyRun=randomUUID(),legacyRequest=randomUUID();
  const legacyResult={contractId:legacyContract,runId:legacyRun,performance:'satisfactory',coins:30,xp:exactXp(600n),rankGained:true,dialogue:'Historical'};
  await tx(async db=>{
   await db.query(migration);
   await db.query('INSERT INTO player_character_employment(character_id,state) VALUES($1,$2::jsonb)',[legacyId,JSON.stringify({offers:initialEmploymentOffers(legacyId),lastResult:legacyResult,active:null,history:{completedJobs:1,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null},dialogue:{},lastPlayerLine:null})]);
   await db.query('INSERT INTO player_character_employment_receipts(character_id,request_id,request_hash) VALUES($1,$2,$3)',[legacyId,legacyRequest,'legacy-hash']);
  });
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('closure_rollback_probe');}),/closure_rollback_probe/);
  assert.equal((await pool.query("SELECT to_regclass('player_character_employment_history') AS name")).rows[0].name,null);
  if(process.env.GITHUB_ACTIONS==='true'){await verifyBackupRestore(backupTables);console.log('PASS physical pre-closure backup and restore');}
  // A real 0035 installation (the owner-accepted Coal release) must upgrade
  // independently without rewriting existing history or receipts.
  await tx(db=>db.query(closure));
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('universal_rollback_probe');}),/universal_rollback_probe/);
  assert.equal((await pool.query("SELECT 1 FROM pg_attribute WHERE attrelid='player_character_notifications'::regclass AND attname='employment_workplace' AND NOT attisdropped")).rowCount,0);
  // Explicit 0036-to-0037 upgrade, with rollback of new activity-key DDL.
  await tx(db=>db.query(universal));
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('records_rollback_probe');}),/records_rollback_probe/);
  assert.equal((await pool.query("SELECT pg_get_constraintdef(oid) LIKE '%work.checking-delivery-records%' AS ready FROM pg_constraint WHERE conname='activity_work_terminal_valid' AND conrelid='player_character_activity'::regclass")).rows[0].ready,false);
  // Exercise separate 0037-to-0038 upgrade and transaction rollback.
  await tx(db=>db.query(recordsSchema));
  assert.equal((await pool.query("SELECT pg_get_constraintdef(oid) LIKE '%work.checking-delivery-records%' AS ready FROM pg_constraint WHERE conname='activity_work_terminal_valid' AND conrelid='player_character_activity'::regclass")).rows[0].ready,true);
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('salvage_rollback_probe');}),/salvage_rollback_probe/);
  assert.equal((await pool.query("SELECT pg_get_constraintdef(oid) LIKE '%work.strip-condemned-pump%' AS ready FROM pg_constraint WHERE conname='activity_work_terminal_valid' AND conrelid='player_character_activity'::regclass")).rows[0].ready,false);
  await tx(db=>db.query(salvageSchema));
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('dressings_rollback_probe');}),/dressings_rollback_probe/);
  assert.equal((await pool.query("SELECT pg_get_constraintdef(oid) LIKE '%work.morning-dressings%' AS ready FROM pg_constraint WHERE conname='activity_work_terminal_valid' AND conrelid='player_character_activity'::regclass")).rows[0].ready,false);
  // 0039 is a distinct historical input: upgrade it directly to 0040, without replaying old DDL.
  await tx(db=>db.query(dressingsSchema));
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,false,closure,universal,foundationSchema)),{active:false,installed:false});
  await assert.rejects(tx(async db=>{await migrateEmployment(db,migration,true,closure,universal,foundationSchema);throw Error('foundation_rollback_probe');}),/foundation_rollback_probe/);
  assert.equal((await pool.query("SELECT to_regclass('productive_work_activity_types') AS name")).rows[0].name,null);
  // Preserve an existing character's historical activity and notification rows
  // during the stored-column table rewrite and both CHECK->FK replacements.
  const archiveRun=randomUUID(),archiveStarted=new Date(now-86400000),archiveEnded=new Date(now-86300000);
  await tx(async db=>{
   await db.query("INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at,accounting_policy) VALUES($1,$2,'rest.qa-archive',$3,$4,'legacy')",
    [legacyId,archiveRun,archiveStarted,archiveEnded]);
   await db.query("INSERT INTO player_character_notifications(character_id,event_id,kind,title,message,created_at,employment_workplace) VALUES($1,'qa-historical','employment.accepted','Historical','Original notice',NOW(),'clinic')",[legacyId]);
  });
  const originalActivity=(await pool.query('SELECT character_id,run_id,activity_key,started_at,ends_at,accounting_policy FROM player_character_activity WHERE character_id=$1',[legacyId])).rows[0];
  const originalNotification=(await pool.query("SELECT character_id,event_id,kind,title,message,created_at,employment_workplace FROM player_character_notifications WHERE character_id=$1 AND event_id='qa-historical'",[legacyId])).rows[0];
  const installed=migrationCli(activation);
  assert.equal(installed.status,0,installed.output);assert.match(installed.output,/active: true, installed: true/);
  assert.deepEqual(await tx(db=>migrateEmployment(db,migration,true,closure,universal,foundationSchema)),{active:true,installed:false});
  assert.equal(await tx(employmentStructuralReady),true);
  assert.deepEqual((await pool.query('SELECT character_id,run_id,activity_key,started_at,ends_at,accounting_policy FROM player_character_activity WHERE character_id=$1',[legacyId])).rows[0],originalActivity);
  assert.deepEqual((await pool.query("SELECT character_id,event_id,kind,title,message,created_at,employment_workplace FROM player_character_notifications WHERE character_id=$1 AND event_id='qa-historical'",[legacyId])).rows[0],originalNotification);
  assert.equal(await tx(employmentContentReady),true);
  const afterConstraint=await pool.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid IN ('player_character_activity'::regclass,'player_character_notifications'::regclass) AND conname IN ('activity_work_terminal_valid','productive_work_activity_registry_fk','employment_notification_workplace_fk') ORDER BY conname");
  assert.equal(afterConstraint.rowCount,3);
  assert.equal(afterConstraint.rows.find(x=>x.conname==='activity_work_terminal_valid').definition.includes('work.morning-dressings'),false);
  assert.ok(afterConstraint.rows.find(x=>x.conname==='productive_work_activity_registry_fk').definition.includes('FOREIGN KEY'));
  assert.ok(afterConstraint.rows.find(x=>x.conname==='employment_notification_workplace_fk').definition.includes('FOREIGN KEY'));
  await (async()=>{const conn=await pool.connect();try{await syncApprovedEmploymentRegistries(conn);}finally{conn.release();}})();
  await (async()=>{const conn=await pool.connect();try{await syncApprovedEmploymentRegistries(conn);}finally{conn.release();}})();
  const afterSecond=await pool.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid IN ('player_character_activity'::regclass,'player_character_notifications'::regclass) AND conname IN ('activity_work_terminal_valid','productive_work_activity_registry_fk','employment_notification_workplace_fk') ORDER BY conname");
  assert.deepEqual(afterSecond.rows,afterConstraint.rows);
  // Registration data and its FK enforcement are both necessary for readiness.
  await assert.rejects(tx(async db=>{
   await db.query("DELETE FROM productive_work_activity_types WHERE activity_key='work.morning-dressings'");
   assert.equal(await employmentContentReady(db),false);
   throw Error('registration_rollback_probe');
  }),/registration_rollback_probe/);
  await assert.rejects(tx(async db=>{
   await db.query('ALTER TABLE player_character_notifications DROP CONSTRAINT employment_notification_workplace_fk');
   assert.equal(await employmentStructuralReady(db),false);
   throw Error('constraint_rollback_probe');
  }),/constraint_rollback_probe/);
  assert.equal(await tx(employmentStructuralReady),true);
  assert.equal(await tx(employmentContentReady),true);

  // Two concurrent content registrations serialize under an advisory transaction lock.
  await Promise.all(Array.from({length:2},async()=>{
   const conn=await pool.connect();
   try{await syncApprovedEmploymentRegistries(conn);}finally{conn.release();}
  }));
  assert.equal(await tx(employmentContentReady),true);
  const count=(await pool.query("SELECT count(*)::int n FROM productive_work_activity_types")).rows[0].n;
  assert.equal(count,6);
  // The registry supports sixth and seventh test identities independently of six board slots.
  // No synthetic identity is added to the compiled production manifest.
  await tx(async db=>{
   await db.query("INSERT INTO productive_work_activity_types(activity_key,kind) VALUES('work.qa-sixth','employment'),('work.qa-seventh','employment')");
   await db.query("INSERT INTO employment_workplaces(workplace_id) VALUES('qa-workplace')");
  });
  assert.equal((await pool.query("SELECT count(*)::int n FROM productive_work_activity_types")).rows[0].n,8);
  assert.deepEqual((await pool.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid IN ('player_character_activity'::regclass,'player_character_notifications'::regclass) AND conname IN ('activity_work_terminal_valid','productive_work_activity_registry_fk','employment_notification_workplace_fk') ORDER BY conname")).rows,afterConstraint.rows);
  await assert.rejects(tx(db=>db.query("INSERT INTO player_character_notifications(character_id,event_id,kind,title,message,created_at,employment_workplace) VALUES($1,'qa-unregistered','qa.registry','Unregistered','Denied',NOW(),'qa-unknown')",[id])),{code:'23503'});
  await tx(db=>db.query("INSERT INTO player_character_notifications(character_id,event_id,kind,title,message,created_at,employment_workplace) VALUES($1,'qa-registered','qa.registry','Registered','Allowed',NOW(),'qa-workplace')",[legacyId]));
  // An unregistered productive-work activity is rejected at the immediate FK.
  await assert.rejects(tx(db=>db.query("INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,accounting_policy) VALUES($1,$2,'work.qa-unregistered',$3,'productive_work')",[id,randomUUID(),new Date(now)])),{code:'23503'});
  // A registered sixth activity passes its immediate FK without any DDL; roll
  // the test statement back before the deferred work-detail consistency trigger.
  await tx(async db=>{
   await db.query('SAVEPOINT registered_activity_probe');
   await db.query("INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,accounting_policy) VALUES($1,$2,'work.qa-sixth',$3,'productive_work')",[id,randomUUID(),new Date(now)]);
   await db.query('ROLLBACK TO SAVEPOINT registered_activity_probe');
  });
  const row=(await pool.query("SELECT employment_workplace FROM player_character_notifications WHERE character_id=$1 AND event_id='qa-registered'",[legacyId])).rows[0];
  assert.equal(row.employment_workplace,'qa-workplace');
  await assert.rejects(tx(db=>db.query("DELETE FROM employment_workplaces WHERE workplace_id='qa-workplace'")),{code:'23503'});
  assert.equal(await tx(employmentContentReady),true);
  // PostgreSQL ownership itself is forbidden for a normal production app role.
  await assert.rejects(tx(requireProductionRegistryReadOnly),/production_employment_registry_role_writable/);
  const readRole='qa_employment_reader_'+randomUUID().replaceAll('-','').slice(0,16);
  await admin.query('CREATE ROLE '+readRole+' NOLOGIN');
  try{
   await admin.query('GRANT USAGE ON SCHEMA '+schema+' TO '+readRole);
   await admin.query('GRANT SELECT ON '+schema+'.productive_work_activity_types,'+schema+'.employment_workplaces TO '+readRole);
   const limited=await pool.connect();
   try{
    await limited.query('SET ROLE '+readRole);
    await requireProductionRegistryReadOnly(limited);
    assert.equal(await employmentContentReady(limited),true);
    await assert.rejects(limited.query("INSERT INTO employment_workplaces(workplace_id) VALUES('qa-forbidden')"),{code:'42501'});
   }finally{await limited.query('RESET ROLE');limited.release();}
  }finally{
   await admin.query('DROP OWNED BY '+readRole);
   await admin.query('DROP ROLE '+readRole);
  }
  console.log('PASS registry FK integrity, idempotent/concurrent sync, sixth/seventh identities, new workplace and unchanged constraints');

  const legacy=(await pool.query('SELECT * FROM player_character_employment_history WHERE character_id=$1',[legacyId])).rows[0];
  assert.equal(legacy.legacy,true);assert.equal(legacy.contract,null);assert.deepEqual(legacy.result,legacyResult);
  assert.equal((await pool.query('SELECT response FROM player_character_employment_receipts WHERE character_id=$1',[legacyId])).rows[0].response,null);
  console.log('PASS local migration CLI: production/remote/ambiguous/unconfirmed refused, fresh/upgrade rollback, legacy preservation and isolated activation');
  const resolver=async(headers:any)=>headers['x-test-owner']==='unauthenticated'?null:{user:{id:String(headers['x-test-owner']??owner),emailVerified:true}};
  // Register the real capability endpoint queried by TutorialShell, just as
  // index.ts does. The completed QA character has no clinic visit to rewind.
  // Never substitute an unconditional enabled response or weaken loopback gates.
  if(process.env.COAL_BROWSER==='1'||process.env.COAL_INCIDENT_AUDIT==='1'||process.env.MORNING_BROWSER_ONLY==='1')
   assert.ok(developerToolsEnabled(),'Employment browser requires local non-production API configuration');
  registerMillhandStageRewindRoutes(app,{pool,resolveSession:resolver});
  if(process.env.COAL_INCIDENT_AUDIT==='1'||process.env.MORNING_BROWSER_ONLY==='1'){
   // The audit deliberately registers the ordinary RNG path: clock/auth are
   // test dependencies, but there is NO testEmploymentEntropy argument.
   if(process.env.COAL_INCIDENT_AUDIT==='1'&&(process.env.GITHUB_ACTIONS!=='true'||new URL(connection!).hostname!=='127.0.0.1'))throw Error('Audit requires disposable CI PostgreSQL');
   registerFreePlayRoutes(app,{pool,resolveSession:resolver,testClock:()=>new Date(now)});
   registerCharacterRoutes(app,{pool,resolveSession:resolver});
   registerPersonalJournalRoutes(app,{pool,resolveSession:resolver});
   await app.ready();
   const capability=await app.inject({url:'/api/characters/'+id+'/dev/rewind-stage',headers:{'x-test-owner':owner}});
   assert.equal(capability.statusCode,200,capability.body);
   assert.deepEqual(capability.json(),{enabled:true,canRewind:false,stage:8,targetStage:null});
   if(process.env.COAL_INCIDENT_AUDIT==='1')await runRandomIncidentAudit({pool,seed,req,travel,act,request,control,advance,now:()=>now});
   await app.listen({host:'127.0.0.1',port:8788});
   const audits=[
    {family:'coal-unloading',employer:'depot-foreman',workplace:'depot',workplaceName:'Depot',configurations:3},
    {family:'steam-pump-maintenance',employer:'maintenance-foreman',workplace:'mechanical-yard',workplaceName:'Mechanical Yard',configurations:2},
    {family:'checking-delivery-records',employer:'delivery-clerk',workplace:'depot',workplaceName:'Depot',configurations:2},
     {family:'strip-condemned-pump',employer:'salvage-foreman',workplace:'mechanical-yard',workplaceName:'Mechanical Yard',configurations:2},
     {family:'morning-dressings',employer:'claudia-cyka',workplace:'clinic',workplaceName:'Cinder Row Infirmary',configurations:2}
   ] as const;
   for(const audit of process.env.MORNING_BROWSER_ONLY==='1'?audits.slice(4):audits){
   const browserId=await seed();
   await runCoalBrowser(browserId,advance,{...audit,readActive:async()=>{
    const state=(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[browserId])).rows[0].state;
    const work=(await pool.query('SELECT phase,progress_ms,checkpoint_ms FROM player_character_work_detail WHERE character_id=$1',[browserId])).rows[0];
    return {active:state.active,preparation:state.offers.accepted?.preparation,work};
   }});
   }
   return;
  }
  registerFreePlayRoutes(app,{pool,resolveSession:resolver,testClock:()=>new Date(now),testEmploymentEntropy:upper=>{
   if(actionFixtureEntropy)return actionFixtureEntropy(upper);
   if(drawMode==='none')return 0n;
   if(drawMode==='dark')return upper-1n;
   // Full reserve, untrained, standard approach, handcart: none=165/300,
   // torn sack follows at exact boundary. Action draws deliberately fail.
   return upper===300n?165n:upper-1n;
  }});
  registerCharacterRoutes(app,{pool,resolveSession:resolver});
  registerPersonalJournalRoutes(app,{pool,resolveSession:resolver});
  await app.ready();
  if(process.env.COAL_BROWSER==='1'){
   const url='/api/characters/'+id+'/dev/rewind-stage';
   for(const [account,code] of [[owner,200],['unauthenticated',401],[stranger,404]] as const){
    const capability=await app.inject({url,headers:{'x-test-owner':account}});
    assert.equal(capability.statusCode,code,capability.body);
    if(code===200)assert.deepEqual(capability.json(),{enabled:true,canRewind:false,stage:8,targetStage:null});
   }
   console.log('PASS real local developer capability; authenticated owner only, completed character with no rewind');
  }
  await req(id,'/employment',undefined,'unauthenticated',401);
  await req(id,'/employment',undefined,stranger,404);
  let s=await req(id,'/employment');
  assert.equal(s.board.filter((x:any)=>x.offer).length,0);
  assert.equal(s.direct,null);assert.equal(s.requestWork,null);
  await req(id,'/employment',{kind:'request-work',requestId:randomUUID(),revision:s.revision,employerId:'depot-foreman'},owner,409);
  await travel(id,'job-board');
  s=await req(id,'/employment');
  // The existing exact handcart incident/rollback fixture models a retained legacy contract.
  // Independently generated offers are tested in the production RNG audit.
  const original=s.board[0].offer;
  const legacyBoardContractFixture=snapshotContract(original.identity,{family:'coal-unloading',workload:original.workload,demand:original.demand,condition:'intact',availableEquipment:['manual-carrying','wheelbarrow','handcart'],knownFacts:{},notice:'coal-standard'});
  const legacyTerms=JSON.parse(JSON.stringify(legacyBoardContractFixture));for(const incident of legacyTerms.incidentCatalogue)delete incident.narration;
  await pool.query("UPDATE player_character_employment SET state=jsonb_set(state,'{offers,board,slots,0,offer}',$2::jsonb) WHERE character_id=$1",[id,JSON.stringify(legacyTerms)]);
  s=await req(id,'/employment');
  const offer=s.board[0].offer;
  assert.equal(offer.family,'coal-unloading');
  assert.equal(s.board.filter((x:any)=>x.offer).length,5);
   assert.equal(s.board[1].offer.family,'steam-pump-maintenance');assert.equal(s.board[2].offer.family,'checking-delivery-records');assert.equal(s.board[3].offer.family,'strip-condemned-pump');assert.equal(s.board[4].offer.family,'morning-dressings');
  assert.equal((await req(id,'/employment')).board[0].offer.identity.contractId,offer.identity.contractId);
  assert.equal('incidentCatalogue' in offer,false);
  assert.equal('darkDescription' in offer,false);assert.equal('darkIncident' in offer,false);
  assert.deepEqual(offer.incidentRules,{possible:true,avoidable:true});
  // Two concurrent requests using the same revision: only one acceptance.
  const commands=Array.from({length:2},()=>({kind:'accept',requestId:randomUUID(),revision:s.revision,contractId:offer.identity.contractId}));
  const responses=await Promise.all(commands.map(payload=>app.inject({method:'POST',url:base(id)+'/employment',headers:{'x-test-owner':owner,origin,'content-type':'application/json'},payload})));
  assert.deepEqual(responses.map(r=>r.statusCode).sort(),[200,409]);
  const winner=responses.findIndex(r=>r.statusCode===200),acceptedReceipt=responses[winner].json();
  s=acceptedReceipt;assert.equal(s.board[0].status,'reserved');
  assert.equal(s.accepted.acceptanceEpisode,commands[winner].requestId);
  assert.equal(s.employmentTask.title,offer.name);
  assert.deepEqual(await req(id,'/employment',commands[winner]),acceptedReceipt);
  await req(id,'/employment',commands[winner],stranger,404);
  const firstEpisode=s.accepted.acceptanceEpisode;
  const initialCoins=s.coins,initialProgression=s.progression;
  s=(await act(id,s,'cancel')).s;
  assert.equal(s.employmentTask,null);assert.equal(s.coins,initialCoins);assert.deepEqual(s.progression,initialProgression);
  assert.deepEqual(s.board[0].offer,offer);
  assert.deepEqual(await req(id,'/employment',commands[winner]),acceptedReceipt);
  assert.equal((await req(id,'/employment')).accepted,null);
  await req(id,'/employment',{...commands[winner],contractId:randomUUID()},owner,409);
  const legacyJournal='employment:settlement:'+randomUUID();
  await pool.query("INSERT INTO player_character_journal(character_id,task_instance_id,task_id,stage,title,paragraphs,content_version) VALUES($1,$2,'employment.coal-unloading',8,'Legacy routine work','[\"Legacy routine work.\"]'::jsonb,1)",[id,legacyJournal]);
  const journalPath='/api/characters/'+id+'/journal';
  assert.equal((await app.inject({url:journalPath,headers:{'x-test-owner':owner}})).json().completed.length,0);
  assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_journal WHERE character_id=$1',[id])).rows[0].n,1);
  s=await prepare(id,s,offer.identity.contractId);
  assert.notEqual(s.accepted.acceptanceEpisode,firstEpisode);
  assert.equal(s.notifications.items.filter((n:any)=>n.kind==='employment.accepted').length,2);
  assert.equal(s.accepted.contract.condition!==undefined,true);
  assert.equal(s.employmentTask.entries[0],'I have reviewed the work. I need to start.');
  console.log('PASS server-side automatic reporting, timed arrival, owner/location checks and idempotent reconnect');
  console.log('PASS concurrent acceptance, exact cancellation, historical replay, new episode notifications and current-only Journal');
  const initial=s.coins,plan=s.quote;
  await req(id,'/employment',{kind:'start',requestId:randomUUID(),revision:s.revision,contractId:offer.identity.contractId,durationMs:1,staminaUnits:0,confirmed:true},owner,409);
  const start=await act(id,s,'start',{durationMs:plan.durationMs,staminaUnits:plan.costs.stamina,confirmed:true});
  s=start.s;const runId=s.activity.id;
  // Registration cannot alter the exact in-flight immutable contract or episode.
  const snapshotBeforeSync=(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state;
  const syncClient=await pool.connect();
  try{await syncApprovedEmploymentRegistries(syncClient);}finally{syncClient.release();}
  const snapshotAfterSync=(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state;
  assert.deepEqual(snapshotAfterSync,snapshotBeforeSync);
  assert.deepEqual(snapshotAfterSync.offers.accepted.contract,snapshotBeforeSync.offers.accepted.contract);

  assert.equal(s.activity.key,'work.coal-unloading');
  assert.equal(s.incident,null);assert.equal(s.activity.work.plan.checkpointMs,null);assert.equal(s.activity.work.checkpointId,null);assert.equal(s.activity.work.state.checkpointResolved,true);
  assert.equal(Date.parse(s.activity.work.nextBoundaryAt)-Date.parse(s.serverNow),10000);
  assert.equal(s.conditionSample.deadline,s.activity.work.nextBoundaryAt);
  const [replayedStartA,replayedStartB]=await Promise.all([req(id,'/employment',start.command),req(id,'/employment',start.command)]);
  assert.deepEqual(replayedStartA,start.s);assert.deepEqual(replayedStartB,start.s);
  for(const status of [await req(id,'/activity'),await req(id,'/city')]){
   assert.equal(status.activity.work.plan.checkpointMs,null);assert.equal(status.activity.work.checkpointId,null);assert.equal(status.activity.work.state.checkpointResolved,true);
   assert.equal(Date.parse(status.activity.work.nextBoundaryAt)-Date.parse(status.serverNow),10000);
  }
  await req(id,'/city/travel',{destinationId:'job-board',expectedRevision:(await req(id,'/city')).revision,requestId:randomUUID()},owner,409);
  advance(4000);
  s=await req(id,'/employment');
  s=(await act(id,s,'break',control(s))).s;
  assert.equal(s.activity.work.state.progressMs,4000);
  assert.deepEqual(s.employmentTask.entries,['I am taking a break.']);
  advance(1000);s=await req(id,'/employment');
  assert.equal(s.activity.work.state.progressMs,4000);
  s=(await act(id,s,'resume',control(s))).s;
  advance(6000);s=await req(id,'/employment');
  assert.equal(s.activity.work.state.phase,'awaiting_decision');
  assert.equal(s.activity.work.state.progressMs,10000);
  assert.deepEqual(s.employmentTask.entries,['I need to decide how to handle the incident.']);
  assert.equal(s.activity.work.plan.checkpointMs,10000);assert.ok(s.activity.work.checkpointId);
  assert.match(s.incident.description,/coal sack has split/);
  assert.equal(s.notifications.items.filter((n:any)=>n.kind==='employment.incident').length,1);
  const chosen=await act(id,s,'choose',{...control(s),choice:'skilled'});
  s=chosen.s;assert.equal(s.activity.work.state.phase,'resolving_incident');
  assert.equal(s.actionOutcome,null);assert.equal(s.incidentFeedback,null);assert.equal(s.incident,null);assert.equal('after' in s.activity.work.state.resolution,false);
  const [chosenReplayA,chosenReplayB]=await Promise.all([req(id,'/employment',chosen.command),req(id,'/employment',chosen.command)]);
  assert.deepEqual(chosenReplayA,chosen.s);assert.deepEqual(chosenReplayB,chosen.s);
  await req(id,'/employment',{kind:'abandon',requestId:randomUUID(),revision:s.revision,contractId:offer.identity.contractId,...control(s),confirmed:true},owner,409);
  advance(25000);s=await req(id,'/employment');
  assert.equal(s.activity.work.state.correctionPending,true);
  assert.equal(s.incident.choices.length,1);
  assert.equal(s.incident.choices[0].id,'correct');
  const firstFeedback=s.incidentFeedback;
  assert.equal(firstFeedback.description,"The patch comes loose as you lift the sack. You'll have to repack the coal.");
  assert.equal(firstFeedback.durationMs,25000);
  assert.deepEqual(firstFeedback.spent,{stamina:5*U,composure:0});
  assert.equal(firstFeedback.correctionRequired,true);
  assert.equal(s.incident.description,null);
  assert.deepEqual((await req(id,'/employment')).incidentFeedback,firstFeedback);
  const corrected=await act(id,s,'choose',{...control(s),choice:'correct'});
  s=corrected.s;assert.equal(s.incidentFeedback,null);await req(id,'/employment',corrected.command);
  advance(45000+plan.durationMs-10000);
  // Ordinary shared status, NOT the employment endpoint, must settle.
  // Force a failure at the history boundary after wage/XP writes. The entire
  // transaction, including the old offer and work state, must roll back.
  const beforeRollback=(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state;
  const beforeLedger=(await pool.query('SELECT state FROM player_character_progression WHERE character_id=$1',[id])).rows[0].state;
  await pool.query("ALTER TABLE player_character_employment_history ADD CONSTRAINT qa_reject_settlement CHECK(legacy OR FALSE)");
  try{await req(id,'/activity',undefined,owner,500);}finally{await pool.query('ALTER TABLE player_character_employment_history DROP CONSTRAINT qa_reject_settlement');}
  assert.deepEqual((await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state,beforeRollback);
  assert.deepEqual((await pool.query('SELECT state FROM player_character_progression WHERE character_id=$1',[id])).rows[0].state,beforeLedger);
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),initial);
  await req(id,'/activity');
  s=await req(id,'/employment');
  assert.equal(s.accepted,null);assert.equal(s.activity.work.state.phase,'completed');
  assert.equal(s.lastResult.runId,runId);assert.equal(s.showSettlement,true);
  assert.equal(s.incidentFeedback.description,'You transfer the coal into another sack and continue carrying it to the bunker.');
  assert.equal(s.incidentFeedback.durationMs,70000);
  assert.deepEqual(s.incidentFeedback.spent,{stamina:7*U,composure:0});
  assert.deepEqual(s.incidentFeedback.unmet,{stamina:0,composure:0});
  assert.equal(s.incidentFeedback.correctionRequired,false);
  assert.equal(s.incidentFeedback.corrected,true);
  assert.equal(s.incidentFeedback.completeTotal,true);
  assert.deepEqual((await req(id,'/employment')).incidentFeedback,s.incidentFeedback);
  assert.equal(s.coins,initial+s.lastResult.coins);
  assert.notEqual(s.board[0].offer.identity.contractId,offer.identity.contractId);
  const xp=employmentWorkloadXp(offer,plan.durationMs,plan.durationMs,0);
  const actionXp=employmentActionXp(REFERENCE_JOBS['coal-unloading'].incidents[0].actions[1],0,false);
  assert.deepEqual(s.lastResult.xp,exactXp(BigInt(xp.numerator)*BigInt(actionXp.denominator)+BigInt(actionXp.numerator)*BigInt(xp.denominator),BigInt(xp.denominator)*BigInt(actionXp.denominator)));
  const ledger=(await pool.query('SELECT state FROM player_character_progression WHERE character_id=$1',[id])).rows[0].state;
  assert.deepEqual(ledger.xp.Industry,accumulateXp(exactXp(0n),s.lastResult.xp));
  const balance=s.coins;
  assert.equal((await req(id,'/employment')).coins,balance);
  assert.equal((await pool.query("SELECT count(*)::int n FROM player_character_work_effects WHERE character_id=$1 AND run_id=$2",[id,runId])).rows[0].n,3);
  const journal=await app.inject({url:'/api/characters/'+id+'/journal',headers:{'x-test-owner':owner}});
  assert.equal(journal.statusCode,200);assert.equal(journal.json().completed.length,0);
  assert.equal(s.employmentTask,null);
  const history1=(await pool.query('SELECT * FROM player_character_employment_history WHERE character_id=$1',[id])).rows[0];
  assert.equal(history1.run_id,runId);assert.equal(history1.contract_id,offer.identity.contractId);assert.deepEqual(history1.result,s.lastResult);
  assert.equal(history1.contract.identity.contractId,offer.identity.contractId);assert.equal(history1.legacy,false);
  assert.equal(history1.contract.wageCoins,offer.wageCoins);assert.equal(history1.qualification.rankAfter,s.progression.rank.Hauling);
  assert.deepEqual(await req(id,'/employment',start.command),start.s);
  assert.deepEqual(await req(id,'/employment',corrected.command),corrected.s);
  assert.equal((await req(id,'/employment')).coins,balance);
  assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_journal WHERE character_id=$1',[id])).rows[0].n,1);
  console.log('PASS rollback at settlement, immutable history, historical start/choice replay and no narrative archive writes');
  // Board settlement must not reveal the independently retained direct offer.
  assert.equal(s.direct,null);assert.equal(s.directRequested,false);
  const retained=await storedDirect(id);
  assert.ok(retained);
  await req(id,'/employment',{kind:'accept',requestId:randomUUID(),revision:s.revision,contractId:retained.identity.contractId},owner,409);
  const clerkRequested=await req(id,'/employment',{kind:'request-work',requestId:randomUUID(),revision:s.revision,employerId:'delivery-clerk'});
  assert.equal(clerkRequested.directRequested,true);assert.equal(clerkRequested.directEmployerId,'delivery-clerk');
  assert.equal(clerkRequested.direct.family,'checking-delivery-records');assert.equal(clerkRequested.direct.employerName,'Ruth Porter');
  assert.deepEqual(clerkRequested.employers.map((e:any)=>e.employerId),['depot-foreman','delivery-clerk']);
  const clerkId=clerkRequested.direct.identity.contractId;
  s=(await req(id,'/employment',{kind:'decline-work',requestId:randomUUID(),revision:clerkRequested.revision,employerId:'delivery-clerk'}));
  assert.equal(s.directRequested,false);assert.equal(s.direct,null);
  assert.equal(((await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[id])).rows[0].state.offers.directOffers['delivery-clerk']).identity.contractId,clerkId);
  assert.deepEqual(await storedDirect(id),retained);
  const first=await request(id,s);s=first.s;
  assert.equal(s.showSettlement,false);assert.deepEqual(s.direct.identity,retained.identity);
  assert.ok(PLAYER_DIALOGUE['Request work'].includes(s.playerLine));
  const firstLine=s.playerLine,firstRevision=s.revision;
  const replay=await req(id,'/employment',first.command);
  assert.equal(replay.playerLine,firstLine);assert.equal(replay.revision,firstRevision);
  assert.deepEqual((await req(id,'/employment')).direct,s.direct);
  s=(await request(id,s,'decline-work')).s;
  assert.equal(s.direct,null);assert.equal(s.directRequested,false);assert.deepEqual(await storedDirect(id),retained);
  s=(await request(id,s)).s;
  assert.notEqual(s.playerLine,firstLine);
  assert.equal(s.direct.identity.contractId,retained.identity.contractId);
  await travel(id,'job-board');await travel(id,'depot');
  s=await req(id,'/employment');assert.equal(s.direct,null);assert.equal(s.directRequested,false);
  assert.deepEqual(await storedDirect(id),retained);
  s=(await request(id,s)).s;
  const direct=s.direct;
  s=(await act(id,s,'accept',{},direct.identity.contractId)).s;
  assert.equal(s.accepted.phase,'reported');assert.equal(s.quote,null);
  s=(await act(id,s,'cancel')).s;
  assert.equal(s.direct,null);assert.deepEqual(await storedDirect(id),retained);
  s=(await request(id,s)).s;assert.deepEqual(s.direct,direct);
  // No-incident direct employment: settle once and replace the retained offer atomically.
  drawMode='none';
  s=await prepare(id,s,direct.identity.contractId);
  assert.equal(s.showSettlement,false);assert.equal(s.lastResult.runId,runId);
  const q=s.quote;
  s=(await act(id,s,'start',{durationMs:q.durationMs,staminaUnits:q.costs.stamina,confirmed:true})).s;
  assert.equal(s.activity.work.plan.checkpointMs,null);assert.equal(s.activity.work.state.checkpointResolved,true);assert.equal(s.activity.work.checkpointId,null);
  assert.equal(Date.parse(s.activity.work.nextBoundaryAt)-Date.parse(s.serverNow),10000);
  advance(q.durationMs);s=await req(id,'/employment');
  assert.equal(s.accepted,null);assert.equal(s.progression.rank.Hauling,1);assert.equal(s.incidentFeedback,null);
  assert.ok(['excellent','satisfactory'].includes(s.lastResult.performance));
  assert.equal(s.direct,null);assert.equal(s.directRequested,false);
  const replacement=await storedDirect(id);assert.notEqual(replacement.identity.contractId,direct.identity.contractId);
  assert.deepEqual(await storedDirect(id),replacement);
  const result=s.lastResult;
  const histories=(await pool.query('SELECT * FROM player_character_employment_history WHERE character_id=$1 ORDER BY settled_at',[id])).rows;
  assert.equal(histories.length,2);assert.deepEqual(histories[0],history1);assert.deepEqual(histories[1].result,result);
  assert.deepEqual((await req(id,'/employment')).lastResult,result);
  assert.equal(s.showSettlement,true);
  await travel(id,'job-board');await travel(id,'depot');
  const returned=await req(id,'/employment');assert.equal(returned.showSettlement,false);assert.deepEqual(returned.lastResult,result);assert.equal(returned.direct,null);
  const again=(await request(id,returned)).s;assert.equal(again.direct.identity.contractId,replacement.identity.contractId);
  // Force each notice/condition pair without altering runtime generation, so
  // hidden disclosure tests do not depend on a random generated notice.
  for(const known of [false,true]){
   const probe=await seed();await travel(probe,'job-board');let snap=await req(probe,'/employment');
   const terms=snapshotContract({characterId:probe,contractId:randomUUID(),source:{channel:'board',slot:1}},{family:'coal-unloading',workload:'medium',demand:'standard',condition:'damaged',availableEquipment:['manual-carrying','wheelbarrow','handcart'],knownFacts:{knownTornSacks:true},notice:known?'coal-damaged':'coal-standard'});
   await pool.query("UPDATE player_character_employment SET state=jsonb_set(state,'{offers,board,slots,0,offer}',$2::jsonb) WHERE character_id=$1",[probe,JSON.stringify(terms)]);
   snap=await req(probe,'/employment');const exposed=snap.board[0].offer;
   assert.equal('condition' in exposed,known);assert.equal('knownFacts' in exposed,known);
   snap=(await act(probe,snap,'accept',{},terms.identity.contractId)).s;
   assert.equal('condition' in snap.accepted.contract,known);
   await travel(probe,'depot');snap=await req(probe,'/employment');
   assert.equal('condition' in snap.accepted.contract,known);
   snap=(await act(probe,snap,'inspect')).s;
   assert.equal(snap.accepted.contract.condition,'damaged');assert.equal(snap.accepted.contract.knownFacts.knownTornSacks,true);
   snap=(await act(probe,snap,'cancel')).s;assert.equal(snap.employmentTask,null);
   assert.equal(snap.board[0].offer.condition,'damaged');
   await travel(probe,'job-board');snap=await req(probe,'/employment');
   snap=(await act(probe,snap,'accept',{},terms.identity.contractId)).s;
   assert.equal(snap.accepted.contract.condition,'damaged');
   snap=(await act(probe,snap,'cancel')).s;
  }
  // Abandon partial work and verify no pay, exact partial practice, terminal
  // history and current task removal.
  let partial=await prepare(id,again,replacement.identity.contractId);
  const partialQuote=partial.quote,partialCoins=partial.coins;
  partial=(await act(id,partial,'start',{durationMs:partialQuote.durationMs,staminaUnits:partialQuote.costs.stamina,confirmed:true})).s;
  advance(1000);partial=await req(id,'/employment');
  const abandoned=await act(id,partial,'abandon',{...control(partial),confirmed:true});
  assert.equal(abandoned.s.lastResult.performance,'abandoned');assert.equal(abandoned.s.coins,partialCoins);assert.equal(abandoned.s.lastResult.coins,0);assert.equal(abandoned.s.employmentTask,null);
  assert.ok(BigInt(abandoned.s.lastResult.xp.numerator)>0n);
  assert.deepEqual(await req(id,'/employment',abandoned.command),abandoned.s);
  assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_employment_history WHERE character_id=$1',[id])).rows[0].n,3);
  // Force the canonical urgent medium terms and exercise world deadline caps
  // through real commands. No hidden incidents and no production fixture path.
  for(const [elapsed,expected] of [[301000,'poor'],[376000,'failed']] as const){
   const probe=await seed();await travel(probe,'job-board');let snap=await req(probe,'/employment');
   const terms=snapshotContract({characterId:probe,contractId:randomUUID(),source:{channel:'board',slot:1}},{family:'coal-unloading',workload:'medium',demand:'urgent',condition:'intact',availableEquipment:['manual-carrying','wheelbarrow','handcart'],knownFacts:{},notice:'coal-standard'});
   await pool.query("UPDATE player_character_employment SET state=jsonb_set(state,'{offers,board,slots,0,offer}',$2::jsonb) WHERE character_id=$1",[probe,JSON.stringify(terms)]);
   snap=await prepare(probe,await req(probe,'/employment'),terms.identity.contractId);
   const quote=snap.quote;
   snap=(await act(probe,snap,'start',{durationMs:quote.durationMs,staminaUnits:quote.costs.stamina,confirmed:true})).s;
   snap=(await act(probe,snap,'break',control(snap))).s;
   advance(elapsed-quote.durationMs);snap=await req(probe,'/employment');
   assert.equal(snap.activity.work.state.phase,'break');
   snap=(await act(probe,snap,'resume',control(snap))).s;
   advance(quote.durationMs);snap=await req(probe,'/employment');
   assert.equal(snap.lastResult.performance,expected);assert.equal(snap.employmentTask,null);
   assert.equal(snap.lastResult.coins,expected==='poor'?28:18);
   assert.equal(snap.progression.rank.Hauling,0);
   const saved=(await pool.query('SELECT result,qualification FROM player_character_employment_history WHERE character_id=$1',[probe])).rows[0];
   assert.deepEqual(saved.result,snap.lastResult);assert.equal(saved.qualification.eligible,false);
  }
  // Supplemental deterministic outcome matrix, entirely separate from the
  // no-override production-random audit. Fresh isolated characters exercise
  // every Coal action branch through the real authenticated route and DB.
  const freshHistory={completedJobs:0,lastOrdinary:{},lastDark:null,lastStrangeMarkings:null};
  const full={stamina:100*U,composure:100*U,fatigue:0,stress:0,fatigueRemainder:0,stressRemainder:0};
  for(const family of ['coal-unloading','steam-pump-maintenance','checking-delivery-records','strip-condemned-pump','morning-dressings'] as const){
  const coal=REFERENCE_JOBS[family],isPump=family==='steam-pump-maintenance',isRecords=family==='checking-delivery-records',isSalvage=family==='strip-condemned-pump',isDressings=family==='morning-dressings',slot=isPump?2:isRecords?3:isSalvage?4:isDressings?5:1;
  const paths=coal.incidents.flatMap((incident,index)=>[
   {index,choice:'safe',success:true},{index,choice:'skilled',success:true},{index,choice:'skilled',success:false},
   {index,choice:'risky',success:true},{index,choice:'risky',success:false}
  ] as const);
  let correctedPaths=0,darkPaths=0;
  for(const [i,scenario] of [...paths,{index:coal.incidents.length,choice:'examine',success:true},{index:coal.incidents.length,choice:'ignore',success:true},{index:0,choice:'abandon-before-trigger',success:true}].entries()){
   const probe=await seed();await travel(probe,'job-board');let snap=await req(probe,'/employment');
   const terms=snapshotContract({characterId:probe,contractId:randomUUID(),source:{channel:'board',slot}},{family,workload:'medium',demand:'standard',condition:isPump?'pressure-leak':isRecords?'complete':isSalvage?'loose-mountings':isDressings?'routine-round':'intact',availableEquipment:coal.equipment.map(e=>e.id),knownFacts:isPump?{reportedPressureLeak:true}:isRecords?{ledgerComparison:true}:{},notice:isPump?'pump-leak':isRecords?'records-standard':isSalvage?'salvage-standard':isDressings?'dressings-standard':'coal-standard'});
   await pool.query("UPDATE player_character_employment SET state=jsonb_set(state,ARRAY['offers','board','slots',$3,'offer'],$2::jsonb) WHERE character_id=$1",[probe,JSON.stringify(terms),String(slot-1)]);
   snap=await prepare(probe,await req(probe,'/employment'),terms.identity.contractId);
   const approach=(['careful','standard','rushed'] as const)[i%3] as EmploymentApproach;
   const equipment=(isPump||isRecords||isSalvage||isDressings?coal.equipment[Math.floor(i/3)%2].id:scenario.index===1?'handcart':(['manual-carrying','wheelbarrow','handcart'] as const)[Math.floor(i/3)%3]) as EquipmentId;
   snap=(await act(probe,snap,'prepare',{equipment,approach})).s;
   const quote=snap.quote,initialCoins=snap.coins;
   const distribution=employmentIncidentDistribution(terms,equipment,approach,0,full,freshHistory);
   const at=scenario.index+1;
   assert.ok(distribution.entries[at].weight>0n);
   actionFixtureEntropy=upper=>{
    assert.equal(upper,distribution.total);
    return distribution.entries.slice(0,at).reduce((sum,x)=>sum+x.weight,0n);
   };
   snap=(await act(probe,snap,'start',{durationMs:quote.durationMs,...(isRecords||isDressings?{composureUnits:quote.costs.composure}:{staminaUnits:quote.costs.stamina}),confirmed:true})).s;
   const runId=snap.activity.id;
   const state=async()=>(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[probe])).rows[0].state;
   const notices=async()=>(await pool.query('SELECT resolved_at FROM player_character_notifications WHERE character_id=$1 AND event_id=$2',[probe,'employment.incident:'+runId])).rows;
   assert.deepEqual((await state()).active.selection,distribution.entries[at].selection);
   if(scenario.choice==='abandon-before-trigger'){
    advance(9999);snap=await req(probe,'/employment');
    snap=(await act(probe,snap,'abandon',{...control(snap),confirmed:true})).s;
    assert.deepEqual((await state()).history,freshHistory);assert.equal((await notices()).length,0);
    assert.deepEqual(snap.lastResult.xp,employmentWorkloadXp(terms,9999,quote.durationMs,0));
    assert.equal(snap.lastResult.performance,'abandoned');assert.equal(snap.coins,initialCoins);
    assert.equal(snap.progression.rank[coal.specialization],0);continue;
   }
   advance(10000);snap=await req(probe,'/employment');
   assert.equal(snap.activity.work.state.phase,'awaiting_decision');
   const ordinary=scenario.index<coal.incidents.length?coal.incidents[scenario.index]:null;
   const authored=ordinary?.actions.find(a=>a.profile===scenario.choice);
   const meta=snap.incident.choices.find((a:any)=>a.id===scenario.choice);
   assert.ok(meta);assert.equal(meta.durationSeconds,authored?.durationSeconds??(scenario.choice==='examine'?15:0));
   assert.equal(meta.costPoints,authored?.costPoints??(scenario.choice==='examine'?(isDressings?4:2):0));
   assert.equal(meta.resource,ordinary?coal.resource:'composure');
   assert.equal(snap.incident.description,ordinary?.description??coal.darkDescription);
   const invalid={kind:'choose',requestId:randomUUID(),revision:snap.revision,contractId:terms.identity.contractId,...control(snap),choice:'correct'};
   await req(probe,'/employment',invalid,owner,409);
   assert.equal((await notices()).length,1);
   // Marking the incident read must not resolve it, even when delivered offline.
   const read=await req(probe,'/notifications/read',{});
   assert.equal(read.activity.work.state.phase,'awaiting_decision');
   assert.equal((await notices())[0].resolved_at,null);
   snap=await req(probe,'/employment');
   const beforeCondition=snap.conditionSample.values;
   const beforeProgression=snap.progression;
   const beforeJournal=(await pool.query('SELECT count(*)::int n FROM player_character_journal WHERE character_id=$1',[probe])).rows[0].n;
   let draws=0;
   actionFixtureEntropy=upper=>{draws++;return scenario.success?0n:upper-1n;};
   const chosen=await act(probe,snap,'choose',{...control(snap),choice:scenario.choice});
   snap=chosen.s;
   const elapsed=meta.durationSeconds*1000;
   const resource=meta.resource as 'stamina'|'composure';
   assert.equal(Math.round((beforeCondition[resource]-snap.conditionSample.values[resource])*U),meta.costPoints*U);
   assert.deepEqual(await req(probe,'/employment',chosen.command),snap);
   assert.equal(draws,ordinary?1:0);
   assert.equal(snap.coins,initialCoins);assert.deepEqual(snap.progression,beforeProgression);
   if(elapsed){
    assert.equal(snap.incidentFeedback,null);
    await req(probe,'/employment',{kind:'abandon',requestId:randomUUID(),revision:snap.revision,contractId:terms.identity.contractId,...control(snap),confirmed:true},owner,409);
    advance(elapsed);snap=await req(probe,'/employment');
   }
   const failure=ordinary&&!scenario.success?(scenario.choice==='skilled'?ordinary.skilledFailure:ordinary.riskyFailure):null;
   const loss=failure&&scenario.choice==='risky'?'irreversibleLossPercentagePoints' in failure?failure.irreversibleLossPercentagePoints:0:0;
   const feedback=snap.incidentFeedback;
   assert.equal(feedback.durationMs,elapsed);assert.equal(feedback.lossPercentagePoints,loss);
   assert.equal(feedback.spent[resource],meta.costPoints*U);
   assert.equal(feedback.correctionRequired,Boolean(failure?.correctionRequired));
   const darkIncident=employmentDarkIncident(terms);
   assert.equal(feedback.description,ordinary?(scenario.choice==='safe'?ordinary.narration.safe:ordinary.narration[scenario.choice as 'skilled'|'risky'][scenario.success?'success':'failure']):scenario.choice==='examine'?darkIncident.examine.outcome:darkIncident.ignore.outcome);
   assert.deepEqual((await req(probe,'/employment')).incidentFeedback,feedback);
   let correctionMs=0;
   if(failure?.correctionRequired){
    assert.equal(snap.activity.work.state.correctionPending,true);
    assert.deepEqual(snap.incident.choices.map((a:any)=>a.id),['correct']);
    const distinct=((isPump&&ordinary!.id==='stubborn-valve')||(isSalvage&&ordinary!.id==='rusted-bolt'))&&scenario.choice==='risky';
    assert.equal(snap.incident.choices[0].label,distinct?ordinary!.riskyCorrection!.label:ordinary!.actions[0].label);
    actionFixtureEntropy=()=>{throw Error('Mandatory correction must never draw entropy');};
    const correct=await act(probe,snap,'choose',{...control(snap),choice:'correct'});
    assert.equal(correct.s.incidentFeedback,null);assert.deepEqual(await req(probe,'/employment',correct.command),correct.s);
    advance(45000);correctionMs=45000;snap=await req(probe,'/employment');
    assert.equal(snap.incidentFeedback.durationMs,elapsed+45000);
    assert.equal(snap.incidentFeedback.spent[coal.resource],(meta.costPoints+ordinary!.actions[0].costPoints)*U);
    assert.equal(snap.incidentFeedback.lossPercentagePoints,loss);
    assert.equal(snap.incidentFeedback.corrected,true);
    assert.equal(snap.incidentFeedback.description,distinct?ordinary!.riskyCorrection!.description:ordinary!.correctionNarration??ordinary!.narration.safe);assert.equal(snap.incidentFeedback.correctionRequired,false);
    correctedPaths++;
   }
   assert.equal(snap.activity.work.state.phase,'working');
   assert.equal(snap.activity.work.state.progressMs,10000);
   assert.equal(snap.incident,null);assert.ok((await notices())[0].resolved_at);
   const actionXp=authored?employmentActionXp(authored,0,scenario.success):exactXp(0n);
   assert.deepEqual((await state()).active.actionXp,actionXp);
   assert.equal(snap.coins,initialCoins);assert.deepEqual(snap.progression,beforeProgression);
   assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_journal WHERE character_id=$1',[probe])).rows[0].n,beforeJournal);
   if(!ordinary)darkPaths++;
   advance(quote.durationMs-10000);snap=await req(probe,'/employment');
   const expected=evaluateEmploymentSettlement(terms,quote.durationMs,quote.durationMs,quote.durationMs+elapsed+correctionMs,loss,false,correctionMs?1:0);
   assert.equal(snap.lastResult.performance,expected.performance);
   assert.equal(snap.lastResult.coins,expected.coins);assert.equal(snap.coins,initialCoins+expected.coins);
   assert.equal(snap.progression.rank[coal.specialization],['excellent','satisfactory'].includes(expected.performance)?1:0);
   if(loss===100){assert.equal(snap.lastResult.performance,'failed');assert.equal(snap.lastResult.coins,0);assert.ok(BigInt(snap.lastResult.xp.numerator)>0n);}
   assert.deepEqual(snap.lastResult.xp,accumulateXp(employmentWorkloadXp(terms,quote.durationMs,quote.durationMs,0),actionXp));
   assert.equal(snap.accepted,null);
   const completedJobs=expected.performance==='failed'?0:1;
   const history=ordinary?{...freshHistory,completedJobs,lastOrdinary:{[ordinary.id]:completedJobs}}:{...freshHistory,completedJobs,lastDark:completedJobs,lastStrangeMarkings:completedJobs};
   assert.deepEqual((await state()).history,history);
  }
  actionFixtureEntropy=null;
  assert.equal(correctedPaths,isPump||isSalvage?5:isDressings?8:4);assert.equal(darkPaths,2);
  console.log('PASS '+family+' '+(coal.incidents.length*5+3)+' isolated action paths: all '+(coal.incidents.length*5)+' ordinary decisions, '+correctedPaths+' mandatory corrections, both dark choices, abandonment, exact costs/XP/settlement and notification read does not resolve');
  }
  // One isolated character, both employers, genuine retained offers and
  // shared cooldown ordinals. Controlled snapshots make the qualification
  // boundary independent of the provisional random workload/demand mix.
  const crossId=await seed();
  await travel(crossId,'depot');
  let cross=await req(crossId,'/employment');
  cross=(await request(crossId,cross)).s;
  const oldCoal=cross.direct;
  const crossState=async()=>(await pool.query('SELECT state FROM player_character_employment WHERE character_id=$1',[crossId])).rows[0].state;
  const beforeLegacy=await crossState();
  const {directOffers:legacyDirects,...oldOfferShape}=beforeLegacy.offers;
  await pool.query('UPDATE player_character_employment SET state=$2::jsonb WHERE character_id=$1',[crossId,JSON.stringify({...beforeLegacy,offers:{...oldOfferShape,direct:legacyDirects['depot-foreman']}})]);
  cross=await req(crossId,'/employment');assert.deepEqual(cross.direct,oldCoal);
  await travel(crossId,'mechanical-yard');cross=await req(crossId,'/employment');
  cross=(await request(crossId,cross)).s;
  const retainedPump=cross.direct;
  assert.equal(retainedPump.family,'steam-pump-maintenance');
  assert.equal((await crossState()).offers.directOffers['depot-foreman'].identity.contractId,oldCoal.identity.contractId);
  await travel(crossId,'depot');cross=await req(crossId,'/employment');
  cross=(await request(crossId,cross)).s;assert.deepEqual(cross.direct,oldCoal);
  await travel(crossId,'mechanical-yard');cross=await req(crossId,'/employment');
  cross=(await request(crossId,cross)).s;assert.deepEqual(cross.direct,retainedPump);

  const probeTerms=(family:'coal-unloading'|'steam-pump-maintenance'|'checking-delivery-records',id:string)=>{
   const d=REFERENCE_JOBS[family],pump=family==='steam-pump-maintenance',records=family==='checking-delivery-records';
   return snapshotContract({characterId:crossId,contractId:id,source:{channel:'direct',employer:d.employer}},{family,workload:'small',demand:'careful',condition:pump?'worn-seal':records?'complete':'intact',availableEquipment:d.equipment.map(e=>e.id),knownFacts:pump?{sealServiceInScope:true}:records?{ledgerComparison:true}:{},notice:pump?'pump-careful':records?'records-standard':'coal-standard'});
  };
  const reserve=async()=>{
   const r=(await pool.query('SELECT stamina_units,composure_units,fatigue_units,stress_units,fatigue_remainder,stress_remainder FROM player_character_condition WHERE character_id=$1',[crossId])).rows[0];
   return {stamina:Number(r.stamina_units),composure:Number(r.composure_units),fatigue:Number(r.fatigue_units),stress:Number(r.stress_units),fatigueRemainder:Number(r.fatigue_remainder),stressRemainder:Number(r.stress_remainder)};
  };
  const distributionFor=async(terms:ReturnType<typeof probeTerms>,snap:any,history:any)=>employmentIncidentDistribution(terms,terms.equipmentOptions.at(-1)!.id,'standard',snap.progression.rank[terms.specialization],await reserve(),history);
  const runCross=async(family:'coal-unloading'|'steam-pump-maintenance'|'checking-delivery-records',incident:string|null=null,mode:'safe'|'failure'|'abandon'='safe')=>{
   const d=REFERENCE_JOBS[family],terms=probeTerms(family,randomUUID());
   await travel(crossId,d.workplace);let snap=await req(crossId,'/employment');
   snap=(await req(crossId,'/employment',{kind:'request-work',requestId:randomUUID(),revision:snap.revision,employerId:d.employer}));
   const before=await crossState(),other=Object.entries(before.offers.directOffers).find(([key])=>key!==d.employer);
   await pool.query('UPDATE player_character_employment SET state=$2::jsonb WHERE character_id=$1',[crossId,JSON.stringify({...before,offers:{...before.offers,directOffers:{...before.offers.directOffers,[d.employer]:terms}},directConversation:{employer:d.employer,workplace:d.workplace,contractId:terms.identity.contractId}})]);
   snap=await req(crossId,'/employment');
   snap=(await act(crossId,snap,'accept',{},terms.identity.contractId)).s;
   assert.equal(snap.notifications.items.find((n:any)=>n.id.startsWith('employment.accepted:')&&n.href?.endsWith('?view='+d.workplace))?.href.endsWith('?view='+d.workplace),true);
   snap=(await act(crossId,snap,'inspect')).s;
   snap=(await act(crossId,snap,'prepare',{equipment:terms.equipmentOptions.at(-1)!.id,approach:'standard'})).s;
   const history=(await crossState()).history,distribution=await distributionFor(terms,snap,history);
   const selected=distribution.entries.findIndex(e=>incident?'id' in e.selection&&e.selection.id===incident:e.selection.kind==='none');
   assert.ok(selected>=0&&distribution.entries[selected].weight>0n);
   actionFixtureEntropy=upper=>{assert.equal(upper,distribution.total);return distribution.entries.slice(0,selected).reduce((sum,e)=>sum+e.weight,0n);};
   const quote=snap.quote,coins=snap.coins;
   snap=(await act(crossId,snap,'start',{durationMs:quote.durationMs,...(terms.resource==='composure'?{composureUnits:quote.costs.composure}:{staminaUnits:quote.costs.stamina}),confirmed:true})).s;
   assert.equal(snap.activity.key,'work.'+family);assert.equal(snap.activity.label,d.name);
   const runId=snap.activity.id;
   if(mode==='abandon'){
    snap=(await act(crossId,snap,'abandon',{...control(snap),confirmed:true})).s;
   }else{
    advance(10000);snap=await req(crossId,'/employment');
    if(incident){
     const notice=snap.notifications.items.find((n:any)=>n.id==='employment.incident:'+runId);
     assert.equal(notice.href.endsWith('?view='+d.workplace),true);
     assert.equal(notice.title,d.name+' — decision required');
     const choice=incident==='strange-markings'?'ignore':mode==='failure'?'risky':'safe';
     const meta=snap.incident.choices.find((c:any)=>c.id===choice);
     actionFixtureEntropy=upper=>mode==='failure'?upper-1n:0n;
     snap=(await act(crossId,snap,'choose',{...control(snap),choice})).s;
     advance(meta.durationSeconds*1000);snap=await req(crossId,'/employment');
    }
    advance(quote.durationMs-10000);snap=await req(crossId,'/employment');
   }
   actionFixtureEntropy=null;
   const after=await crossState();
   const result=mode==='failure'?'failed':mode==='abandon'?'abandoned':'excellent';
   assert.equal(snap.lastResult.performance,result);
   assert.equal(snap.lastResult.specialization,d.specialization);
   assert.equal(after.history.completedJobs,history.completedJobs+(result==='excellent'?1:0));
   assert.equal(snap.notifications.items.find((n:any)=>n.id==='employment.settlement:'+runId)?.href.endsWith('?view='+d.workplace),true);
   assert.notEqual(after.offers.directOffers[d.employer].identity.contractId,terms.identity.contractId);
   if(other)assert.deepEqual(after.offers.directOffers[other[0]],other[1]);
   if(mode!=='safe'){assert.equal(snap.coins,coins);assert.equal(snap.lastResult.coins,0);}
   return {snap,history:after.history};
  };
  const eligibility=async(family:'coal-unloading'|'steam-pump-maintenance'|'checking-delivery-records',id:string)=>{
   const terms=probeTerms(family,randomUUID()),snap=await req(crossId,'/employment');
   const distribution=await distributionFor(terms,snap,(await crossState()).history);
   return distribution.entries.some(e=>'id' in e.selection&&e.selection.id===id&&e.weight>0n);
  };
  await runCross('steam-pump-maintenance','stubborn-valve');
  assert.equal(await eligibility('steam-pump-maintenance','stubborn-valve'),false);
  await runCross('coal-unloading');
  assert.equal(await eligibility('steam-pump-maintenance','stubborn-valve'),false);
  await runCross('coal-unloading');
  assert.equal(await eligibility('steam-pump-maintenance','stubborn-valve'),true);
  const dark=await runCross('coal-unloading','strange-markings');
  assert.equal(dark.history.lastStrangeMarkings,dark.history.completedJobs);
  await runCross('steam-pump-maintenance','pressure-buildup','failure');
  await runCross('coal-unloading',null,'abandon');
  assert.equal((await crossState()).history.completedJobs,dark.history.completedJobs);
  for(let i=0;i<30;i++){
   const family=(['coal-unloading','steam-pump-maintenance','checking-delivery-records'] as const)[i%3];
   assert.equal(await eligibility(family,'strange-markings'),false);
   await runCross(family);
  }
  assert.equal(await eligibility('steam-pump-maintenance','strange-markings'),true);
  assert.equal(await eligibility('coal-unloading','strange-markings'),true);
  assert.equal(await eligibility('checking-delivery-records','strange-markings'),true);
  assert.equal((await crossState()).history.completedJobs-dark.history.completedJobs,30);
  // The shared J1 engine, not a new Records-specific resource timer, owns
  // zero-reserve mental work, resulting Stress and eligible break recovery.
  const mentalId=await seed();await travel(mentalId,'job-board');
  let mental=await req(mentalId,'/employment');
  const recordsBoard=mental.board[2].offer;
  assert.equal(recordsBoard.family,'checking-delivery-records');
  mental=await prepare(mentalId,mental,recordsBoard.identity.contractId);
  assert.equal(mental.accepted.contract.employer,'delivery-clerk');
  await pool.query('UPDATE player_character_condition SET composure_units=0,stress_units=0 WHERE character_id=$1',[mentalId]);
  mental=await req(mentalId,'/employment');
  const mquote=mental.quote;
  assert.equal(mquote.costs.stamina,0);
  assert.ok(mquote.costs.composure>0);
  await req(mentalId,'/employment',{kind:'start',requestId:randomUUID(),revision:mental.revision,contractId:recordsBoard.identity.contractId,
   durationMs:mquote.durationMs,staminaUnits:0,confirmed:true},owner,409);
  await req(mentalId,'/employment',{kind:'start',requestId:randomUUID(),revision:mental.revision,contractId:recordsBoard.identity.contractId,
   durationMs:mquote.durationMs,composureUnits:mquote.costs.composure-1,confirmed:true},owner,409);
  actionFixtureEntropy=()=>0n;
  mental=(await act(mentalId,mental,'start',{durationMs:mquote.durationMs,composureUnits:mquote.costs.composure,confirmed:true})).s;
  actionFixtureEntropy=null;
  assert.equal(mental.activity.key,'work.checking-delivery-records');
  advance(60000);mental=await req(mentalId,'/employment');
  assert.equal(mental.activity.work.state.phase,'working');
  assert.equal(mental.conditionSample.values.composure,0);
  assert.ok(mental.conditionSample.values.stress>0,'Zero Composure work must produce Stress, not automatic failure');
  const stress=mental.conditionSample.values.stress;
  mental=(await act(mentalId,mental,'break',control(mental))).s;
  advance(60000);mental=await req(mentalId,'/employment');
  assert.ok(mental.conditionSample.values.composure>0,'Composure recovers on break');
  assert.ok(mental.conditionSample.values.stress<stress,'Stress recovery resumes on break');
  mental=(await act(mentalId,mental,'resume',control(mental))).s;
  advance(mquote.durationMs-60000);mental=await req(mentalId,'/employment');
  assert.equal(mental.accepted,null);
  assert.equal(mental.lastResult.employer,'delivery-clerk');
  assert.equal(mental.progression.rank.Contracts,1);
  console.log('PASS Records zero-Composure work/Stress, incorrect-resource quote refusal, break recovery, server-authoritative settlement and Contracts I');

  console.log('PASS shared cross-profession cooldown ordinals, legacy retained direct offer, independent employers, Pump/Coal qualifications, Failed/Abandoned exclusions and workplace notification destinations');
    console.log('PASS hidden conditions/known notice and retained discovery, concealed checkpoint/action outcome, partial abandonment, Poor/Failed deadline settlement and immutable consecutive settlements');
  console.log('PASS explicit direct request, dialogue persistence, decline, revisit, cancel and hidden atomic replacement');
  if(process.env.GITHUB_ACTIONS==='true'){await verifyBackupRestore([...backupTables,'player_character_employment_history']);console.log('PASS physical post-closure backup and restore including complete historical receipts and settlements');}
  console.log('PASS Coal migration, authentication, reservation, correction, offline wages/XP and direct replacement');
  if(process.env.COAL_BROWSER==='1'){
   const browserId=await seed();
   // Interleave an archived routine entry between two origin entries. Filter
   // before cursor pagination, retaining the exact stored prose and owner.
   const rows=[['qa-origin:1','origin.millhand.1',1,'Origin opening','A chapter from the origin.'],['employment:qa-legacy','employment.coal-unloading',8,'Legacy routine work','Legacy routine work.'],['qa-origin:2','origin.millhand.2',2,'Origin continuation','The next chapter.']];
   for(const row of rows)await pool.query('INSERT INTO player_character_journal(character_id,task_instance_id,task_id,stage,title,paragraphs,content_version) VALUES($1,$2,$3,$4,$5,$6::jsonb,1)',[browserId,...row.slice(0,4),JSON.stringify([row[4]])]);
   const journalPage=async(query:string,account=owner)=>app.inject({url:'/api/characters/'+browserId+'/journal?'+query,headers:{'x-test-owner':account}});
   const page1=(await journalPage('limit=1')).json();
   assert.equal(page1.completed.length,1);assert.deepEqual(page1.completed[0].paragraphs,[rows[0][4]]);
   assert.ok(page1.nextCursor);
   const page2=(await journalPage('limit=1&after='+encodeURIComponent(page1.nextCursor))).json();
   assert.equal(page2.completed.length,1);assert.deepEqual(page2.completed[0].paragraphs,[rows[2][4]]);assert.equal(page2.nextCursor,null);
   assert.equal((await journalPage('limit=1',stranger)).statusCode,404);
   assert.equal((await pool.query('SELECT count(*)::int n FROM player_character_journal WHERE character_id=$1',[browserId])).rows[0].n,3);
   console.log('PASS Journal interleaved legacy filtering before pagination, exact prose and owner isolation');
   // Verify the two actual entry requests before involving Chromium.
   const detail=await app.inject({url:'/api/characters/'+browserId,headers:{'x-test-owner':owner}});
   assert.equal(detail.statusCode,200,detail.body);
   assert.equal(detail.json().character.welcomeSeen,true);
   assert.equal(detail.json().character.tutorial.stage,8);
   const gate=await req(browserId,'');
   assert.equal(gate.unlocked,true);
   assert.equal(gate.announcementSeen,true);
   drawMode='dark';
   await app.listen({host:'127.0.0.1',port:8788});
   await runCoalBrowser(browserId,advance);
  }
 }finally{
  await app.close();await pool.end();
  try{await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');}finally{await admin.end();}
 }
});

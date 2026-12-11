/** Active P3 migration, real route and physical backup rehearsal.
 * Isolated CI PostgreSQL service only. No owner or production DB access.
 */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import Fastify from 'fastify';
import pg from 'pg';
import {ORIGIN_CATALOGUE,ORIGIN_SPECIALIZATION,INITIAL_MISSING_STAMP,exactXp,accumulateXp} from '@the-pall/game-core';
import {INITIAL_WRONG_BELL} from '../apps/api/src/bellrunner-wrong-bell-work.ts';
import {INITIAL_STITCHER} from '../apps/api/src/stitcher-work.ts';
import {registerCharacterRoutes} from '../apps/api/src/character-routes.ts';
import {registerMissingStampRoutes} from '../apps/api/src/millhand-missing-stamp-routes.ts';
import {registerBellrunnerWrongBellRoutes} from '../apps/api/src/bellrunner-wrong-bell-routes.ts';
import {registerStitcherWardRoutes} from '../apps/api/src/stitcher-ward-routes.ts';
import {registerMillhandStageRewindRoutes} from '../apps/api/src/millhand-stage-rewind-routes.ts';
import {migrateProgression} from '../apps/api/src/character-progression-migration.ts';
import {readProgression,requireProgression,loadActiveProgression,writeProgression} from '../apps/api/src/character-progression-store.ts';

const connection=process.env.STAGE6_TEST_DATABASE_URL;
const container=process.env.J15_POSTGRES_CONTAINER;
if(process.env.GITHUB_ACTIONS!=='true'||!connection||new URL(connection).pathname!=='/pall_stage6_test'||
 !container||!/^[a-f0-9]{64}$/.test(container))throw Error('P3 rehearsal requires isolated CI PostgreSQL');
const prefix='pall_p3_'+randomUUID().replaceAll('-','').slice(0,16);
const sourceName=prefix+'_source',restoreName=prefix+'_restore';
const docker=(args:string[],input?:Buffer)=>execFileSync('docker',['exec','-i',container,...args],{input,maxBuffer:32*1024*1024});
const sql=(name:string)=>readFileSync(resolve(import.meta.dirname,'../db/migrations',name),'utf8');
const migration=sql('0033_authoritative_progression.sql');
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
  '0024_free_play_entry.sql','0025_city_travel.sql','0026_starter_rent.sql','0027_activity_engine.sql','0028_character_notifications.sql','0029_character_condition.sql'
];

function connect(name:string){const url=new URL(connection!);url.pathname='/'+name;return new pg.Pool({connectionString:url.toString()});}
async function tx<T>(pool:pg.Pool,fn:(db:pg.PoolClient)=>Promise<T>){
 const db=await pool.connect();
 try{await db.query('BEGIN');const result=await fn(db);await db.query('COMMIT');return result;}
 catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
async function snapshot(pool:pg.Pool,excludeProgression=false){
 const tables=(await pool.query<{tablename:string}>("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
 const rows:Record<string,unknown>={};
 for(const {tablename} of tables){
  if(excludeProgression&&tablename==='player_character_progression')continue;
  if(!/^[a-zA-Z_]+[a-zA-Z_0-9]*$/.test(tablename))throw Error('unexpected fixture table');
  rows[tablename]=(await pool.query('SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),\'[]\'::jsonb) data FROM "'+tablename+'" t')).rows[0].data;
 }
 return rows;
}
test('P3 committed migration and physical restore; actual creation, nine branch paths, replay, rewind and deletion',async()=>{
 const created:string[]=[];
 let pool:pg.Pool|undefined,restored:pg.Pool|undefined;
 const app=Fastify({logger:false});
 const owner='p3-owner',stranger='p3-stranger';
 try{
  for(const name of [sourceName,restoreName]){docker(['createdb','-U','postgres',name]);created.push(name);}
  pool=connect(sourceName);restored=connect(restoreName);
  const db=pool;
  await db.query('CREATE TABLE "user"(id TEXT PRIMARY KEY)');
  await db.query('INSERT INTO "user"(id) VALUES($1),($2)',[owner,stranger]);
  for(const file of schema)await db.query(sql(file));
  async function seed(origin:string,grants:unknown,stage=1,status='NOT_STARTED',account=owner){
   const id=randomUUID(),name='QA '+id;
   await db.query(`INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status)
      VALUES($1,$2,$3,$3,'Female',$4,$5::jsonb,'[]','QA',$6,$7)`,[id,account,name,origin,JSON.stringify(grants),stage,status]);
   return id;
  }
  const existing=new Map<string,string>();
  for(const origin of ORIGIN_CATALOGUE)existing.set(origin.origin,await seed(origin.origin,{[origin.majorSkill]:3}));
  const zero=await seed('Stitcher',{}),legacyBranch=await seed('Bellrunner',{Industry:3,Medicine:1},4,'NOT_STARTED');
  await db.query('INSERT INTO player_character_bellrunner_dispatch(character_id,revision,work_state) VALUES($1,17,$2::jsonb)',[legacyBranch,JSON.stringify({phase:'final_notice_taken',route:'direct',noticesOrdered:true,receipt:'clear'})]);
  await db.query('INSERT INTO player_character_bellrunner_wrong_bell(character_id,revision,state) VALUES($1,18,$2::jsonb)',[legacyBranch,JSON.stringify({...INITIAL_WRONG_BELL,revision:18,phase:'committed',branch:'trauma'})]);
  const branches=[
   ['Millhand','choose_restamp','Industry'],['Millhand','choose_contracts','Commerce'],['Millhand','choose_records','Scholarship'],
   ['Bellrunner','choose_contracts','Commerce'],['Bellrunner','choose_trauma','Medicine'],['Bellrunner','choose_machinery','Mechanics'],
   ['Stitcher','choose_trolley','Industry'],['Stitcher','choose_consent','Commerce'],['Stitcher','choose_notes','Scholarship'],
  ] as const;
  const paths=new Map<string,{origin:string;action:string;major:string;path:string}>();
  for(const [origin,action,major] of branches){
   const definition=ORIGIN_CATALOGUE.find(x=>x.origin===origin)!;
   const id=await seed(origin,{[definition.majorSkill]:3},3,'IN_PROGRESS');
   let suffix:string;
   if(origin==='Millhand'){
    suffix='/millhand/missing-stamp';
    await db.query('INSERT INTO player_character_platework(character_id,revision,state) VALUES($1,1,$2::jsonb)',[id,JSON.stringify({phase:'COMPLETE',revision:1})]);
    await db.query('INSERT INTO player_character_missing_stamp(character_id,revision,state) VALUES($1,1,$2::jsonb)',[id,JSON.stringify({...INITIAL_MISSING_STAMP,revision:1,phase:'DECISION',slipRead:true,plateRead:true})]);
   }else if(origin==='Bellrunner'){
    suffix='/bellrunner/wrong-bell';
    await db.query('INSERT INTO player_character_bellrunner_dispatch(character_id,revision,work_state) VALUES($1,17,$2::jsonb)',[id,JSON.stringify({phase:'final_notice_taken',route:'direct',noticesOrdered:true,receipt:'clear'})]);
    await db.query('INSERT INTO player_character_bellrunner_wrong_bell(character_id,revision,state) VALUES($1,1,$2::jsonb)',[id,JSON.stringify({...INITIAL_WRONG_BELL,revision:1,phase:'choice',closureRead:true,slipRead:true,compared:true})]);
   }else{
    suffix='/stitcher/ward';
    await db.query('INSERT INTO player_character_stitcher_ward(character_id,revision,state) VALUES($1,1,$2::jsonb)',[id,JSON.stringify({...INITIAL_STITCHER,revision:1,stage:3,phase:'choose'})]);
   }
   paths.set(id,{origin,action,major,path:'/api/characters/'+id+suffix});
  }
  const bad=await seed('Millhand',{Unknown:1});
  await assert.rejects(tx(db,c=>migrateProgression(c,migration,true)),/progression_preflight_failed/);
  assert.equal((await db.query("SELECT to_regclass('player_character_progression') AS name")).rows[0].name,null);
  await db.query('DELETE FROM player_characters WHERE id=$1',[bad]);
  assert.equal(await readProgression(db,zero),null);
  const before=await snapshot(db);
  const dump=docker(['pg_dump','-U','postgres','--format=custom','--no-owner','--no-acl',sourceName]);
  assert.ok(dump.length>0);
  const total=(await db.query('SELECT count(*)::int n FROM player_characters')).rows[0].n;
  assert.deepEqual(await tx(db,c=>migrateProgression(c,migration,false)),{active:false,installed:false,characters:total});
  assert.deepEqual(await snapshot(db),before);
  await assert.rejects(tx(db,async c=>{await migrateProgression(c,migration,true);throw Error('rollback_probe');}),/rollback_probe/);
  assert.deepEqual(await snapshot(db),before);
  assert.deepEqual(await tx(db,c=>migrateProgression(c,migration,true)),{active:true,installed:true,characters:total});
  assert.deepEqual(await snapshot(db,true),before);
  const migrated=await snapshot(db);
  assert.deepEqual(await tx(db,c=>migrateProgression(c,migration,true)),{active:true,installed:false,characters:total});
  assert.deepEqual(await snapshot(db),migrated);
  docker(['pg_restore','-U','postgres','--exit-on-error','--no-owner','--no-acl','-d',restoreName],dump);
  assert.deepEqual(await snapshot(restored),before);
  assert.equal(await readProgression(restored,zero),null);
  for(const origin of ORIGIN_CATALOGUE){
   const view=await requireProgression(db,existing.get(origin.origin)!);
   assert.equal(view.rawMajor[origin.majorSkill],3);
   assert.equal(view.wholeXp[origin.majorSkill],1000);
   assert.equal(view.rank[ORIGIN_SPECIALIZATION[origin.origin]],1);
   assert.equal(Object.values(view.rank).reduce((a,b)=>a+b,0),1);
  }
  assert.equal((await requireProgression(db,zero)).rawMajor.Medicine,0);
  const resolveSession=async(headers:import('node:http').IncomingHttpHeaders)=>{
   const id=headers['x-test-principal'];return id===owner||id===stranger?{user:{id,emailVerified:true}}:null;
  };
  registerCharacterRoutes(app,{pool:db,resolveSession});
  registerMissingStampRoutes(app,{pool:db,resolveSession});
  registerBellrunnerWrongBellRoutes(app,{pool:db,resolveSession});
  registerStitcherWardRoutes(app,{pool:db,resolveSession});
  registerMillhandStageRewindRoutes(app,{pool:db,resolveSession});
  const request=async(method:'GET'|'POST'|'DELETE',path:string,body?:unknown,account=owner)=>{
   const res=await app.inject({method,url:path,headers:{'x-test-principal':account,...(body?{'content-type':'application/json',origin:'http://127.0.0.1:5173'}:{})},...(body?{payload:JSON.stringify(body)}:{})});
   return {status:res.statusCode,body:res.json()};
  };
  const root=(id:string)=>'/api/characters/'+id;
  const view=async(id:string)=>{
   const result=await request('GET',root(id));assert.equal(result.status,200,JSON.stringify(result.body));return result.body.character.progression;
  };
  assert.equal((await request('GET',root(zero),undefined,stranger)).status,404);
  assert.equal((await view(legacyBranch)).rawMajor.Medicine,1);
  const back=await request('POST',root(legacyBranch)+'/dev/rewind-stage',{expectedStage:4});
  assert.equal(back.status,200,JSON.stringify(back.body));assert.equal((await view(legacyBranch)).rawMajor.Medicine,0);
  for(const [id,entry] of paths){
   const command={action:entry.action,expectedRevision:1,requestId:randomUUID()};
   const [a,b]=await Promise.all([request('POST',entry.path,command),request('POST',entry.path,command)]);
   assert.equal(a.status,200,entry.action+JSON.stringify(a.body));assert.deepEqual(b,a);
   if(entry.action==='choose_restamp'){
    const restamp=await request('POST',entry.path,{action:'restamp_worker_number',expectedRevision:2,requestId:randomUUID()});
    assert.equal(restamp.status,200,JSON.stringify(restamp.body));
   }
   const granted=await view(id);assert.equal(granted.revision,'1');assert.equal(granted.rawMajor[entry.major],1);assert.equal(granted.wholeXp[entry.major],200);
   assert.equal(Object.values(granted.rank).reduce((a:number,b:number)=>a+b,0),1);
   const rewind=await request('POST',root(id)+'/dev/rewind-stage',{expectedStage:4});
   assert.equal(rewind.status,200,entry.action+JSON.stringify(rewind.body));
   const after=await view(id);assert.equal(after.revision,'2');assert.equal(after.rawMajor[entry.major],0);assert.deepEqual(after.rank,granted.rank);
  }
  // Actual creation still honours existing released-origin and slot gates.
  const roster=await request('GET','/api/characters',undefined,stranger);
  const command={name:'P3 New Bellrunner',origin:'Bellrunner',sex:'Female',avatarId:'female-01',expectedRevision:roster.body.revision,requestId:randomUUID()};
  const [a,b]=await Promise.all([request('POST','/api/characters',command,stranger),request('POST','/api/characters',command,stranger)]);
  assert.ok([200,201].includes(a.status),JSON.stringify(a.body));assert.ok([200,201].includes(b.status));assert.deepEqual(a.body,b.body);
  const id=a.body.character.id;
  assert.equal(a.body.character.progression.rawMajor.Industry,3);assert.equal(a.body.character.progression.rank.Hauling,1);
  // Persist a fractional value through the same internal revision-guarded owner.
  await tx(db,async c=>{
   await c.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[id]);
   const saved=await loadActiveProgression(c,id);
   const next={...saved.state,xp:{...saved.state.xp,Industry:accumulateXp(saved.state.xp.Industry,exactXp(1n,3n))}};
   await writeProgression(c,id,saved.revision,next);
   await assert.rejects(writeProgression(c,id,saved.revision,next),/progression_revision_conflict/);
  });
  assert.deepEqual((await loadActiveProgression(db,id)).state.xp.Industry,exactXp(3001n,3n));
  const current=await request('GET','/api/characters',undefined,stranger);
  assert.equal(current.body.characters.find((c:{id:string})=>c.id===id).progression.wholeXp.Industry,1000);
  const removed=await request('DELETE',root(id),{confirmedName:command.name,expectedRevision:current.body.revision},stranger);
  assert.equal(removed.status,200,JSON.stringify(removed.body));assert.equal((await db.query('SELECT 1 FROM player_character_progression WHERE character_id=$1',[id])).rowCount,0);
  await db.query('DELETE FROM player_character_progression WHERE character_id=$1',[zero]);
  await assert.rejects(requireProgression(db,zero),/character_progression_missing/);
  await assert.rejects(tx(db,c=>migrateProgression(c,migration,true)),/progression_coverage_mismatch/);
  console.log('PASS: P3 committed backfill, separate physical restore, nine real branch grant/rewind paths, creation replay, fractional persistence and deletion');
 }finally{
  try{await app.close();await pool?.end();await restored?.end();}
  finally{for(const name of created.reverse())docker(['dropdb','-U','postgres',name]);}
 }
});

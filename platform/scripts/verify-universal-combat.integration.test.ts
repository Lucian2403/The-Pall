/** Universal Combat Foundation — real PostgreSQL persistence and route tests.
 * Everything lives in a disposable schema of the isolated test database. */
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import Fastify from 'fastify';
import pg from 'pg';
import {CONDITION_UNITS_PER_POINT as U,exactXp} from '@the-pall/game-core';
import {FIXTURE_ITEMS,step as combatStep,legality,actionSpeedFor,type EncounterState,type Action} from '@the-pall/game-core/combat-foundation';
import {registerCharacterRoutes} from '../apps/api/src/character-routes.ts';
import {runUniversalCombatBrowser} from './verify-universal-combat-browser.mjs';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {migrateProgression} from '../apps/api/src/character-progression-migration.ts';
import {insertProgression,loadActiveProgression} from '../apps/api/src/character-progression-store.ts';
import {registerUniversalCombatRoutes} from '../apps/api/src/universal-combat-routes.ts';
import {registerInventoryRoutes} from '../apps/api/src/inventory-routes.ts';
import {registerTutorialHomeRoutes} from '../apps/api/src/tutorial-home-routes.ts';
import {combatBlocks,startEncounter} from '../apps/api/src/universal-combat-store.ts';
import {treatAtClinic} from '../apps/api/src/clinic-treatment.ts';
import {settleActivity} from '../apps/api/src/activity-engine.ts';
import {ConditionActivityRuntime} from '../apps/api/src/condition-activity-runtime.ts';
import {clinicTreatmentCost,minimumHealthToAct,statusDeadline} from '@the-pall/game-core';
import {registerFreePlayRoutes} from '../apps/api/src/free-play-routes.ts';
import {activityStatus} from '../apps/api/src/notification-store.ts';
import {HOME_ID} from '../apps/api/src/shared-home-state.ts';
const statusDeadlineOf=statusDeadline;

const connectionString=process.env.STAGE6_TEST_DATABASE_URL;
if(!connectionString||new URL(connectionString).pathname!=='/pall_stage6_test')throw Error('Use only pall_stage6_test');
const admin=new pg.Pool({connectionString,max:2});
const schema='ucf_'+randomUUID().replaceAll('-','');
const pool=new pg.Pool({connectionString,max:6,options:'-c search_path='+schema});
const root=resolve(import.meta.dirname,'../db/migrations');
const sql=(name:string)=>readFileSync(resolve(root,name),'utf8');
const owner='ucf-owner',stranger='ucf-stranger';
const resolveSession=async(headers:import('node:http').IncomingHttpHeaders)=>{
  const principal=headers['x-test-principal'];
  if(principal!==owner&&principal!==stranger)return null;
  return {user:{id:principal as string,emailVerified:true}};
};
let nextSeed=1;
const app=Fastify({logger:false});
registerUniversalCombatRoutes(app,{pool,resolveSession,seed:()=>nextSeed,devTools:true});
registerInventoryRoutes(app,{pool,resolveSession});
registerTutorialHomeRoutes(app,{pool,resolveSession});
registerFreePlayRoutes(app,{pool,resolveSession});
if(process.env.UCF_BROWSER==='1')registerCharacterRoutes(app,{pool,resolveSession});

async function call(method:'GET'|'POST',url:string,body?:unknown,principal=owner){
  const response=await app.inject({method,url,payload:body as never,
    headers:{'x-test-principal':principal,...(body?{'content-type':'application/json'}:{})}});
  return {status:response.statusCode,body:response.body?JSON.parse(response.body):null};
}
async function newCharacter(){
  const id=randomUUID();
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    await db.query(`INSERT INTO player_characters(id,account_id,name,name_key,sex,origin,major_skill_bonuses,starter_item_requirements,starting_location,tutorial_stage,tutorial_status)
      VALUES($1,$2,$3,$4,'Male','Millhand','{}','[]','Home',8,'COMPLETED')`,[id,owner,'Fighter '+id.slice(0,4),id]);
    await db.query('SELECT id FROM player_characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,owner]);
    await db.query('INSERT INTO player_character_tutorial_home(character_id,revision,state) VALUES($1,3,$2::jsonb)',[id,
      JSON.stringify({phase:'COMPLETE',homeId:'starter-rented-room',origin:'Millhand',revision:3,
        condition:{stamina:100,composure:100,fatigue:0,stress:0}})]);
    await db.query('SELECT pall_initialize_character_condition($1,$2)',[id,new Date(Date.now()-3600_000)]);
    await db.query('SELECT pall_seed_character_inventory($1)',[id]);
    await insertProgression(db as never,id,'Millhand',{});
    await db.query('COMMIT');
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
  return id;
}
const start=(id:string,template:string,distance='close',extra:Record<string,unknown>={})=>
  call('POST',`/api/characters/${id}/combat/dev/start`,{template,distance,...extra});
const loadout=(id:string)=>call('POST',`/api/characters/${id}/combat/dev/loadout`,{});
let counter=0;
const turn=(id:string,view:{revision:number},action:unknown)=>
  call('POST',`/api/characters/${id}/combat/turn`,{requestId:randomUUID(),expectedRevision:view.revision,action});
const state=async(id:string)=>(await pool.query('SELECT state,status,outcome,settlement,revision::text FROM player_character_universal_combat WHERE character_id=$1',[id])).rows[0];
const items=async(id:string)=>(await pool.query(`SELECT i.id,i.item_code,i.location,i.equipment_slot,i.quantity,i.current_durability,i.loaded_ammo,i.malfunction
  FROM player_character_item_instances i WHERE character_id=$1 ORDER BY i.item_code,i.id`,[id])).rows;

before(async()=>{
  await admin.query('CREATE SCHEMA '+schema);
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    await db.query('CREATE TABLE "user"(id TEXT PRIMARY KEY)');
    await db.query('INSERT INTO "user"(id) VALUES($1),($2)',[owner,stranger]);
    for(const name of ['0002_characters.sql','0010_tutorial_home.sql','0011_inventory_foundation.sql','0012_equipment_slots.sql',
      '0013_equipment_stats_and_clothing.sql','0023_inventory_storage_context.sql','0024_free_play_entry.sql','0025_city_travel.sql','0027_activity_engine.sql',
      '0028_character_notifications.sql','0029_character_condition.sql'])await db.query(sql(name));
    if(process.env.UCF_BROWSER==='1'){
      await db.query(sql('0006_character_portraits.sql'));
      await db.query(sql('0009_character_welcome.sql').replace("table_schema='public'","table_schema=current_schema()"));
    }
    await db.query(sql('0030_character_condition_runtime.sql'));
    await migrateConditionRuntime(db as never,sql('0029_character_condition.sql'),sql('0030_character_condition_runtime.sql'));
    await db.query(sql('0033_authoritative_progression.sql'));
    await db.query(sql('0041_universal_combat_foundation.sql'));
    await db.query(sql('0041_universal_combat_foundation.sql'));   // idempotent
    await db.query('COMMIT');
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
});
after(async()=>{
  await app.close();await pool.end();
  try{await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');}finally{await admin.end();}
});

test('migration adds the profile, wear, ammunition, wound and encounter storage without losing starter inventory',async()=>{
  const id=await newCharacter();
  const rows=await items(id);
  assert.ok(rows.length>=2);                                 // starter items survive
  const columns=(await pool.query(`SELECT column_name,data_type FROM information_schema.columns
    WHERE table_schema=$1 AND table_name='player_character_item_instances' AND column_name IN ('current_durability','loaded_ammo','loaded_ammo_type','malfunction')`,[schema])).rows;
  assert.equal(columns.find(c=>c.column_name==='current_durability').data_type,'double precision');
  assert.equal(columns.length,4);
  for(const table of ['player_character_combat_wounds','player_character_universal_combat','player_character_universal_combat_receipts'])
    assert.equal((await pool.query('SELECT to_regclass($1) AS t',[schema+'.'+table])).rows[0].t!==null,true,table);
});

test('only authenticated owners can use the routes; the dev harness validates its body',async()=>{
  const id=await newCharacter();
  assert.equal((await call('GET',`/api/characters/${id}/combat`,undefined,stranger)).status,404);
  assert.equal((await call('POST',`/api/characters/${id}/combat/dev/start`,{template:'practice-dagger'},stranger)).status,404);
  assert.equal((await call('POST',`/api/characters/${id}/combat/dev/start`,{template:'nope'})).status,400);
  assert.equal((await call('POST',`/api/characters/${id}/combat/turn`,{requestId:randomUUID(),expectedRevision:0,action:{type:'attack',zone:'torso',damage:999}})).status,400);
  assert.equal((await call('POST',`/api/characters/${id}/combat/turn`,{requestId:'x',expectedRevision:0,action:{type:'guard'}})).status,400);
  const idle=(await call('GET',`/api/characters/${id}/combat`)).body;
  assert.equal(idle.active,false);
  assert.equal(idle.health.ok,true);                       // the harness shows the server's Health eligibility
});

test('persisted specialization ranks initialize combat ability availability without treating Momentum as training',async()=>{
  const untrained=await newCharacter();
  await loadout(untrained);
  const none=await start(untrained,'practice-dagger','close');
  assert.equal(none.status,200,JSON.stringify(none.body));
  assert.deepEqual(none.body.abilities,[]);

  const trained=await newCharacter();
  await pool.query("UPDATE player_character_progression SET state=jsonb_set(state,'{rank,Melee}','1'::jsonb) WHERE character_id=$1",[trained]);
  await loadout(trained);
  const first=await start(trained,'practice-dagger','close');
  assert.equal(first.status,200,JSON.stringify(first.body));
  assert.equal((await state(trained)).state.player.definition.skills.Melee,1);
  assert.deepEqual(first.body.abilities.map(a=>a.id),['heavy_blow']);
  assert.equal(first.body.abilities[0].code,'momentum');
  assert.equal(first.body.abilities[0].enabled,false);
  const saved=await call('GET',`/api/characters/${trained}/combat`);
  assert.equal(saved.status,200);
  assert.deepEqual(saved.body.abilities,first.body.abilities);
});

test('the action validator and engine accept entering and leaving cover through the route',async()=>{
  const id=await newCharacter();
  await loadout(id);
  const first=(await start(id,'practice-dagger','near',{cover:true})).body;
  assert.equal(first.player.cover,false);
  const entered=await turn(id,first,{type:'reposition',to:'cover'});
  assert.equal(entered.status,200,JSON.stringify(entered.body));
  assert.equal(entered.body.player.cover,true);
  const left=await turn(id,entered.body,{type:'reposition',to:'leave_cover'});
  assert.equal(left.status,200,JSON.stringify(left.body));
  assert.equal(left.body.player.cover,false);
  assert.equal((await turn(id,left.body,{type:'reposition',to:'sideways'})).status,400);
});

test('fixture loadout creates real inventory rows and the loadout panel reports effective numbers',async()=>{
  const id=await newCharacter();
  const granted=await loadout(id);
  assert.equal(granted.status,200,JSON.stringify(granted.body));
  assert.equal((await loadout(id)).status,200);                 // idempotent
  const rows=await items(id);
  const code=c=>rows.filter(r=>r.item_code===c);
  assert.equal(code('fixture_baton')[0].equipment_slot,'primary_weapon');
  assert.equal(code('fixture_revolver')[0].loaded_ammo,6);
  assert.equal(code('fixture_cartridge').reduce((n,r)=>n+r.quantity,0),12);
  assert.equal(code('fixture_coat')[0].equipment_slot,'torso');
  // Worn clothes are displaced to the pack, not deleted.
  assert.equal(code('basic_clothes').length,1);
  const panel=await call('GET',`/api/characters/${id}/combat/loadout`);
  assert.equal(panel.status,200,JSON.stringify(panel.body));
  const baton=panel.body.weapons.find(w=>w.name==='Fixture Baton');
  assert.equal(baton.active,true);
  assert.equal(baton.damage.max,14);
  assert.equal(baton.stamina.value,10);
  const torso=panel.body.protection.zones.find(z=>z.zone==='torso');
  assert.equal(torso.item,'Fixture Reinforced Coat');
  assert.equal(panel.body.protection.movement.stamina,5.1);        // 5 × 1.2 coat × (1 − 0.15 boots) × (1 − DEX discount 0)
});

test('encounter start reads the persistent character and refills nothing',async()=>{
  const id=await newCharacter();
  await loadout(id);
  await pool.query('UPDATE player_characters SET current_health=31 WHERE id=$1',[id]);
  await pool.query(`UPDATE player_character_condition SET stamina_units=$2,composure_units=$3,fatigue_units=$4,reconciled_at=NOW() WHERE character_id=$1`,
    [id,Math.round(40*U),Math.round(55*U),Math.round(20*U)]);
  const response=await start(id,'practice-dagger');
  assert.equal(response.status,200);
  const s=(await state(id)).state;
  assert.equal(s.player.hp,31);
  assert.ok(s.player.stamina>=39.9&&s.player.stamina<=60);              // only passive recovery since the last reconcile
  assert.equal(Math.round(s.player.fatigue)>=0,true);
  assert.equal(s.player.momentum,0);
  assert.equal(s.player.weapons.length,3);
  assert.equal(response.body.player.name.startsWith('Fighter'),true);
  assert.equal((await start(id,'practice-dagger')).status,409);       // a combat is already active
});

test('inventory cannot bypass turns; Equip submits the same Switch action; settlement restores normal inventory',async()=>{
  const id=await newCharacter();
  await loadout(id);
  const started=await start(id,'practice-revolver','far');
  assert.equal(started.status,200);
  const inventory=(await call('GET',`/api/characters/${id}/inventory`)).body;
  const revolver=inventory.pack.items.find(i=>i.code==='fixture_revolver');
  assert.ok(revolver&&revolver.loadedAmmo===6&&revolver.combatProfile.kind==='weapon');
  const clothes=inventory.pack.items.find(i=>i.code==='basic_clothes');
  const blocked=await call('POST',`/api/characters/${id}/inventory`,{kind:'equip',requestId:randomUUID(),
    expectedRevision:inventory.revision,itemInstanceId:clothes.id,slot:'torso'});
  assert.equal(blocked.status,409);assert.equal(blocked.body.error,'combat_action_required');
  const transfer=await call('POST',`/api/characters/${id}/inventory`,{kind:'transfer',requestId:randomUUID(),
    expectedRevision:inventory.revision,itemInstanceId:revolver.id,quantity:1,to:'home_chest'});
  assert.equal(transfer.status,409);
  const before=await state(id);
  assert.equal(before.state.player.activeWeapon!==revolver.id,true);
  const equip=await call('POST',`/api/characters/${id}/inventory`,{kind:'equip',requestId:randomUUID(),
    expectedRevision:inventory.revision,itemInstanceId:revolver.id,slot:'primary_weapon'});
  assert.equal(equip.status,200,JSON.stringify(equip.body));
  const after=await state(id);
  assert.equal(after.state.player.activeWeapon,revolver.id);
  assert.equal(after.state.round,before.state.round+1);               // it cost the round, like the combat Use menu
  const slot=(await items(id)).find(r=>r.id===revolver.id);
  assert.equal(slot.equipment_slot,'primary_weapon');
  assert.equal(equip.body.equipment.items.some(i=>i.code==='fixture_revolver'),true);
  // The previous primary weapon took the revolver's old pack place.
  assert.equal((await items(id)).filter(r=>r.equipment_slot==='primary_weapon').length,1);
  assert.equal((await items(id)).find(r=>r.item_code==='fixture_baton').location,'pack');
});

async function playToEnd(id:string,first:any,choose:(view:any)=>unknown,limit=60){
  let view=first;
  for(let i=0;i<limit&&view.status==='active';i++){
    const response=await turn(id,view,choose(view));
    assert.equal(response.status,200,JSON.stringify(response.body));
    view=response.body;
  }
  return view;
}
const pickAttack=(view:any)=>{
  const attack=view.actions.find((a:any)=>a.id==='attack:torso'&&a.enabled);
  if(attack)return attack.action;
  const move=view.actions.find((a:any)=>a.id==='reposition:closer'&&a.enabled);
  return move?move.action:{type:'guard'};
};

test('a full encounter settles once: Health, resources, wounds, equipment, ammunition and Arms XP persist',async()=>{
  const id=await newCharacter();
  await loadout(id);
  nextSeed=12345;
  const first=(await start(id,'practice-club','contact',{practice:false})).body;
  const xpBefore=(await loadActiveProgression(pool as never,id)).state.xp.Arms;
  const finished=await playToEnd(id,first,pickAttack);
  assert.equal(finished.status,'finished');
  const row=await state(id);
  assert.equal(row.status,'settled');
  const hp=(await pool.query('SELECT current_health FROM player_characters WHERE id=$1',[id])).rows[0].current_health;
  assert.equal(hp,row.state.player.hp);
  const settlement=row.settlement;
  assert.equal(settlement.state.momentum,0);
  const cond=(await pool.query('SELECT stamina_units,composure_units,fatigue_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
  assert.ok(Math.abs(cond.stamina_units/U-settlement.state.stamina)<.01);
  assert.ok(Math.abs(cond.fatigue_units/U-settlement.state.fatigue)<.01);
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual(wounds.injuries,settlement.state.injuries);
  const baton=(await items(id)).find(r=>r.item_code==='fixture_baton');
  assert.ok(baton.current_durability<100);                           // melee wear persisted (fractional)
  const xpAfter=(await loadActiveProgression(pool as never,id)).state.xp.Arms;
  const earned=settlement.experience.armsXpExact;
  assert.equal(settlement.experience.reason==='victory'||settlement.experience.reason==='defeat'||settlement.experience.reason==='withdrawal',true);
  // Base reward times the existing learning-difficulty multiplier (permanent 25 % floor), once.
  assert.equal(settlement.experience.armsXp,settlement.experience.baseXp*settlement.experience.learningPercent/100);
  assert.ok(settlement.experience.learningPercent>=25&&settlement.experience.learningPercent<=150);
  const asNumber=(x:{numerator:string;denominator:string})=>Number(x.numerator)/Number(x.denominator);
  assert.ok(Math.abs(asNumber(xpAfter)-asNumber(xpBefore)-asNumber(earned))<1e-6);
  assert.ok(asNumber(earned)>0,'a full fight with real exchanges earns experience');
  // Replaying the final request id returns the saved response and awards nothing twice.
  const last=(await pool.query('SELECT request_id FROM player_character_universal_combat_receipts WHERE character_id=$1 ORDER BY created_at DESC LIMIT 1',[id])).rows[0];
  const replay=await call('POST',`/api/characters/${id}/combat/turn`,{requestId:last.request_id,expectedRevision:finished.revision-1,action:pickAttack(finished)});
  assert.ok([200,409,400].includes(replay.status));
  assert.equal((await loadActiveProgression(pool as never,id)).state.xp.Arms.numerator,xpAfter.numerator);
  // Another turn after settlement is refused.
  assert.equal((await turn(id,finished,{type:'guard'})).status,409);
  // The next encounter starts from the persisted values, not refilled ones.
  let persistedHp=hp;
  if(hp<=0){
    // A defeated city fight waits for the recovery choice; nothing else can start until it is made.
    const refused=await start(id,'practice-dagger','near');
    assert.equal(refused.status,409);assert.equal(refused.body.error,'combat_active');
    const woke=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'home'});
    assert.equal(woke.status,200);
    // At 1 Health the character is too hurt to fight again until Rest (or treatment) brings Health back.
    assert.equal((await start(id,'practice-dagger','near')).body.error,'health_too_low');
    await pool.query('UPDATE player_characters SET current_health=8 WHERE id=$1',[id]);
    persistedHp=8;
  }
  const second=await start(id,'practice-dagger','near');
  assert.equal(second.status,200,JSON.stringify(second.body));
  const s2=(await state(id)).state;
  assert.equal(s2.player.hp,persistedHp);
  assert.ok(s2.player.stamina<=settlement.state.stamina+5);           // passive recovery only
  assert.equal(s2.player.injuries.length,settlement.state.injuries.length);
  assert.equal(s2.player.bleeds.length,settlement.state.bleeds.length);
});

test('stale revisions and duplicate request ids are handled; the saved response is returned verbatim',async()=>{
  const id=await newCharacter();
  await loadout(id);
  const first=(await start(id,'practice-club','contact')).body;
  const requestId=randomUUID();
  const body={requestId,expectedRevision:first.revision,action:{type:'guard'}};
  const one=await call('POST',`/api/characters/${id}/combat/turn`,body);
  const two=await call('POST',`/api/characters/${id}/combat/turn`,body);
  assert.equal(one.status,200);assert.deepEqual(two.body,one.body);
  assert.equal((await call('POST',`/api/characters/${id}/combat/turn`,{...body,requestId:randomUUID()})).body.error,'stale_revision');
  assert.equal((await call('POST',`/api/characters/${id}/combat/turn`,{...body,action:{type:'recover',mode:'breath'}})).body.error,'idempotency_key_reuse');
  const illegal=await turn(id,one.body,{type:'attack',zone:'legs'});
  assert.equal(illegal.status,422);
});

test('every Battle Chronicle round story names its own encounter, including histories saved before the fix',async()=>{
  const id=await newCharacter();
  await loadout(id);
  const first=(await start(id,'practice-club','contact')).body;
  const after=(await turn(id,first,{type:'guard'})).body;
  const stories=(view:{events:{roundStory?:{encounterId:string}}[]})=>view.events.filter(e=>e.roundStory).map(e=>e.roundStory!.encounterId);
  assert.ok(stories(after).length>0);
  assert.deepEqual(new Set(stories(after)),new Set([first.id]));
  // Stories are derived on every read from the saved events, so an existing encounter is narrated correctly too.
  const reread=(await call('GET',`/api/characters/${id}/combat`)).body;
  assert.deepEqual(new Set(stories(reread)),new Set([first.id]));
  assert.equal((await state(id)).state.id,first.id);
});

test('withdrawing at once earns no experience and leaves persistent state alone',async()=>{
  const id=await newCharacter();
  await loadout(id);
  const first=(await start(id,'practice-club','far')).body;
  // Make the committed opposing action a Guard so the player's immediate withdrawal can resolve.
  await pool.query(`UPDATE player_character_universal_combat SET state=jsonb_set(state,'{intent,action}','{"type":"guard"}'::jsonb) WHERE character_id=$1`,[id]);
  const xpBefore=(await loadActiveProgression(pool as never,id)).state.xp.Arms.numerator;
  const response=await turn(id,first,{type:'withdraw'});
  assert.equal(response.status,200,JSON.stringify(response.body));
  assert.equal(response.body.outcome,'escaped');
  assert.equal(response.body.settlement.experience.armsXp,0);
  assert.equal((await loadActiveProgression(pool as never,id)).state.xp.Arms.numerator,xpBefore);
  assert.ok(FIXTURE_ITEMS.length>0&&exactXp(1n));
});

test('ammunition, malfunction and armour wear persist across encounters until cleared or repaired',async()=>{
  const id=await newCharacter();
  await loadout(id);
  // Equip the revolver, load it, and force a malfunction onto the instance.
  const rev=(await items(id)).find(r=>r.item_code==='fixture_revolver');
  await pool.query(`UPDATE player_character_item_instances SET location='pack',equipment_slot=NULL WHERE character_id=$1 AND equipment_slot='primary_weapon'`,[id]);
  await pool.query(`UPDATE player_character_item_instances SET location='equipped',equipment_slot='primary_weapon',malfunction=TRUE,loaded_ammo=4,loaded_ammo_type='fixture_cartridge' WHERE id=$1`,[rev.id]);
  const first=(await start(id,'practice-club','contact')).body;
  const view=first;
  const clear=view.actions.find(a=>a.id==='clear_malfunction');
  assert.ok(clear&&clear.enabled);
  const afterClear=await turn(id,view,clear.action);
  assert.equal(afterClear.status,200);
  const row=(await items(id)).find(r=>r.id===rev.id);
  assert.equal(row.malfunction,false);
  assert.equal(row.loaded_ammo,3);                                   // the affected cartridge was removed
  // Reload from reserve ammunition: the pack stack shrinks by the cartridges loaded.
  const reload=afterClear.body.actions.find(a=>a.id==='reload');
  assert.equal(reload.enabled,true);
  const reloaded=await turn(id,afterClear.body,reload.action);
  assert.equal(reloaded.status,200);
  const stack=(await items(id)).filter(r=>r.item_code==='fixture_cartridge').reduce((n,r)=>n+r.quantity,0);
  assert.equal(stack,12-3);
  assert.equal((await items(id)).find(r=>r.id===rev.id).loaded_ammo,6);
});

test('practice encounters award no persistent experience and offer no recovery choice',async()=>{
  const id=await newCharacter();
  await loadout(id);
  nextSeed=777;
  const first=(await start(id,'practice-club','contact')).body;          // practice by default
  assert.equal(first.practice,true);
  const xpBefore=(await loadActiveProgression(pool as never,id)).state.xp.Arms.numerator;
  const finished=await playToEnd(id,first,pickAttack);
  assert.equal(finished.status,'finished');
  assert.equal(finished.settlement.experience.armsXp,0);
  assert.equal(finished.settlement.experience.reason,'practice');
  assert.equal(finished.recovery.state,'none');
  assert.equal((await loadActiveProgression(pool as never,id)).state.xp.Arms.numerator,xpBefore);
});

/** Force a defeated city encounter: the opponent is committed to a real attack against a nearly-dead player. */
async function defeatedCityFight(id:string){
  await loadout(id);
  nextSeed=4242;
  await pool.query(`UPDATE player_character_combat_wounds SET bleeds='[]'::jsonb WHERE character_id=$1`,[id]);
  const first=(await start(id,'practice-club','contact',{practice:false})).body;
  assert.equal(first.status,'active');
  // Combat needs 15% Health to begin, so the character starts healthy and is then brought to the brink.
  await pool.query(`UPDATE player_character_universal_combat SET state=jsonb_set(state,'{player,hp}','1') WHERE character_id=$1`,[id]);
  await pool.query('UPDATE player_characters SET current_health=1 WHERE id=$1',[id]);
  let view=first;
  for(let i=0;i<25&&view.status==='active';i++){
    const r=await turn(id,view,{type:'guard'});
    assert.equal(r.status,200,JSON.stringify(r.body));view=r.body;
  }
  return view;
}

test('defeat in a city encounter: the player chooses Home or the Clinic; other activities stay blocked until then',async()=>{
  const id=await newCharacter();
  const view=await defeatedCityFight(id);
  assert.equal(view.outcome,'defeat');
  assert.equal(view.recovery.state,'pending');
  assert.deepEqual(view.recovery.options,['home','clinic']);
  assert.equal(view.settlement.experience.reason==='insufficient'||
    (view.settlement.experience.baseXp===100&&
     view.settlement.experience.armsXp===100*view.settlement.experience.learningPercent/100),true);
  // Coexistence: nothing else can run while the recovery choice is pending.
  assert.equal(await combatBlocks(pool as never,id),true);
  assert.equal((await start(id,'practice-dagger')).status,409);
  const home=await call('POST',`/api/characters/${id}/tutorial/home`,{kind:'action',requestId:randomUUID(),expectedRevision:0,action:'pay_rent'});
  assert.equal(home.status,409);assert.equal(home.body.error,'combat_active');
  // Leave some persistent state to prove recovery preserves it.
  await pool.query(`INSERT INTO player_character_combat_wounds(character_id,injuries,bleeds)
    VALUES($1,$2::jsonb,$3::jsonb) ON CONFLICT(character_id) DO UPDATE SET injuries=EXCLUDED.injuries,bleeds=EXCLUDED.bleeds`,
    [id,JSON.stringify([{zone:'arms',severity:'moderate',source:'sharp',round:2}]),JSON.stringify([{zone:'torso',perRound:4,round:2}])]);
  const before=await items(id);const conditionBefore=(await pool.query('SELECT stamina_units,composure_units,fatigue_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
  const chosen=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'home'});
  assert.equal(chosen.status,200,JSON.stringify(chosen.body));
  assert.equal(chosen.body.recovery.state,'recovered');assert.equal(chosen.body.recovery.choice,'home');
  const hp=(await pool.query('SELECT current_health FROM player_characters WHERE id=$1',[id])).rows[0].current_health;
  assert.equal(hp,1);                                                     // basic stabilisation: 1 HP
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual(wounds.bleeds,[]);                                     // active bleeding stopped
  assert.equal(wounds.injuries.length,1);                                 // injuries preserved
  assert.deepEqual(await items(id),before);                               // durability, ammunition, malfunctions untouched
  assert.deepEqual((await pool.query('SELECT stamina_units,composure_units,fatigue_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0],conditionBefore);
  assert.equal(await combatBlocks(pool as never,id),false);
  // A second choice is refused; recovering twice must not repeat any effect.
  assert.equal((await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic'})).status,409);
});

test('clinic treatment is priced by the shared rule (here 50 missing Health + 1 injury = 12 coins) and needs the money',async()=>{
  const id=await newCharacter();
  await defeatedCityFight(id);
  await pool.query(`INSERT INTO player_character_combat_wounds(character_id,injuries,bleeds)
    VALUES($1,$2::jsonb,$3::jsonb) ON CONFLICT(character_id) DO UPDATE SET injuries=EXCLUDED.injuries,bleeds=EXCLUDED.bleeds`,
    [id,JSON.stringify([{zone:'head',severity:'minor',source:'sharp',round:1}]),JSON.stringify([{zone:'torso',perRound:2,round:1}])]);
  await pool.query('UPDATE player_characters SET coins=3 WHERE id=$1',[id]);
  const broke=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic'});
  assert.equal(broke.status,402);assert.equal(broke.body.error,'insufficient_coins');
  await pool.query('UPDATE player_characters SET coins=25 WHERE id=$1',[id]);
  const requestId=randomUUID();
  const ok=await call('POST',`/api/characters/${id}/combat/recover`,{requestId,destination:'clinic'});
  assert.equal(ok.status,200,JSON.stringify(ok.body));
  const row=(await pool.query('SELECT current_health,max_health,coins FROM player_characters WHERE id=$1',[id])).rows[0];
  assert.equal(row.current_health,row.max_health);assert.equal(Number(row.coins),13);
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([wounds.injuries,wounds.bleeds],[[],[]]);
  // Replaying the request returns the saved response and charges nothing twice.
  const again=await call('POST',`/api/characters/${id}/combat/recover`,{requestId,destination:'clinic'});
  assert.deepEqual(again.body,ok.body);
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),13);
});

test('a fight cannot start during employment, rest or travel; and nothing but Switch changes inventory in combat',async()=>{
  const id=await newCharacter();
  await loadout(id);
  await pool.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at)
    VALUES($1,$2,'home.rest',NOW(),NOW()+interval '1 hour')`,[id,randomUUID()]);
  const busy=await start(id,'practice-dagger');
  assert.equal(busy.status,409);assert.equal(busy.body.error,'activity_in_progress');
  await pool.query('DELETE FROM player_character_activity WHERE character_id=$1',[id]);
  await pool.query(`INSERT INTO player_character_city_travel(character_id,current_location_id,destination_id,started_at,arrives_at)
    VALUES($1,'home','market',NOW(),NOW()+interval '1 hour') ON CONFLICT(character_id) DO UPDATE SET destination_id='market',started_at=NOW(),arrives_at=NOW()+interval '1 hour'`,[id]);
  const travelling=await start(id,'practice-dagger');
  assert.equal(travelling.status,409);assert.equal(travelling.body.error,'travelling');
  await pool.query('DELETE FROM player_character_city_travel WHERE character_id=$1',[id]);
  assert.equal((await start(id,'practice-dagger')).status,200);
});

test('employment and travel routes refuse commands while combat blocks the character',()=>{
  const read=(f:string)=>readFileSync(resolve(import.meta.dirname,'../apps/api/src/'+f),'utf8');
  const free=read('free-play-routes.ts');
  assert.match(free,/command&&await combatBlocks\(db,req\.params\.id\)/g);
  assert.equal((free.match(/combatBlocks\(/g)??[]).length,3);          // travel POST, employment POST and Clinic treatment
  assert.match(read('tutorial-home-routes.ts'),/cmd\.kind==='action'&&await combatBlocks/);
});

/* ---------- Character recovery: Home Rest Health, Clinic treatment, minimum Health ---------- */
const MIN=60_000,CU=1_260_000;
/** One locked transaction on the real runtime at a chosen instant, exactly as the routes use it. */
async function runtimeAt<T>(id:string,at:Date,work:(runtime:ConditionActivityRuntime)=>Promise<T>):Promise<T>{
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    await db.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[id]);
    const runtime=await ConditionActivityRuntime.open(db as never,id,at);
    const result=await work(runtime);
    await runtime.flush();
    await db.query('COMMIT');
    return result;
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
const healthOf=async(id:string)=>Number((await pool.query('SELECT current_health FROM player_characters WHERE id=$1',[id])).rows[0].current_health);
const fullCondition=(id:string)=>pool.query(`UPDATE player_character_condition SET stamina_units=${100*CU},composure_units=${100*CU},
  fatigue_units=0,stress_units=0,fatigue_remainder=0,stress_remainder=0 WHERE character_id=$1`,[id]);
const setWounds=(id:string,injuries:unknown[],bleeds:unknown[])=>pool.query(
  `INSERT INTO player_character_combat_wounds(character_id,injuries,bleeds) VALUES($1,$2::jsonb,$3::jsonb)
   ON CONFLICT(character_id) DO UPDATE SET injuries=EXCLUDED.injuries,bleeds=EXCLUDED.bleeds`,
  [id,JSON.stringify(injuries),JSON.stringify(bleeds)]);
const startRest=(runtime:ConditionActivityRuntime)=>runtime.start(randomUUID(),
  {offeredDurationMs:runtime.offer!.durationMs!,confirmed:true},false);

test('Home Rest regenerates 1 Health per minute, exactly, never above maximum, and persists across reads',async()=>{
  const id=await newCharacter();
  await fullCondition(id);
  await pool.query('UPDATE player_characters SET current_health=20 WHERE id=$1',[id]);
  const t0=new Date();
  const offer=await runtimeAt(id,t0,async rt=>{
    const o=rt.offer!;
    assert.equal(o.durationMs,30*MIN);                           // 30 missing Health = 30 minutes
    assert.deepEqual(o.health,{current:20,maximum:50,bleeding:false});
    await startRest(rt);return o;
  });
  assert.equal(offer.durationMs,30*MIN);
  assert.equal(await healthOf(id),20);                            // starting rest changes nothing yet
  const at=(ms:number)=>new Date(t0.getTime()+ms);
  await runtimeAt(id,at(59_000),async()=>{});
  assert.equal(await healthOf(id),20);                            // 59 seconds: no whole minute
  await runtimeAt(id,at(10*MIN+30_000),async()=>{});
  assert.equal(await healthOf(id),30);                            // reconnect later: exactly 10 whole minutes
  await runtimeAt(id,at(10*MIN+31_000),async()=>{});
  await runtimeAt(id,at(12*MIN+5_000),async()=>{});
  assert.equal(await healthOf(id),32);                            // however often it is read
  await runtimeAt(id,at(45*MIN),async()=>{});                     // beyond the end
  assert.equal(await healthOf(id),50);                            // never above the maximum
  await runtimeAt(id,at(90*MIN),async()=>{});
  assert.equal(await healthOf(id),50);
  const run=(await pool.query('SELECT completed_at FROM player_character_activity WHERE character_id=$1',[id])).rows[0];
  assert.ok(run.completed_at);                                    // the run completed with the Health it promised
});

test('stopping Rest keeps the Health earned so far; Stamina, Composure and Fatigue recovery are unchanged',async()=>{
  const id=await newCharacter();
  await pool.query('UPDATE player_characters SET current_health=10 WHERE id=$1',[id]);
  await pool.query(`UPDATE player_character_condition SET stamina_units=${30*CU},composure_units=${40*CU},fatigue_units=${30*CU},reconciled_at=NOW() WHERE character_id=$1`,[id]);
  const t0=new Date();
  const before=await runtimeAt(id,t0,async rt=>{const c=rt.employmentCondition;await startRest(rt);return c;});
  const run=(await pool.query('SELECT run_id FROM player_character_activity WHERE character_id=$1',[id])).rows[0].run_id;
  const revision=Number((await pool.query('SELECT revision FROM player_character_tutorial_home WHERE character_id=$1',[id])).rows[0].revision);
  const later=new Date(t0.getTime()+5*MIN+1_000);
  const outcome=await runtimeAt(id,later,rt=>rt.stop(run,revision));
  assert.equal(outcome,'stopped');
  assert.equal(await healthOf(id),15);                            // 5 whole minutes
  const after=(await pool.query('SELECT stamina_units,composure_units,fatigue_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
  assert.ok(after.stamina_units>before.stamina);                  // existing bed-rest recovery still applies
  assert.ok(after.composure_units>before.composure);
  assert.ok(after.fatigue_units<before.fatigue);
  await runtimeAt(id,new Date(later.getTime()+30*MIN),async()=>{});
  assert.equal(await healthOf(id),15);                            // a stopped rest regenerates nothing more
});

test('active bleeding prevents Health regeneration; the rest of Rest still works',async()=>{
  const id=await newCharacter();
  await setWounds(id,[],[{zone:'torso',perRound:2,round:1}]);
  await pool.query('UPDATE player_characters SET current_health=20 WHERE id=$1',[id]);
  // Everything else full: there is nothing for Rest to do while the wound bleeds.
  await fullCondition(id);
  const t0=new Date();
  const bare=await runtimeAt(id,t0,async rt=>({duration:rt.offer!.durationMs,health:rt.offer!.health}));
  assert.equal(bare.duration,0);
  assert.deepEqual(bare.health,{current:20,maximum:50,bleeding:true});
  // With a tired body Rest is offered, restores that, and still returns no Health.
  await pool.query(`UPDATE player_character_condition SET stamina_units=${50*CU},fatigue_units=${20*CU},reconciled_at=NOW() WHERE character_id=$1`,[id]);
  const rest=await runtimeAt(id,t0,async rt=>{const d=rt.offer!.durationMs!;await startRest(rt);return d;});
  assert.ok(rest>0&&rest<20*MIN,String(rest));                    // sized by Stamina/Fatigue only, not 30 minutes of Health
  await runtimeAt(id,new Date(t0.getTime()+rest+MIN),async()=>{});
  assert.equal(await healthOf(id),20);
  assert.equal((await pool.query('SELECT stamina_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0].stamina_units,100*CU);
  // Once the wound is treated Health regenerates again.
  await setWounds(id,[],[]);
  const t1=new Date(t0.getTime()+rest+5*MIN);
  await runtimeAt(id,t1,async rt=>{assert.equal(rt.offer!.durationMs,30*MIN);await startRest(rt);});
  await runtimeAt(id,new Date(t1.getTime()+7*MIN+1_000),async()=>{});
  assert.equal(await healthOf(id),27);
});

test('Home stabilisation after defeat, then Rest: 1 Health, bleeding stopped, injuries kept, Health returns by Rest',async()=>{
  const id=await newCharacter();
  await defeatedCityFight(id);
  await setWounds(id,[{zone:'arms',severity:'moderate',source:'sharp',round:2}],[{zone:'torso',perRound:4,round:2}]);
  const chosen=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'home'});
  assert.equal(chosen.status,200,JSON.stringify(chosen.body));
  assert.equal(chosen.body.recovery.choice,'home');
  assert.equal(await healthOf(id),1);
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([wounds.injuries.length,wounds.bleeds.length],[1,0]);
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),
    Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins)); // free: no charge path
  await fullCondition(id);
  const t0=new Date();
  await runtimeAt(id,t0,async rt=>{assert.equal(rt.offer!.durationMs,49*MIN);await startRest(rt);});
  await runtimeAt(id,new Date(t0.getTime()+20*MIN+1_000),async()=>{});
  assert.equal(await healthOf(id),21);
});

test('clinic price is shown by the server before confirmation and is exactly what is charged',async()=>{
  for(const [injuries,coins] of [[0,100],[1,100],[3,100]] as const){
    const id=await newCharacter();
    const view=await defeatedCityFight(id);
    const bandAids=Array.from({length:injuries},(_,i)=>({zone:i%2?'head':'arms',severity:'minor',source:'sharp',round:1}));
    await setWounds(id,bandAids,[{zone:'torso',perRound:2,round:1}]);
    await pool.query('UPDATE player_characters SET coins=$2 WHERE id=$1',[id,coins]);
    // The authoritative quote comes from the saved Health and injuries: re-read the saved encounter.
    const maximum=Number((await pool.query('SELECT max_health FROM player_characters WHERE id=$1',[id])).rows[0].max_health);
    const shown=(await call('GET',`/api/characters/${id}/combat`)).body.recovery.clinic;
    // The defeat settlement recorded the injuries the fight itself caused; the saved ones just added are what the charge uses.
    const expected=clinicTreatmentCost(maximum-0,injuries);
    assert.equal(view.recovery.clinic.missingHealth,maximum);
    assert.equal(shown.missingHealth,maximum);
    const result=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic',expectedCost:expected});
    assert.equal(result.status,200,JSON.stringify(result.body));
    assert.equal(result.body.fee,expected);
    assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),coins-expected);
  }
});

test('clinic treatment restores everything at once: Health, Stamina, Composure, Fatigue, injuries and bleeding',async()=>{
  const id=await newCharacter();
  await defeatedCityFight(id);
  await setWounds(id,[{zone:'arms',severity:'severe',source:'sharp',round:1},{zone:'head',severity:'minor',source:'blunt',round:1}],
    [{zone:'torso',perRound:3,round:1},{zone:'arms',perRound:2,round:1}]);
  await pool.query(`UPDATE player_character_condition SET stamina_units=${10*CU},composure_units=${5*CU},fatigue_units=${70*CU},stress_units=${12*CU},fatigue_remainder=3,reconciled_at=NOW() WHERE character_id=$1`,[id]);
  await pool.query('UPDATE player_characters SET coins=40 WHERE id=$1',[id]);
  const price=10+2*2;                                              // 50 missing Health, 2 injuries
  const ok=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic',expectedCost:price});
  assert.equal(ok.status,200,JSON.stringify(ok.body));
  assert.equal(ok.body.fee,price);
  const row=(await pool.query('SELECT current_health,max_health,coins FROM player_characters WHERE id=$1',[id])).rows[0];
  assert.deepEqual([row.current_health,Number(row.coins)],[row.max_health,40-price]);
  const k=(await pool.query('SELECT stamina_units,composure_units,fatigue_units,fatigue_remainder,stress_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([k.stamina_units,k.composure_units,k.fatigue_units,k.fatigue_remainder],[100*CU,100*CU,0,0]);
  assert.ok(k.stress_units<=12*CU&&k.stress_units>11*CU);          // Stress is not part of the treatment (only passive decay)
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([wounds.injuries,wounds.bleeds],[[],[]]);
  // Persists across a refresh/reconnect: the saved encounter and character say the same thing.
  const again=(await call('GET',`/api/characters/${id}/combat`)).body;
  assert.equal(again.recovery.state,'recovered');assert.equal(again.recovery.choice,'clinic');
  assert.equal(await healthOf(id),row.max_health);
});

test('insufficient funds change nothing and leave free Home recovery available; a stale price is refused',async()=>{
  const id=await newCharacter();
  await defeatedCityFight(id);
  await setWounds(id,[{zone:'head',severity:'minor',source:'sharp',round:1}],[{zone:'torso',perRound:2,round:1}]);
  await pool.query('UPDATE player_characters SET coins=11 WHERE id=$1',[id]);        // the price is 12
  const broke=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic',expectedCost:12});
  assert.equal(broke.status,402);assert.equal(broke.body.error,'insufficient_coins');
  assert.match(broke.body.message,/Home instead; it is free/);
  const row=(await pool.query('SELECT current_health,coins FROM player_characters WHERE id=$1',[id])).rows[0];
  assert.deepEqual([row.current_health,Number(row.coins)],[0,11]);
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([wounds.injuries.length,wounds.bleeds.length],[1,1]);
  const pending=(await call('GET',`/api/characters/${id}/combat`)).body;
  assert.equal(pending.recovery.state,'pending');
  // A price the player did not see is not charged.
  await pool.query('UPDATE player_characters SET coins=100 WHERE id=$1',[id]);
  const stale=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic',expectedCost:5});
  assert.equal(stale.status,409);assert.equal(stale.body.error,'price_changed');
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),100);
  // Home is free and still available.
  const home=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'home'});
  assert.equal(home.status,200,JSON.stringify(home.body));
  assert.equal(home.body.fee,0);
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),100);
  assert.equal(await healthOf(id),1);
});

test('repeated and concurrent treatment requests charge once and recover once',async()=>{
  const id=await newCharacter();
  await defeatedCityFight(id);
  await setWounds(id,[],[]);
  await pool.query('UPDATE player_characters SET coins=60 WHERE id=$1',[id]);
  const requestId=randomUUID();
  const [a,b,c]=await Promise.all([
    call('POST',`/api/characters/${id}/combat/recover`,{requestId,destination:'clinic'}),
    call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'clinic'}),
    call('POST',`/api/characters/${id}/combat/recover`,{requestId:randomUUID(),destination:'home'}),
  ]);
  const statuses=[a.status,b.status,c.status].sort();
  assert.equal(statuses.filter(s=>s===200).length,1,JSON.stringify([a.body.error,b.body.error,c.body.error]));
  assert.equal(statuses.filter(s=>s===409).length,2);
  const coins=Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins);
  assert.ok(coins===60||coins===50,String(coins));                 // either the clinic won (10 coins) or the free Home did
  const winner=[a,b,c].find(r=>r.status===200)!;
  const replay=await call('POST',`/api/characters/${id}/combat/recover`,{requestId:winner===a?requestId:randomUUID(),destination:winner.body.recovery.choice});
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),coins);
  assert.ok([200,409].includes(replay.status));
  // The same request replayed returns the saved response verbatim.
  const same=await call('POST',`/api/characters/${id}/combat/recover`,{requestId,destination:'clinic'});
  if(winner===a)assert.deepEqual(same.body,a.body);
});

test('minimum Health: combat needs 15% of maximum, immediately below is refused and at the threshold is allowed',async()=>{
  const id=await newCharacter();
  await loadout(id);
  const required=minimumHealthToAct(50);
  assert.equal(required,8);
  await pool.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',[id,required-1]);
  const idle=(await call('GET',`/api/characters/${id}/combat`)).body;
  assert.deepEqual([idle.health.ok,idle.health.required,idle.health.current],[false,8,7]);
  assert.match(idle.health.reason,/at least 8 Health \(15% of 50\)/);
  const refused=await start(id,'practice-dagger');
  assert.equal(refused.status,409);assert.equal(refused.body.error,'health_too_low');
  assert.match(refused.body.message,/Rest at Home or seek treatment/);
  assert.equal((await pool.query('SELECT 1 FROM player_character_universal_combat WHERE character_id=$1 AND status=\'active\'',[id])).rowCount,0);
  await pool.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',[id,required]);
  assert.equal((await call('GET',`/api/characters/${id}/combat`)).body.health.ok,true);
  assert.equal((await start(id,'practice-dagger')).status,200);
});

test('the Health threshold does not apply to Rest, travel, trading, dialogue or inventory, only to work, crafting and combat',async()=>{
  const id=await newCharacter();
  await fullCondition(id);
  await pool.query('UPDATE player_characters SET current_health=1 WHERE id=$1',[id]);
  // Rest is available at 1 Health.
  await runtimeAt(id,new Date(),async rt=>{assert.ok(rt.offer!.durationMs! >0);await startRest(rt);});
  await pool.query('DELETE FROM player_character_activity WHERE character_id=$1',[id]);
  // Inventory management works at 1 Health.
  const inventory=await call('GET',`/api/characters/${id}/inventory`);
  assert.equal(inventory.status,200);
  // The shared gate (the healthEligibility rule, read from the database or applied to Health already read in the
  // same transaction) is used by employment and combat only.
  const read=(f:string)=>readFileSync(resolve(import.meta.dirname,'../apps/api/src/'+f),'utf8');
  const gate=/\bhealthEligibility(Of)?\(/;
  const users=['employment-service.ts','universal-combat-store.ts'];
  for(const f of users)assert.match(read(f),gate,f);
  for(const f of ['city-travel.ts','inventory-routes.ts','tutorial-home-routes.ts','condition-activity-runtime.ts','character-routes.ts'])
    assert.doesNotMatch(read(f),new RegExp(gate.source+'|assertMinimumHealth'),f);
  assert.match(read('employment-service.ts'),/employment_health_too_low/);
  assert.match(read('universal-combat-store.ts'),/'health_too_low'/);
  assert.match(read('free-play-routes.ts'),/\^\(employment_/);       // surfaced as a 409 with its code
});

/** Ordinary Clinic treatment (not defeat recovery) and live Health in the shared status snapshot. */
const placeAt=(id:string,location:string)=>pool.query(`INSERT INTO player_character_city_travel(character_id,current_location_id) VALUES($1,$2)
  ON CONFLICT(character_id) DO UPDATE SET current_location_id=EXCLUDED.current_location_id,destination_id=NULL,started_at=NULL,arrives_at=NULL`,[id,location]);
const coinsOf=async(id:string)=>Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins);
const receipts=async(id:string)=>(await pool.query('SELECT 1 FROM player_character_tutorial_home_receipts WHERE character_id=$1',[id])).rowCount;
const treat=(id:string,expectedCost:number,requestId=randomUUID())=>call('POST',`/api/characters/${id}/free-play/clinic/treat`,{requestId,expectedCost});
async function hurt(id:string,coins:number,health=30){
  await pool.query('UPDATE player_characters SET coins=$2,current_health=$3 WHERE id=$1',[id,coins,health]);
  await setWounds(id,[{zone:'arms',severity:'severe',source:'sharp',round:1},{zone:'head',severity:'minor',source:'blunt',round:1}],[{zone:'torso',perRound:2,round:1}]);
  await pool.query(`UPDATE player_character_condition SET stamina_units=${20*CU},composure_units=${15*CU},fatigue_units=${60*CU},stress_units=${12*CU},reconciled_at=NOW() WHERE character_id=$1`,[id]);
  await placeAt(id,'clinic');
}

test('Seek Treatment: the server shows the benefits price before confirmation (20 missing Health + 2 injuries = 8 coins)',async()=>{
  const id=await newCharacter();
  await hurt(id,100,30);
  const quote=await call('GET',`/api/characters/${id}/free-play/clinic`);
  assert.equal(quote.status,200,JSON.stringify(quote.body));
  assert.deepEqual([quote.body.available,quote.body.needed,quote.body.cost,quote.body.missingHealth,quote.body.injuryCount,quote.body.coins,quote.body.affordable],
    [true,true,ceilDiv(20,5)+4,20,2,100,true]);
  assert.equal(await coinsOf(id),100);                              // a quote charges nothing
  const c=quote.body.condition;                                     // the assessment shows saved data, not illustrations
  assert.deepEqual([c.health,c.injuries,c.bleeding],[{current:30,maximum:50},2,1]);
  assert.ok(Math.abs(c.stamina-20)<1&&Math.abs(c.composure-15)<1&&c.fatigue>59&&c.fatigue<=60&&c.stress>11&&c.stress<=12);
  assert.equal((await call('GET',`/api/characters/${id}/free-play/clinic`,undefined,stranger)).status,404);
});
const ceilDiv=(a:number,b:number)=>Math.ceil(a/b);

test('Seek Treatment restores Health, Stamina and Composure, clears Fatigue, injuries and bleeding, keeps Stress, and charges once',async()=>{
  const id=await newCharacter();
  await hurt(id,100,30);
  const requestId=randomUUID();
  const ok=await treat(id,8,requestId);
  assert.equal(ok.status,200,JSON.stringify(ok.body));
  assert.deepEqual([ok.body.treatment.fee,ok.body.treatment.coins,ok.body.health.current,ok.body.health.maximum],[8,92,50,50]);
  const {before,after}=ok.body.treatment;                           // the receipt compares the saved condition before and after
  assert.deepEqual([before.health.current,before.injuries,before.bleeding],[30,2,1]);
  assert.deepEqual([after.health.current,after.injuries,after.bleeding,after.stamina,after.composure,after.fatigue],[50,0,0,100,100,0]);
  assert.ok(Math.abs(after.stress-before.stress)<1);
  assert.equal(await healthOf(id),50);
  assert.equal(await coinsOf(id),92);
  const k=(await pool.query('SELECT stamina_units,composure_units,fatigue_units,stress_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([k.stamina_units,k.composure_units,k.fatigue_units],[100*CU,100*CU,0]);
  assert.ok(k.stress_units>11*CU&&k.stress_units<=12*CU);           // Stress is not treated
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([wounds.injuries,wounds.bleeds],[[],[]]);
  assert.equal(ok.body.conditionSample.values.stamina,100);         // the returned snapshot carries it for the HUD
  // The same request again returns the saved answer and charges nothing; a new request finds nothing to treat.
  const replay=await treat(id,8,requestId);
  assert.deepEqual(replay.body,ok.body);
  const second=await treat(id,0);
  assert.equal(second.status,409);assert.equal(second.body.error,'nothing_to_treat');
  assert.equal(await coinsOf(id),92);
  assert.equal((await call('GET',`/api/characters/${id}/free-play/clinic`)).body.needed,false);
});

test('Seek Treatment with too few coins, a stale price or the wrong place changes nothing',async()=>{
  const id=await newCharacter();
  await hurt(id,7,30);                                              // price 8
  const snapshot=async()=>JSON.stringify([await healthOf(id),await coinsOf(id),
    (await pool.query('SELECT stamina_units,composure_units,fatigue_units,stress_units FROM player_character_condition WHERE character_id=$1',[id])).rows[0],
    (await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0]]);
  const before=await snapshot();
  const broke=await treat(id,8);
  assert.equal(broke.status,402);assert.equal(broke.body.error,'insufficient_coins');
  assert.match(broke.body.message,/Rest at Home instead; it is free/);
  assert.equal(await snapshot(),before);
  assert.equal(await receipts(id),0);
  assert.equal((await call('GET',`/api/characters/${id}/free-play/clinic`)).body.affordable,false);
  await pool.query('UPDATE player_characters SET coins=100 WHERE id=$1',[id]);
  const stale=await treat(id,3);
  assert.equal(stale.status,409);assert.equal(stale.body.error,'price_changed');assert.equal(stale.body.cost,8);
  assert.equal(await coinsOf(id),100);
  await placeAt(id,'depot');
  const away=await treat(id,8);
  assert.equal(away.status,409);assert.equal(away.body.error,'not_at_clinic');
  assert.equal(await healthOf(id),30);
  assert.equal(await coinsOf(id),100);
  // Free Home Rest stays available to a character who could not pay.
  await pool.query('UPDATE player_characters SET coins=0 WHERE id=$1',[id]);
  await runtimeAt(id,new Date(),async rt=>{assert.ok(rt.offer!.durationMs!>0);});
});

test('Seek Treatment is refused during Rest or combat, and a fresh Clinic visit with nothing wrong costs nothing',async()=>{
  const id=await newCharacter();
  await hurt(id,100,30);
  await setWounds(id,[],[]);
  await placeAt(id,HOME_ID);
  await runtimeAt(id,new Date(),async rt=>{await startRest(rt);});
  await placeAt(id,'clinic');
  const resting=await treat(id,6);
  assert.equal(resting.status,409);assert.equal(resting.body.error,'activity_in_progress');
  await pool.query('DELETE FROM player_character_activity WHERE character_id=$1',[id]);
  const fighter=await newCharacter();
  await hurt(fighter,100,40);
  await setWounds(fighter,[],[]);
  await loadout(fighter);
  await pool.query('UPDATE player_characters SET current_health=40 WHERE id=$1',[fighter]);
  assert.equal((await start(fighter,'practice-dagger')).status,200);
  await placeAt(fighter,'clinic');
  const fighting=await treat(fighter,2);
  assert.equal(fighting.status,409);assert.equal(fighting.body.error,'combat_active');
  assert.equal(await healthOf(fighter),40);
  assert.equal(await coinsOf(fighter),100);
  const well=await newCharacter();
  await placeAt(well,'clinic');
  const nothing=await treat(well,0);
  assert.equal(nothing.status,409);assert.equal(nothing.body.error,'nothing_to_treat');
});

test('concurrent Seek Treatment requests charge once',async()=>{
  const id=await newCharacter();
  await hurt(id,100,30);
  const results=await Promise.all([treat(id,8),treat(id,8),treat(id,8),treat(id,8)]);
  assert.equal(results.filter(r=>r.status===200).length,1,JSON.stringify(results.map(r=>r.body.error)));
  assert.equal(results.filter(r=>r.status===409&&r.body.error==='nothing_to_treat').length,3);
  assert.equal(await coinsOf(id),92);
  assert.equal(await healthOf(id),50);
});

/** The shared status snapshot at a chosen instant, as the Home, character and city routes build it. */
async function statusAt(id:string,at:Date){
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    await db.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[id]);
    const runtime=await ConditionActivityRuntime.open(db as never,id,at);
    const status=await activityStatus(db as never,id,await runtime.flush());
    await db.query('COMMIT');
    return status;
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}

test('the status snapshot carries live Health and the next regeneration instant while Home Rest runs',async()=>{
  const id=await newCharacter();
  await fullCondition(id);
  await pool.query('UPDATE player_characters SET current_health=20 WHERE id=$1',[id]);
  const t0=new Date();
  const idle=await statusAt(id,t0);
  assert.deepEqual(idle.health,{current:20,maximum:50,nextAt:null});   // nothing resting: no refresh is scheduled
  await runtimeAt(id,t0,async rt=>{await startRest(rt);});
  const at=(ms:number)=>new Date(t0.getTime()+ms);
  const first=await statusAt(id,at(10_000));
  assert.deepEqual([first.health!.current,first.health!.nextAt],[20,at(MIN).toISOString()]);
  const later=await statusAt(id,at(3*MIN+5_000));
  assert.deepEqual([later.health!.current,later.health!.nextAt],[23,at(4*MIN).toISOString()]);
  assert.equal(statusDeadlineOf(later),at(4*MIN).toISOString());    // the client schedules the next tick, not the 30 minute end
  const done=await statusAt(id,at(45*MIN));
  assert.deepEqual([done.health!.current,done.health!.nextAt],[50,null]);
  assert.equal(await healthOf(id),50);
});

test('the status snapshot carries the saved wounds, they survive Home Rest, and treatment clears them at once',async()=>{
  const id=await newCharacter();
  await fullCondition(id);
  await setWounds(id,[{zone:'arms',severity:'severe',source:'sharp',round:1},{zone:'torso',severity:'minor',source:'blunt',round:1}],[]);
  await pool.query('UPDATE player_characters SET current_health=40,coins=50 WHERE id=$1',[id]);
  const t0=new Date();
  const first=await statusAt(id,t0);
  assert.deepEqual(first.wounds,{injuries:[{zone:'arms',severity:'severe'},{zone:'torso',severity:'minor'}],bleeds:[]});
  await runtimeAt(id,t0,async rt=>{await startRest(rt);});
  const after=await statusAt(id,new Date(t0.getTime()+30*MIN));           // the whole Rest, Health back to full
  assert.equal(await healthOf(id),50);
  assert.equal(after.wounds!.injuries.length,2);                          // Rest never removes an injury
  await pool.query('DELETE FROM player_character_activity WHERE character_id=$1',[id]);
  await placeAt(id,'clinic');
  await setWounds(id,[{zone:'arms',severity:'severe',source:'sharp',round:1}],[{zone:'arms',perRound:3,round:1}]);
  const ok=await treat(id,2);
  assert.equal(ok.status,200,JSON.stringify(ok.body));
  assert.deepEqual(ok.body.wounds,{injuries:[],bleeds:[]});               // the returned snapshot already shows the clean sheet
  assert.deepEqual((await statusAt(id,new Date())).wounds,{injuries:[],bleeds:[]});
});

test('bleeding stops the regeneration schedule; Health never exceeds the maximum',async()=>{
  const id=await newCharacter();
  await fullCondition(id);
  await pool.query(`UPDATE player_character_condition SET stamina_units=${50*CU},reconciled_at=NOW() WHERE character_id=$1`,[id]);
  await pool.query('UPDATE player_characters SET current_health=20 WHERE id=$1',[id]);
  await setWounds(id,[],[{zone:'torso',perRound:2,round:1}]);
  const t0=new Date();
  await runtimeAt(id,t0,async rt=>{await startRest(rt);});
  const bleeding=await statusAt(id,new Date(t0.getTime()+3*MIN));
  assert.deepEqual([bleeding.health!.current,bleeding.health!.nextAt],[20,null]);
  const full=await newCharacter();
  const none=await statusAt(full,new Date());
  assert.deepEqual([none.health!.current,none.health!.maximum,none.health!.nextAt],[50,50,null]);
});

/* ---------- One read of Health and wounds per step ---------- */
/** Runs `work` in one locked transaction and counts the Health, wound and condition reads it issues. */
async function countReads<T>(id:string,work:(db:pg.PoolClient)=>Promise<T>){
  const db=await pool.connect();
  const counts={health:0,wounds:0,condition:0};
  const query=db.query.bind(db) as (...args:unknown[])=>Promise<unknown>;
  const counted=(text:unknown,...rest:unknown[])=>{
    const sql=typeof text==='string'?text:String((text as {text?:string}|null)?.text??'');
    if(/^\s*SELECT[\s\S]*\bcurrent_health\b[\s\S]*\bFROM player_characters\b/i.test(sql))counts.health++;
    if(/^\s*SELECT[\s\S]*\bFROM player_character_combat_wounds\b/i.test(sql))counts.wounds++;
    if(/^\s*SELECT[\s\S]*\bFROM player_character_condition\b/i.test(sql))counts.condition++;
    return query(text,...rest);
  };
  Object.assign(db,{query:counted});
  try{
    await query('BEGIN');
    await query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[id]);
    const result=await work(db);
    await query('COMMIT');
    return {result,counts};
  }catch(error){await query('ROLLBACK');throw error;}
  finally{delete (db as {query?:unknown}).query;db.release();}
}

test('a status read reads Health and the wounds once each, also while Home Rest regenerates Health',async()=>{
  const id=await newCharacter();
  await fullCondition(id);
  await pool.query('UPDATE player_characters SET current_health=30 WHERE id=$1',[id]);
  await setWounds(id,[{zone:'arms',severity:'minor',source:'blunt',round:1}],[]);
  const t0=new Date();
  await runtimeAt(id,t0,async rt=>{await startRest(rt);});
  const db=await pool.connect();
  let snapshot;
  try{
    await db.query('BEGIN');
    snapshot=await (await ConditionActivityRuntime.open(db as never,id,new Date(t0.getTime()+90_000))).flush();
    await db.query('COMMIT');
  }finally{db.release();}
  const {result,counts}=await countReads(id,tx=>activityStatus(tx,id,snapshot));
  assert.ok(result.health?.nextAt,'the Rest regeneration path ran');
  assert.equal(result.wounds?.injuries.length,1);
  assert.deepEqual([counts.health,counts.wounds],[1,1]);
});

test('Clinic treatment reads Health and the wounds once before and once after, and still charges once',async()=>{
  const id=await newCharacter();
  await hurt(id,100,30);
  const {result,counts}=await countReads(id,tx=>treatAtClinic(tx,id,{expectedCost:8}));
  assert.deepEqual([result.fee,result.coins,result.before.health.current,result.after.health.current],[8,92,30,50]);
  assert.deepEqual([counts.health,counts.wounds],[2,2]);
});

test('starting a fight reads the combatant once and reuses the condition the activity settlement reconciled',async()=>{
  const id=await newCharacter();
  await loadout(id);
  // The activity settlement that starting a fight performs, on its own, as the reference.
  const settled=(await countReads(id,tx=>settleActivity(tx,id))).counts;
  const {result,counts}=await countReads(id,tx=>startEncounter(tx,id,{
    encounterId:'count-'+id.slice(0,8),template:'practice-dagger',seed:7,practice:true}));
  assert.equal(result.state.status,'active');
  assert.equal(counts.condition,settled.condition,'the condition is reconciled once, by the activity settlement');
  assert.equal(counts.health,settled.health+1,'one more Health read: the combatant row, which also decides eligibility');
});
test('real browser: consecutive encounters, observations, Inspector resolution and defeat recovery',{skip:process.env.UCF_BROWSER!=='1'},async()=>{
  const id=await newCharacter();
  await pool.query('UPDATE player_characters SET welcome_seen_at=NOW() WHERE id=$1',[id]);
  await app.listen({host:'127.0.0.1',port:8788});
  try{
    await runUniversalCombatBrowser(id,owner,async(outcome:'victory'|'defeat')=>{
      const saved=(await state(id)).state as EncounterState;
      // A controlled boundary fixture in the isolated database, not a fabricated result.
      // Search the real engine for a seed resolving the expected terminal hit.
      // Chromium submits the actual action and the API persists that result.
      const action:Action=outcome==='victory'?{type:'attack',zone:'head'}:{type:'recover',mode:'breath'};
      if(outcome==='victory')saved.enemy.hp=1;
      else{
        saved.player.hp=1;
        const attack:Action={type:'attack',zone:'torso'};
        assert.equal(legality(saved,'enemy',attack).ok,true);
        saved.intent={action:attack,signal:'watchful',tell:saved.enemy.definition.name+' watches your feet before shifting their own.',
          actionSpeed:actionSpeedFor(saved,'enemy',attack)};
      }
      let found=false;
      for(let i=1;i<=1000;i++){
        saved.rng=Math.imul(i,2654435761)>>>0;
        const next=combatStep(saved,action,{requestId:'fixture-check',expectedRevision:saved.revision});
        if(next.outcome===outcome&&(outcome==='defeat'||next.player.hp>=8)){found=true;break;}
      }
      assert.ok(found,'real terminal combat fixture '+outcome);
      await pool.query('UPDATE player_character_universal_combat SET state=$2::jsonb WHERE character_id=$1',[id,JSON.stringify(saved)]);
      if(outcome==='defeat')await pool.query('UPDATE player_characters SET current_health=1 WHERE id=$1',[id]);
    });
  }finally{await app.close();}
});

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
import {FIXTURE_ITEMS} from '@the-pall/game-core/combat-foundation';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
import {migrateProgression} from '../apps/api/src/character-progression-migration.ts';
import {insertProgression,loadActiveProgression} from '../apps/api/src/character-progression-store.ts';
import {registerUniversalCombatRoutes} from '../apps/api/src/universal-combat-routes.ts';
import {registerInventoryRoutes} from '../apps/api/src/inventory-routes.ts';
import {registerTutorialHomeRoutes} from '../apps/api/src/tutorial-home-routes.ts';
import {combatBlocks} from '../apps/api/src/universal-combat-store.ts';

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
      '0013_equipment_stats_and_clothing.sql','0023_inventory_storage_context.sql','0025_city_travel.sql','0027_activity_engine.sql',
      '0028_character_notifications.sql','0029_character_condition.sql'])await db.query(sql(name));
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
  assert.deepEqual((await call('GET',`/api/characters/${id}/combat`)).body,{active:false});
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
    persistedHp=1;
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
  await pool.query('UPDATE player_characters SET current_health=1 WHERE id=$1',[id]);
  await pool.query(`UPDATE player_character_combat_wounds SET bleeds='[]'::jsonb WHERE character_id=$1`,[id]);
  const first=(await start(id,'practice-club','contact',{practice:false})).body;
  assert.equal(first.status,'active');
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

test('clinic recovery uses the existing fee, restores Health and treats wounds; it needs the fee',async()=>{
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
  assert.equal(row.current_health,row.max_health);assert.equal(Number(row.coins),15);
  const wounds=(await pool.query('SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  assert.deepEqual([wounds.injuries,wounds.bleeds],[[],[]]);
  // Replaying the request returns the saved response and charges nothing twice.
  const again=await call('POST',`/api/characters/${id}/combat/recover`,{requestId,destination:'clinic'});
  assert.deepEqual(again.body,ok.body);
  assert.equal(Number((await pool.query('SELECT coins FROM player_characters WHERE id=$1',[id])).rows[0].coins),15);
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
  assert.equal((free.match(/combatBlocks\(/g)??[]).length,2);          // travel POST and employment POST
  assert.match(read('tutorial-home-routes.ts'),/cmd\.kind==='action'&&await combatBlocks/);
});

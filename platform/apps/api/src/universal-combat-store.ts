/**
 * Universal Combat Foundation — PostgreSQL adapter.
 * Reads the persistent character (attributes, Health, condition, skills, inventory,
 * wounds), runs the pure engine, and writes every consequence back exactly once.
 *
 * Callers own the transaction and the player_characters row lock (the same
 * character-first lock hierarchy used by inventory and the onboarding combat).
 */
import type pg from 'pg';
import {CONDITION_UNITS_PER_POINT,accumulateXp,clinicTreatmentCost,rawMajorLevel} from '@the-pall/game-core';
import {
  HUMAN_ANATOMY_FOUNDATION,FIXTURE_ITEMS,FoundationCombatError,NPC_TEMPLATES,
  combatView,instantiateNpc,newEncounter,settlementOf,step,
} from '@the-pall/game-core/combat-foundation';
import type {
  Action,ActorSetup,ArmourState,CombatEvent,EncounterState,ItemCombatProfile,Injury,
  SettlementResult,WeaponState,AmmunitionStock,
} from '@the-pall/game-core/combat-foundation';
import {ConditionSession} from './character-condition-service.js';
import {narrateFoundationHistory} from './universal-combat-narration.js';
import type {FoundationEvent} from './universal-combat-narration.js';
import {settleActivity} from './activity-engine.js';
import {activityRunning} from '@the-pall/game-core';
import {clinicQuote,healthEligibilityOf} from './character-health.js';
import {HOME_ID} from './shared-home-state.js';
import {loadActiveProgression,progressionActive,writeProgression} from './character-progression-store.js';

type Db=pg.PoolClient;
type ItemRow={
  id:string;item_code:string;location:string;equipment_slot:string|null;quantity:number;
  current_durability:number|null;max_durability:number|null;loaded_ammo:number|null;
  loaded_ammo_type:string|null;malfunction:boolean;name:string;combat_profile:ItemCombatProfile;
};
export type CombatRecord={
  revision:number;state:EncounterState;history:CombatEvent[];
  status:'active'|'settled';outcome:string|null;settlement:SettlementResult|null;
  recoveryState:'none'|'pending'|'recovered';recoveryChoice:'home'|'clinic'|null;
};
export const BANDAGE_ITEM_CODE='fixture_bandage';

const itemSelect=`SELECT i.id,i.item_code,i.location,i.equipment_slot,i.quantity,
  i.current_durability,i.max_durability,i.loaded_ammo,i.loaded_ammo_type,i.malfunction,
  d.name,d.combat_profile
  FROM player_character_item_instances i
  JOIN pall_item_definitions d ON d.code=i.item_code
  WHERE i.character_id=$1 AND d.combat_profile IS NOT NULL AND i.location IN ('pack','equipped')
  ORDER BY i.created_at,i.id`;

export async function loadRecord(db:Db,id:string,lock=false):Promise<CombatRecord|null>{
  const result=await db.query<{revision:string;state:EncounterState;history:CombatEvent[];
    status:'active'|'settled';outcome:string|null;settlement:SettlementResult|null;
    recovery_state:'none'|'pending'|'recovered';recovery_choice:'home'|'clinic'|null}>(
    `SELECT revision::text,state,history,status,outcome,settlement,recovery_state,recovery_choice
     FROM player_character_universal_combat WHERE character_id=$1${lock?' FOR UPDATE':''}`,[id]);
  if(!result.rowCount)return null;
  const r=result.rows[0];
  return {revision:Number(r.revision),state:r.state,history:r.history,status:r.status,
    outcome:r.outcome,settlement:r.settlement,recoveryState:r.recovery_state,recoveryChoice:r.recovery_choice};
}
/** Safe on databases where the combat migration has not run. */
export const hasActiveCombat=async(db:Pick<pg.PoolClient,'query'>,id:string)=>{
  const exists=await db.query("SELECT to_regclass('player_character_universal_combat') AS name");
  if(!exists.rows[0]?.name)return false;
  return (await db.query(`SELECT 1 FROM player_character_universal_combat WHERE character_id=$1 AND status='active'`,[id])).rowCount===1;
};
/** Active combat, or a defeat whose recovery destination has not been chosen yet.
 * Such a character cannot start or continue employment, travel, rest or another fight. */
export const combatBlocks=async(db:Pick<pg.PoolClient,'query'>,id:string)=>{
  const exists=await db.query("SELECT to_regclass('player_character_universal_combat') AS name");
  if(!exists.rows[0]?.name)return false;
  return (await db.query(`SELECT 1 FROM player_character_universal_combat WHERE character_id=$1
    AND (status='active' OR recovery_state='pending')`,[id])).rowCount===1;
};

/** The persistent character as a combatant. Nothing is refilled or repaired. */
export async function loadPlayerSetup(db:Db,id:string):Promise<{setup:ActorSetup;itemRows:ItemRow[]}>{
  const character=(await db.query<{name:string;str:number;dex:number;intel:number;res:number;
    max_health:number;current_health:number}>(
    'SELECT name,str,dex,intel,res,max_health,current_health FROM player_characters WHERE id=$1',[id])).rows[0];
  if(!character)throw new FoundationCombatError('Character not found','not_found');
  const session=await ConditionSession.open(db,id);
  session.reconcileToNow('passive');
  await session.flush();
  const condition=session.condition;
  const progression=await progressionActive(db)?(await loadActiveProgression(db,id)).state.rank:null;
  const rank=(name:'Melee'|'Pistols'|'Rifles'|'Defense')=>progression?progression[name]:0;
  const itemRows=(await db.query<ItemRow>(itemSelect,[id])).rows;
  const wounds=(await db.query<{injuries:Injury[];bleeds:{zone:string;perRound:number;round:number}[]}>(
    'SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  const weapons:WeaponState[]=[],armour:ArmourState[]=[];
  const ammunition:Record<string,AmmunitionStock>={};
  for(const row of itemRows){
    const profile=row.combat_profile;
    const durability=row.max_durability!=null&&row.current_durability!=null
      ?{current:row.current_durability,max:row.max_durability}:null;
    if(profile.kind==='weapon')weapons.push({instanceId:row.id,itemCode:row.item_code,name:row.name,profile,
      durability,loaded:row.loaded_ammo??0,loadedAmmoType:row.loaded_ammo_type,malfunction:row.malfunction});
    else if(profile.kind==='armour'&&row.location==='equipped'&&row.equipment_slot===profile.slot)
      armour.push({instanceId:row.id,itemCode:row.item_code,name:row.name,profile,durability});
    else if(profile.kind==='ammunition'&&row.location==='pack'){
      const stock=ammunition[profile.ammoType]??(ammunition[profile.ammoType]={count:0,penetration:profile.penetration??0});
      stock.count+=row.quantity;
    }
  }
  const slotOf=(slot:string)=>itemRows.find(r=>r.combat_profile.kind==='weapon'&&r.equipment_slot===slot)?.id;
  const bandages=(await db.query<{n:string}>(
    `SELECT COALESCE(SUM(quantity),0)::text AS n FROM player_character_item_instances
     WHERE character_id=$1 AND item_code=$2 AND location='pack'`,[id,BANDAGE_ITEM_CODE])).rows[0].n;
  const U=CONDITION_UNITS_PER_POINT;
  return {itemRows,setup:{
    definition:{id,name:character.name,kind:'player',
      attributes:{STR:character.str,DEX:character.dex,INT:character.intel,RES:character.res},
      skills:{Melee:rank('Melee'),Pistols:rank('Pistols'),Rifles:rank('Rifles'),Defense:rank('Defense')},
      maxHealth:character.max_health,maxStamina:100,maxComposure:100,anatomy:HUMAN_ANATOMY_FOUNDATION},
    current:{hp:character.current_health,ceiling:character.max_health,
      stamina:condition.stamina/U,composure:condition.composure/U,
      fatigue:(condition.fatigue+condition.fatigueRemainder/4)/U,
      injuries:wounds?.injuries??[],bleeds:wounds?.bleeds??[],bandages:Number(bandages)},
    weapons,activeWeapon:slotOf('primary_weapon')??slotOf('secondary_weapon')??null,armour,ammunition}};
}

/** Install the development item definitions (idempotent). */
export async function ensureFixtureItems(db:Db){
  for(const item of FIXTURE_ITEMS){
    await db.query(
      `INSERT INTO pall_item_definitions
        (code,name,category,description,stackable,max_stack,weight_kg,volume_l,rarity_label,
         armour_rating,quality_min,quality_max,base_durability,design_status,equip_slot,
         damage_rating,combat_profile)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,'Common',$9,1,1,$10,'FIXTURE',$11,$12,$13::jsonb)
       ON CONFLICT(code) DO UPDATE SET combat_profile=EXCLUDED.combat_profile,
        name=EXCLUDED.name,description=EXCLUDED.description,design_status='FIXTURE'`,
      [item.code,item.name,item.category,item.description,item.stackable,item.maxStack,item.weightKg,
       item.volumeL,item.armourRating??0,item.durability,item.equipSlot,item.damageRating??0,
       item.combatProfile?JSON.stringify(item.combatProfile):null]);
  }
}

/** Development loadout: real inventory rows. Displaced worn items return to the pack, never deleted. */
export async function grantFixtureLoadout(db:Db,id:string){
  await ensureFixtureItems(db);
  const has=async(code:string)=>(await db.query(
    'SELECT 1 FROM player_character_item_instances WHERE character_id=$1 AND item_code=$2',[id,code])).rowCount===1;
  const add=async(code:string,quantity:number,location:'pack'|'equipped',slot:string|null,extra:{loaded?:number;ammo?:string}={})=>{
    const def=FIXTURE_ITEMS.find(x=>x.code===code)!;
    if(slot){
      await db.query(`UPDATE player_character_item_instances SET location='pack',equipment_slot=NULL
        WHERE character_id=$1 AND equipment_slot=$2`,[id,slot]);
    }
    await db.query(
      `INSERT INTO player_character_item_instances
        (character_id,item_code,location,equipment_slot,quantity,quality_tier,current_durability,max_durability,
         loaded_ammo,loaded_ammo_type)
       VALUES($1,$2,$3,$4,$5,1,$6::double precision,$7::integer,$8,$9)`,
      [id,code,location,slot,quantity,def.durability,def.durability,extra.loaded??null,extra.ammo??null]);
  };
  if(!await has('fixture_baton'))await add('fixture_baton',1,'equipped','primary_weapon');
  if(!await has('fixture_dagger'))await add('fixture_dagger',1,'equipped','secondary_weapon');
  if(!await has('fixture_revolver'))await add('fixture_revolver',1,'pack',null,{loaded:6,ammo:'fixture_cartridge'});
  if(!await has('fixture_cartridge'))await add('fixture_cartridge',12,'pack',null);
  if(!await has('fixture_bandage'))await add('fixture_bandage',2,'pack',null);
  if(!await has('fixture_cap'))await add('fixture_cap',1,'equipped','head');
  if(!await has('fixture_coat'))await add('fixture_coat',1,'equipped','torso');
  if(!await has('fixture_gloves'))await add('fixture_gloves',1,'equipped','hands');
  if(!await has('fixture_boots'))await add('fixture_boots',1,'equipped','feet');
  await db.query('UPDATE player_character_inventory_state SET revision=revision+1,updated_at=NOW() WHERE character_id=$1',[id]);
}

export async function startEncounter(db:Db,id:string,options:{
  encounterId:string;template:string;seed:number;distance?:'contact'|'close'|'near'|'far';
  terrain?:{cover:boolean};practice?:boolean;recovery?:readonly ('home'|'clinic')[];
}):Promise<CombatRecord>{
  if(await combatBlocks(db,id))throw new FoundationCombatError('A combat or a defeat recovery is already pending','combat_active');
  // A fight cannot start while employment, rest or travel is in progress.
  const activity=await settleActivity(db,id);
  if(activityRunning(activity.activity))throw new FoundationCombatError('Another activity is in progress','activity_in_progress');
  const travel=await db.query("SELECT to_regclass('player_character_city_travel') AS name");
  if(travel.rows[0]?.name){
    const journey=await db.query(`SELECT 1 FROM player_character_city_travel WHERE character_id=$1
      AND destination_id IS NOT NULL AND arrives_at>clock_timestamp()`,[id]);
    if(journey.rowCount)throw new FoundationCombatError('You are travelling','travelling');
  }
  const {setup}=await loadPlayerSetup(db,id);
  // Shared eligibility with employment and crafting: at least 15% of maximum Health.
  const eligibility=await healthEligibilityOf(db,id);
  if(!eligibility.ok)throw new FoundationCombatError(eligibility.reason!,'health_too_low');
  const enemy=instantiateNpc(options.template,options.seed);
  const state=newEncounter({id:options.encounterId,seed:options.seed,distance:options.distance??'near',
    terrain:options.terrain,practice:options.practice??false,recovery:options.recovery??[],
    recommendedArms:NPC_TEMPLATES[options.template]?.recommendedArms,player:setup,enemy});
  await db.query(
    `INSERT INTO player_character_universal_combat(character_id,revision,state,history,status,practice)
     VALUES($1,0,$2::jsonb,'[]'::jsonb,'active',$3)
     ON CONFLICT(character_id) DO UPDATE SET revision=0,state=EXCLUDED.state,history='[]'::jsonb,
      status='active',outcome=NULL,settlement=NULL,settled_at=NULL,recovery_state='none',recovery_choice=NULL,
      practice=EXCLUDED.practice,updated_at=NOW()`,
    [id,JSON.stringify(state),state.practice]);
  return {revision:0,state,history:[],status:'active',outcome:null,settlement:null,recoveryState:'none',recoveryChoice:null};
}

/** Add or remove quantity across stacks so the total for a matcher becomes `target`. */
async function setStackTotal(db:Db,id:string,where:string,params:unknown[],target:number,itemCodeFallback:string|null){
  const rows=(await db.query<{id:string;quantity:number;max_stack:number}>(
    `SELECT i.id,i.quantity,d.max_stack FROM player_character_item_instances i
     JOIN pall_item_definitions d ON d.code=i.item_code
     WHERE i.character_id=$1 AND i.location='pack' AND ${where} ORDER BY i.created_at,i.id FOR UPDATE OF i`,
    [id,...params])).rows;
  const total=rows.reduce((n,r)=>n+r.quantity,0);
  if(target===total)return;
  if(target<total){
    let remove=total-target;
    for(const row of rows){
      if(remove<=0)break;
      const take=Math.min(row.quantity,remove);
      if(take===row.quantity)await db.query('DELETE FROM player_character_item_instances WHERE id=$1',[row.id]);
      else await db.query('UPDATE player_character_item_instances SET quantity=quantity-$2 WHERE id=$1',[row.id,take]);
      remove-=take;
    }
    return;
  }
  let add=target-total;
  for(const row of rows){
    const room=Math.min(add,row.max_stack-row.quantity);
    if(room>0){await db.query('UPDATE player_character_item_instances SET quantity=quantity+$2 WHERE id=$1',[row.id,room]);add-=room;}
  }
  if(add>0&&itemCodeFallback)
    await db.query(`INSERT INTO player_character_item_instances(character_id,item_code,location,quantity)
      VALUES($1,$2,'pack',$3)`,[id,itemCodeFallback,add]);
}

/** Persist weapons, armour, ammunition and the active weapon so inventory never disagrees with combat. */
async function persistEquipment(db:Db,id:string,state:EncounterState){
  const p=state.player;
  for(const w of p.weapons){
    await db.query(`UPDATE player_character_item_instances SET loaded_ammo=$3,loaded_ammo_type=$4,malfunction=$5,
      current_durability=$6 WHERE character_id=$1 AND id=$2`,
      [id,w.instanceId,w.profile.ranged?w.loaded:null,w.profile.ranged?w.loadedAmmoType:null,w.malfunction,
       w.durability?.current??null]);
  }
  for(const a of p.armour)
    await db.query('UPDATE player_character_item_instances SET current_durability=$3 WHERE character_id=$1 AND id=$2',
      [id,a.instanceId,a.durability?.current??null]);
  for(const [type,stock] of Object.entries(p.ammunition)){
    const item=(await db.query<{code:string}>(
      `SELECT code FROM pall_item_definitions WHERE combat_profile->>'kind'='ammunition' AND combat_profile->>'ammoType'=$1 LIMIT 1`,
      [type])).rows[0]?.code??null;
    await setStackTotal(db,id,`i.item_code IN (SELECT code FROM pall_item_definitions WHERE combat_profile->>'ammoType'=$2)`,
      [type],stock.count,item);
  }
  await setStackTotal(db,id,'i.item_code=$2',[BANDAGE_ITEM_CODE],p.bandages,null);
  // Switching weapons swaps the active weapon into the primary slot; counts and weight are unchanged.
  if(p.activeWeapon){
    const primary=(await db.query<{id:string}>(
      `SELECT id FROM player_character_item_instances WHERE character_id=$1 AND equipment_slot='primary_weapon'`,[id])).rows[0];
    if(primary?.id!==p.activeWeapon){
      const target=(await db.query<{location:string;equipment_slot:string|null}>(
        'SELECT location,equipment_slot FROM player_character_item_instances WHERE character_id=$1 AND id=$2',
        [id,p.activeWeapon])).rows[0];
      if(primary)await db.query(`UPDATE player_character_item_instances SET location='pack',equipment_slot=NULL WHERE id=$1`,[primary.id]);
      await db.query(`UPDATE player_character_item_instances SET location='equipped',equipment_slot='primary_weapon' WHERE id=$1`,[p.activeWeapon]);
      if(primary)await db.query('UPDATE player_character_item_instances SET location=$2,equipment_slot=$3 WHERE id=$1',
        [primary.id,target.location,target.equipment_slot]);
    }
  }
  await db.query('UPDATE player_character_inventory_state SET revision=revision+1,updated_at=NOW() WHERE character_id=$1',[id]);
}

async function settle(db:Db,id:string,state:EncounterState):Promise<SettlementResult>{
  const progression=!state.practice&&await progressionActive(db)?await loadActiveProgression(db,id):null;
  const result=settlementOf(state,'player',progression?rawMajorLevel(progression.state.xp.Arms):undefined);
  const s=result.state;
  await db.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',[id,Math.max(0,Math.min(s.hp,state.player.definition.maxHealth))]);
  const session=await ConditionSession.open(db,id);
  session.reconcileToNow('passive');
  session.applyCombatSettlement({stamina:s.stamina,composure:s.composure,fatigue:s.fatigue});
  await session.flush();
  await db.query(
    `INSERT INTO player_character_combat_wounds(character_id,injuries,bleeds)
     VALUES($1,$2::jsonb,$3::jsonb)
     ON CONFLICT(character_id) DO UPDATE SET injuries=EXCLUDED.injuries,bleeds=EXCLUDED.bleeds,
      revision=player_character_combat_wounds.revision+1,updated_at=NOW()`,
    [id,JSON.stringify(s.injuries),JSON.stringify(s.bleeds)]);
  // Arms experience is awarded here and only here, once per encounter; never for practice fights.
  // One Arms pool. Specialisation credit is recorded in the settlement only; ranks advance through
  // their existing qualification requirements, never from combat experience directly.
  if(progression&&result.experience.armsXp>0){
    await writeProgression(db,id,progression.revision,{...progression.state,
      xp:{...progression.state.xp,Arms:accumulateXp(progression.state.xp.Arms,result.experience.armsXpExact)}});
  }
  return result;
}

/** One authoritative action path, shared by the combat route and Inventory Equip. */
export async function submitAction(db:Db,id:string,action:Action,options:{
  requestId:string;expectedRevision:number;
}):Promise<CombatRecord>{
  const record=await loadRecord(db,id,true);
  if(!record||record.status!=='active')throw new FoundationCombatError('No active combat','no_combat');
  const next=step(record.state,action,options);
  if(next===record.state)return record;   // duplicate request id: nothing to write
  const history=[...record.history,...next.events];
  const revision=record.revision+1;
  await persistEquipment(db,id,next);
  await db.query('UPDATE player_characters SET current_health=$2 WHERE id=$1',
    [id,Math.max(0,Math.min(next.player.hp,next.player.definition.maxHealth))]);
  if(next.status==='finished'){
    const settlement=await settle(db,id,next);
    next.settled=true;
    await db.query(
      `UPDATE player_character_universal_combat SET revision=$2,state=$3::jsonb,history=$4::jsonb,status='settled',
        outcome=$5,settlement=$6::jsonb,settled_at=NOW(),updated_at=NOW(),
        recovery_state=CASE WHEN $7 THEN 'pending' ELSE 'none' END WHERE character_id=$1`,
      [id,revision,JSON.stringify(next),JSON.stringify(history),next.outcome,JSON.stringify(settlement),settlement.recovery.pending]);
    return {revision,state:next,history,status:'settled',outcome:next.outcome,settlement,
      recoveryState:settlement.recovery.pending?'pending':'none',recoveryChoice:null};
  }
  await db.query(
    `UPDATE player_character_universal_combat SET revision=$2,state=$3::jsonb,history=$4::jsonb,updated_at=NOW()
     WHERE character_id=$1`,[id,revision,JSON.stringify(next),JSON.stringify(history)]);
  return {revision,state:next,history,status:'active',outcome:null,settlement:null,recoveryState:'none',recoveryChoice:null};
}

/** Defeat recovery (Addendum A3, C). Home is free: bleeding stops and Health becomes 1, injuries remain,
 * then ordinary Rest regenerates Health. Clinic is paid, immediate treatment priced by the shared rule:
 * Health, Stamina and Composure to maximum, Fatigue to zero, injuries and bleeding treated.
 * Everything else the fight left behind is preserved. */
export async function recoverFromDefeat(db:Db,id:string,destination:'home'|'clinic',options:{expectedCost?:number}={}){
  const record=await loadRecord(db,id,true);
  const row=(await db.query<{recovery_state:string}>(
    'SELECT recovery_state FROM player_character_universal_combat WHERE character_id=$1',[id])).rows[0];
  if(!record||row?.recovery_state!=='pending'||!record.settlement)
    throw new FoundationCombatError('There is no defeat to recover from','no_recovery');
  if(!record.settlement.recovery.options.includes(destination))
    throw new FoundationCombatError('This encounter does not offer that destination','destination_unavailable');
  let fee=0;
  if(destination==='home'){
    await db.query('UPDATE player_characters SET current_health=GREATEST(current_health,1) WHERE id=$1',[id]);
    await db.query(`UPDATE player_character_combat_wounds SET bleeds='[]'::jsonb,revision=revision+1,updated_at=NOW()
      WHERE character_id=$1`,[id]);
  }else{
    fee=(await clinicQuote(db,id)).cost;
    if(options.expectedCost!==undefined&&options.expectedCost!==fee)
      throw new FoundationCombatError('The treatment price has changed. Review it and confirm again.','price_changed');
    // Payment and treatment commit together; a short purse changes nothing and Home stays free.
    const paid=await db.query('UPDATE player_characters SET coins=coins-$2,current_health=max_health WHERE id=$1 AND coins>=$2 RETURNING coins',[id,fee]);
    if(paid.rowCount!==1)
      throw new FoundationCombatError(`Treatment costs ${fee} coins. Recover at Home instead; it is free.`,'insufficient_coins');
    await db.query(`UPDATE player_character_combat_wounds SET injuries='[]'::jsonb,bleeds='[]'::jsonb,
      revision=revision+1,updated_at=NOW() WHERE character_id=$1`,[id]);
    const session=await ConditionSession.open(db,id);
    session.reconcileToNow('passive');
    session.applyClinicTreatment();
    await session.flush();
  }
  const travel=await db.query("SELECT to_regclass('player_character_city_travel') AS name");
  if(travel.rows[0]?.name){
    await db.query(`INSERT INTO player_character_city_travel(character_id,current_location_id)
      VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET current_location_id=EXCLUDED.current_location_id,
      destination_id=NULL,started_at=NULL,arrives_at=NULL,revision=player_character_city_travel.revision+1`,
      [id,destination==='home'?HOME_ID:'clinic']);
  }
  await db.query(`UPDATE player_character_universal_combat SET recovery_state='recovered',recovery_choice=$2,
    updated_at=NOW() WHERE character_id=$1`,[id,destination]);
  return {destination,fee};
}

/** The authoritative treatment price for a pending defeat. Health and injuries cannot change until the choice. */
function clinicTreatment(record:CombatRecord){
  const settled=record.settlement;
  if(!settled)return null;
  const missingHealth=Math.max(0,record.state.player.definition.maxHealth-settled.state.hp);
  const injuryCount=settled.state.injuries.length;
  return {cost:clinicTreatmentCost(missingHealth,injuryCount),missingHealth,injuryCount};
}

export function snapshot(record:CombatRecord){
  const state=record.state;
  const stories=narrateFoundationHistory(record.history as FoundationEvent[],{
    enemyName:state.enemy.definition.name,
    playerWeapon:state.player.weapons.find(w=>w.instanceId===state.player.activeWeapon)?.name??'weapon',
    outcome:state.outcome,endReason:state.endReason});
  return {...combatView(state,stories),practice:state.practice,status:record.status===
    'settled'?'finished':record.state.status,settled:record.status==='settled',
    settlement:record.settlement,recordRevision:record.revision,
    recovery:{state:record.recoveryState,choice:record.recoveryChoice,
      options:record.settlement?.recovery.options??[],clinic:clinicTreatment(record)}};
}

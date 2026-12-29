/** Shared, server-authoritative Health reads for recovery rules and activity eligibility.
 * Callers hold the character row lock in an open transaction. */
import type pg from 'pg';
import {healthEligibility,clinicTreatmentCost} from '@the-pall/game-core';
import type {HealthEligibility,HealthRestrictedActivity,WoundSample} from '@the-pall/game-core';

type Db=pg.PoolClient|pg.Pool;

export class HealthTooLow extends Error{
  constructor(readonly eligibility:HealthEligibility,readonly activity:HealthRestrictedActivity){
    super('health_too_low');
  }
}

export async function readHealth(db:Db,id:string){
  const row=(await db.query<{current_health:number;max_health:number}>(
    'SELECT current_health,max_health FROM player_characters WHERE id=$1',[id])).rows[0];
  if(!row)throw Error('character_not_found');
  return {current:row.current_health,maximum:row.max_health};
}

/** Persistent combat wounds. Before the combat migration there are none. */
export async function woundCounts(db:Db,id:string){
  const wounds=await readWounds(db,id);
  return {injuries:wounds.injuries.length,bleeding:wounds.bleeds.length};
}

/** The saved wound lists (zone and severity only), for the status snapshot and the Character Sheet. */
export async function readWounds(db:Db,id:string):Promise<WoundSample>{
  const exists=await db.query("SELECT to_regclass('player_character_combat_wounds') AS name");
  if(!exists.rows[0]?.name)return {injuries:[],bleeds:[]};
  const row=(await db.query<{injuries:{zone:string;severity:WoundSample['injuries'][number]['severity']}[]|null;bleeds:{zone:string;perRound:number}[]|null}>(
    'SELECT injuries,bleeds FROM player_character_combat_wounds WHERE character_id=$1',[id])).rows[0];
  return {
    injuries:(row?.injuries??[]).map(i=>({zone:i.zone,severity:i.severity})),
    bleeds:(row?.bleeds??[]).map(b=>({zone:b.zone,perRound:b.perRound}))
  };
}

export async function healthEligibilityOf(db:Db,id:string):Promise<HealthEligibility>{
  const health=await readHealth(db,id);
  return healthEligibility(health.current,health.maximum);
}

/** The one shared gate for employment, crafting and combat. Travel, trading, dialogue,
 * inventory and Rest never call it. */
export async function assertMinimumHealth(db:Db,id:string,activity:HealthRestrictedActivity){
  const eligibility=await healthEligibilityOf(db,id);
  if(!eligibility.ok)throw new HealthTooLow(eligibility,activity);
  return eligibility;
}

/** Clinic price from the saved Health and injuries (not from anything the browser sends). */
export async function clinicQuote(db:Db,id:string){
  const health=await readHealth(db,id);
  const {injuries}=await woundCounts(db,id);
  const missingHealth=Math.max(0,health.maximum-health.current);
  return {cost:clinicTreatmentCost(missingHealth,injuries),missingHealth,injuryCount:injuries};
}

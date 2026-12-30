/** The one Clinic treatment. Defeat recovery and the ordinary Clinic "Seek Treatment" both call it, so the price,
 * the benefits and the transaction cannot drift apart. Callers hold the character row lock in an open transaction. */
import type pg from 'pg';
import {clinicTreatmentCost} from '@the-pall/game-core';
import {ConditionSession} from './character-condition-service.js';
import {readHealth,readWounds} from './character-health.js';
import {readCharacterCondition} from './character-condition-store.js';

type Db=pg.PoolClient;
type ClinicCondition=Awaited<ReturnType<typeof clinicCondition>>;
type Quote={cost:number;missingHealth:number;injuryCount:number};

export type ClinicTreatmentCode='price_changed'|'insufficient_coins'|'nothing_to_treat';
export class ClinicTreatmentError extends Error{
  constructor(message:string,readonly code:ClinicTreatmentCode,readonly quote:Quote){
    super(message);
  }
}

/** What the character has now, as saved: Health, wounds and condition, each read once. */
export async function clinicCondition(db:Db,id:string){
  const health=await readHealth(db,id);
  const wounds=await readWounds(db,id);
  const k=await readCharacterCondition(db,id);
  return {health,stamina:k.stamina,composure:k.composure,fatigue:k.fatigue,stress:k.stress,
    injuries:wounds.injuries.length,bleeding:wounds.bleeds.length};
}

/** The shared price and whether there is anything to treat, from one saved condition. */
export function clinicOffer(condition:ClinicCondition){
  const missingHealth=Math.max(0,condition.health.maximum-condition.health.current);
  const {injuries,bleeding}=condition;
  return {cost:clinicTreatmentCost(missingHealth,injuries),missingHealth,injuryCount:injuries,bleeding,
    needed:missingHealth>0||injuries>0||bleeding>0};
}

/** Health, Stamina and Composure to maximum, Fatigue to zero, injuries and bleeding treated. Stress is untouched.
 * The charge is conditional on the purse, so a short purse or a repeated request changes nothing. */
export async function treatAtClinic(db:Db,id:string,options:{expectedCost?:number}={}){
  const before=await clinicCondition(db,id);
  const offer=clinicOffer(before);
  const quote={cost:offer.cost,missingHealth:offer.missingHealth,injuryCount:offer.injuryCount};
  if(!offer.needed)throw new ClinicTreatmentError('You have no wounds or missing Health to treat.','nothing_to_treat',quote);
  if(options.expectedCost!==undefined&&options.expectedCost!==offer.cost)
    throw new ClinicTreatmentError('The treatment price has changed. Review it and confirm again.','price_changed',quote);
  const paid=await db.query('UPDATE player_characters SET coins=coins-$2,current_health=max_health WHERE id=$1 AND coins>=$2 RETURNING coins',[id,offer.cost]);
  if(paid.rowCount!==1)
    throw new ClinicTreatmentError(`Treatment costs ${offer.cost} coins. Rest at Home instead; it is free.`,'insufficient_coins',quote);
  if((await db.query("SELECT to_regclass('player_character_combat_wounds') AS name")).rows[0]?.name){
    await db.query(`UPDATE player_character_combat_wounds SET injuries='[]'::jsonb,bleeds='[]'::jsonb,
      revision=revision+1,updated_at=NOW() WHERE character_id=$1`,[id]);
  }
  const session=await ConditionSession.open(db,id);
  session.reconcileToNow('passive');
  session.applyClinicTreatment();
  await session.flush();
  // Read back what was saved, so the receipt reports the actual result rather than the intended one.
  const after=await clinicCondition(db,id);
  return {fee:offer.cost,coins:Number((paid.rows[0] as {coins:string|number}).coins),...quote,before,after};
}

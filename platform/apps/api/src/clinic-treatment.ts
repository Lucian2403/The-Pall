/** The one Clinic treatment. Defeat recovery and the ordinary Clinic "Seek Treatment" both call it, so the price,
 * the benefits and the transaction cannot drift apart. Callers hold the character row lock in an open transaction. */
import type pg from 'pg';
import {ConditionSession} from './character-condition-service.js';
import {clinicQuote,woundCounts,readHealth} from './character-health.js';
import {readCharacterCondition} from './character-condition-store.js';

type Db=pg.PoolClient;

export type ClinicTreatmentCode='price_changed'|'insufficient_coins'|'nothing_to_treat';
export class ClinicTreatmentError extends Error{
  constructor(message:string,readonly code:ClinicTreatmentCode,readonly quote:{cost:number;missingHealth:number;injuryCount:number}){
    super(message);
  }
}

/** Authoritative quote and whether there is anything to treat. Nothing is written. */
export async function clinicOffer(db:Db,id:string){
  const quote=await clinicQuote(db,id);
  const {bleeding}=await woundCounts(db,id);
  return {...quote,bleeding,needed:quote.missingHealth>0||quote.injuryCount>0||bleeding>0};
}

/** The saved condition the assessment and the receipt compare: what the character has now, from authoritative state. */
export async function clinicCondition(db:Db,id:string){
  const health=await readHealth(db,id);
  const {injuries,bleeding}=await woundCounts(db,id);
  const k=await readCharacterCondition(db,id);
  return {health,stamina:k.stamina,composure:k.composure,fatigue:k.fatigue,stress:k.stress,injuries,bleeding};
}

/** Health, Stamina and Composure to maximum, Fatigue to zero, injuries and bleeding treated. Stress is untouched.
 * The charge is conditional on the purse, so a short purse or a repeated request changes nothing. */
export async function treatAtClinic(db:Db,id:string,options:{expectedCost?:number}={}){
  const offer=await clinicOffer(db,id);
  const quote={cost:offer.cost,missingHealth:offer.missingHealth,injuryCount:offer.injuryCount};
  if(!offer.needed)throw new ClinicTreatmentError('You have no wounds or missing Health to treat.','nothing_to_treat',quote);
  if(options.expectedCost!==undefined&&options.expectedCost!==offer.cost)
    throw new ClinicTreatmentError('The treatment price has changed. Review it and confirm again.','price_changed',quote);
  const before=await clinicCondition(db,id);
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
  const after=await clinicCondition(db,id);
  return {fee:offer.cost,coins:Number((paid.rows[0] as {coins:string|number}).coins),...quote,before,after};
}

import type pg from 'pg';
import type {HomeCondition} from './shared-home-state.js';

import {CONDITION_UNITS_PER_POINT,MAX_CONDITION_UNITS} from '@the-pall/game-core';
export {CONDITION_UNITS_PER_POINT,MAX_CONDITION_UNITS};
type Row={stamina_units:number;composure_units:number;fatigue_units:number;stress_units:number;fatigue_remainder:number;stress_remainder:number};

export class CharacterConditionMissing extends Error {
  constructor(){super('character_condition_missing');}
}

/** Caller holds the owning character lock. Never fall back to historical Home data. */
export async function readCharacterCondition(db:pg.PoolClient,id:string):Promise<HomeCondition>{
  const row=(await db.query<Row>(`SELECT stamina_units,composure_units,fatigue_units,stress_units,
    COALESCE((to_jsonb(k)->>'fatigue_remainder')::integer,0) AS fatigue_remainder,
    COALESCE((to_jsonb(k)->>'stress_remainder')::integer,0) AS stress_remainder
    FROM player_character_condition k WHERE character_id=$1`,[id])).rows[0];
  if(!row)throw new CharacterConditionMissing();
  return {
    stamina:row.stamina_units/CONDITION_UNITS_PER_POINT,
    composure:row.composure_units/CONDITION_UNITS_PER_POINT,
    fatigue:(row.fatigue_units+row.fatigue_remainder/4)/CONDITION_UNITS_PER_POINT,
    stress:(row.stress_units+row.stress_remainder/4)/CONDITION_UNITS_PER_POINT
  };
}

export async function initializeCharacterCondition(db:pg.PoolClient,id:string,at:Date):Promise<boolean>{
  const result=await db.query<{inserted:boolean}>(
    'SELECT pall_initialize_character_condition($1,$2) AS inserted',[id,at]);
  return result.rows[0].inserted;
}

/** J1.1 preserves fixed-rest commitments. Gradual recovery is not implemented. */
export async function restoreLegacyRestCondition(db:pg.PoolClient,id:string,at:Date){
  const result=await db.query(`UPDATE player_character_condition
    SET stamina_units=$2,composure_units=$2,fatigue_units=0,stress_units=0,
        reconciled_at=GREATEST(reconciled_at,$3),revision=revision+1
    WHERE character_id=$1`,[id,MAX_CONDITION_UNITS,at]);
  if(result.rowCount!==1)throw new CharacterConditionMissing();
}

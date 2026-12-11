import type pg from 'pg';
import {progressionFromLegacy,validateProgression} from '@the-pall/game-core';
import {progressionActive,insertProgression} from './character-progression-store.js';

type LegacyRow={id:string;origin:string;major_skill_bonuses:unknown};
async function inspectLegacy(db:pg.PoolClient){
  const {rows}=await db.query<LegacyRow>(
    'SELECT id,origin,major_skill_bonuses FROM player_characters ORDER BY id');
  for(const row of rows){
    try{progressionFromLegacy(row.origin,row.major_skill_bonuses);}
    catch(error){throw Error('progression_preflight_failed:'+row.id+':'+(error as Error).message);}
  }
  return rows;
}
async function validateExisting(db:pg.PoolClient,rows:LegacyRow[]){
  const saved=await db.query<{character_id:string;state:unknown}>(
    'SELECT character_id,state FROM player_character_progression ORDER BY character_id');
  if(saved.rows.length!==rows.length||saved.rows.some((row,i)=>row.character_id!==rows[i].id))
    throw Error('progression_coverage_mismatch');
  for(const row of saved.rows){
    try{validateProgression(row.state);}
    catch(error){throw Error('progression_state_invalid:'+row.character_id+':'+(error as Error).message);}
  }
}
/** Caller controls transaction. Stop all writers, verify a restorable backup.
 * Installation and complete backfill commit together; partial activation
 * cannot become visible. Preflight never installs or changes any data.
 */
export async function migrateProgression(db:pg.PoolClient,schema:string,activate:boolean){
  await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
  const rows=await inspectLegacy(db);
  const active=await progressionActive(db);
  if(active){
    await db.query('LOCK TABLE player_character_progression IN SHARE ROW EXCLUSIVE MODE');
    await validateExisting(db,rows);
    return {active:true,installed:false,characters:rows.length};
  }
  if(!activate)return {active:false,installed:false,characters:rows.length};
  await db.query(schema);
  for(const row of rows)await insertProgression(db,row.id,row.origin,row.major_skill_bonuses);
  await validateExisting(db,rows);
  return {active:true,installed:true,characters:rows.length};
}

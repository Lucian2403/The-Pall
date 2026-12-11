import type pg from 'pg';
import {progressionFromLegacy,validateProgression,progressionView,applyTutorialGrantChange,
  type ProgressionState,type ProgressionView} from '@the-pall/game-core';

type Database=Pick<pg.PoolClient,'query'>;
type SavedProgression={revision:string;state:ProgressionState};

/** Table existence marks a committed cutover. A present table with a missing
 * row is an error, never permission to manufacture a legacy-derived ledger.
 * Caller owns the character lock/transaction for writes.
 */
export async function progressionActive(db:Database):Promise<boolean>{
  const result=await db.query<{active:boolean}>(
    "SELECT to_regclass('player_character_progression') IS NOT NULL AS active");
  return result.rows[0].active;
}
async function loadActive(db:Database,id:string):Promise<SavedProgression>{
  const result=await db.query<SavedProgression>(
    'SELECT revision::text,state FROM player_character_progression WHERE character_id=$1',[id]);
  if(result.rowCount!==1)throw Error('character_progression_missing');
  const saved=result.rows[0];
  validateProgression(saved.state);
  return saved;
}
export async function readProgression(db:Database,id:string):Promise<ProgressionView|null>{
  if(!await progressionActive(db))return null;
  const saved=await loadActive(db,id);
  return progressionView(saved.state,saved.revision);
}
export async function requireProgression(db:Database,id:string):Promise<ProgressionView>{
  const view=await readProgression(db,id);
  if(!view)throw Error('progression_not_activated');
  return view;
}
/** Explicit create/backfill only. No ON CONFLICT overwrite, no read-time grant. */
export async function insertProgression(db:Database,id:string,origin:string,grants:unknown):Promise<void>{
  const state=progressionFromLegacy(origin,grants);
  await db.query('INSERT INTO player_character_progression(character_id,state) VALUES($1,$2::jsonb)',
    [id,JSON.stringify(state)]);
}
export async function initializeCreatedProgression(db:Database,id:string,origin:string,grants:unknown):Promise<ProgressionView|null>{
  if(!await progressionActive(db))return null;
  await insertProgression(db,id,origin,grants);
  return requireProgression(db,id);
}
/** Apply the already-authorized route transition under its existing parent
 * lock, before the original receipt commits. No independent reward command.
 * Legacy JSON is kept only for branch/rewind provenance and historical views.
 */
export async function syncTutorialProgression(db:Database,id:string,origin:string,before:unknown,after:unknown):Promise<void>{
  if(!await progressionActive(db))return;
  const saved=await loadActive(db,id);
  const next=applyTutorialGrantChange(saved.state,origin,before,after);
  if(next===saved.state)return;
  validateProgression(next);
  const changed=await db.query(
    'UPDATE player_character_progression SET state=$2::jsonb,revision=revision+1 WHERE character_id=$1 AND revision=$3',
    [id,JSON.stringify(next),saved.revision]);
  if(changed.rowCount!==1)throw Error('progression_revision_conflict');
}

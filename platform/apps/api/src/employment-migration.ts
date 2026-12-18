import type pg from 'pg';
import {requireWorkAccounting} from './productive-work-receipts.js';
import {progressionActive,loadActiveProgression} from './character-progression-store.js';
import {employmentStructuralReady,employmentContentReady} from './employment-registry.js';

/** Read legacy 0036+ layout without checking individual profession names. */
async function legacyUniversalReady(db:pg.PoolClient){
 const r=await db.query<{ready:boolean}>(`SELECT to_regclass('player_character_employment_history') IS NOT NULL
 AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_employment_receipts') AND attname='response' AND NOT attisdropped)
 AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_notifications') AND attname='employment_workplace' AND NOT attisdropped) AS ready`);
 return r.rows[0]?.ready===true;
}
/** Caller holds an explicit DDL transaction and guarantees stopped writers and backup. */
export async function migrateEmployment(db:pg.PoolClient,schema:string,activate:boolean,closureSchema:string,universalSchema:string,foundationSchema:string){
 await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
 await requireWorkAccounting(db);
 if(!await progressionActive(db))throw Error('progression_not_activated');
 await db.query('LOCK TABLE player_character_activity,player_character_work_detail,player_character_condition,player_character_progression IN SHARE ROW EXCLUSIVE MODE');
 const prerequisites=await db.query(`SELECT c.id FROM player_characters c
  LEFT JOIN player_character_condition k ON k.character_id=c.id
  LEFT JOIN player_character_progression p ON p.character_id=c.id
  WHERE c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
   AND (k.character_id IS NULL OR NOT k.runtime_active OR p.character_id IS NULL)`);
 if(prerequisites.rowCount)throw Error('employment_prerequisites_inconsistent');
 const t=(await db.query<{state:boolean;receipts:boolean;correction:boolean}>(`SELECT
  to_regclass('player_character_employment') IS NOT NULL AS state,
  to_regclass('player_character_employment_receipts') IS NOT NULL AS receipts,
  EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_work_detail') AND attname='resolution_after' AND NOT attisdropped) AS correction`)).rows[0];
 if(t.state!==t.receipts||t.state!==t.correction)throw Error('employment_schema_incomplete');
 const closure=(await db.query<{history:boolean;response:boolean}>(`SELECT
  to_regclass('player_character_employment_history') IS NOT NULL AS history,
  EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_employment_receipts') AND attname='response' AND NOT attisdropped) AS response`)).rows[0];
 if(closure.history!==closure.response||(!t.state&&closure.history))throw Error('employment_schema_incomplete');
 if(t.state){
  const invalid=await db.query(`SELECT a.character_id FROM player_character_activity a
   LEFT JOIN player_character_employment e ON e.character_id=a.character_id
   WHERE a.accounting_policy='productive_work' AND a.activity_key<>'work.fixture'
    AND a.completed_at IS NULL AND a.work_abandoned_at IS NULL
    AND (e.character_id IS NULL OR e.state->'active'->>'runId' IS DISTINCT FROM a.run_id::text)`);
  if(invalid.rowCount)throw Error('employment_active_run_mismatch');
  if(await employmentStructuralReady(db)){
   if(!await employmentContentReady(db))throw Error('employment_registry_content_missing');
   return {active:true,installed:false};
  }
  if(!activate)return {active:false,installed:false};
  if(!closure.history)await db.query(closureSchema);
  if(!await legacyUniversalReady(db))await db.query(universalSchema);
 }else{
  const ids=await db.query<{id:string}>("SELECT id FROM player_characters WHERE tutorial_stage=8 AND tutorial_status='COMPLETED'");
  for(const {id} of ids.rows)await loadActiveProgression(db,id);
  const activeWork=await db.query("SELECT 1 FROM player_character_activity WHERE accounting_policy='productive_work' AND completed_at IS NULL AND work_abandoned_at IS NULL LIMIT 1");
  if(activeWork.rowCount)throw Error('finish_active_work_before_employment_migration');
  if(!activate)return {active:false,installed:false};
  await db.query(schema);
  await db.query(closureSchema);
  await db.query(universalSchema);
 }
 // 0040 upgrades 0036, 0037, 0038 or 0039 directly. Older migration files
 // remain immutable history and need not be re-applied.
 await db.query(foundationSchema);
 if(!await employmentStructuralReady(db)||!await employmentContentReady(db))throw Error('employment_schema_incomplete:structural='+await employmentStructuralReady(db)+':content='+await employmentContentReady(db));
 return {active:true,installed:true};
}

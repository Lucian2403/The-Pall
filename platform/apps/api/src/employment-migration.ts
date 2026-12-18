import type pg from 'pg';
import {requireWorkAccounting} from './productive-work-receipts.js';
import {progressionActive,loadActiveProgression} from './character-progression-store.js';
import {employmentUniversalReady,employmentRecordsReady,employmentSalvageReady,employmentDressingsReady} from './employment-store.js';

/** Explicit transaction, stopped writers and verified backup. No grants,
 * automatic offers or active work are created by schema installation. */
export async function migrateEmployment(db:pg.PoolClient,schema:string,activate:boolean,closureSchema:string,universalSchema:string,recordsSchema?:string,salvageSchema?:string,dressingsSchema?:string){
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
 const tables=await db.query<{state:boolean;receipts:boolean;correction:boolean}>(`SELECT
  to_regclass('player_character_employment') IS NOT NULL AS state,
  to_regclass('player_character_employment_receipts') IS NOT NULL AS receipts,
  EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_work_detail') AND attname='resolution_after' AND NOT attisdropped) AS correction`);
 const t=tables.rows[0];
 if(t.state!==t.receipts||t.state!==t.correction)throw Error('employment_schema_incomplete');
 const closure=(await db.query<{history:boolean;response:boolean}>(`SELECT
  to_regclass('player_character_employment_history') IS NOT NULL AS history,
  EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_employment_receipts') AND attname='response' AND NOT attisdropped) AS response`)).rows[0];
 if(closure.history!==closure.response||(!t.state&&closure.history))throw Error('employment_schema_incomplete');
 if(t.state){
  const invalid=await db.query(`SELECT a.character_id FROM player_character_activity a
   LEFT JOIN player_character_employment e ON e.character_id=a.character_id
   WHERE a.activity_key IN ('work.coal-unloading','work.steam-pump-maintenance','work.checking-delivery-records','work.strip-condemned-pump','work.morning-dressings') AND a.completed_at IS NULL AND a.work_abandoned_at IS NULL
    AND (e.character_id IS NULL OR e.state->'active'->>'runId' IS DISTINCT FROM a.run_id::text)`);
  if(invalid.rowCount)throw Error('employment_active_run_mismatch');
  if(closure.history&&await employmentUniversalReady(db)){
   if((!recordsSchema||await employmentRecordsReady(db))&&(!salvageSchema||await employmentSalvageReady(db))&&(!dressingsSchema||await employmentDressingsReady(db)))return {active:true,installed:false};
   if(!activate)return {active:false,installed:false};
   if(recordsSchema&&!await employmentRecordsReady(db))await db.query(recordsSchema);
   if(salvageSchema&&!await employmentSalvageReady(db))await db.query(salvageSchema);
   if(dressingsSchema&&!await employmentDressingsReady(db))await db.query(dressingsSchema);
   if(!await employmentUniversalReady(db)||(recordsSchema&&!await employmentRecordsReady(db))||(salvageSchema&&!await employmentSalvageReady(db))||(dressingsSchema&&!await employmentDressingsReady(db)))throw Error('employment_schema_incomplete');
   return {active:true,installed:true};
  }
  if(!activate)return {active:false,installed:false};
  if(!closure.history)await db.query(closureSchema);
  await db.query(universalSchema);
  if(recordsSchema&&!await employmentRecordsReady(db))await db.query(recordsSchema);
  if(salvageSchema&&!await employmentSalvageReady(db))await db.query(salvageSchema);
  if(dressingsSchema&&!await employmentDressingsReady(db))await db.query(dressingsSchema);
  if(!await employmentUniversalReady(db)||(recordsSchema&&!await employmentRecordsReady(db))||(salvageSchema&&!await employmentSalvageReady(db))||(dressingsSchema&&!await employmentDressingsReady(db)))throw Error('employment_schema_incomplete');
  return {active:true,installed:true};
 }
 const ids=await db.query<{id:string}>("SELECT id FROM player_characters WHERE tutorial_stage=8 AND tutorial_status='COMPLETED'");
 for(const {id} of ids.rows)await loadActiveProgression(db,id);
 const activeWork=await db.query("SELECT 1 FROM player_character_activity WHERE accounting_policy='productive_work' AND completed_at IS NULL AND work_abandoned_at IS NULL LIMIT 1");
 if(activeWork.rowCount)throw Error('finish_active_work_before_employment_migration');
 if(!activate)return {active:false,installed:false};
 await db.query(schema);
 await db.query(closureSchema);
 await db.query(universalSchema);
 if(recordsSchema)await db.query(recordsSchema);
 if(salvageSchema)await db.query(salvageSchema);
 if(dressingsSchema)await db.query(dressingsSchema);
 if(!await employmentUniversalReady(db)||(recordsSchema&&!await employmentRecordsReady(db))||(salvageSchema&&!await employmentSalvageReady(db))||(dressingsSchema&&!await employmentDressingsReady(db)))throw Error('employment_schema_incomplete');
 return {active:true,installed:true};
}

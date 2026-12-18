/** Identity registry, not a gameplay-content engine. Writes require authorized callers. */
import type pg from 'pg';
import {EMPLOYMENT_PROFESSIONS,REFERENCE_JOBS,validateDefinition} from '@the-pall/game-core';

export function approvedEmploymentRegistration(){
 const activityKeys:string[]=[];
 const workplaces=new Set<string>(),seen=new Set<string>();
 for(const identity of EMPLOYMENT_PROFESSIONS){
  const definition=REFERENCE_JOBS[identity.id];
  validateDefinition(definition);
  if(definition.id!==identity.id||definition.employer!==identity.employer||definition.workplace!==identity.workplace||
     seen.has(identity.id)||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(identity.id)||
     !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(identity.workplace))
   throw Error('invalid_employment_profession_manifest');
  seen.add(identity.id);
  if(identity.enabled){activityKeys.push('work.'+identity.id);workplaces.add(identity.workplace);}
 }
 if(!activityKeys.length)throw Error('empty_active_employment_registry');
 return {activityKeys,workplaces:[...workplaces]};
}

/** Run catalogue inspection at startup and during controlled activation only. */
export async function employmentStructuralReady(db:pg.PoolClient):Promise<boolean>{
 const r=await db.query<{ready:boolean}>(`SELECT
  to_regclass('player_character_employment') IS NOT NULL
  AND to_regclass('player_character_employment_receipts') IS NOT NULL
  AND to_regclass('player_character_employment_history') IS NOT NULL
  AND to_regclass('productive_work_activity_types') IS NOT NULL
  AND to_regclass('employment_workplaces') IS NOT NULL
  AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_employment_receipts') AND attname='response' AND NOT attisdropped)
  AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_notifications') AND attname='employment_workplace' AND NOT attisdropped)
  AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('player_character_activity') AND attname='productive_work_registry_key' AND attgenerated='s' AND NOT attisdropped)
  AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('player_character_activity') AND conname='activity_work_terminal_valid' AND contype='c' AND convalidated)
  AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('player_character_activity') AND confrelid=to_regclass('productive_work_activity_types') AND conname='productive_work_activity_registry_fk' AND contype='f' AND convalidated)
  AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('player_character_notifications') AND confrelid=to_regclass('employment_workplaces') AND conname='employment_notification_workplace_fk' AND contype='f' AND convalidated)
  AS ready`);
 return r.rows[0]?.ready===true;
}

/** Cheap indexed membership, no catalogue inspections in ordinary requests. */
const registryTableSeen=new WeakSet<pg.PoolClient>();
const APPROVED_IDENTITY_ROWS=approvedEmploymentRegistration();
export async function employmentContentReady(db:pg.PoolClient):Promise<boolean>{
 // Pre-foundation transaction paths must never query missing relations:
 // PostgreSQL would abort their transaction even if the driver catches 42P01.
 if(!registryTableSeen.has(db)){
  const exists=await db.query<{ready:boolean}>(`SELECT to_regclass('productive_work_activity_types') IS NOT NULL
   AND to_regclass('employment_workplaces') IS NOT NULL AS ready`);
  if(exists.rows[0]?.ready!==true)return false;
  registryTableSeen.add(db);
 }
 const approved=APPROVED_IDENTITY_ROWS;
 try{
  const r=await db.query<{ready:boolean}>(`SELECT NOT EXISTS(
   SELECT 1 FROM unnest($1::text[]) AS required(activity_key)
   WHERE NOT EXISTS(SELECT 1 FROM productive_work_activity_types t WHERE t.activity_key=required.activity_key AND t.kind='employment')
  ) AND NOT EXISTS(
   SELECT 1 FROM unnest($2::text[]) AS required(workplace_id)
   WHERE NOT EXISTS(SELECT 1 FROM employment_workplaces w WHERE w.workplace_id=required.workplace_id)
  ) AS ready`,[approved.activityKeys,approved.workplaces]);
  return r.rows[0]?.ready===true;
 }catch(error){throw error;}
}

/** All writers (local startup and controlled registration) use this same path. */
export async function syncApprovedEmploymentRegistries(db:pg.PoolClient){
 const approved=APPROVED_IDENTITY_ROWS;
 await db.query('BEGIN');
 try{
  await db.query('SELECT pg_advisory_xact_lock(2403,4040)');
  if(!await employmentStructuralReady(db))throw Error('employment_foundation_missing_run_employment_migrate');
  for(const workplace of approved.workplaces)
   await db.query('INSERT INTO employment_workplaces(workplace_id) VALUES($1) ON CONFLICT(workplace_id) DO NOTHING',[workplace]);
  for(const key of approved.activityKeys)
   await db.query("INSERT INTO productive_work_activity_types(activity_key,kind) VALUES($1,'employment') ON CONFLICT(activity_key) DO NOTHING",[key]);
  if(!await employmentContentReady(db))throw Error('employment_registry_identity_conflict');
  await db.query('COMMIT');
 }catch(error){await db.query('ROLLBACK');throw error;}
}

/** Verify actual connected privileges; env labels do not establish DB authority. */
export async function requireProductionRegistryReadOnly(db:pg.PoolClient){
 const r=await db.query<{writable:boolean}>(`SELECT
  has_table_privilege(current_user,'productive_work_activity_types','INSERT')
  OR has_table_privilege(current_user,'productive_work_activity_types','UPDATE')
  OR has_table_privilege(current_user,'productive_work_activity_types','DELETE')
  OR has_table_privilege(current_user,'employment_workplaces','INSERT')
  OR has_table_privilege(current_user,'employment_workplaces','UPDATE')
  OR has_table_privilege(current_user,'employment_workplaces','DELETE') AS writable`);
 if(r.rows[0]?.writable!==false)throw Error('production_employment_registry_role_writable');
}

/** Opt-in and the same loopback-database restrictions as guarded migration. */
export function requireLocalEmploymentSync(env:NodeJS.ProcessEnv=process.env){
 if(env.NODE_ENV!=='development'||env.EMPLOYMENT_DEV_REGISTRY_SYNC!=='1'||
   !['127.0.0.1','localhost','::1'].includes(env.API_HOST??'127.0.0.1')||!env.DATABASE_URL)
  throw Error('employment_dev_registry_sync_forbidden');
 const url=new URL(env.DATABASE_URL);
 if(!['postgres:','postgresql:'].includes(url.protocol)||
   !['127.0.0.1','localhost','[::1]'].includes(url.hostname)||
   ['host','hostaddr','port','database','dbname'].some(key=>url.searchParams.has(key)))
  throw Error('employment_dev_registry_sync_local_database_required');
 const database=decodeURIComponent(url.pathname.slice(1));
 if(!database||['postgres','template0','template1'].includes(database))
  throw Error('employment_dev_registry_sync_explicit_database_required');
 return database;
}

export async function initializeEmploymentRegistry(db:pg.PoolClient,env:NodeJS.ProcessEnv=process.env){
 if(!await employmentStructuralReady(db))throw Error('employment_foundation_missing_run_employment_migrate');
 if(env.EMPLOYMENT_DEV_REGISTRY_SYNC==='1'){
  const expected=requireLocalEmploymentSync(env);
  const target=await db.query<{database:string}>('SELECT current_database() AS database');
  if(target.rows[0]?.database!==expected)throw Error('employment_dev_registry_sync_database_mismatch');
  await syncApprovedEmploymentRegistries(db);
 }else if(env.NODE_ENV==='production'){
  await requireProductionRegistryReadOnly(db);
 }
 if(!await employmentContentReady(db))throw Error('employment_registry_content_missing_run_employment_register');
}

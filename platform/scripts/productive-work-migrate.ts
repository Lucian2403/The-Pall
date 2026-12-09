/** Explicit local J2 migration. Stop all writers and verify a restorable backup.
 * Both additive schemas install atomically; no synthetic work is created. */
import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {migrateWorkPersistence,migrateWorkAccounting} from '../apps/api/src/productive-work-migration.ts';
import {developerToolsEnabled} from '../apps/api/src/developer-timing.ts';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required');
if(!developerToolsEnabled())throw Error('Local non-production work migration only');
if(!process.argv.includes('--writers-stopped-backup-verified'))throw Error('Explicit --writers-stopped-backup-verified required');
const url=new URL(process.env.DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Local PostgreSQL target required');
const root=resolve(import.meta.dirname,'../db/migrations');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    const existing=(await db.query(`SELECT to_regclass('player_character_work_detail') IS NOT NULL AS detail,
      to_regclass('player_character_work_receipts') IS NOT NULL AS receipts,
      to_regclass('player_character_work_effects') IS NOT NULL AS effects`)).rows[0];
    if(existing.receipts!==existing.effects||existing.receipts&&!existing.detail)
      throw Error('work_accounting_schema_incomplete');
    // Once work exists the 0031 installer must not be rerun; the versioned
    // accounting installer validates the already-installed schema on retry.
    const persistence=existing.detail&&existing.receipts
      ?{installed:false,workActivated:false}
      :await migrateWorkPersistence(db,readFileSync(resolve(root,'0031_productive_work_persistence.sql'),'utf8'));
    const accounting=await migrateWorkAccounting(db,readFileSync(resolve(root,'0032_productive_work_accounting.sql'),'utf8'));
    await db.query('COMMIT');
    console.log('PASS: local work persistence/accounting ready',{persistence,accounting});
  }catch(error){await db.query('ROLLBACK');throw error;}
  finally{db.release();}
}finally{await pool.end();}

/** Explicit non-production J1.3 cutover. Stop all API writers and verify a backup first.
 * Do not use on a live game until the coordinated J1.4/J1.5 release gate. */
import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {migrateConditionRuntime} from '../apps/api/src/character-condition-runtime-migration.ts';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required');
if(process.env.NODE_ENV==='production')throw Error('Production condition runtime migration is not authorized');
if(!process.argv.includes('--writers-stopped-backup-verified'))throw Error('Explicit --writers-stopped-backup-verified required');
const root=resolve(import.meta.dirname,'../db/migrations');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    const result=await migrateConditionRuntime(db,readFileSync(resolve(root,'0029_character_condition.sql'),'utf8'),
      readFileSync(resolve(root,'0030_character_condition_runtime.sql'),'utf8'));
    await db.query('COMMIT');
    console.log('PASS: condition runtime cutover',result);
  }catch(error){await db.query('ROLLBACK');throw error;}
  finally{db.release();}
}finally{await pool.end();}

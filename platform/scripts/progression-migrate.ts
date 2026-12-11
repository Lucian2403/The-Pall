/** Explicit local P3 activation. No production target or automatic migration. */
import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {developerToolsEnabled} from '../apps/api/src/developer-timing.ts';
import {migrateProgression} from '../apps/api/src/character-progression-migration.ts';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required');
if(!developerToolsEnabled())throw Error('Local non-production progression migration only');
const url=new URL(process.env.DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Local PostgreSQL target required');
const flags=process.argv.slice(2);
const activate=flags.includes('--activate');
if(activate){
  if(flags.length!==2||!flags.includes('--writers-stopped-backup-verified'))
    throw Error('Activation requires --activate --writers-stopped-backup-verified');
}else if(flags.length!==1||flags[0]!=='--check')throw Error('Use --check or explicit activation flags');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    const result=await migrateProgression(db,
      readFileSync(resolve(import.meta.dirname,'../db/migrations/0033_authoritative_progression.sql'),'utf8'),activate);
    await db.query(activate?'COMMIT':'ROLLBACK');
    console.log(activate?'PASS: local progression ready':'PASS: progression preflight (no writes)',result);
  }catch(error){await db.query('ROLLBACK');throw error;}
  finally{db.release();}
}finally{await pool.end();}

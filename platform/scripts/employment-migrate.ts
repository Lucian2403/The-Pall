import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {developerToolsEnabled} from '../apps/api/src/developer-timing.ts';
import {migrateEmployment} from '../apps/api/src/employment-migration.ts';
if(!process.env.DATABASE_URL||!developerToolsEnabled())throw Error('Local non-production employment migration only');
const url=new URL(process.env.DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Local PostgreSQL target required');
// A deliberately named isolated clone, never the default owner save.
if(!url.pathname.startsWith('/pall_coal_qa'))throw Error('Use an isolated database named pall_coal_qa...');
const flags=process.argv.slice(2),activate=flags.includes('--activate');
if(activate?(flags.length!==2||!flags.includes('--writers-stopped-backup-verified')):(flags.length!==1||flags[0]!=='--check'))
 throw Error('Use --check or --activate --writers-stopped-backup-verified');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const result=await migrateEmployment(db,readFileSync(resolve(import.meta.dirname,'../db/migrations/0034_coal_employment.sql'),'utf8'),activate);
  await db.query(activate?'COMMIT':'ROLLBACK');
  console.log(activate?'Employment schema ready':'Employment preflight (no writes)',result);
 }catch(error){await db.query('ROLLBACK');throw error;}
 finally{db.release();}
}finally{await pool.end();}

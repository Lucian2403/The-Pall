import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {developerToolsEnabled} from '../apps/api/src/developer-timing.ts';
import {migrateEmployment} from '../apps/api/src/employment-migration.ts';
if(!process.env.DATABASE_URL||!developerToolsEnabled())throw Error('Local non-production employment migration only');
const url=new URL(process.env.DATABASE_URL);
if(!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname))
 throw Error('Local PostgreSQL target required');
if(['host','hostaddr','port','database','dbname'].some(key=>url.searchParams.has(key)))
 throw Error('Use the explicit local host and database in DATABASE_URL, not query overrides');
const database=decodeURIComponent(url.pathname.slice(1));
if(!database||['template0','template1'].includes(database))throw Error('Explicit local gameplay database required');
const flags=process.argv.slice(2),activate=flags.includes('--activate');
if(activate?(flags.length!==2||!flags.includes('--writers-stopped-backup-verified')):(flags.length!==1||flags[0]!=='--check'))
 throw Error('Use --check or --activate --writers-stopped-backup-verified');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
 const db=await pool.connect();
 try{
  const target=await db.query<{database:string}>('SELECT current_database() AS database');
  if(target.rows[0]?.database!==database)throw Error('Database target mismatch');
  console.log('Employment migration target:',database);
  await db.query('BEGIN');
  // Activation runs the same prerequisite checks inside its DDL transaction.
  const result=await migrateEmployment(db,readFileSync(resolve(import.meta.dirname,'../db/migrations/0034_coal_employment.sql'),'utf8'),activate,readFileSync(resolve(import.meta.dirname,'../db/migrations/0035_employment_closure.sql'),'utf8'),readFileSync(resolve(import.meta.dirname,'../db/migrations/0036_universal_employment.sql'),'utf8'),readFileSync(resolve(import.meta.dirname,'../db/migrations/0037_delivery_records.sql'),'utf8'),readFileSync(resolve(import.meta.dirname,'../db/migrations/0038_rust_yard_salvage.sql'),'utf8'),readFileSync(resolve(import.meta.dirname,'../db/migrations/0039_morning_dressings.sql'),'utf8'));
  await db.query(activate?'COMMIT':'ROLLBACK');
  console.log(activate?'Employment schema ready':'Employment preflight (no writes)',result);
 }catch(error){await db.query('ROLLBACK');throw error;}
 finally{db.release();}
}finally{await pool.end();}

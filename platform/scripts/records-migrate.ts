import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {developerToolsEnabled} from '../apps/api/src/developer-timing.ts';
import {employmentReady,recordsReady} from '../apps/api/src/employment-store.ts';

if(!process.env.DATABASE_URL||!developerToolsEnabled())throw Error('Local non-production Records migration only');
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
  const target=(await db.query<{database:string}>('SELECT current_database() AS database')).rows[0];
  if(target?.database!==database)throw Error('Database target mismatch');
  console.log('Checking Delivery Records migration target:',database);
  await db.query('BEGIN');
  await db.query('LOCK TABLE player_characters,player_character_activity IN SHARE ROW EXCLUSIVE MODE');
  if(!await employmentReady(db))throw Error('Activate existing employment schema 0036 first');
  const active=await recordsReady(db);
  if(!active&&activate)await db.query(readFileSync(resolve(import.meta.dirname,'../db/migrations/0037_checking_delivery_records.sql'),'utf8'));
  if(activate&&!await recordsReady(db))throw Error('Records schema installation incomplete');
  await db.query(activate?'COMMIT':'ROLLBACK');
  console.log(activate?'Records schema ready':'Records preflight (no writes)',{active:activate||active,installed:activate&&!active});
 }catch(error){await db.query('ROLLBACK');throw error;}
 finally{db.release();}
}finally{await pool.end();}

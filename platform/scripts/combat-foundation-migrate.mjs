/** Additive Universal Combat Foundation migration on the same database as the API.
 * Requires the inventory migrations. Never resets currency, stage, inventory or combat records. */
import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
if(!process.env.DATABASE_URL)
  throw Error('DATABASE_URL required; run from platform with --env-file=.env');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
try{
  await db.query('BEGIN');
  await db.query(readFileSync(resolve(import.meta.dirname,'../db/migrations/0041_universal_combat_foundation.sql'),'utf8'));
  await db.query('COMMIT');
  console.log('PASS: universal combat foundation schema migrated.');
}catch(error){await db.query('ROLLBACK');throw error;}
finally{await db.end();}

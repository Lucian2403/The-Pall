/** Explicit controlled cutover; stop API writers and verify a backup first. */
import pg from 'pg';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {migrateCharacterCondition} from '../apps/api/src/character-condition-migration.ts';

if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required; run from platform with --env-file=.env');
if(process.env.NODE_ENV==='production')throw Error('J1.1 production migration is not authorized');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});
try{
  const db=await pool.connect();
  try{
    db.on('notice',notice=>console.log(notice.message));
    const schema=readFileSync(resolve(import.meta.dirname,'../db/migrations/0029_character_condition.sql'),'utf8');
    await db.query('BEGIN');
    const report=await migrateCharacterCondition(db,schema);
    await db.query('COMMIT');
    console.log('PASS: character condition migration',report);
  }catch(error){await db.query('ROLLBACK');throw error;}
  finally{db.release();}
}finally{await pool.end();}

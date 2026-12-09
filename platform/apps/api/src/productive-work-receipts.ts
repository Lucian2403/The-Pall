import type pg from 'pg';
import {workPersistenceReady} from './productive-work-store.js';

/** No receipt-backed command is available until both storage increments exist. */
export async function requireWorkAccounting(db:pg.PoolClient){
  if(!await workPersistenceReady(db))throw Error('work_persistence_schema_missing');
  const row=(await db.query<{ready:boolean}>(`SELECT to_regclass('player_character_work_receipts') IS NOT NULL
    AND to_regclass('player_character_work_effects') IS NOT NULL AS ready`)).rows[0];
  if(!row?.ready)throw Error('work_accounting_schema_missing');
}
export async function requireContinuousEffect(db:pg.PoolClient,id:string,runId:string){
  const row=await db.query(`SELECT 1 FROM player_character_work_effects
    WHERE character_id=$1 AND run_id=$2 AND effect_id=$2 AND mode='continuous'`,[id,runId]);
  if(row.rowCount!==1)throw Error('work_continuous_effect_missing');
}
export async function registerWorkEffect(db:pg.PoolClient,id:string,runId:string,effectId:string,mode:'continuous'|'immediate'){
  // The primary key is independent of mode: an identity cannot be charged
  // under both mechanisms, even with an alternative request ID.
  if((mode==='continuous')!==(runId===effectId))throw Error('work_effect_mode_conflict');
  const result=await db.query(`INSERT INTO player_character_work_effects(character_id,run_id,effect_id,mode)
    VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,[id,runId,effectId,mode]);
  if(result.rowCount!==1)throw Error('work_effect_already_committed');
}
export async function readWorkReceipt<T>(db:pg.PoolClient,id:string,requestId:string,hash:string):Promise<T|null>{
  const row=(await db.query<{request_hash:string;response:T}>(`SELECT request_hash,response
    FROM player_character_work_receipts WHERE character_id=$1 AND request_id=$2`,[id,requestId])).rows[0];
  if(!row)return null;
  if(row.request_hash!==hash)throw Error('idempotency_key_reuse');
  return row.response;
}
export async function writeWorkReceipt(db:pg.PoolClient,id:string,requestId:string,hash:string,response:unknown){
  await db.query(`INSERT INTO player_character_work_receipts(character_id,request_id,request_hash,response)
    VALUES($1,$2,$3,$4::jsonb)`,[id,requestId,hash,JSON.stringify(response)]);
}

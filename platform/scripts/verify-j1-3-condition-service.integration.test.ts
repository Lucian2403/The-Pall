/** Isolated real PostgreSQL tests for J1.3 persistence and accounting.
 * No actual character database, HTTP adapter or runtime cutover is exercised. */
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import pg from 'pg';
import {CONDITION_UNITS_PER_POINT as U,MAX_CONDITION_UNITS as MAX,type Condition,type ReserveBandSegment} from '@the-pall/game-core';
import {ConditionSession,loadConditionRecord} from '../apps/api/src/character-condition-service.ts';

const connectionString=process.env.STAGE6_TEST_DATABASE_URL;
if(!connectionString||new URL(connectionString).pathname!=='/pall_stage6_test')
  throw Error('Use only STAGE6_TEST_DATABASE_URL targeting /pall_stage6_test');
const pool=new pg.Pool({connectionString,max:4});
const schema='j13_'+randomUUID().replaceAll('-','');
const root=resolve(import.meta.dirname,'../db/migrations');
const sql=(file:string)=>readFileSync(resolve(root,file),'utf8');
const migration=sql('0030_character_condition_runtime.sql');
const base=Date.parse('2026-01-01T00:00:00Z');
const full:Condition={stamina:MAX,composure:MAX,fatigue:0,stress:0,fatigueRemainder:0,stressRemainder:0};
const depleted:Condition={stamina:0,composure:0,fatigue:MAX,stress:MAX,fatigueRemainder:0,stressRemainder:0};

async function transaction<T>(fn:(db:pg.PoolClient)=>Promise<T>):Promise<T>{
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    await db.query('SET LOCAL search_path TO '+schema);
    const result=await fn(db);
    await db.query('COMMIT');
    return result;
  }catch(error){await db.query('ROLLBACK');throw error;}
  finally{db.release();}
}
async function lock(db:pg.PoolClient,id:string){
  const row=await db.query('SELECT id FROM player_characters WHERE id=$1 FOR UPDATE',[id]);
  assert.equal(row.rowCount,1);
}
async function fixture(condition:Condition){
  const id=randomUUID();
  await transaction(async db=>{
    await db.query('INSERT INTO player_characters(id) VALUES($1)',[id]);
    await lock(db,id);
    await db.query(`INSERT INTO player_character_condition(character_id,stamina_units,composure_units,
      fatigue_units,stress_units,fatigue_remainder,stress_remainder,reconciled_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[id,condition.stamina,condition.composure,condition.fatigue,
      condition.stress,condition.fatigueRemainder,condition.stressRemainder,new Date(base)]);
  });
  return id;
}
async function run<T>(id:string,at:number,fn:(s:ConditionSession)=>Promise<T>){
  return transaction(async db=>{
    await lock(db,id);
    return fn(await ConditionSession.open(db,id,new Date(at)));
  });
}
async function read(id:string){
  return transaction(async db=>{await lock(db,id);return loadConditionRecord(db,id);});
}

before(async()=>{
  await pool.query('CREATE SCHEMA '+schema);
  await transaction(async db=>{
    await db.query('CREATE TABLE player_characters(id UUID PRIMARY KEY)');
    await db.query(sql('0027_activity_engine.sql'));
    await db.query(sql('0029_character_condition.sql'));
    await db.query(migration);
    // Test-only receipt store, matching the existing gameplay receipt pattern.
    await db.query(`CREATE TABLE synthetic_expenditure_receipts(
      character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
      request_id UUID NOT NULL, request_hash TEXT NOT NULL, response JSONB NOT NULL,
      PRIMARY KEY(character_id,request_id))`);
  });
});
after(async()=>{
  try{await pool.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');}
  finally{await pool.end();}
});

test('J13 persistence: migration is additive, repeatable, and preserves legacy runs and cursor',async()=>{
  const id=await fixture({...depleted,stressRemainder:0});
  const runId=randomUUID();
  await transaction(async db=>{
    await lock(db,id);
    await db.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at)
      VALUES($1,$2,'home.rest',$3,$4)`,[id,runId,new Date(base),new Date(base+30000)]);
    await db.query(migration);
    const row=(await db.query('SELECT * FROM player_character_activity WHERE character_id=$1',[id])).rows[0];
    assert.equal(row.run_id,runId);
    assert.equal(row.accounting_policy,'legacy');
    assert.equal(row.stopped_at,null);
    assert.equal(row.ends_at.getTime(),base+30000);
  });
  assert.deepEqual(await read(id),{condition:depleted,cursorMs:base,revision:'0'});
});

test('J13 storage: rejects out-of-range remainders and invalid terminal combinations',async()=>{
  const id=await fixture(full);
  await assert.rejects(transaction(async db=>{
    await lock(db,id);
    await db.query('UPDATE player_character_condition SET stress_remainder=4 WHERE character_id=$1',[id]);
  }),{code:'23514'});
  await assert.rejects(transaction(async db=>{
    await lock(db,id);
    await db.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at,stopped_at)
      VALUES($1,$2,'home.rest',$3,$4,$5)`,[id,randomUUID(),new Date(base),new Date(base+30000),new Date(base+1000)]);
  }),{code:'23514'});
  await assert.rejects(transaction(async db=>{
    await lock(db,id);
    await db.query(`INSERT INTO player_character_activity(character_id,run_id,activity_key,started_at,ends_at,stopped_at,completed_at,accounting_policy)
      VALUES($1,$2,'home.rest',$3,$4,$5,$4,'gradual_rest')`,[id,randomUUID(),new Date(base),new Date(base+30000),new Date(base+1000)]);
  }),{code:'23514'});
});

test('J13 accounting: persisted passive intervals equal an offline interval',async()=>{
  const a=await fixture(depleted),b=await fixture(depleted);
  for(const t of [1234,9876,60000]){
    await run(a,base+t,async s=>{s.reconcileToNow('passive');await s.flush();});
  }
  await run(b,base+60000,async s=>{s.reconcileToNow('passive');await s.flush();});
  const online=await read(a),offline=await read(b);
  assert.deepEqual(online.condition,offline.condition);
  assert.equal(online.condition.stamina,4200000);
  assert.equal(online.condition.fatigue,MAX-2520000);
  assert.equal(online.cursorMs,offline.cursorMs);
});

test('J13 accounting: partial rest, transition, and passive remainder',async()=>{
  const id=await fixture(depleted);
  await run(id,base+120000,async s=>{
    assert.equal(s.restDurationMs,900000);
    s.reconcile([{untilMs:base+60000,context:'bedRest'}]);
    s.markBoundary();
    s.reconcileToNow('passive');
    await s.flush();
  });
  const row=await read(id);
  assert.equal(row.condition.stamina,18000000+4200000);
  assert.equal(row.condition.fatigue,MAX-8400000-2520000);
  assert.equal(row.cursorMs,base+120000);
  assert.equal(row.revision,'1');
});

test('J13 accounting: legacy freeze and promised restoration at original boundary',async()=>{
  const id=await fixture(depleted);
  await run(id,base+10000,async s=>{
    s.reconcileToNow('legacyRest');
    assert.deepEqual(s.condition,depleted);
    await s.flush();
  });
  await run(id,base+60000,async s=>{
    s.reconcile([{untilMs:base+30000,context:'legacyRest'}]);
    s.restoreLegacyAtBoundary();
    s.reconcileToNow('passive');
    await s.flush();
  });
  assert.deepEqual((await read(id)).condition,full);
});

test('J13 accounting: fractional harm survives commit and subsequent session',async()=>{
  const id=await fixture({...full,stamina:U});
  for(let i=0;i<4;i++){
    await run(id,base,async s=>{
      s.reconcileToNow('passive');
      s.spendImmediate('stamina',1);
      await s.flush();
    });
    const row=await read(id);
    assert.equal(row.condition.fatigue,Math.floor((i+1)/4));
    assert.equal(row.condition.fatigueRemainder,(i+1)%4);
    assert.equal(row.condition.stamina,U-i-1);
  }
});

test('J13 accounting: rollback, retry and flush guard',async()=>{
  const id=await fixture({...full,stamina:U});
  await assert.rejects(run(id,base,async s=>{
    s.reconcileToNow('passive');s.spendImmediate('stamina',4);await s.flush();
    throw Error('simulated command failure');
  }),/simulated command failure/);
  assert.equal((await read(id)).condition.stamina,U);
  await run(id,base,async s=>{
    s.reconcileToNow('passive');s.spendImmediate('stamina',4);await s.flush();
    await assert.rejects(s.flush(),/condition_session_flushed/);
  });
  const row=await read(id);
  assert.equal(row.condition.fatigue,1);
  assert.equal(row.condition.stamina,U-4);
});

test('J13 accounting: saturation skips idle writes but discards elapsed time before spend',async()=>{
  const id=await fixture(full);
  await run(id,base+3600000,async s=>{s.reconcileToNow('passive');await s.flush();});
  assert.equal((await read(id)).revision,'0');
  await run(id,base+3600000,async s=>{
    s.reconcileToNow('passive');s.spendImmediate('stamina',10*U);await s.flush();
  });
  const row=await read(id);
  assert.equal(row.condition.stamina,90*U);
  assert.equal(row.cursorMs,base+3600000);
  await run(id,base+3600000,async s=>{s.reconcileToNow('passive');await s.flush();});
  assert.equal((await read(id)).condition.stamina,90*U);
});

test('J13 accounting: backwards clock cannot rewind the cursor',async()=>{
  const id=await fixture(depleted);
  await run(id,base+1000,async s=>{s.reconcileToNow('passive');await s.flush();});
  const before=await read(id);
  await run(id,base-1000,async s=>{
    assert.equal(s.nowMs,base+1000);
    s.reconcileToNow('passive');
    await s.flush();
  });
  assert.deepEqual(await read(id),before);
});

test('J13 accounting: physical and mental contexts suspend independently',async()=>{
  const id=await fixture(depleted);
  await run(id,base+120000,async s=>{
    s.reconcile([{untilMs:base+60000,context:'physical'}]);
    s.reconcileToNow('mental');
    await s.flush();
  });
  const row=await read(id);
  assert.equal(row.condition.stamina,4200000);
  assert.equal(row.condition.composure,4200000);
  assert.equal(row.condition.fatigue,MAX-2520000);
  assert.equal(row.condition.stress,MAX-2520000);
});


/** Test-only command boundary. There is no playable workload endpoint in J1.
 * The owner lock, receipt and condition update share one real transaction.
 * J2 must implement this guarantee at its actual workload command boundary. */
type SyntheticExpenditure =
  | {requestId:string;mode:'immediate';costUnits:number}
  | {requestId:string;mode:'continuous';segments:readonly ReserveBandSegment[]};
async function commitSynthetic(id:string,command:SyntheticExpenditure,fail=false){
  const keys=Object.keys(command).sort().join(',');
  if((command.mode==='immediate'&&keys!=='costUnits,mode,requestId')||
    (command.mode==='continuous'&&keys!=='mode,requestId,segments')||
    !['immediate','continuous'].includes(command.mode))throw Error('ambiguous_expenditure');
  const hash=createHash('sha256').update(JSON.stringify(command)).digest('hex');
  return transaction(async db=>{
    await lock(db,id);
    const existing=(await db.query('SELECT request_hash,response FROM synthetic_expenditure_receipts WHERE character_id=$1 AND request_id=$2',[id,command.requestId])).rows[0];
    if(existing){
      if(existing.request_hash!==hash)throw Error('idempotency_key_reuse');
      return existing.response as {condition:Condition;revision:string};
    }
    const s=await ConditionSession.open(db,id,new Date(base));
    s.reconcileToNow('passive');
    if(command.mode==='immediate')s.spendImmediate('stamina',command.costUnits);
    else s.accrueContinuous('stamina',command.segments);
    const row=await s.flush();
    const response={condition:row.condition,revision:row.revision};
    await db.query('INSERT INTO synthetic_expenditure_receipts(character_id,request_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)',
      [id,command.requestId,hash,JSON.stringify(response)]);
    if(fail)throw Error('simulated_expenditure_failure');
    return response;
  });
}

test('J1.5 synthetic committed expenditure: parallel duplicate, conflicting mechanism, and atomic rollback/retry',async()=>{
  const id=await fixture({...full,stamina:10*U});
  const immediate={requestId:randomUUID(),mode:'immediate' as const,costUnits:20*U};
  const continuous={requestId:randomUUID(),mode:'continuous' as const,segments:[{reserveUnits:0,elapsedMs:60000}]};
  await assert.rejects(commitSynthetic(id,{...immediate,segments:continuous.segments} as SyntheticExpenditure),/ambiguous_expenditure/);
  assert.equal((await read(id)).condition.stamina,10*U);
  const receipts=await Promise.all(Array.from({length:4},()=>commitSynthetic(id,immediate)));
  for(const receipt of receipts)assert.deepEqual(receipt,receipts[0]);
  assert.equal(receipts[0].condition.stamina,0);
  assert.equal(receipts[0].condition.fatigue,7.5*U);
  assert.equal(receipts[0].revision,'1');
  assert.equal((await read(id)).revision,'1');
  await assert.rejects(commitSynthetic(id,{...continuous,requestId:immediate.requestId}),/idempotency_key_reuse/);
  await assert.rejects(commitSynthetic(id,continuous,true),/simulated_expenditure_failure/);
  assert.equal((await read(id)).condition.fatigue,7.5*U);
  const again=await Promise.all([commitSynthetic(id,continuous),commitSynthetic(id,continuous)]);
  assert.deepEqual(again[0],again[1]);
  assert.equal(again[0].condition.fatigue,12.5*U);
  assert.equal(again[0].condition.composure,MAX);
  assert.equal(again[0].condition.stress,0);
  assert.equal((await read(id)).revision,'2');
  // Replaying a historical receipt does not reapply the original spend.
  assert.deepEqual(await commitSynthetic(id,immediate),receipts[0]);
  assert.equal((await read(id)).condition.fatigue,12.5*U);
  const count=await transaction(async db=>db.query('SELECT 1 FROM synthetic_expenditure_receipts WHERE character_id=$1',[id]));
  assert.equal(count.rowCount,2);
});

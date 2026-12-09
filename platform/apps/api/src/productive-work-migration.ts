import type pg from 'pg';
import {validateConditionHandoffs} from './character-condition-migration.js';

/** Schema installation only. Caller must stop writers, verify backup, and
 * own the transaction. Do not initialize work or move any condition cursor. */
export async function migrateWorkPersistence(db:pg.PoolClient,schema:string){
  await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
  await db.query('LOCK TABLE player_character_tutorial_home,player_character_activity,player_character_city_travel,player_character_condition IN SHARE ROW EXCLUSIVE MODE');
  const ready=await db.query(`SELECT 1 FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name='player_character_condition'
      AND column_name='runtime_active' AND column_default='true'`);
  if(!ready.rowCount)throw Error('condition_runtime_not_activated');
  await validateConditionHandoffs(db);
  const invalid=await db.query(`SELECT c.id FROM player_characters c
    LEFT JOIN player_character_condition k ON k.character_id=c.id
    WHERE c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
      AND (k.character_id IS NULL OR NOT k.runtime_active)`);
  if(invalid.rowCount)throw Error('condition_runtime_inconsistent');
  const existing=(await db.query("SELECT to_regclass('player_character_work_detail') AS name")).rows[0].name;
  // A retry while dormant is safe. Never run this installer once work exists;
  // subsequent versioned migrations must handle populated work explicitly.
  if(existing){
    const work=await db.query("SELECT 1 FROM player_character_activity WHERE accounting_policy='productive_work' LIMIT 1");
    if(work.rowCount)throw Error('productive_work_records_present');
    const detail=await db.query('SELECT 1 FROM player_character_work_detail LIMIT 1');
    if(detail.rowCount)throw Error('productive_work_records_present');
  }
  await db.query(schema);
  return {installed:!existing,workActivated:false};
}

/** Install receipt storage after 0031, under the same stopped-writer gate.
 * No historical work can be given a fabricated accounting identity. */
export async function migrateWorkAccounting(db:pg.PoolClient,schema:string){
  await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
  await db.query('LOCK TABLE player_character_tutorial_home,player_character_activity,player_character_city_travel,player_character_condition IN SHARE ROW EXCLUSIVE MODE');
  const ready=await db.query(`SELECT
    to_regclass('player_character_work_detail') IS NOT NULL AND EXISTS(
      SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema()
      AND table_name='player_character_condition' AND column_name='runtime_active'
      AND column_default='true') AS ready`);
  if(!ready.rows[0].ready)throw Error('work_persistence_schema_missing');
  await validateConditionHandoffs(db);
  const inactive=await db.query(`SELECT c.id FROM player_characters c
    LEFT JOIN player_character_condition k ON k.character_id=c.id
    WHERE c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
      AND (k.character_id IS NULL OR NOT k.runtime_active)`);
  if(inactive.rowCount)throw Error('condition_runtime_inconsistent');
  const existing=(await db.query(`SELECT to_regclass('player_character_productive_work_receipts') IS NOT NULL AS receipts,
    to_regclass('player_character_work_effects') IS NOT NULL AS effects`)).rows[0];
  if(existing.receipts!==existing.effects)throw Error('work_accounting_schema_incomplete');
  if(!existing.receipts){
    const active=await db.query("SELECT 1 FROM player_character_activity WHERE accounting_policy='productive_work' LIMIT 1");
    if(active.rowCount)throw Error('productive_work_records_present');
  }
  await db.query(schema);
  return {installed:!existing.receipts,workActivated:false};
}

/** J2.5 installation boundary. Both versions are one transaction. An already
 * installed pair is validated without rerunning 0031 over populated work. */
export async function migrateProductiveWork(db:pg.PoolClient,persistenceSchema:string,accountingSchema:string){
  await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
  const existing=(await db.query(`SELECT to_regclass('player_character_work_detail') IS NOT NULL AS detail,
    to_regclass('player_character_productive_work_receipts') IS NOT NULL AS receipts,
    to_regclass('player_character_work_effects') IS NOT NULL AS effects`)).rows[0];
  if(existing.receipts!==existing.effects||existing.receipts&&!existing.detail)
    throw Error('work_accounting_schema_incomplete');
  const persistence=existing.detail&&existing.receipts
    ?{installed:false,workActivated:false}
    :await migrateWorkPersistence(db,persistenceSchema);
  const accounting=await migrateWorkAccounting(db,accountingSchema);
  if(existing.receipts){
    // Refuse to bless partial upgrades or existing rows with missing effects.
    const invalid=await db.query(`SELECT d.character_id FROM player_character_work_detail d
      JOIN player_character_activity a USING(character_id)
      LEFT JOIN player_character_condition k USING(character_id)
      WHERE NOT EXISTS(SELECT 1 FROM player_character_work_effects e
        WHERE e.character_id=d.character_id AND e.run_id=d.run_id AND e.effect_id=d.run_id AND e.mode='continuous')
        OR (d.checkpoint_id IS NOT NULL AND d.checkpoint_resolved IS DISTINCT FROM EXISTS(
          SELECT 1 FROM player_character_work_effects e WHERE e.character_id=d.character_id
            AND e.run_id=d.run_id AND e.effect_id=d.checkpoint_id AND e.mode='immediate'))
        OR k.character_id IS NULL OR NOT k.runtime_active
        OR (d.phase NOT IN ('completed','abandoned') AND
          floor(extract(epoch FROM k.reconciled_at)*1000)<>d.cursor_ms)`);
    if(invalid.rowCount)throw Error('work_accounting_inconsistent');
  }
  return {persistence,accounting};
}

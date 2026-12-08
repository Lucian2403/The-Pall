import type pg from 'pg';
import {migrateCharacterCondition,validateConditionHandoffs} from './character-condition-migration.js';

/** Controlled J1.3 cutover. API writers MUST be stopped and a consistent
 * backup verified. The caller owns a single transaction. No old recovery
 * is awarded: the new cursor begins at the explicit cutover boundary. */
export async function migrateConditionRuntime(db:pg.PoolClient,legacySchema:string,runtimeSchema:string){
  await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
  await db.query('LOCK TABLE player_character_tutorial_home,player_character_activity,player_character_city_travel IN SHARE ROW EXCLUSIVE MODE');
  const active=(await db.query<{active:boolean}>(`SELECT EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema()
      AND table_name='player_character_condition' AND column_name='runtime_active' AND column_default='true'
  ) AS active`)).rows[0].active;
  if(active){
    // Reapplying storage constraints is safe; never move an already-active cursor.
    await db.query(runtimeSchema);
    await validateConditionHandoffs(db);
    const invalid=await db.query(`SELECT c.id FROM player_characters c
      LEFT JOIN player_character_condition k ON k.character_id=c.id
      WHERE c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
        AND (k.character_id IS NULL OR NOT k.runtime_active)`);
    if(invalid.rowCount)throw Error('condition_runtime_inconsistent');
    return {activated:0,alreadyActive:true};
  }
  // Validate/backfill and settle due legacy commitments before changing accounting.
  const legacy=await migrateCharacterCondition(db,legacySchema);
  await db.query(runtimeSchema);
  const at=new Date(legacy.cutover);
  const activated=await db.query(`UPDATE player_character_condition
    SET runtime_active=TRUE,reconciled_at=GREATEST(reconciled_at,$1),revision=revision+1
    WHERE NOT runtime_active`,[at]);
  await db.query('ALTER TABLE player_character_condition ALTER COLUMN runtime_active SET DEFAULT TRUE');
  return {activated:activated.rowCount??0,alreadyActive:false,cutover:legacy.cutover,legacy};
}

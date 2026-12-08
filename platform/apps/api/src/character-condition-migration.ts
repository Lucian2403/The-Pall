import type pg from 'pg';
import {initializeCharacterCondition} from './character-condition-store.js';
import {settleLegacyActivity} from './activity-engine.js';

/** Report invalid handoffs without deleting or guessing at legacy progression.
 * Called only after the condition table exists and gameplay writers are locked. */
export async function validateConditionHandoffs(db:pg.PoolClient){
  const invalid=await db.query<{id:string;reason:string}>(`SELECT c.id,
    CASE
      WHEN k.character_id IS NOT NULL AND NOT (c.tutorial_stage=8 AND c.tutorial_status='COMPLETED')
        THEN 'orphan_condition_record'
      WHEN c.tutorial_stage<>8 OR c.tutorial_status<>'COMPLETED' THEN 'tutorial_not_completed'
      WHEN c.origin NOT IN ('Millhand','Bellrunner','Stitcher') THEN 'unsupported_origin'
      WHEN h.character_id IS NULL THEN 'missing_home'
      WHEN h.state->>'phase' IS DISTINCT FROM 'COMPLETE' THEN 'home_not_complete'
      WHEN h.state->>'homeId' IS DISTINCT FROM 'starter-rented-room' THEN 'invalid_home_id'
      WHEN h.state->>'origin' IS DISTINCT FROM c.origin THEN 'home_origin_mismatch'
      ELSE 'invalid_handoff'
    END AS reason
    FROM player_characters c
    LEFT JOIN player_character_tutorial_home h ON h.character_id=c.id
    LEFT JOIN player_character_condition k ON k.character_id=c.id
    WHERE (c.tutorial_status='COMPLETED' OR h.state->>'phase'='COMPLETE' OR k.character_id IS NOT NULL)
      AND NOT COALESCE(c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
        AND c.origin IN ('Millhand','Bellrunner','Stitcher')
        AND h.state->>'phase'='COMPLETE' AND h.state->>'homeId'='starter-rented-room'
        AND h.state->>'origin'=c.origin,FALSE)
    ORDER BY c.id`);
  if(invalid.rowCount)throw Error('Invalid completed Home/condition pairs: '+invalid.rows.map(r=>r.id+' ('+r.reason+')').join(', '));
}

/** Controlled cutover only. Caller owns a transaction and has stopped API writers.
 * The runner and integration tests use exactly the same migration. */
export async function migrateCharacterCondition(db:pg.PoolClient,schema:string){
  await db.query('LOCK TABLE player_characters IN SHARE ROW EXCLUSIVE MODE');
  await db.query('LOCK TABLE player_character_tutorial_home,player_character_activity,player_character_city_travel IN SHARE ROW EXCLUSIVE MODE');
  const existing=await db.query("SELECT to_regclass('player_character_condition') AS name");
  if(existing.rows[0]?.name){
    const activated=await db.query("SELECT 1 FROM player_character_condition k WHERE (to_jsonb(k)->>'runtime_active')::boolean IS TRUE LIMIT 1");
    const activeDefault=await db.query(`SELECT 1 FROM information_schema.columns
      WHERE table_schema=current_schema() AND table_name='player_character_condition'
        AND column_name='runtime_active' AND column_default='true'`);
    if(activated.rowCount||activeDefault.rowCount)throw Error('condition_runtime_already_active');
  }
  await db.query(schema);
  const at=(await db.query<{now:Date}>('SELECT clock_timestamp() AS now')).rows[0].now;
  await validateConditionHandoffs(db);
  const incompatible=await db.query<{id:string}>(`SELECT c.id FROM player_characters c
    LEFT JOIN player_character_activity a ON a.character_id=c.id
    LEFT JOIN player_character_city_travel t ON t.character_id=c.id
    WHERE ((a.character_id IS NOT NULL OR t.character_id IS NOT NULL)
      AND (c.tutorial_stage<>8 OR c.tutorial_status<>'COMPLETED'))
      OR (a.character_id IS NOT NULL AND (a.activity_key<>'home.rest'
        OR (a.completed_at IS NULL AND t.character_id IS NOT NULL
          AND (t.current_location_id<>'starter-rented-room' OR t.destination_id IS NOT NULL))))
    ORDER BY c.id`);
  if(incompatible.rowCount)throw Error('Invalid legacy activity/travel records: '+incompatible.rows.map(r=>r.id).join(', '));
  const characters=await db.query<{id:string}>(`SELECT id FROM player_characters
    WHERE tutorial_stage=8 AND tutorial_status='COMPLETED' ORDER BY id FOR UPDATE`);
  let initialized=0;
  for(const {id} of characters.rows){
    if(await initializeCharacterCondition(db,id,at))initialized++;
  }
  // Due legacy rests settle through the existing hook and notification transaction.
  const due=await db.query<{character_id:string}>(`SELECT character_id FROM player_character_activity
    WHERE completed_at IS NULL AND ends_at<=$1 ORDER BY character_id`,[at]);
  for(const {character_id:id} of due.rows)await settleLegacyActivity(db,id,at);
  return {initialized,existing:characters.rows.length-initialized,settled:due.rows.length,cutover:at.toISOString()};
}

-- J1.1: one Free Play condition owner. Run condition:migrate with gameplay writers stopped.
-- 1 point = 1,260,000 units; base rates have integral increments per millisecond.
CREATE TABLE IF NOT EXISTS player_character_condition (
 character_id UUID PRIMARY KEY REFERENCES player_characters(id) ON DELETE CASCADE,
 stamina_units INTEGER NOT NULL CHECK(stamina_units BETWEEN 0 AND 126000000),
 composure_units INTEGER NOT NULL CHECK(composure_units BETWEEN 0 AND 126000000),
 fatigue_units INTEGER NOT NULL CHECK(fatigue_units BETWEEN 0 AND 126000000),
 stress_units INTEGER NOT NULL CHECK(stress_units BETWEEN 0 AND 126000000),
 reconciled_at TIMESTAMPTZ NOT NULL,
 revision BIGINT NOT NULL DEFAULT 0 CHECK(revision>=0)
);

-- Exact decimal conversion; absent legacy fields alone use the old Home fallback.
CREATE OR REPLACE FUNCTION pall_condition_units(
 value JSONB, fallback INTEGER, owner_id UUID, resource_name TEXT
) RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
 points NUMERIC;
 units NUMERIC;
BEGIN
 IF value IS NULL THEN
  RAISE NOTICE 'Condition fallback: character %, field %, points %', owner_id, resource_name, fallback;
  points := fallback;
 ELSE
  IF jsonb_typeof(value) <> 'number' THEN
   RAISE EXCEPTION 'Invalid condition: character %, field %', owner_id, resource_name;
  END IF;
  points := (value #>> '{}')::NUMERIC;
 END IF;
 IF points < 0 OR points > 100 THEN
  RAISE EXCEPTION 'Out-of-range condition: character %, field %', owner_id, resource_name;
 END IF;
 units := round(points * 1260000);
 IF units <> points * 1260000 THEN
  RAISE NOTICE 'Condition precision: character %, field %, original %, stored units %', owner_id, resource_name, points, units;
 END IF;
 RETURN units::INTEGER;
END;
$$;

-- Same initializer for backfill and Stage VIII handoff, under the character lock.
CREATE OR REPLACE FUNCTION pall_initialize_character_condition(owner_id UUID, cutover TIMESTAMPTZ)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
 saved JSONB;
 condition_data JSONB;
 inserted INTEGER;
BEGIN
 SELECT h.state INTO saved
 FROM player_characters c JOIN player_character_tutorial_home h ON h.character_id=c.id
 WHERE c.id=owner_id AND c.tutorial_stage=8 AND c.tutorial_status='COMPLETED'
  AND c.origin IN ('Millhand','Bellrunner','Stitcher')
  AND h.state->>'phase'='COMPLETE' AND h.state->>'homeId'='starter-rented-room'
  AND h.state->>'origin'=c.origin;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'Invalid completed Home handoff: character %', owner_id;
 END IF;
 IF EXISTS(SELECT 1 FROM player_character_condition WHERE character_id=owner_id) THEN
  RETURN FALSE;
 END IF;
 condition_data := saved->'condition';
 IF condition_data IS NOT NULL AND jsonb_typeof(condition_data)<>'object' THEN
  RAISE EXCEPTION 'Invalid condition object: character %', owner_id;
 END IF;
 INSERT INTO player_character_condition(character_id,stamina_units,composure_units,fatigue_units,stress_units,reconciled_at)
 VALUES(owner_id,
  pall_condition_units(condition_data->'stamina',90,owner_id,'stamina'),
  pall_condition_units(condition_data->'composure',80,owner_id,'composure'),
  pall_condition_units(condition_data->'fatigue',0,owner_id,'fatigue'),
  pall_condition_units(condition_data->'stress',0,owner_id,'stress'),
  cutover)
 ON CONFLICT(character_id) DO NOTHING;
 GET DIAGNOSTICS inserted = ROW_COUNT;
 RETURN inserted=1;
END;
$$;

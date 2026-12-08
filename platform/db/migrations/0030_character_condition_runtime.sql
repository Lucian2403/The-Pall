-- J1.3 candidate: additive storage only. Does not activate recovery or move any cursor.
-- Existing rows and fixed-rest commitments retain their original semantics.
ALTER TABLE player_character_condition
  ADD COLUMN IF NOT EXISTS runtime_active BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS fatigue_remainder SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stress_remainder SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE player_character_activity
  ADD COLUMN IF NOT EXISTS stopped_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS accounting_policy TEXT NOT NULL DEFAULT 'legacy';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='player_character_condition'::regclass AND conname='condition_fatigue_remainder_valid') THEN
    ALTER TABLE player_character_condition ADD CONSTRAINT condition_fatigue_remainder_valid
      CHECK (fatigue_remainder BETWEEN 0 AND 3 AND (fatigue_units < 126000000 OR fatigue_remainder = 0));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='player_character_condition'::regclass AND conname='condition_stress_remainder_valid') THEN
    ALTER TABLE player_character_condition ADD CONSTRAINT condition_stress_remainder_valid
      CHECK (stress_remainder BETWEEN 0 AND 3 AND (stress_units < 126000000 OR stress_remainder = 0));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='player_character_activity'::regclass AND conname='activity_accounting_policy_valid') THEN
    ALTER TABLE player_character_activity ADD CONSTRAINT activity_accounting_policy_valid
      CHECK (accounting_policy IN ('legacy','gradual_rest'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='player_character_activity'::regclass AND conname='activity_stop_valid') THEN
    ALTER TABLE player_character_activity ADD CONSTRAINT activity_stop_valid
      CHECK (stopped_at IS NULL OR (accounting_policy='gradual_rest' AND activity_key='home.rest'
        AND completed_at IS NULL AND stopped_at >= started_at AND stopped_at < ends_at));
  END IF;
END $$;

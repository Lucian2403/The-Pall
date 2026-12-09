-- J2.3: durable command receipts and one accounting mode per effect.
-- Both survive replacement of the current activity slot. Character deletion
-- cascades; Stage VIII developer rewind deletes these explicitly.
CREATE TABLE IF NOT EXISTS player_character_productive_work_receipts (
  character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
  request_id UUID NOT NULL,
  request_hash TEXT NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  response JSONB NOT NULL CHECK (jsonb_typeof(response)='object'),
  PRIMARY KEY(character_id,request_id)
);

CREATE TABLE IF NOT EXISTS player_character_work_effects (
  character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
  run_id UUID NOT NULL,
  effect_id UUID NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('continuous','immediate')),
  PRIMARY KEY(character_id,run_id,effect_id),
  -- The base workload identity is the run ID; the separately committed
  -- immediate action identity is its immutable checkpoint ID.
  CHECK ((mode='continuous' AND effect_id=run_id)
    OR (mode='immediate' AND effect_id<>run_id))
);

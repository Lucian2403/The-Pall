-- Universal Combat Foundation persistence. Additive and idempotent.
-- Extends the existing item/equipment system (no second weapon catalogue) and
-- stores combat consequences that outlive an encounter. Never resets currency,
-- inventory, stage, onboarding combat or clinic records.

-- Combat profile data lives on the existing item definition.
ALTER TABLE pall_item_definitions
 ADD COLUMN IF NOT EXISTS combat_profile JSONB;
ALTER TABLE pall_item_definitions
 DROP CONSTRAINT IF EXISTS pall_item_combat_profile_valid;
ALTER TABLE pall_item_definitions
 ADD CONSTRAINT pall_item_combat_profile_valid
 CHECK(combat_profile IS NULL OR
   (jsonb_typeof(combat_profile)='object' AND
    combat_profile->>'kind' IN ('weapon','armour','ammunition')));

-- Wear is fractional (armour loses 0.2 per absorbed point), so durability must
-- keep decimals. Existing whole-number values are preserved exactly.
ALTER TABLE player_character_item_instances
 ALTER COLUMN current_durability TYPE DOUBLE PRECISION
 USING current_durability::double precision;

-- Loaded ammunition and malfunction belong to the weapon instance, not the pack.
ALTER TABLE player_character_item_instances
 ADD COLUMN IF NOT EXISTS loaded_ammo INTEGER,
 ADD COLUMN IF NOT EXISTS loaded_ammo_type TEXT,
 ADD COLUMN IF NOT EXISTS malfunction BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE player_character_item_instances
 DROP CONSTRAINT IF EXISTS pall_item_loaded_ammo_valid;
ALTER TABLE player_character_item_instances
 ADD CONSTRAINT pall_item_loaded_ammo_valid
 CHECK(loaded_ammo IS NULL OR loaded_ammo BETWEEN 0 AND 1000);

-- Injuries and bleeding persist until treated.
CREATE TABLE IF NOT EXISTS player_character_combat_wounds(
  character_id UUID PRIMARY KEY REFERENCES player_characters(id) ON DELETE CASCADE,
  revision BIGINT NOT NULL DEFAULT 0 CHECK(revision>=0),
  injuries JSONB NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(injuries)='array'),
  bleeds JSONB NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(bleeds)='array'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One active-or-settled universal encounter per character.
CREATE TABLE IF NOT EXISTS player_character_universal_combat(
  character_id UUID PRIMARY KEY REFERENCES player_characters(id) ON DELETE CASCADE,
  revision BIGINT NOT NULL DEFAULT 0 CHECK(revision>=0),
  state JSONB NOT NULL CHECK(jsonb_typeof(state)='object'),
  history JSONB NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(history)='array'),
  status TEXT NOT NULL CHECK(status IN ('active','settled')),
  outcome TEXT CHECK(outcome IS NULL OR outcome IN ('victory','defeat','escaped')),
  settlement JSONB,
  settled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Defeat recovery (Addendum A3): a defeated player in a city encounter chooses where to wake up.
ALTER TABLE player_character_universal_combat
 ADD COLUMN IF NOT EXISTS recovery_state TEXT NOT NULL DEFAULT 'none'
   CHECK(recovery_state IN ('none','pending','recovered')),
 ADD COLUMN IF NOT EXISTS recovery_choice TEXT
   CHECK(recovery_choice IS NULL OR recovery_choice IN ('home','clinic')),
 ADD COLUMN IF NOT EXISTS practice BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS player_character_universal_combat_receipts(
  character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
  request_id UUID NOT NULL,
  request_hash TEXT NOT NULL,
  response JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(character_id,request_id)
);

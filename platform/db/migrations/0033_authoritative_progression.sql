-- P3 local-only: install and backfill inside the same stopped-writer transaction.
-- Existing character grants remain tutorial provenance, not an XP/level ledger.
CREATE TABLE player_character_progression (
  character_id UUID PRIMARY KEY REFERENCES player_characters(id) ON DELETE CASCADE,
  revision BIGINT NOT NULL DEFAULT 0 CHECK (revision >= 0),
  state JSONB NOT NULL CHECK (jsonb_typeof(state) = 'object'
    AND state ?& ARRAY['xp','rank','routeGrant']
    AND jsonb_typeof(state->'xp') = 'object'
    AND jsonb_typeof(state->'rank') = 'object')
);

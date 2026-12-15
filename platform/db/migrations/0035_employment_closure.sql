-- Closure: retain immutable settled contracts and exact public command receipts.
-- Existing lastResult may lack its original contract, already discarded by 0034.
-- Preserve available historical facts without manufacturing unavailable terms.
CREATE TABLE player_character_employment_history (
 character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
 contract_id UUID NOT NULL,
 run_id UUID NOT NULL,
 acceptance_episode UUID,
 contract JSONB CHECK(contract IS NULL OR jsonb_typeof(contract)='object'),
 result JSONB NOT NULL CHECK(jsonb_typeof(result)='object'),
 qualification JSONB CHECK(qualification IS NULL OR jsonb_typeof(qualification)='object'),
 settled_at TIMESTAMPTZ,
 legacy BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(character_id,contract_id),
 UNIQUE(character_id,run_id),
 CHECK(legacy OR (contract IS NOT NULL AND qualification IS NOT NULL AND acceptance_episode IS NOT NULL AND settled_at IS NOT NULL)),
 CHECK(contract IS NULL OR (contract->'identity'->>'characterId' IS NOT DISTINCT FROM character_id::text AND contract->'identity'->>'contractId' IS NOT DISTINCT FROM contract_id::text)),
 CHECK(result->>'contractId' IS NOT DISTINCT FROM contract_id::text AND result->>'runId' IS NOT DISTINCT FROM run_id::text)
);
ALTER TABLE player_character_employment_receipts ADD COLUMN response JSONB CHECK(response IS NULL OR jsonb_typeof(response)='object');
INSERT INTO player_character_employment_history(character_id,contract_id,run_id,result,legacy)
 SELECT character_id,(state->'lastResult'->>'contractId')::uuid,(state->'lastResult'->>'runId')::uuid,state->'lastResult',TRUE
 FROM player_character_employment WHERE jsonb_typeof(state->'lastResult')='object';
-- An in-flight pre-closure acceptance already exists; do not generate a new
-- episode notification at migration. Future genuine acceptances use request UUIDs.
UPDATE player_character_employment SET state=jsonb_set(state,'{acceptanceEpisode}',state->'offers'->'accepted'->'contract'->'identity'->'contractId')
 WHERE jsonb_typeof(state->'offers'->'accepted')='object' AND state->>'acceptanceEpisode' IS NULL;

UPDATE player_character_employment SET state=jsonb_set(state,'{discoveredConditions}',jsonb_build_array(state->'offers'->'accepted'->'contract'->'identity'->>'contractId'))
 WHERE state->'offers'->'accepted'->>'phase' IN ('inspected','prepared','started') AND state->'discoveredConditions' IS NULL;

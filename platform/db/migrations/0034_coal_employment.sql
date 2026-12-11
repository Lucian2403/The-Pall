-- Coal-only additive employment state; existing activity/condition/progression owners remain authoritative.
CREATE TABLE player_character_employment (
 character_id UUID PRIMARY KEY REFERENCES player_characters(id) ON DELETE CASCADE,
 revision BIGINT NOT NULL DEFAULT 0 CHECK(revision>=0),
 state JSONB NOT NULL CHECK(jsonb_typeof(state)='object')
);
CREATE TABLE player_character_employment_receipts (
 character_id UUID NOT NULL REFERENCES player_characters(id) ON DELETE CASCADE,
 request_id UUID NOT NULL,
 request_hash TEXT NOT NULL,
 PRIMARY KEY(character_id,request_id)
);
ALTER TABLE player_character_work_detail ADD COLUMN resolution_after TEXT
 CHECK(resolution_after IS NULL OR resolution_after='correction');
-- The original single-decision invariant is relaxed only to allow the existing
-- resolved checkpoint to await its one mandatory correction.
DO $$
DECLARE name text;
BEGIN
 SELECT conname INTO STRICT name FROM pg_constraint
 WHERE conrelid='player_character_work_detail'::regclass AND contype='c'
 AND pg_get_constraintdef(oid) LIKE '%phase <> %awaiting_decision%OR (NOT checkpoint_resolved)%';
 EXECUTE format('ALTER TABLE player_character_work_detail DROP CONSTRAINT %I',name);
END $$;

ALTER TABLE player_character_work_detail ADD CONSTRAINT work_correction_continuation_valid CHECK (
 (phase='awaiting_decision' AND checkpoint_resolved AND resolution_after IS NOT DISTINCT FROM 'correction')
 OR (phase='awaiting_decision' AND NOT checkpoint_resolved AND resolution_after IS NULL)
 OR (phase='resolving_incident' AND checkpoint_resolved)
 OR (phase NOT IN ('awaiting_decision','resolving_incident') AND resolution_after IS NULL)
);
ALTER TABLE player_character_activity DROP CONSTRAINT activity_work_terminal_valid;
ALTER TABLE player_character_activity ADD CONSTRAINT activity_work_terminal_valid CHECK (
 (accounting_policy<>'productive_work' AND work_abandoned_at IS NULL)
 OR (accounting_policy='productive_work' AND activity_key IN ('work.fixture','work.coal-unloading') AND stopped_at IS NULL
 AND NOT (completed_at IS NOT NULL AND work_abandoned_at IS NOT NULL)
 AND (completed_at IS NULL OR (completed_at>=started_at AND ends_at IS NULL))
 AND (work_abandoned_at IS NULL OR (work_abandoned_at>=started_at AND ends_at IS NULL))));

ALTER TABLE player_character_notifications ADD COLUMN resolved_at TIMESTAMPTZ;

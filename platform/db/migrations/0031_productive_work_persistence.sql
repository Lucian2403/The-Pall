-- J2.2: storage only. Never activate or create a work session during migration.
-- Existing rest constraints are retained for both legacy and gradual_rest.
-- Call inside the controlled writers-stopped migration transaction.
ALTER TABLE player_character_activity
  ADD COLUMN IF NOT EXISTS work_abandoned_at TIMESTAMPTZ;
ALTER TABLE player_character_activity ALTER COLUMN ends_at DROP NOT NULL;

-- The two unnamed checks are the original 0027 checks. Keep their names so
-- a subsequent 0030 installation does not accidentally restore old policy.
ALTER TABLE player_character_activity
  DROP CONSTRAINT IF EXISTS player_character_activity_check,
  DROP CONSTRAINT IF EXISTS player_character_activity_check1,
  DROP CONSTRAINT IF EXISTS activity_accounting_policy_valid,
  DROP CONSTRAINT IF EXISTS activity_work_terminal_valid;

ALTER TABLE player_character_activity
  ADD CONSTRAINT activity_accounting_policy_valid
    CHECK (accounting_policy IN ('legacy','gradual_rest','productive_work')),
  ADD CONSTRAINT player_character_activity_check CHECK (
    (accounting_policy<>'productive_work' AND ends_at IS NOT NULL AND ends_at>started_at)
    OR (accounting_policy='productive_work' AND (ends_at IS NULL OR ends_at>started_at))),
  ADD CONSTRAINT player_character_activity_check1 CHECK (
    accounting_policy='productive_work' OR completed_at IS NULL OR completed_at>=ends_at),
  ADD CONSTRAINT activity_work_terminal_valid CHECK (
    (accounting_policy<>'productive_work' AND work_abandoned_at IS NULL)
    OR (accounting_policy='productive_work'
      AND activity_key='work.fixture' AND stopped_at IS NULL
      AND NOT (completed_at IS NOT NULL AND work_abandoned_at IS NOT NULL)
      AND (completed_at IS NULL OR (completed_at>=started_at AND ends_at IS NULL))
      AND (work_abandoned_at IS NULL OR (work_abandoned_at>=started_at AND ends_at IS NULL))));

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='player_character_activity'::regclass AND conname='activity_run_policy_identity') THEN
    ALTER TABLE player_character_activity ADD CONSTRAINT activity_run_policy_identity
      UNIQUE(character_id,run_id,accounting_policy);
  END IF;
END $$;

-- Detail is subordinate to the single existing activity slot. It cannot own
-- a slot by itself, attach to rest, or survive deletion/rewind of its run.
CREATE TABLE IF NOT EXISTS player_character_work_detail (
  character_id UUID PRIMARY KEY,
  run_id UUID NOT NULL,
  accounting_policy TEXT NOT NULL DEFAULT 'productive_work' CHECK (accounting_policy='productive_work'),
  plan_version INTEGER NOT NULL CHECK (plan_version=1),
  duration_ms BIGINT NOT NULL CHECK (duration_ms BETWEEN 1 AND 9007199254740991),
  stamina_cost_units BIGINT NOT NULL CHECK (stamina_cost_units BETWEEN 0 AND 9007199254740991),
  composure_cost_units BIGINT NOT NULL CHECK (composure_cost_units BETWEEN 0 AND 9007199254740991),
  work_context TEXT NOT NULL CHECK (work_context IN ('physical','mental','combined')),
  checkpoint_ms BIGINT,
  checkpoint_id UUID,
  phase TEXT NOT NULL CHECK (phase IN ('working','break','awaiting_decision','resolving_incident','completed','abandoned')),
  progress_ms BIGINT NOT NULL CHECK (progress_ms>=0 AND progress_ms<=duration_ms),
  cursor_ms BIGINT NOT NULL CHECK (cursor_ms BETWEEN 0 AND 8640000000000000),
  checkpoint_resolved BOOLEAN NOT NULL,
  resolution_end_ms BIGINT,
  resolution_context TEXT,
  work_revision BIGINT NOT NULL DEFAULT 0 CHECK (work_revision>=0),
  FOREIGN KEY(character_id,run_id,accounting_policy)
    REFERENCES player_character_activity(character_id,run_id,accounting_policy) ON DELETE CASCADE,
  CHECK ((work_context<>'mental' OR stamina_cost_units=0)
    AND (work_context<>'physical' OR composure_cost_units=0)),
  CHECK ((checkpoint_ms IS NULL AND checkpoint_id IS NULL AND checkpoint_resolved)
    OR (checkpoint_ms IS NOT NULL AND checkpoint_id IS NOT NULL
      AND checkpoint_ms>0 AND checkpoint_ms<=120000 AND checkpoint_ms<duration_ms
      AND (CASE WHEN checkpoint_resolved THEN progress_ms>=checkpoint_ms ELSE progress_ms<=checkpoint_ms END))),
  CHECK (checkpoint_ms IS NULL OR checkpoint_resolved OR progress_ms<>checkpoint_ms
    OR phase IN ('awaiting_decision','abandoned')),
  CHECK ((phase='completed' AND progress_ms=duration_ms AND checkpoint_resolved)
    OR (phase<>'completed' AND progress_ms<duration_ms)),
  CHECK (phase NOT IN ('awaiting_decision','resolving_incident')
    OR (checkpoint_ms IS NOT NULL AND progress_ms=checkpoint_ms)),
  CHECK (phase<>'awaiting_decision' OR NOT checkpoint_resolved),
  CHECK ((phase='resolving_incident' AND checkpoint_resolved
      AND resolution_end_ms IS NOT NULL AND resolution_end_ms>cursor_ms
      AND resolution_end_ms<=8640000000000000 AND resolution_context IS NOT NULL
      AND resolution_context IN ('physical','mental','combined','passive'))
    OR (phase<>'resolving_incident' AND resolution_end_ms IS NULL AND resolution_context IS NULL))
);

-- Cross-table constraints are deferred until the transaction has written
-- both slot and detail. Deletion of a slot cascades; a rest slot has no detail.
-- Use the persisted integer-ms clock, not the database wall clock.
CREATE OR REPLACE FUNCTION pall_validate_work_slot() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
  target UUID;
  slot player_character_activity%ROWTYPE;
  detail player_character_work_detail%ROWTYPE;
  expected_end NUMERIC;
BEGIN
  target := CASE WHEN TG_OP='DELETE' THEN OLD.character_id ELSE NEW.character_id END;
  SELECT * INTO slot FROM player_character_activity WHERE character_id=target;
  IF NOT FOUND OR slot.accounting_policy<>'productive_work' THEN
    IF EXISTS (SELECT 1 FROM player_character_work_detail WHERE character_id=target) THEN
      RAISE EXCEPTION 'work_detail_without_slot' USING ERRCODE='23514';
    END IF;
    RETURN NULL;
  END IF;
  SELECT * INTO detail FROM player_character_work_detail WHERE character_id=target;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'work_slot_missing_detail' USING ERRCODE='23514';
  END IF;
  IF extract(epoch FROM slot.started_at)*1000<>trunc(extract(epoch FROM slot.started_at)*1000)
     OR extract(epoch FROM slot.started_at)*1000>detail.cursor_ms
     OR detail.progress_ms>detail.cursor_ms-extract(epoch FROM slot.started_at)*1000 THEN
    RAISE EXCEPTION 'invalid_work_chronology' USING ERRCODE='23514';
  END IF;
  expected_end := CASE detail.phase
    WHEN 'working' THEN detail.cursor_ms::numeric+detail.duration_ms-detail.progress_ms
    WHEN 'resolving_incident' THEN detail.resolution_end_ms
    ELSE NULL END;
  IF expected_end IS DISTINCT FROM extract(epoch FROM slot.ends_at)*1000
     OR (detail.phase='completed') IS DISTINCT FROM (slot.completed_at IS NOT NULL)
     OR (detail.phase='abandoned') IS DISTINCT FROM (slot.work_abandoned_at IS NOT NULL)
     OR COALESCE(extract(epoch FROM slot.completed_at)*1000,extract(epoch FROM slot.work_abandoned_at)*1000,0)>detail.cursor_ms THEN
    RAISE EXCEPTION 'invalid_work_slot_state' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS work_slot_consistency ON player_character_activity;
CREATE CONSTRAINT TRIGGER work_slot_consistency
  AFTER INSERT OR UPDATE OR DELETE ON player_character_activity
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION pall_validate_work_slot();
DROP TRIGGER IF EXISTS work_detail_consistency ON player_character_work_detail;
CREATE CONSTRAINT TRIGGER work_detail_consistency
  AFTER INSERT OR UPDATE OR DELETE ON player_character_work_detail
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION pall_validate_work_slot();

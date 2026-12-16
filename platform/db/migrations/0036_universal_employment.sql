-- Additive universal employment schema: preserve existing activity keys and notification rows.
ALTER TABLE player_character_activity DROP CONSTRAINT activity_work_terminal_valid;
ALTER TABLE player_character_activity ADD CONSTRAINT activity_work_terminal_valid CHECK (
 (accounting_policy<>'productive_work' AND work_abandoned_at IS NULL)
 OR (accounting_policy='productive_work' AND activity_key IN ('work.fixture','work.coal-unloading','work.steam-pump-maintenance') AND stopped_at IS NULL
 AND NOT (completed_at IS NOT NULL AND work_abandoned_at IS NOT NULL)
 AND (completed_at IS NULL OR (completed_at>=started_at AND ends_at IS NULL))
 AND (work_abandoned_at IS NULL OR (work_abandoned_at>=started_at AND ends_at IS NULL))));
ALTER TABLE player_character_notifications ADD COLUMN employment_workplace TEXT
 CHECK(employment_workplace IS NULL OR employment_workplace IN ('depot','mechanical-yard'));

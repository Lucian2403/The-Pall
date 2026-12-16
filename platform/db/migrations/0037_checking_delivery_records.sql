-- Additive third reference profession. Retain historical receipt, accepted work and notification rows.
-- Only expands the existing Activity Engine whitelist; no new tables, timers, resources or NPC schema.
ALTER TABLE player_character_activity DROP CONSTRAINT activity_work_terminal_valid;
ALTER TABLE player_character_activity ADD CONSTRAINT activity_work_terminal_valid CHECK (
 (accounting_policy<>'productive_work' AND work_abandoned_at IS NULL)
 OR (accounting_policy='productive_work' AND activity_key IN
 ('work.fixture','work.coal-unloading','work.steam-pump-maintenance','work.checking-delivery-records') AND stopped_at IS NULL
 AND NOT (completed_at IS NOT NULL AND work_abandoned_at IS NOT NULL)
 AND (completed_at IS NULL OR (completed_at>=started_at AND ends_at IS NULL))
 AND (work_abandoned_at IS NULL OR (work_abandoned_at>=started_at AND ends_at IS NULL))));

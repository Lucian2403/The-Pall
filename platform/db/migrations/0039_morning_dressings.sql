-- Add Morning Dressings to the same productive-work activity constraint.
-- Run after 0038 with stopped writers, a verified backup and the guarded CLI.
ALTER TABLE player_character_notifications DROP CONSTRAINT player_character_notifications_employment_workplace_check;
ALTER TABLE player_character_notifications ADD CONSTRAINT player_character_notifications_employment_workplace_check
 CHECK(employment_workplace IS NULL OR employment_workplace IN ('depot','mechanical-yard','clinic'));

ALTER TABLE player_character_activity DROP CONSTRAINT activity_work_terminal_valid;
ALTER TABLE player_character_activity ADD CONSTRAINT activity_work_terminal_valid CHECK (
 (accounting_policy<>'productive_work' AND work_abandoned_at IS NULL)
 OR (accounting_policy='productive_work'
  AND activity_key IN ('work.fixture','work.coal-unloading','work.steam-pump-maintenance','work.checking-delivery-records','work.strip-condemned-pump','work.morning-dressings')
  AND stopped_at IS NULL
  AND NOT (completed_at IS NOT NULL AND work_abandoned_at IS NOT NULL)
  AND (completed_at IS NULL OR (completed_at>=started_at AND ends_at IS NULL))
  AND (work_abandoned_at IS NULL OR (work_abandoned_at>=started_at AND ends_at IS NULL))));

-- 0040: One-time DB-enforced identity registries; no character, contract or receipt rewrite.
-- Run only with writers stopped and a verified backup. The generated column rewrites
-- player_character_activity under ACCESS EXCLUSIVE lock: schedule maintenance downtime.
CREATE TABLE productive_work_activity_types (
 activity_key TEXT PRIMARY KEY CHECK(activity_key ~ '^work\\.[a-z0-9]+(-[a-z0-9]+)*$'),
 kind TEXT NOT NULL CHECK(kind IN ('fixture','employment')),
 CHECK(kind<>'fixture' OR activity_key='work.fixture')
);
CREATE TABLE employment_workplaces (
 workplace_id TEXT PRIMARY KEY CHECK(workplace_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
-- Preserve every historically permitted identity from 0036 through 0039.
INSERT INTO productive_work_activity_types(activity_key,kind) VALUES
 ('work.fixture','fixture'),
 ('work.coal-unloading','employment'),
 ('work.steam-pump-maintenance','employment'),
 ('work.checking-delivery-records','employment'),
 ('work.strip-condemned-pump','employment'),
 ('work.morning-dressings','employment');
INSERT INTO employment_workplaces(workplace_id) VALUES
 ('depot'),('mechanical-yard'),('clinic');

-- Only productive work requires an activity registry match. Rest/other activity
-- keys remain independent. Stored generation cannot be spoofed by the API.
ALTER TABLE player_character_activity ADD COLUMN productive_work_registry_key TEXT
 GENERATED ALWAYS AS (
  CASE WHEN accounting_policy='productive_work' THEN activity_key ELSE NULL END
 ) STORED;
ALTER TABLE player_character_activity DROP CONSTRAINT activity_work_terminal_valid;
ALTER TABLE player_character_activity ADD CONSTRAINT activity_work_terminal_valid CHECK (
 (accounting_policy<>'productive_work' AND work_abandoned_at IS NULL)
 OR (accounting_policy='productive_work'
  AND stopped_at IS NULL
  AND NOT (completed_at IS NOT NULL AND work_abandoned_at IS NOT NULL)
  AND (completed_at IS NULL OR (completed_at>=started_at AND ends_at IS NULL))
  AND (work_abandoned_at IS NULL OR (work_abandoned_at>=started_at AND ends_at IS NULL))));
ALTER TABLE player_character_activity ADD CONSTRAINT productive_work_activity_registry_fk
 FOREIGN KEY(productive_work_registry_key) REFERENCES productive_work_activity_types(activity_key)
 ON UPDATE RESTRICT ON DELETE RESTRICT NOT VALID;
ALTER TABLE player_character_activity VALIDATE CONSTRAINT productive_work_activity_registry_fk;
ALTER TABLE player_character_notifications
 DROP CONSTRAINT IF EXISTS player_character_notifications_employment_workplace_check;
ALTER TABLE player_character_notifications ADD CONSTRAINT employment_notification_workplace_fk
 FOREIGN KEY(employment_workplace) REFERENCES employment_workplaces(workplace_id)
 ON UPDATE RESTRICT ON DELETE RESTRICT NOT VALID;
ALTER TABLE player_character_notifications VALIDATE CONSTRAINT employment_notification_workplace_fk;

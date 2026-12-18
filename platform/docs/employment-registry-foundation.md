# Employment identity registries — migration, registration and recovery

**PR #107.** This is the one-time storage refactor after merged Morning Dressings #106, not an alteration to existing profession mechanics. Do not activate on an owner or production database without explicit approval.

## Approved identity ownership

`packages/game-core/src/jobs/definitions.ts` owns `EMPLOYMENT_PROFESSIONS`: stable family ID, employer ID, workplace ID, enablement and append-only initial-board ordering. Each gameplay definition and dialogue stays in its own `jobs/reference/<family>.ts` module, wired into `reference-catalogue.ts`. Strict definition/circumstance validation is retained; immutable accepted contracts keep their own authored terms and version.

To add an ordinary profession: author its independent validated definition, append (never reorder) the manifest entry, register its module and dialogues in the content catalogue, update any exhaustive approved notice/known-fact guards, and run unit and PostgreSQL/browser regression tests. Do not add a profession-specific SQL migration. Five or six families can occupy initial positions; additional families remain independently registered without expanding the six-slot board. A seventh ordinary family can issue direct offers; a general-board redesign is out of scope.

To add a workplace: approve a location ID and its city/navigation/scene wiring, refer to it from a manifest profession, and run the same guarded synchronization. A registry row alone does not invent a city destination. No workplace-specific SQL migration is required.

`productive_work_activity_types(activity_key,kind)` and `employment_workplaces(workplace_id)` enforce two independent domains through PostgreSQL foreign keys. `work.fixture` is retained as non-employment productive work. All historic activity and workplace identities stay registered indefinitely, including after a profession is no longer enabled. Registry presence alone never activates or changes gameplay.

## One-time local schema activation — PowerShell

Stop all gameplay writers and the API. Run from `platform` against the intended **local** PostgreSQL database. Restore the backup to a separate disposable database to verify it before activation; `pg_restore --list` alone checks archive readability, not restoration.

```powershell
$dbLine = Get-Content .env | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$env:DATABASE_URL = $dbLine.Substring('DATABASE_URL='.Length).Trim('"')
$backup = Join-Path $HOME ("pall-employment-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".dump")
pg_dump --dbname="$env:DATABASE_URL" --format=custom --no-owner --no-acl --file="$backup"
if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
pg_restore --list "$backup"
if ($LASTEXITCODE -ne 0) { throw "Unreadable backup" }
# Perform a separate restore rehearsal before activation.
npm run employment:migrate -- --check
if ($LASTEXITCODE -ne 0) { throw "Employment migration preflight failed" }
# Only with writers stopped, backup verified and owner authorization:
npm run employment:migrate -- --activate --writers-stopped-backup-verified
if ($LASTEXITCODE -ne 0) { throw "Employment migration failed" }
```

The explicit migration transaction upgrades 0036, 0037, 0038 or 0039 directly to `0040_employment_registries.sql`; previously applied migration files remain unedited. It seeds all previously valid activity and workplace IDs, adds a stored generated activity-key column, validates two foreign keys and preserves lifecycle/timestamp/terminal/accounting constraints. The generated column rewrites `player_character_activity` and requires an exclusive lock: schedule a maintenance window. No character, contract, history or receipt row is rewritten by 0040.

## Subsequent normal development API startup — PowerShell

```powershell
cd platform
$env:NODE_ENV = 'development'
$env:API_HOST = '127.0.0.1'
$env:EMPLOYMENT_DEV_REGISTRY_SYNC = '1'
npm run dev:api
```

The startup hook requires the foundational schema and a verified loopback PostgreSQL target matching the explicit database name. It validates the compiled manifest, serializes registration with a transaction-scoped advisory lock, inserts approved active activity IDs and workplaces with `ON CONFLICT DO NOTHING`, and checks membership before listening. No DDL runs at startup. Repeated or concurrent syncs are idempotent and never remove historical identities. Missing foundation fails with `employment_foundation_missing_run_employment_migrate`; incomplete or conflicting registration fails startup. Production, remote targets, database overrides and unapproved flags are rejected.

## Explicit production registration and role separation

The normal production API database role requires `SELECT` on the registries and **no INSERT/UPDATE/DELETE** on either. The API checks the effective privileges of `current_user` at startup and refuses writable registry roles. Use existing database role provisioning with separate read-only application and privileged deployment credentials; table owners and superusers cannot become read-only by merely revoking grants.

Authorized administrator example (replace `pall_app` with the actual normal gameplay role):

```sql
GRANT SELECT ON productive_work_activity_types, employment_workplaces TO pall_app;
REVOKE INSERT, UPDATE, DELETE ON productive_work_activity_types, employment_workplaces FROM PUBLIC, pall_app;
```

With the explicit owner-approved release window and an appropriately privileged **deployment-only** `DATABASE_URL`, run:

```powershell
$env:NODE_ENV = 'production'
$env:EMPLOYMENT_REGISTRATION_AUTHORIZED = '1'
npm run employment:register -- --register --deployment-authorized
```

This command invokes the exact shared sync function used by development. It does not run schema migrations or change character activity and contracts. Remove deployment credentials afterward. Production API startup performs structural/content readiness checks only and has no registry-write path.

## Cutover and rollback

Run 0040 on a restored staging copy before production. Coordinate writers-stopped migration, registration and the registry-aware API cutover. Old API binaries search hard-coded `CHECK` text and are incompatible with 0040; rolling back only the application is unsafe. Before any new identities have been used, restore a verified pre-0040 database backup if necessary. Once new activity/notification rows or contracts exist, use forward recovery; restoring old profession/workplace allowlists or deleting referenced registry rows would strand legitimate history. Preserve all characters, board sources, accepted immutable snapshots, settlement receipts, rewards, qualification and journal records.

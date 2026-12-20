# Challenge data and storage migrations

This procedure applies when changing the shape or meaning of released
Challenge data or the physical schema of its browser storage. Read it before
changing the Challenge model, its JSON format, or browser persistence.

## Decide which version changes

Challenge data has two independent version numbers, both independent of the app version:

| Version                      | Change it when                                              | Example                                                     |
| ---------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- |
| `CHALLENGE_FORMAT_VERSION`   | A released library or challenge-file data contract changes. | A field is renamed, removed, or changes meaning.            |
| IndexedDB `DATABASE_VERSION` | The physical IndexedDB schema changes.                      | An object store, index, key path, or record layout changes. |

Bump only the version whose contract changes; bump both if both change. A
Challenge model change does not by itself require an IndexedDB schema upgrade.
Development changes made before a format is released do not need a migration.

## Prepare a breaking format change

1. Identify the latest released format that must remain usable. Preserve its
   schema and types before editing the current model or storage behavior.
2. Add a source-version folder under `src/lib/data/challenge-library/migration/`, for
   example `v1/`. Keep the historical Challenge data schema and types, focused
   migration checks, fixtures, and migration tests there. Do not copy the old
   application's complete model, storage implementation, or full validator.
3. Implement a deterministic, pure one-step migration from that version to the
   next version, for example `v1` to `v2`. Do not make an old migration depend
   on mutable current-model types or rewrite it for later releases.
4. Chain one-step migrations to reach the current format (`v1` to `v2`, then
   `v2` to `v3`). Keep version dispatch and chaining in a shared migration
   boundary used by both persistence and file workflows.
5. Update the current model and validation, then increment
   `CHALLENGE_FORMAT_VERSION`. Keep IndexedDB schema upgrades separate unless
   its physical layout also changes.

Challenge-format migrations transform data only; they do not access IndexedDB,
trigger downloads, prompt users, or persist results. Check only the source-shape
requirements needed for a safe transformation. Preserve existing values, stable
IDs, references, and run state whenever their meaning is unchanged. Do not
invent values or silently discard data to make an output validate. If a safe
transformation is not possible, fail the migration and preserve the original.

Validate the migrated result using the receiving workflow's existing policy:
JSON imports and whole-library restores require full validation, while browser
storage recovery must continue to allow readable drafts that have repairable
Setup errors. A migration must not turn a recoverable draft into an
unreadable record merely because it contains an invalid setup value.

## Prepare a physical IndexedDB schema change

Keep physical storage migrations separate from Challenge-format migrations.
Store the versioned schema history, one-step upgrade functions, and
migration-specific tests under `src/lib/data/storage/migrations/`:

```text
storage/migrations/
  index.ts
  migration.ts
  migration.spec.ts
  v1/
    schema.ts
    migration.ts
```

1. Move the previous schema definition into its source-version folder, such as
   `v1/schema.ts`. Keep its object stores, indexes, key paths, and persisted
   record-layout assumptions there so a historical database can be recreated
   accurately in tests.
2. Add a deterministic one-step physical-schema migration in that version
   folder, such as `v1/migration.ts` for version 1 to 2. The owning storage
   module declares its current database version and decides whether the stored
   version needs an upgrade. It passes both the stored and target versions to
   the migration boundary; the migration dispatcher selects and chains the
   required steps.
3. A new database starts from the initial schema and follows the same steps to
   the target version without a migration prompt. For an existing database,
   detect the stored schema version before opening an upgrade transaction and
   ask whether to back up its raw library value. A declined backup may proceed;
   a requested backup must start before the upgrade. Keep schema changes inside
   the IndexedDB version-change transaction; do not embed version-specific
   upgrade logic in the storage module.
4. Put focused upgrade tests beside the migration dispatcher. Seed a database
   using the historical schema, verify that normal storage access reports the
   required migration without upgrading it, then use the confirmed migration
   workflow and verify the new schema and preservation of existing records.
   Test new-database initialization separately.
5. Change `DATABASE_VERSION` only when the physical schema changes. If a
   Challenge data contract also changes, handle it with the separate
   `CHALLENGE_FORMAT_VERSION` workflow above and test both boundaries.

The version 1 to 2 migration in this workflow's proof of concept is
intentionally empty and changes no physical schema; it demonstrates the
versioned storage-migration layout only. Future production version bumps should
contain a real schema change.

## App behavior

### Saved browser library

- Detect recognized older formats and migrate them automatically.
- Before replacing the saved library, ask whether the user wants a backup of
  the previous format. If they decline, continue with migration.
- If they request a backup, initiate the original-format download before
  replacing the saved library. If initiation fails, do not migrate. Browsers
  do not report whether an initiated download later completes or is canceled.
- Replace the stored library only after the migration and the receiving
  validation succeed. Use one atomic storage write so a failed migration or
  write leaves the previous value intact.
- On a migration or requested-backup failure, explain the problem and offer an
  explicit retry. Detect the old format again on a later launch and offer the
  backup choice again.

### Physical database schema

- Detect an older existing schema before opening a version-change transaction.
  Ask whether to download a raw JSON backup of the saved library; declining
  continues with the schema upgrade.
- If the requested backup cannot be started, or the schema upgrade fails or is
  blocked, leave the original database version and contents unchanged and offer
  an explicit retry. A later launch must detect the old schema and ask again.
- Initialize a new database directly through the current schema without
  presenting a migration prompt.

### Imported files

- Ask the user before migrating a recognized older supported file.
- Do not alter the local library until the user confirms and the complete file
  has migrated and passed the receiving workflow's validation.
- Preserve the existing all-or-nothing behavior for library restore and upload.
  Single-challenge partial recovery remains governed by its existing import
  rules; a format migration itself must not partially persist a file.

### Unsupported formats

Reject unknown or future formats with an actionable compatibility error. Do not
change the saved library or import any content. A failed or unsupported
migration must never be treated as a successful empty library.

## Tests and release checks

For each supported source version:

- Keep representative fixtures with the migration and test the one-step
  conversion and the complete chain to the current format.
- Check that identities, references, timestamps, order, and saved run state
  survive when their meanings have not changed.
- Test malformed or unconvertible input and verify the source data remains
  unchanged.
- Test saved-library migration with backup accepted, backup declined,
  backup initiation failure, migration failure, and retry.
- Test physical schema migration with backup accepted, backup declined,
  backup initiation failure, blocked-upgrade preservation, retry, and
  prompt-free new-database initialization.
- Test that older file imports require confirmation and that unsupported
  versions leave the local library unchanged.

If IndexedDB's physical schema also changes, add separate tests for its
database-upgrade transaction. Do not treat those tests as a substitute for
challenge-format migration coverage.

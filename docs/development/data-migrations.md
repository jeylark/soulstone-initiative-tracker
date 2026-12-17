# Challenge data migrations

This procedure applies when changing the shape or meaning of released
Challenge data. Read it before changing the Challenge model, its JSON format,
or browser persistence.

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
2. Add a source-version folder under `src/lib/challenge/migrations/`, for
   example `v1/`. Keep the historical schema/types, focused migration checks,
   fixtures, and migration tests there. Do not copy the old application's
   complete model, storage implementation, or full validator.
3. Implement a deterministic, pure one-step migration from that version to the
   next version, for example `v1` to `v2`. Do not make an old migration depend
   on mutable current-model types or rewrite it for later releases.
4. Chain one-step migrations to reach the current format (`v1` to `v2`, then
   `v2` to `v3`). Keep version dispatch and chaining in a shared migration
   boundary used by both persistence and file workflows.
5. Update the current model and validation, then increment
   `CHALLENGE_FORMAT_VERSION`. Keep IndexedDB schema upgrades separate unless
   its physical layout also changes.

Migrations transform data only; they do not access IndexedDB, trigger downloads,
prompt users, or persist results. Check only the source-shape requirements
needed for a safe transformation. Preserve existing values, stable IDs,
references, and run state whenever their meaning is unchanged. Do not invent
values or silently discard data to make an output validate. If a safe
transformation is not possible, fail the migration and preserve the original.

Validate the migrated result using the receiving workflow's existing policy:
JSON imports and whole-library restores require full validation, while browser
storage recovery must continue to allow readable drafts that have repairable
Setup errors. A migration must not turn a recoverable draft into an
unreadable record merely because it contains an invalid setup value.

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
- Test that older file imports require confirmation and that unsupported
  versions leave the local library unchanged.

If IndexedDB's physical schema also changes, add separate tests for its
database-upgrade transaction. Do not treat those tests as a substitute for
challenge-format migration coverage.

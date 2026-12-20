# Challenge Domain

For domain ownership and route boundaries, follow the
[challenge flow](../../../docs/ARCHITECTURE.md#challenge-flow). Before changing
validation, workflow state, or copy behavior, read the lessons below.

Before changing the Challenge model, its released data format, or IndexedDB
storage, read the
[Challenge data and storage migrations workflow](../../../docs/development/DATA_MIGRATIONS.md).

## Lessons

### Validation and copies

- Keep the complete validation issue set as the source for workflow blocking. Derive filtered presentation lists for inline fields and summaries so display changes cannot accidentally make an invalid workflow available.
- When making settings-only copies, skip runtime-state remapping entirely rather than filtering it afterward; stale or invalid runtime references should not block a setup copy, and import-copy behavior should remain unchanged.

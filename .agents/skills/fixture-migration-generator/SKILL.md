---
name: fixture-migration-generator
description: 'Create challenge/library fixtures for migrations and recovery. Use for readable, unreadable, partial, unsupported, malformed, and versioned backup data.'
---

# Fixture Migration Generator

## Procedure

1. Identify the format version and owner reader/storage spec.
2. Generate minimal fixtures that isolate one contract condition.
3. Include readable valid data, unreadable-only records, partial fields, unsupported versions, and malformed envelopes.
4. Preserve stable IDs and exact date representations where relevant.
5. Add fixtures beside test helpers or in a focused existing fixture location.

## Validation

- `npx vitest run <reader-storage-migration-spec>`
- `npm run format:changed -- <changed-path>`

Fixtures must not include active-session credentials or unrelated challenge secrets.

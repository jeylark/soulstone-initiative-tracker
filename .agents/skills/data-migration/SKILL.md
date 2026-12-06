---
name: data-migration
description: 'Add challenge data migrations and version compatibility changes. Use for released format changes, old backups, unsupported versions, and migration confirmation.'
---

# Data Migration

## Procedure

1. Confirm the format change requires a release migration, not only a development model change.
2. Read import/export and version decisions in `PROJECT_DECISIONS.md`.
3. Identify the supported and previous format representations.
4. Preserve explicit confirmation and unsupported-version rejection behavior.
5. Add migration fixtures for readable, unreadable, and partial cases.
6. Test no-change behavior for unsupported or malformed files.
7. Update public format documentation and project decisions when contracts change.

## Validation

- `npx vitest run <migration-or-reader-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Never guess or silently coerce recognized fields during migration.

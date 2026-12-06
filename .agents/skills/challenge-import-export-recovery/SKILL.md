---
name: challenge-import-export-recovery
description: 'Safely change challenge or library JSON import and export workflows, including gzip, versions, partial reads, merge conflicts, copies, restore, and unreadable records.'
---

# Challenge Import Export Recovery

Use this skill for challenge and whole-library file workflows.

## Procedure

1. Read the file-format and recovery decisions in `PROJECT_DECISIONS.md`.
2. Identify the owning reader, preparer, storage layer, route, and specs.
3. Keep structural readability separate from challenge validity.
4. Preserve unreadable raw records and valid unrelated challenges.
5. Validate the complete file before confirmation or persistence.
6. Keep whole-library restore and merge operations all-or-nothing.
7. Remap IDs and references for copies without silently guessing missing setup values.
8. Test plain JSON, gzip, unsupported versions, malformed structures, partial reads, and failed writes.

## Validation

- Colocated file/preparation/storage specs
- `npx vitest run <focused-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Do not bypass explicit migration or partial-import confirmation rules.

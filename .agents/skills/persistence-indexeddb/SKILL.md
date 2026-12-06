---
name: persistence-indexeddb
description: 'Change browser IndexedDB challenge-library persistence safely. Use for envelope validation, unreadable records, atomic saves, ID conflicts, drafts, recovery, and active-session constraints.'
---

# Persistence IndexedDB

Use this skill for browser challenge-library storage and persistence recovery.

## Procedure

1. Read storage and recovery decisions in `PROJECT_DECISIONS.md` and architecture guidance.
2. Identify the storage owner and colocated spec.
3. Preserve readable data, unreadable raw records, IDs, dates, and array order.
4. Keep library-level and per-challenge readability failures distinct.
5. Never silently repair or overwrite an unreadable-only record.
6. Keep write operations atomic from the caller's perspective.
7. Test IndexedDB access failures, corrupt envelopes, conflicts, and rollback behavior.

## Validation

- `npx vitest run <storage-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Browser recovery must not add live-session credentials to challenge library data.

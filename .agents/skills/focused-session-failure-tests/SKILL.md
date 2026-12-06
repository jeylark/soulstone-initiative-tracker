---
name: focused-session-failure-tests
description: 'Add focused live-session failure tests. Use for session limits, authorization, expiry, SSE updates/disconnects, storage failure, and import failure.'
---

# Focused Session Failure Tests

## Procedure

1. Choose the server/session or browser owner and colocated spec.
2. Identify the externally visible success and terminal-failure behavior.
3. Test limits, failed authorization, inactivity expiry, and credential invalidation.
4. Test SSE update delivery, terminal events, capacity, and stream teardown.
5. Test storage/import write failures and unchanged-state guarantees.
6. Keep failure coverage beside the owner rather than only in integration specs.

## Validation

- `npx vitest run <colocated-spec>`
- Browser/Docker smoke for real stream lifecycle
- `npm run lint:changed -- <changed-path>`

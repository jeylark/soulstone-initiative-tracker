---
name: logging-security-audit
description: 'Audit structured diagnostic logging. Use for stack traces, correlation IDs, source context, log limits, credential redaction, and challenge-data exposure.'
---

# Logging Security Audit

## Procedure

1. Read log structure and prohibited-data decisions in `PROJECT_DECISIONS.md` and `docs/operations.md`.
2. Trace every error and security-event log call.
3. Verify timestamp, severity, event, source, and correlation ID fields.
4. Confirm stack traces contain no secrets or challenge payloads.
5. Reject viewer codes, reconnect tokens, authorization headers, and challenge contents.
6. Verify bounded rotation and retention limits.
7. Add focused tests for redaction and safe context.

## Validation

- Colocated logging/server specs
- `npx vitest run <focused-spec>`
- `npm run lint:changed -- <changed-path>`

Logs must remain useful without becoming a browser or session-data store.

---
name: security-review
description: 'Review repository security boundaries. Use for authorization, bearer reconnect credentials, imports, logs, configuration, SSR, and browser/server trust boundaries.'
---

# Security Review

## Procedure

1. Identify untrusted inputs and trust boundaries across browser, routes, and server state.
2. Review authorization and credential lifetime for live sessions.
3. Audit file import validation and persistence rollback behavior.
4. Verify configuration startup rejects unsafe or invalid values.
5. Audit logs for tokens, headers, codes, challenge payloads, and stack-context leaks.
6. Test failure behavior without assuming client-side validation is sufficient.
7. Record residual threats and verification gaps.

## Validation

- Colocated endpoint/storage/component specs
- Docker/browser checks where relevant
- `npm run lint:changed -- <changed-path>`

Do not make a security review result depend only on source inspection.

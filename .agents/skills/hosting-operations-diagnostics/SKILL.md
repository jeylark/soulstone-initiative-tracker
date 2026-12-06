---
name: hosting-operations-diagnostics
description: 'Diagnose container hosting and operations. Use for permissions, mounted config/logs, reverse proxies, SSE, health, startup, logs, and upgrades.'
---

# Hosting Operations Diagnostics

## Procedure

1. Read `docs/operations.md` and relevant server configuration code.
2. Verify container state and startup logs.
3. Check mounted config and log permissions.
4. Verify HTTP routes and bounded log writes.
5. Verify the reverse proxy does not buffer or time out SSE.
6. Check invalid configuration startup behavior.
7. Preserve configuration, logs, and browser challenge backups for upgrades.

## Validation

- `docker compose ps`
- `docker compose logs --tail=200`
- Operations smoke routes and permission checks

Use host-managed TLS and proxy assumptions without product-specific proxy dependencies.

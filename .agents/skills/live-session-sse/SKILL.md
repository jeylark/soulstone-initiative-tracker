---
name: live-session-sse
description: 'Modify live challenge sessions and Server-Sent Events. Use for session limits, authorization, bearer reconnect credentials, inactivity expiry, viewer codes, heartbeats, and terminal events.'
---

# Live Session SSE

Use this skill for server-side live-session behavior and viewer streams.

## Procedure

1. Read `docs/architecture.md#server-flow` and server/session decisions.
2. Identify server state, endpoint, client, and colocated specs.
3. Keep active sessions in server memory unless project decisions change.
4. Preserve authorization and credential lifetime boundaries.
5. Test capacity limits, expiry, reconnect, disconnect, and terminal events.
6. Ensure logs never expose codes, tokens, authorization headers, or challenge contents.
7. Verify SSE remains open and closes correctly in a browser/Docker environment.

## Validation

- `npx vitest run <server-or-route-spec>`
- Browser smoke for DM/viewer stream lifecycle
- Docker smoke through `docs/operations.md`

DM activity, viewer activity, and heartbeat activity must follow separate lifetime rules.

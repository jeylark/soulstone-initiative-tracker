---
name: cross-device-live-session-test
description: 'Exercise live DM and viewer flows across devices or browser contexts. Use for reconnect, hidden turns, QR joins, capacity, expiry, and stream teardown.'
---

# Cross-Device Live Session Test

## Procedure

1. Start a DM and at least one separate viewer context/device. Each `openSession` call in
   [Browser Feature Testing](../browser-feature-testing/SKILL.md) creates an isolated, device-emulated
   browser context.
2. Verify join, code normalization, and active-session lookup.
3. Verify challenge updates and hidden-turn omission in streamed viewer data.
4. Exercise reconnect credentials and session expiry.
5. Exercise capacity limits and terminal viewer-limit or session-ended events.
6. Verify leaving or ending a session closes the stream.

## Validation

- Docker or development server running
- Browser evidence for both DM and viewer contexts
- Focused session Vitest specs

Record network/proxy behavior that could affect long-lived SSE connections.

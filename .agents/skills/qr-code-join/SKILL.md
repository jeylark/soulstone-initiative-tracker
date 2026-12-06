---
name: qr-code-join
description: 'Implement QR-code viewer joining. Use for direct session links, code normalization, lookup states, generated images, and mobile rendering.'
---

# QR Code Join

## Procedure

1. Read viewer-code and joining decisions in `PROJECT_DECISIONS.md`.
2. Identify the viewer route, session lookup API, and QR owner.
3. Preserve four/eight-character code and allowed-character rules.
4. Handle invalid, inactive, and failed lookup feedback inline.
5. Verify direct links, QR rendering, and mobile legibility.
6. Keep active-session and credential behavior separate from challenge data.

## Validation

- `npx vitest run <route-or-api-spec>`
- Browser smoke on mobile and desktop
- `npm run lint:changed -- <changed-path>`

---
name: browser-smoke-verification
description: 'Perform browser smoke verification for responsive layout, keyboard navigation, URL state, SSE streams, and interactions that JSDOM cannot prove.'
---

# Browser Smoke Verification

Use this skill before declaring browser-facing or layout-sensitive work complete.

## Procedure

1. Start or reuse the local development or Docker application.
2. Verify desktop and mobile viewport behavior.
3. Exercise keyboard navigation and visible focus.
4. Verify URL/query state and browser-history behavior.
5. Confirm async save/navigation outcomes and SSE stream updates.
6. Capture screenshots or DOM evidence for layout-sensitive residuals.
7. Separate browser evidence from unit/component coverage.

## Validation

- Development smoke: `npm run dev`
- Route test: `npx vitest run <route-spec>`
- Docker smoke: follow `docs/operations.md` and `docs/release.md`

Report skipped browser engines or viewport scenarios explicitly.

---
name: browser-smoke-verification
description: 'Perform browser smoke verification for responsive layout, keyboard navigation, URL state, SSE streams, and interactions that JSDOM cannot prove.'
---

# Browser Smoke Verification

Use this skill before declaring browser-facing or layout-sensitive work complete. It is the completion
gate. [Browser Feature Testing](../browser-feature-testing/SKILL.md) owns the desktop and mobile
procedure, viewport and touch emulation, mobile keyboard, URL bar, and overlay conditions, and the
`browser-check` script.

## Procedure

1. Start or reuse the local development or Docker application.
2. Run the changed feature through [Browser Feature Testing](../browser-feature-testing/SKILL.md) on
   desktop and at least one mobile profile, including keyboard navigation and visible focus.
3. Verify URL/query state and browser-history behavior.
4. Confirm async save/navigation outcomes and SSE stream updates.
5. Capture screenshots or DOM evidence for layout-sensitive residuals.
6. Separate browser evidence from unit/component coverage.

## Validation

- Development smoke: reuse a running dev server, or ask the user before starting `npm run dev`
- Route test: `npx vitest run <route-spec>`
- Docker smoke: follow `docs/operations.md` and `docs/release.md`

Report skipped browser engines or viewport scenarios explicitly.

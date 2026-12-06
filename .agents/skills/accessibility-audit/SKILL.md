---
name: accessibility-audit
description: 'Audit or improve WCAG 2.2 AA accessibility. Use for keyboard operation, screen-reader names and states, focus, contrast, tabs, dialogs, validation announcements, and mobile workflows.'
---

# Accessibility Audit

Use this skill for accessibility reviews and implementation tasks.

## Procedure

1. Identify the affected workflow and its successful, unavailable, loading, and failure states.
2. Inspect existing semantic markup and colocated tests.
3. Verify names, roles, labels, descriptions, disabled state, and focus ownership.
4. Test keyboard order and visible focus without relying on pointer-only workflows.
5. Verify validation announcements and control-feedback associations.
6. Check theme colors, text contrast, and non-color state indicators.
7. Use a real browser and keyboard for states JSDOM cannot prove.
8. Record residual browser or screen-reader gaps rather than overstating verification.

## Validation

- Focused component/route Vitest specs
- Manual browser keyboard and viewport checks
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Audit the affected workflow rather than only static markup snapshots.

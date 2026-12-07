---
name: visual-regression
description: 'Capture and compare key UI states across desktop and mobile. Use for challenge Setup Roll Run, import dialogs, tabs, validation states, and layout changes.'
---

# Visual Regression

## Procedure

1. Identify stable, representative states and viewport sizes.
2. Include unavailable, validation, loading, success, and failure states when relevant.
3. Verify title/content clipping, card sizing, sticky regions, and button wrapping.
4. Compare light and dark themes when state colors affect the UI.
5. Record any unautomated residual and browser version.

Use [Browser Feature Testing](../browser-feature-testing/SKILL.md) for the viewport matrix, mobile keyboard,
URL bar, and overlay conditions, and its `browser-check` script to capture the screenshots.

## Validation

- Browser screenshots or Playwright snapshots
- Focused layout/component specs
- Manual desktop and mobile review

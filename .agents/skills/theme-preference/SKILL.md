---
name: theme-preference
description: 'Maintain app-wide light/dark theme preference. Use for localStorage, SSR hydration, every-view toggles, and separation from challenge data.'
---

# Theme Preference

## Procedure

1. Read theme decisions in `PROJECT_DECISIONS.md`.
2. Identify the theme store and root/layout owner.
3. Preserve the `soulstone-theme` localStorage key and light default.
4. Keep theme preference out of challenge exports and IndexedDB challenge data.
5. Preserve SSR light-theme behavior and brief hydration transition.
6. Test theme state on every applicable view.

## Validation

- `npx vitest run <theme-layout-spec>`
- Browser reload and toggling smoke
- `npm run lint:changed -- <changed-path>`

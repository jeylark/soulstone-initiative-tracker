---
name: app-shell-layout
description: 'Maintain the shared app shell. Use for sticky headers, home/theme controls, route-owned snippets, tabs, shell width, and mobile header behavior.'
---

# App Shell Layout

## Procedure

1. Read app navigation, shell, and layout decisions.
2. Trace route-owned header state and snippet lifecycle.
3. Preserve the root sticky header and app-wide theme control.
4. Clear stale snippets by identity on teardown.
5. Verify standalone route tests and route-specific header content.
6. Check small-screen icon controls and accessible names.

## Validation

- `npx vitest run <layout-or-route-spec>`
- Mobile/desktop browser smoke
- `npm run lint:changed -- <changed-path>`

---
name: layout-css-verification
description: 'Safely change component CSS and verify layout geometry. Use for Cards, FormGroups, grids, sticky regions, scroll areas, and responsive behavior.'
---

# Layout CSS Verification

## Procedure

1. Identify the owner of layout state and styling.
2. Keep private classes in Svelte components and shared styles in dedicated CSS owners.
3. Add CSS and rendered-owner assertions before broad layout changes.
4. Use parent-owned tracks for shared form alignment.
5. Reserve scrollbar and overlap clearance on the real scrolling element.
6. Verify rendered geometry in a browser for desktop and narrow viewports.

## Validation

- Colocated layout/component spec
- Browser viewport checks
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

CSS source assertions supplement, not replace, rendered geometry checks.

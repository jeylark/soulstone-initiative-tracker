---
name: faction-color-contrast
description: 'Audit faction colors across light and dark themes. Use for faction palettes, 3:1 card-surface contrast, CIELAB separation, and state styling.'
---

# Faction Color Contrast

## Procedure

1. Read faction-color decisions in `PROJECT_DECISIONS.md`.
2. Inventory each light/dark faction hex and card surface.
3. Verify at least 3:1 contrast against the theme card surface.
4. Verify CIELAB distance of at least 30 between every same-theme pair.
5. Verify text and borders remain distinguishable without relying only on hue.
6. Add or update focused color and rendered-state tests.

## Validation

- Colocated theme/faction specs
- Browser rendering in both themes
- `npm run lint:changed -- <changed-path>`

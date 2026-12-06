---
name: button-group-layout
description: 'Maintain stable navigation/action button groups. Use for alternate labels, icon widths, wrapping, viewport resize, font loading, and equal dimensions.'
---

# Button Group Layout

## Procedure

1. Read button-group and UI layout decisions.
2. Identify initial, alternate, transient, and feedback states.
3. Reserve enough dimension for caller-known alternate labels.
4. Retain icon and label markup in measurement copies.
5. Recalculate after font loading and viewport resize.
6. Test wrapping and stable dimensions in JSDOM and a browser.

## Validation

- Colocated button-group spec
- `npm run lint:changed -- <changed-path>`
- Browser geometry smoke

---
name: initiative-roller-animation
description: 'Add or repair animated initiative rolls. Use for roll effects, stable card sizing, rerolls, initiative feedback, and narrow containers.'
---

# Initiative Roller Animation

## Procedure

1. Read the initiative animation task and controlling roll/card decisions.
2. Identify the roll owner and card component/spec.
3. Define stable dimensions before and after roll, reroll, and feedback states.
4. Preserve accessible labels and button swap behavior.
5. Test long titles/messages and narrow containers.
6. Verify animation in a browser without causing layout resize.

## Validation

- `npx vitest run <colocated-spec>`
- Desktop/mobile browser smoke
- `npm run lint:changed -- <changed-path>`

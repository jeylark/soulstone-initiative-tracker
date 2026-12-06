---
name: challenge-domain-change
description: 'Change Soulstone challenge-domain behavior safely. Use for models, validation, creatures, factions, initiative, turn ordering, tie decisions, hooks, and run state.'
---

# Challenge Domain Change

Use this skill for behavior owned by `src/lib/challenge/`.

## Procedure

1. Read [challenge ownership](../../../docs/architecture.md#challenge-flow) and the applicable domain lesson.
2. Read [challenge decisions](../../../PROJECT_DECISIONS.md) controlling the behavior.
3. Choose the owning production/spec pair under `src/lib/challenge/`.
4. Add test cases for valid, invalid, and recovery behavior before implementation.
5. Keep challenge behavior pure and independent of routes, components, and server-only modules.
6. Preserve stable IDs, array order, unknown readable fields, and saved-run state as specified.
7. Audit immediate route/API integration only after the owner is correct.
8. Update project decisions when an implementation-complete behavior becomes a documented contract.

## Validation

- `npx vitest run <src/lib/challenge/area/spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Do not add browser-only or server-only imports to the challenge domain.

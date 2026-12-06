---
name: model-fuzz-validation
description: 'Stress-test challenge models with property or fuzz-oriented cases. Use for initiative ordering, factions, hooks, ties, IDs, sibling indices, and invalid drafts.'
---

# Model Fuzz Validation

## Procedure

1. Identify invariants owned by challenge-domain functions.
2. Generate valid and deliberately invalid model variants.
3. Assert stability, preservation, rejection, and no-auto-repair behavior.
4. Prefer property-style expectations only when they add coverage beyond focused examples.
5. Keep generated data deterministic enough to reproduce failures.

## Validation

- `npx vitest run <challenge-domain-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

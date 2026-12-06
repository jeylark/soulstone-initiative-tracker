---
name: spawn-editing-workflow
description: 'Maintain Spawn-time challenge editing. Use for spawn state, locked entities, new IDs, collected-result rules, relocking, save failures, and round transitions.'
---

# Spawn Editing Workflow

## Procedure

1. Read the complete Spawn editing decisions in `PROJECT_DECISIONS.md`.
2. Identify setup, roll, run, and saved spawn-edit state owners.
3. Preserve existing configuration locks and newly editable entity rules.
4. Preserve collected results, reroll restrictions, tie decisions, and missing-result behavior.
5. Keep editing active on invalid setup, missing data, unresolved ties, or failed save.
6. Test reload recovery and explicit relocking after successful calculation/save.

## Validation

- Colocated setup/roll/run specs
- Browser reload and navigation smoke
- `npm run lint:changed -- <changed-path>`

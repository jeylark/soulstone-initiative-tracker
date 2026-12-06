---
name: challenge-copy-id-remapper
description: 'Safely remap IDs for challenge and import copies. Use for stable entity IDs, setup references, run-state remapping, and copy timestamp behavior.'
---

# Challenge Copy ID Remapper

## Procedure

1. Read copy/import decisions in `PROJECT_DECISIONS.md`.
2. Inventory every challenge, faction, NPC type, creature, turn, and placement reference.
3. Generate fresh IDs consistently for a setup or full challenge copy.
4. Remap setup references, tie decisions, turn order, and spawn metadata according to workflow rules.
5. Reset or preserve run state based on copy type.
6. Test conflicts, missing references, and draft setup copies.

## Validation

- `npx vitest run <copy-remap-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

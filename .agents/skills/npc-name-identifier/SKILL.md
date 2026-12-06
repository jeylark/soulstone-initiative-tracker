---
name: npc-name-identifier
description: 'Maintain NPC naming and identifier rules. Use for creature types, identifiers, uniqueness, defaults, duplicate recovery, and turn labels.'
---

# NPC Name Identifier

## Procedure

1. Read NPC identity decisions in `PROJECT_DECISIONS.md`.
2. Identify the model, validation, setup control, and tests that own the rule.
3. Preserve explicit invalid selections without guessing replacements.
4. Test blank, duplicate, sole-creature, cross-faction, and type-change behavior.
5. Verify derived creature names and stable turn labels.

## Validation

- `npx vitest run <challenge-domain-or-route-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

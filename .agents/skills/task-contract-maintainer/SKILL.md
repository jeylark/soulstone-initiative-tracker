---
name: task-contract-maintainer
description: 'Maintain and validate repository task contracts. Use for task manifests, TODO links, templates, manifest names, canonical Markdown links, and skill/workflow changes.'
---

# Task Contract Maintainer

## Procedure

1. Audit TODO, task manifests, template, canonical Markdown, package scripts, skills, CI, and PR guidance together.
2. Use `<task-id>-<slug>.md` names with unique numeric IDs and slugs.
3. Link each manifest from an open `TODO.md` item with the matching numeric label. Finished tasks leave no manifest, `[x]` item, or Completed section; `npm run check:contracts` enforces this.
4. Preserve required task-template headings and implementation anchors, and keep every manifest containing all of them; `npm run check:contracts` enforces this.
5. Update only conflicting or dependent surfaces, not unrelated documentation.
6. Add focused script specs when contract behavior changes.

## Validation

- `npm run check:contracts`
- `npx node --test scripts/check-task-contract.spec.mjs`
- `npm run format:changed -- <changed-path>`

A task contract change is complete only when all dependent surfaces agree.

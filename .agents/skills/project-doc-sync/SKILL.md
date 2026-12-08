---
name: project-doc-sync
description: 'Keep project decisions and documentation synchronized. Use after behavior, architecture, workflow, public-contract, task, or format changes.'
---

# Project Documentation Sync

## Procedure

1. Identify every canonical and dependent documentation surface.
2. Update `PROJECT_DECISIONS.md` for active app or architecture decisions.
3. Update architecture or development guidance when ownership or workflow changes.
4. Change implementation lessons only when the user approves a finding from the [implementation retrospective](../implementation-retrospective/SKILL.md).
5. Update README, TODO, manifests, and task links when scope or contracts change. Remove finished tasks and their manifests instead of marking them complete.
6. Audit scoped `AGENTS.md`, package scripts, ESLint, CI, PR guidance, and skills.
7. Avoid duplicate policy: keep tool-neutral canonical guidance centralized.

## Validation

- `npm run check:contracts`
- `npx prettier --write <changed-markdown-paths>`
- Manual review of dependent links and statuses

Do not preserve conflicting copies of the same workflow rule.

---
name: focused-task-validation
description: 'Select and run narrow changed-file validation. Use for Prettier, ESLint, colocated Vitest tests, and contract checks without broad routine scans.'
---

# Focused Task Validation

## Procedure

1. Identify changed and untracked files relevant to the implementation.
2. Prefer `npm run format:changed`, `lint:changed`, `test:changed`, or `validate:changed`.
3. Pass explicit paths when the helper needs a narrower slice.
4. Run task-contract validation for task, workflow, skill, or canonical Markdown changes.
5. Do not run app-wide checks routinely unless a broad gate is specifically needed.

## Validation

- `npm run format:changed -- <paths>`
- `npm run lint:changed -- <paths>`
- `npm run test:changed -- <paths>`
- `npm run validate:changed -- <paths>`
- `npm run check:contracts`

CI owns complete gates; report broad checks not run rather than silently substituting them.

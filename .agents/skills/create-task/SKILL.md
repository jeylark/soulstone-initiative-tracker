---
name: create-task
description: Create a new repository task from its canonical template and backlog.
---

# Create a repository task

Use this workflow for every new implementation task. It is tool-neutral and must
work without agent-specific prompts or settings.

## Read before editing

Read these sources before proposing or writing a task:

- `PROJECT_DECISIONS.md` for product and architecture decisions
- `docs/task-template.md` for the manifest structure
- `docs/tasks/README.md` for the task discovery contract and index conventions
- `TODO.md` for the authoritative open-task inventory
- `docs/architecture.md` and `docs/development.md` for ownership and validation
- Every applicable `AGENTS.md` in the repository path from the root to the target

Follow the README contract in order: read the matching `TODO.md` item, read the
linked manifest when refining an existing task, read only cited project decision
and architecture sections, identify the production/spec anchor, and use
`docs/development.md` for focused validation.

Do not create a competing task list or invent product behavior. If the requirement
is unclear or conflicts with `PROJECT_DECISIONS.md`, stop and ask for a decision.

## Create the task

1. Confirm or assign a stable numeric task ID and short kebab-case slug.
2. Confirm the externally observable behavior or implementation boundary.
3. Identify the canonical decisions, owning module, related route/component/API,
   and colocated production/spec pair that will provide the first implementation
   anchor.
4. Create `docs/tasks/<task-id>-<slug>.md` from `docs/task-template.md`.
5. Populate the canonical decisions, implementation anchor, expected behavior,
   failures, accessibility or mobile needs, focused test-first validation,
   implementation boundaries, commit scope, and completion checks.
6. Add or update the matching item in `TODO.md`, preserving existing category
   placement and project terminology.
7. Mark the item in progress before implementation starts. Mark it blocked with
   a reason immediately if work cannot continue. Move it to `Completed` with
   `- [x]` only after implementation and focused verification finish.
8. Do not mark the task complete merely because a manifest exists.

## Validate

- Verify every linked path resolves within the repository.
- Verify that the task ID and slug are unique.
- Run `npx prettier --write <changed-paths>` for every changed Markdown file.
- Review the diff for duplicate requirements or conflicts with
  `PROJECT_DECISIONS.md`.
- If the task changes a workflow, rule, or contract, audit package scripts,
  scoped `AGENTS.md` files, ESLint rules and tests, task templates and manifests,
  repository skills, CI workflows, and PR templates. Update dependent surfaces
  in the same implementation and record the corresponding files in the manifest.

## Portability rule

Repository guidance is canonical in Markdown and package scripts. Do not add
Copilot-, VS Code-, Claude-, Cursor-, or editor-specific instructions, prompts,
settings, or workflows as another source of truth. A tool-specific adapter may
only translate or link this skill and must keep the same generic Markdown fallback.

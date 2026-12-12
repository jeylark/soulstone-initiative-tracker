---
name: task-implementer
description: 'Use when implementing, working on, or continuing any task, TODO item, or manifest from docs/tasks/, and for focused feature work or bug fixes. Implements test-first with colocated tests, task-state updates, and changed-file validation.'
---

# Task Implementer

Use this skill for a defined implementation task.

Do not enter implementation mode for planning, diagnosis, review, or list-only
requests. Use this skill only after the user explicitly authorizes edits or
starts implementation after an unambiguous mode switch.

## Procedure

1. Read the matching `TODO.md` item and linked manifest.
2. Read only the cited `PROJECT_DECISIONS.md` and architecture sections.
3. Find the manifest's production and colocated spec anchors.
4. Clarify external behavior before changing app code. Compare the manifest's
   requirements with each other, with `PROJECT_DECISIONS.md`, and with the
   defaults of the components they touch, such as button heights and spacing.
   If two of them conflict, ask the user which one wins before the first edit.
5. Add or update the colocated test before app code.
6. Mark the TODO item in progress before implementation, and include that change in the task's first commit. Do not make a separate commit for it.
7. Implement the smallest owning-module slice and immediate integration point.
   Make every file edit, including Markdown and manifests, with the editor tools
   (`str_replace`, `fs_write`), not with PowerShell string replacement.
8. Run focused Prettier, ESLint, and Vitest checks for changed paths.
9. Update documented decisions or README contracts when behavior changes.
10. After focused verification, run the [naming review skill](../naming-review/SKILL.md)
    in diff mode on the changed files. Resolve each finding, or report it to the
    user, before the final commit. Rename only what the user approves.
11. After focused verification, delete the manifest and remove the TODO item. Do not mark it `[x]` or keep it in a Completed section. Include the deletion in the task's last commit, not in a separate commit.
    Run `npm run check:contracts` after the deletion and fix references to the
    deleted task ID in other manifests before that commit.
12. After the final commit, follow the [implementation retrospective skill](../implementation-retrospective/SKILL.md) and report its findings to the user.

## Validation

- `npx vitest run <colocated-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`
- `npm run check:contracts` after task, workflow, or skill-format changes

Keep broad CI-style checks for the complete gate unless explicitly needed.

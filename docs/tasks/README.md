# Implementation tasks

Each file in this directory is the tool-neutral implementation manifest for one
open task. A manifest's existence means the task is open; deleting it means the
task is done, and git history records finished work. This README explains the
conventions; it is not a task list. The manifests supplement, rather than
replace, [PROJECT_DECISIONS.md](../../PROJECT_DECISIONS.md).

Use [the task template](../TASK_TEMPLATE.md) when adding a new task. Agents with
skill discovery may use the repository-neutral
[create-task skill](../../.agents/skills/create-task/SKILL.md); the Markdown
sources above remain authoritative.

`README.md` and `AGENTS.md` in this directory are guidance, not manifests, and
the contract check skips them. Name each manifest `<task-id>_<SLUG>.md`, using a
unique numeric task ID and a unique short ALL_UPPER_CASE slug. Separate words in
the slug with underscores, not hyphens. The task ID's first number is its group:
2 is initiative and encounter play, 4 is live sessions and the read-only view, 5
is visual design, and 6 is agent skills. The 5.x tasks are independent of each
other and can be done in any order. 7 is repository-wide test quality. Run
`npm run check:contracts` to validate
manifest names, uniqueness, relative Markdown targets, task ID references, and
that every manifest contains each section heading from
[the task template](../TASK_TEMPLATE.md).

## Task discovery contract

Start an implementation task from these sources, in this order:

1. Read the task manifest for expected behavior and ownership.
2. Read only the cited sections of `PROJECT_DECISIONS.md` and `docs/ARCHITECTURE.md`.
3. Identify the manifest's production/spec anchor before changing app code.
4. Use `docs/DEVELOPMENT.md` for focused validation commands and repository workflow.

Each new manifest should identify:

- Canonical decisions that control the behavior.
- The owning module and its immediate route, component, or API integration.
- A colocated production/spec pair that provides the first implementation anchor.
- The focused test command and browser or Docker checks, if applicable. For
  browser checks, follow the user-choice gate in
  [Testing conventions](../development/TESTING.md).
- A commit scope that lists each independently reviewable commit slice, per
  [Commits](../DEVELOPMENT.md#commits).

Delete the manifest in the task's last commit, after implementation and focused
verification finish; never use an extra commit to close a task. Move any durable
decision to `PROJECT_DECISIONS.md` first.

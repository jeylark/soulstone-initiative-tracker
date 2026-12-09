# Implementation tasks

[TODO.md](../../TODO.md) is the authoritative inventory of open task scope and
status. Each open item links to its tool-neutral implementation manifest in this
directory. This README explains the relationship; it is not a second task list.
The manifests supplement, rather than replace,
[PROJECT_DECISIONS.md](../../PROJECT_DECISIONS.md).

Use [the task template](../task-template.md) when adding a new task, and link it
from `TODO.md`. Agents with skill discovery may use the repository-neutral
[create-task skill](../../.agents/skills/create-task/SKILL.md); the Markdown
sources above remain authoritative.

`README.md` and `AGENTS.md` in this directory are guidance, not manifests, and
the contract check skips them. Name each manifest `<task-id>-<slug>.md`, using a unique numeric task ID and a
unique short kebab-case slug. Prefix its `TODO.md` link label with the same task
ID. Run `npm run check:contracts` to validate manifest names, uniqueness, TODO
links, relative Markdown targets, and that every manifest contains each section
heading from [the task template](../task-template.md).

## Task discovery contract

Start an implementation task from these sources, in this order:

1. Read the matching `TODO.md` item for current state and scope.
2. Read the linked task manifest for expected behavior and ownership.
3. Read only the cited sections of `PROJECT_DECISIONS.md` and `docs/architecture.md`.
4. Identify the manifest's production/spec anchor before changing app code.
5. Use `docs/development.md` for focused validation commands and repository workflow.

Each new manifest should identify:

- Canonical decisions that control the behavior.
- The owning module and its immediate route, component, or API integration.
- A colocated production/spec pair that provides the first implementation anchor.
- The focused test command and browser or Docker checks, if applicable.
- A commit scope that lists each independently reviewable commit slice, per
  [Commits](../development.md#commits).

Keep state updates in `TODO.md`: mark work in progress before implementation
starts, mark it blocked with a reason immediately if work cannot continue, and
delete it together with its manifest after implementation and focused verification
finish. Make the in-progress change part of the task's first commit and the
deletion part of its last commit; never use extra commits to open or close a task. Completed work is recorded by git history, not by `TODO.md` or `docs/tasks/`.
Move any durable decision to `PROJECT_DECISIONS.md` first. Update the state before or while
performing the corresponding work; do not wait until a later session or silently infer completion from a passing test
or commit.

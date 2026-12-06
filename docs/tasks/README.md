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

Keep state updates in `TODO.md`: mark work in progress when it starts, mark it
blocked with a reason when work cannot continue, and move it to `Completed` with
`- [x]` after implementation and focused verification finish. Update the state
before or while performing the corresponding work; do not wait until a later
session or silently infer completion from a passing test or commit.

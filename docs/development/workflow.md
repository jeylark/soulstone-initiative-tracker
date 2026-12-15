# Repository workflow

Follow the user's requested interaction mode. Planning, diagnosis, review, and
list-only requests are read-only: do not create or edit files or run commands
that implement, format, migrate, or delete repository content. A plan does not
authorize implementation. Implementation begins only after the user explicitly
requests it, and the agent must not treat a later request to "start" or "begin"
as implicit authorization unless that switch is explicit. When wording says
"do not make changes yet", "only create a list", or is otherwise read-only,
preserve that mode until the user explicitly approves edits.

Use a task-specific Git branch. Never merge into or push to `main`. Before editing,
check the worktree for unrelated changes and preserve them.

Clarify expected behavior and add or update a focused test before changing app
code. For a public API, verify that its documentation still describes its
parameters, return type, generics, and public fields.

Repository guidance is tool-neutral. Canonical workflow and policy live in
`AGENTS.md`, `PROJECT_DECISIONS.md`, and `docs/`. Do not add instructions that
make one agent product or editor the source of truth. Tool-specific adapters may
only link or translate the canonical guidance; provide a generic Markdown or
package-script fallback for every workflow.

For changes to workflows, repository rules, or contracts, audit existing
implementations before editing and reconcile affected surfaces after editing.
Check canonical Markdown, scoped `AGENTS.md` files, package scripts, ESLint rules
and tests, task manifests and templates, repository skills, CI workflows, and PR
templates. Remove conflicting guidance or update the dependent surface in the
same change. Add or update focused tests for rule or script behavior. Search for
references with `git grep`, which skips untracked and ignored paths such as
local `release/<version>/` builds and `node_modules`, instead of recursing through the working
tree.

For end-to-end pull request preparation and creation, follow the
[Pull Request Workflow](../pull-request-workflow.md).

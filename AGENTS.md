# Repository instructions

Follow these instructions for every task in this repository.

## Agent quick index

Start with these files and paths instead of scanning unrelated areas:

- App behavior and architecture: `PROJECT_DECISIONS.md`
- Code ownership and boundaries: `docs/architecture.md`
- Local workflow and focused validation: `docs/development.md`
- Hosting and diagnostics: `docs/operations.md`
- Release and deployment: `docs/release.md`
- Pull-request workflow: `docs/pull-request-workflow.md`
- Open implementation boundaries: `docs/tasks/README.md`
- Route composition: `src/routes/`
- Challenge domain: `src/lib/challenge/`
- Shared UI: `src/lib/components/`
- Server-only code: `src/lib/server/`
- API routes: `src/routes/api/`
- Repository-specific lint rules: `eslint/`

Use one colocated production/test pair as the starting implementation anchor.

## Repository map and focused commands

- `src/routes/` owns SvelteKit URLs and route composition; keep route files in their URL-matching locations.
- `src/lib/challenge/`, `src/lib/components/`, and `src/lib/server/` contain challenge-domain, shared UI, and server code respectively. Keep module tests beside their owners.
- `eslint/` contains local ESLint rules and their focused tests; `eslint.config.js` registers the rules.
- Run a focused test with `npx vitest run <path-to-spec>`, lint changed files with `npx eslint <paths>`, and format changed files with `npx prettier --write <paths>`.

Canonical repository guidance is in plain Markdown under `docs/`:

- [Architecture](docs/architecture.md)
- [Development](docs/development.md)
- [Operations](docs/operations.md)
- [Pull-request workflow](docs/pull-request-workflow.md)
- [Release](docs/release.md)
- [Task template](docs/task-template.md)
- [Implementation tasks](docs/tasks/README.md)

These files are the tool-neutral source of truth. Future agents must use this
repository guidance directly and must not add tool-specific instruction,
prompt, setting, or workflow files as competing sources of repository
rules. This includes Copilot-, VS Code-, Claude-, Cursor-, or other agent-tool
configuration. Tool-specific adapters may only be thin discovery or invocation
wrappers that preserve the same guidance, and every workflow must remain
available through the generic Markdown and package-script interfaces below.
Repository skills under `.agents/skills/` are exempt from the wrapper rule: a
skill may carry its own procedure and assets where the Markdown guidance does
not cover them, but it must not contradict these files.

## Before changing files

- Follow the user's requested interaction mode. In planning or analysis mode,
  provide a plan, list, diagnosis, or recommendation only: do not create,
  edit, format, or delete files and do not run implementation commands. Do not
  infer that later implementation work is authorized by a plan or by a request
  to "start implementation" unless the user explicitly switches the task from
  planning to implementation. If a request prohibits changes or permits only
  a list, keep it read-only and ask for explicit implementation authorization
  before the first edit.
- For tasks involving changes, check the working tree and current branch early,
  before substantive branch-dependent investigation. If there are uncommitted
  changes, ask the user how to proceed. If the branch name is inappropriate
  for the task, suggest a new branch to create and switch to.
- Before working in a directory, read every `AGENTS.md` from the repository
  root through that directory, in order. Apply all applicable instructions;
  scoped instructions add local guidance and do not replace repository-wide
  requirements.
- Never start a dev server, preview server, or other long-running process
  without asking the user first. Check whether the app already answers on the
  expected port and reuse it, and never stop a process you did not start. See
  [Testing conventions](docs/development.md#testing-conventions).
- When a check needs something you cannot start or provide yourself, such as a
  stopped Docker daemon, a missing credential, or a tool that needs elevation,
  ask the user to provide it before continuing. Do not skip the check and list
  it as residual risk.
- When editing an existing pull request title or description, follow
  [Editing an existing pull request](docs/pull-request-workflow.md#editing-an-existing-pull-request).
  Never round-trip the text through a PowerShell string; that corrupts non-ASCII
  characters.
- Beyond the audit required above for workflow, rule, contract, and task format
  changes, limit edits to the files the user asked for. When a change leaves
  links or references elsewhere stale, list them and ask before editing them.
- Create and edit every file inside the repository only with the editor tools
  (`str_replace`, `fs_write`, `apply_patch`, and `semantic_rename` for renames). Never write
  repository files from PowerShell: no `Set-Content`, `Add-Content`,
  `Out-File`, `[IO.File]::WriteAllText`, `-replace` on file content,
  redirection (`>`, `>>`), or `node -e` and script writes. This includes
  Markdown and task manifests: PowerShell strings consume backticks, `$`, and
  `\n`, which corrupts code spans and code. For a change across many files, use
  `str_replace` with `replace_all` per file. If that is impractical, ask the
  user before running a script. Tools that rewrite their own output, such as
  `prettier --write`, `eslint --fix`, `svelte-kit sync`, and `git mv`, remain
  allowed, and scratch files outside the repository may be written from a
  script.
- Never merge into or push to `main`.
- Before changing app code, clarify the expected behavior and write appropriate
  tests. Do not write app code while the expected behavior is unclear.
- App behavior and architecture are documented in
  [PROJECT_DECISIONS.md](./PROJECT_DECISIONS.md). Refer to it, and check with
  the user when decisions are unclear. Update it when app behavior changes.
- Before changing a workflow, repository rule, public contract, or task format,
  identify every existing implementation and owner: canonical Markdown, scoped
  `AGENTS.md` files, package scripts, ESLint rules and tests, task manifests,
  templates, skills, CI workflows, and PR templates. Audit those surfaces for
  duplicate or conflicting guidance. Update them together when needed, and add
  or adjust focused tests with rule or script changes.
- Split large changes into separate, reviewable edits. Commit each task, and
  each independently reviewable sub-task, separately where feasible, as
  described in [Development](docs/development.md#commits).
- Do not run app-wide checks with `npx svelte-kit sync && npx svelte-check --tsconfig ./tsconfig.json`,
  `npx prettier --check . && npx eslint .`, or `npx vitest run` for routine
  iteration. CI runs these checks; reconfirm with the user before a broad local
  run when it is necessary.
- Do not run the full E2E suite (`npm run test:e2e` without a spec filter, or
  across all projects) without confirming with the user first, because it takes
  a long time to finish. Focused runs of one spec on one project are allowed;
  see [Testing conventions](docs/development.md#testing-conventions).

## Coding and testing

Follow [Development](docs/development.md) for workflow, coding, and testing
requirements.

When implementing a task manifest from [Implementation tasks](docs/tasks/README.md),
load and follow the
[task-implementer skill](.agents/skills/task-implementer/SKILL.md) before the
first edit.

## After finishing work

- Before marking a task complete, run every browser check its manifest
  requires and every layout, sizing, or viewport change needs, as described in
  [Testing conventions](docs/development.md#testing-conventions). Before any
  agent-run browser validation, including Playwright, the browser-check script,
  or browser interaction tools, ask the user whether they want to perform the
  checks themselves. If they do, do not run browser automation; give them the
  exact test steps and wait for their results before completing the task. If
  they do not answer, pause the browser-testing stage and do not automate.
  Keep required checks unfinished until results are reported; do not report
  them as residual risk.
- When a change affects layout, sizing, focus, theming, or viewport behavior,
  decide whether the [browser feature testing skill](.agents/skills/browser-feature-testing/SKILL.md)
  applies, and use it if it does. Ad-hoc measurement scripts do not replace its
  passes. Complete the passes that fit the change, and report a skipped pass as
  unfinished work, not as residual risk.
- Run `npx prettier --write <changed-paths>` on every changed file.
- After the final commit of every non-minimal file change, follow the
  [implementation retrospective skill](.agents/skills/implementation-retrospective/SKILL.md)
  and report its findings to the user in the final response. Make no changes
  based on the findings until the user decides.

## PowerShell version

Before running shell commands, check `$PSVersionTable.PSVersion`. If it is older than 7, such as Windows PowerShell 5.1 (`$PSVersionTable.PSEdition` is `Desktop`), stop and ask the user to install and switch to PowerShell 7 (`winget install Microsoft.PowerShell`, then run `pwsh`). Do not work around the old version's limits.

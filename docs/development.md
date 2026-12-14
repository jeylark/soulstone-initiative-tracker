# Development

## Setup

Install dependencies and start the Vite development server:

```sh
npm install
npx vite dev
```

Use Node.js 26 and the repository package lock. Keep new dependencies out unless
they provide clear value that cannot be obtained with existing tools.

## Repository workflow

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
[Pull Request Workflow](pull-request-workflow.md).

## Focused validation

The repository instructions prefer narrow checks while iterating:

```sh
npx vitest run <path-to-spec>
npx eslint <changed-paths>
npx prettier --write <changed-paths>
```

`npm run test:summary -- <path-to-spec>` runs the same specs with Vitest's `agent`
reporter and no color. It prints only failing tests and the totals, so use it
when a spec file is large or several specs fail at once.

Run ESLint on a file right after the first edit that adds a public prop, type,
or object key. The naming rules (for example, boolean prefixes and camelCase
keys) reject names only at lint time, and renaming later touches every caller
and test.

Use the project-local tools directly. Full lint and format checks are
CI-oriented complete scans; routine agent work should use the focused commands
above.

For changed-file or untracked-file automation, use the cross-platform helper:

```sh
npm run format:changed
npm run lint:changed
npm run test:changed
npm run validate:changed
```

Use `validate:changed` for the default format, lint, and colocated-test sequence.
Run the individual scripts when a task only needs one validation phase. Use
`npm run check:contracts` after changing task formats, workflow guidance, skills,
or canonical Markdown links. It also requires every task manifest to contain each
section heading from `docs/task-template.md`.

These commands accept explicit paths after the npm script, for example
`npm run test:changed -- src/lib/challenge/foo.ts`. The helper runs Prettier,
ESLint, or Vitest only against relevant changed files and existing colocated
`.spec.ts` or `.spec.js` tests. It excludes generated directories and does not
run app-wide Svelte or Vitest checks.

To check that names still fit their context after a move or rename, run
`npm run names:inventory -- --diff <base-ref>` (or pass paths for an area). The
script lists each declared name with its context and reference counts and never
fails or edits files. The
[naming review skill](../.agents/skills/naming-review/SKILL.md) judges that
inventory and reports findings only.

Do not run app-wide `npx svelte-kit sync && npx svelte-check --tsconfig ./tsconfig.json`,
`npx prettier --check . && npx eslint .`, or `npx vitest run` for routine local
iteration unless a broad validation is specifically needed. CI owns the
complete gate.

`npm run test:coverage` runs the unit tests once with V8 coverage and writes the
report to `coverage/`. It raises the per-test timeout to 30 seconds because
instrumentation slows the JSDOM tests. The Test workflow runs it with
`npm run test:tooling`, writes the totals to the job summary, and uploads the
HTML report as the `coverage-report` artifact. There is no coverage threshold
yet. `npm test` stays without coverage.

`npm run check:log-directory` runs the log directory permission smoke checks
against a local image (`docker compose build` first; `-- --image <name>` selects
another image). It starts one container per scenario with a `tmpfs` log mount, so
it needs Docker but no `sudo`, and removes each container afterwards. The
Container workflow runs equivalent checks against host bind mounts.

`npm run check:versions` checks that `.nvmrc`, the `Dockerfile` Node tags, the
`engines` ranges, `packageManager`, and the `@types/node` major agree. The Lint
workflow runs it next to `npm run release:check`.

## Testing conventions

- Place a test beside each production module or UI component.
- Test exported behavior and the module's ownership boundary.
- Keep integration tests as supplements rather than replacements for colocated
  unit/component tests.
- Query current semantic roles and names in UI tests.
- Mock SvelteKit navigation state when tests assert route state.
- Use browser verification for layout geometry and viewport behavior that JSDOM
  cannot prove. The repository-neutral
  [browser feature testing skill](../.agents/skills/browser-feature-testing/SKILL.md)
  describes the desktop and mobile procedure and ships a plain Node script, so
  it works without any particular agent tool. Use it when a change affects
  layout, sizing, focus, theming, or viewport behavior, and do not replace its
  passes with ad-hoc measurement scripts.
- The Playwright E2E suite lives in `e2e/` and is configured in
  `playwright.config.ts`. `npm run test:e2e` runs it against an already running
  instance at `BASE_URL` (default `http://localhost:5173`) and never starts a
  server. Install the browsers once with `npx playwright install`, and select one
  project with `-- --project=<name>`. The projects are `mobile-chromium` (Pixel
  7), `mobile-webkit` (iPhone 14), `mobile-firefox` (a phone profile), and
  `desktop-chromium`. The `e2e` matrix of the Container workflow runs one job per
  project against the shared container image. The browser feature testing skill
  uses the same `@playwright/test` package, and `e2e/populate-challenge.mjs` holds
  the seed that both share. The scenarios each use their own challenge, session,
  and browser contexts: `challenge-workflow.spec.ts` (Setup, Roll, Run, a
  reload, and keyboard focus after workflow actions), `live-session.spec.ts` (a DM and a viewer through a turn and the end of
  the session), `viewer-code-errors.spec.ts` (malformed, blank, and unknown
  codes), `viewer-phone.spec.ts` (the viewer flow at 360 px width), and
  `setup-layout.spec.ts` (Setup overflow, nested scrolling, and title/action overlap
  at widths from 320 to 1280 px). The shared
  DM steps are in `e2e/live-session-support.ts`.
- Run a required browser check before marking the task complete. A task
  requires one when its manifest lists it under completion checks, or when it
  changes layout, sizing, or viewport behavior. CSS-source assertions and
  reasoning about CSS do not replace it. Run the check yourself, record the
  widths and measured values, and commit only after the result matches the
  expected behavior. Do not defer the check to the user as residual risk. If
  it cannot run, for example because no browser can be installed, stop and
  ask the user how to proceed.
  Residual risk may list only browsers, devices, and conditions outside the
  task's scope.
- CI runs the complete E2E suite on every project, and a full local run takes a
  long time. Do not run the full suite, meaning `npm run test:e2e` without a
  spec filter or across all projects, without confirming with the user first.
  Run only focused browser checks for the components
  or workflows the change affects, for example one spec with
  `npm run test:e2e -- --project=<name> e2e/<spec>` or the browser feature
  testing skill on the changed pages. This avoids duplicating CI. It does not
  replace a check that a manifest requires or that a layout, sizing, or viewport
  change needs.
- Do not start a dev server, preview server, or any other long-running process
  on your own, including through a skill's `--start` option. Ask the user
  first. Check whether the app already answers on the expected port (usually
  `http://localhost:5173`) and reuse it, because the user often has one
  running. If you start a process with permission, stop only the process you
  started, and never stop one you did not start. If every request then fails
  with HTTP 500 and `ENOENT` or `EACCES` for `/app/logs`, start it with
  `SOULSTONE_SERVER_CONFIG=data/config/server.json`, which logs to `data/logs`
  (see [Operations](operations.md#configuration)).
- When moving tests outside a test runner's configured include paths, update discovery and run the moved test paths explicitly to confirm they are collected.

## Coding conventions

- Document every exported symbol, including parameters, return types, generics,
  and public fields. Verify documentation when changing a public API.
- Keep helpers module-private unless they are intended for reuse. Prefer clear,
  focused functions and components, and avoid unnecessary duplication or
  abstractions.
- Use PascalCase for types, camelCase for identifiers, and UPPER_SNAKE_CASE for
  constants. Prefix booleans with `is`, `are`, `has`, `have`, or `can`, and
  write acronyms as words (for example, `Uuid` and `Id`). ESLint enforces these
  conventions.
- Keep mutation local and return resulting values. Functions should be pure and
  have no side effects.
- Use strict types, handle errors explicitly, and address compiler diagnostics
  rather than suppressing or bypassing them.
- Keep dependencies to a minimum. Ask before adding one, and do so only when it
  provides clear value that existing tools cannot provide.
- Keep component-private classes and styles in their owning Svelte component.
  Shared CSS belongs in a dedicated stylesheet. Do not use `:global()`; an
  explicit `class` prop is allowed when the caller owns the styling.
- Align side-by-side custom form controls with the shared `FormGroup`, using
  content-sized label, control, and feedback rows. Text, number, select, and
  range inputs share a top edge; range sliders and checkbox labels are centered
  in the control row, and color palettes start at its top. Wrapped labels and
  messages must not shift adjacent controls or require fixed label heights.
  Standalone controls do not require a group.
- Target WCAG 2.2 Level AA and keep the app usable on mobile and larger screens.
- When content must get smaller to avoid overflowing its parent, such as labels
  that collapse to icons, use the `shrinkOnOverflow` action
  (`src/lib/components/overflow/shrink-on-overflow.ts`, exported from
  `#lib/components`) with ordered steps instead of a viewport breakpoint. The
  usage rules are in the
  [shared UI lessons](../src/lib/components/AGENTS.md#layout-and-styling). Keep
  breakpoints for layout changes that do not depend on content size.
- Every production module except index/barrel files and every UI component
  needs a colocated test for its owned behavior. Type-only modules can use
  compile-time assertions. Integration tests supplement, not replace, these
  tests.
- Clarify behavior and add or update focused tests before changing app code.
  Implement changes incrementally and comment only to explain non-obvious
  intent.

## Documentation

Update `PROJECT_DECISIONS.md` when implementation changes an app or architecture
decision. Keep the decision status current and link implementation-complete
decisions to stable owning-module/spec anchors when available. Run
`npx prettier --write <changed-paths>` on every changed file before a commit.

Lessons from earlier sessions are written in the `AGENTS.md` files that apply
to the directory you work in; read them as the root `AGENTS.md` requires.
After the final commit of every non-minimal file change, follow the
[implementation retrospective skill](../.agents/skills/implementation-retrospective/SKILL.md).
Add or change a lesson, `AGENTS.md` rule, or other guidance only when the user
approves a finding from that retrospective. Write each lesson in the narrowest
`AGENTS.md` it applies to and do not duplicate it elsewhere.

## Commits

Commit each task separately. When a task divides into independently reviewable
sub-tasks, such as failing tests, the implementation, and documentation, commit
each sub-task separately where feasible. Record the planned slices in the task
manifest's `## Commit scope`. Do not use an extra commit to close a task:
delete the manifest in the task's last commit. Run each
`git commit` as its own command, after staging in an earlier command, so the
committed content can be checked.

## Change summaries

Finish implementation work with a tool-neutral summary containing behavior
changed, files changed, focused validation, relevant decision updates, and
residual risk. This summary may be used in a terminal response, commit context,
or pull-request description. It must not depend on agent-specific response fields.

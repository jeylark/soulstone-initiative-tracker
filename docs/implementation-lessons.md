# Implementation Lessons

Reusable implementation, testing, architecture, and workflow lessons belong
here. Add or change an entry only when the user approves a finding from the
[implementation retrospective](../.agents/skills/implementation-retrospective/SKILL.md).
Keep entries general and concise; do not record task-specific incidents or
repeat instructions already owned by [Development](development.md).

Before editing files or running `node -e` from Windows PowerShell 5.1, read the
PowerShell entry under [Tooling and Workflow Lessons](#tooling-and-workflow-lessons).

## UI Layout Lessons

## Architecture and Code Organization Lessons

- In Svelte templates, a // eslint-disable-next-line comment among tag attributes did not suppress a svelte/no-navigation-without-resolve report on a later attribute. Wrap the element in <!-- eslint-disable rule --> and <!-- eslint-enable rule --> comments instead.

## Data and State Management Lessons

## Accessibility and Interaction Lessons

## Testing and Verification Lessons

- When moving tests outside a test runner's configured include paths, update discovery and run the moved test paths explicitly to confirm they are collected.
- In UI tests, query current semantic roles and names or rendered classes. A stale selector can pass vacuously without checking the visible UI; assert against the actual region or control that owns the behavior.
- Testing Library's `DEBUG_PRINT_LIMIT` limits individual DOM dumps, not complete role listings or timeout errors. Test the actual Vitest failure output when changing diagnostic formatting; async queries can wrap an earlier error again.
- Run a new automated audit against a real, multi-component page and triage its findings before reporting them. Synthetic fixtures missed screen-reader-only boxes, label-sized hit areas, and nested scroll areas, which produced hundreds of false findings, and a measurement artifact can look like a real high-severity defect until a short diagnostic prints the underlying numbers.
- In browser scenarios, wait for hydration (`networkidle`) before clicking interactive controls, or the click is lost and the state silently stays unchanged. Switch to dark mode with the app's own toggle (the `theme-dark` class on `<html>`), because the emulated `prefers-color-scheme` does not drive it. Confirm the state change before trusting measurements taken in it.

## Tooling and Workflow Lessons

- Treat planning, diagnosis, review, and list-only requests as read-only until the user explicitly authorizes implementation. A plan or the phrase "start implementation" is not a substitute for the user's current mode switch; if they previously said not to change files or to only create a list, preserve that constraint until they explicitly approve edits.
- When changing a workflow, repository rule, or public contract, audit the canonical Markdown, scoped `AGENTS.md` files, package scripts, ESLint rules and tests, task manifests and templates, repository skills, CI workflows, and PR template. Update conflicting or dependent surfaces together and add focused tests for rule or script behavior.
- Distinguish a GitHub Action's embedded Node runtime from the project Node version configured by `setup-node`; action deprecation warnings may require upgrading the action without changing `.nvmrc` or the package engine range.
- In Svelte files with repeated component markup, anchor patches on a unique nearby handler or condition; a repeated tag such as `ButtonGroup` can match an earlier block in the script.
- After running Prettier on a large existing test file, inspect the diff for unrelated legacy reflows and avoid broadening the change.
- Apply required boolean prefixes to option-object properties as well as local variables. In tests, inspect external option keys such as SvelteKit's `replace` through a typed record and bracket access to satisfy naming rules without suppressions.
- On Windows PowerShell 5.1, Select-String has no -Recurse (pipe from Get-ChildItem -Recurse), paths containing [ ] such as SvelteKit route folders need -LiteralPath, and Set-Content -Encoding utf8NoBOM is unavailable. Write files without a BOM through [IO.File]::WriteAllText with UTF8Encoding($false), and filter vitest by path substring instead of a bracketed glob. In a double-quoted `node -e` argument, PowerShell consumes backticks and `$` expansions, which corrupts scripts that contain Markdown code spans; write multi-line Node edits to a temporary `.cjs` file outside the repository and run that instead. The same expansion corrupts code written through any double-quoted or unquoted PowerShell string, for example a Svelte `$derived(...)` or a `${value}` template literal; make code edits with the editor tools (`str_replace`, `fs_write`) and use a single-quoted here-string only when a script is unavoidable.
- Task manifests may name a new prop in a way that violates the local naming rules (for example icon?: boolean instead of hasIcon). Run ESLint on the first test draft, before the red-test commit, so the rename lands once and the manifest and tests agree.

## Documentation and Decision Lessons

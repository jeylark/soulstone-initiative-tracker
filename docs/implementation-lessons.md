# Implementation Lessons

Reusable implementation, testing, architecture, and workflow lessons belong
here. Add or change an entry only when the user approves a finding from the
[implementation retrospective](../.agents/skills/implementation-retrospective/SKILL.md).
Keep entries general and concise; do not record task-specific incidents or
repeat instructions already owned by [Development](development.md).

Before editing files or running `node -e` from Windows PowerShell 5.1, read the
PowerShell entry under [Tooling and Workflow Lessons](#tooling-and-workflow-lessons).

## UI Layout Lessons

- Keep control positions stable while users interact with a page at a fixed viewport size; viewport resizing is explicitly outside this stability requirement.
- For auto-sized CSS grids where adding or removing items should not resize remaining items, use `auto-fill` rather than `auto-fit`; `auto-fit` collapses unused tracks and can expand the occupied items.
- Shared form alignment requires parent-owned tracks as well as participating child markup; place custom controls directly inside `FormGroup` and keep each visual row's label, control, and feedback tracks independent.
- `FormGroup` wraps based on available container width. For wider controls, configure `--form-group-min-column-width` and gaps on an owning ancestor instead of replacing its grid or relying on viewport breakpoints; defaults are 160px minimum and 20px column gap.
- JSDOM can verify form-group structure and accessible associations, but not CSS subgrid geometry; verify rendered alignment separately in a browser.
- Svelte scopes selectors in a component's `<style>` block, but a plain `.css` file imported by a component is global. Put shared class rules in a dedicated stylesheet that owns those class names; use explicit `class` props for caller-owned child styling, and avoid `:global()`.
- A scoped selector targeting only a class passed to a child component can be reported unused and omitted by Svelte. Check compiler warnings and, where appropriate, pass styling through inherited CSS custom properties set on a parent-owned element.
- When a Card renders a visible heading around a fieldset, keep the fieldset legend for accessible group naming but visually hide it to avoid duplicate titles. When changing shared Card styles, audit every Card/fieldset wrapper and ensure page-level legend rules do not override the hidden state.
- When a grid layout has unexpected gaps or extra rows, inspect the rendered child order, including wrappers around actions. A visually empty wrapper can still consume a grid cell; scope layout fixes to the affected component variant.
- When a wrapper exists only to carry styling around an absolutely positioned control, and has no semantic or layout role of its own, make it `display: contents` in the owning reusable component so it does not consume flow space or a grid cell. Prefer this shared behavior over caller-specific wrapper classes and CSS overrides.
- In compact form grids, account for wrapped labels and controls overlaid near the fields. Reserve space for overlays and keep label rows a consistent height when inputs need to align.
- Prefer generalized customizations over element-specific fixes.
- Reserve clearance for controls overlapping a native scrollbar outside the scrollport; internal padding moves content but does not shorten the scrollbar track. Keep per-instance scrollbar insets on the scrolling element so nested cards do not inherit them.
- A grid without `grid-template-columns` creates an `auto` column whose minimum is the widest item's min-content, so `white-space: nowrap` text can make items wider than the container. Use `minmax(0, 1fr)` when items must fit the container, and measure item width against container width in a browser at the narrowest viewport.
- CSS source assertions can guard layout rules, but they do not prove rendered geometry. Use focused tests and verify the affected view in a browser before completing the task; see [Testing conventions](development.md#testing-conventions).
- For viewport-dependent control content (such as icon-only variants on mobile), render every variant and switch them with a media query. Keep the control's accessible name on an explicit `aria-label` and mark decorative variants `aria-hidden`, so JSDOM tests can assert the markup and the CSS source without evaluating media queries.
- To change a child component's styling at a breakpoint without :global(), wrap it in a display: contents element and set the child's documented CSS custom property (such as --ui-button-height) on the wrapper. Custom properties inherit through display: contents, so the wrapper adds no layout box.

## Architecture and Code Organization Lessons

- Before planning route-specific content in the shared header, trace the owning page's state, validation, and save handlers; moving the controls must preserve those behaviors and their lifecycle.
- Measured dimensions such as `clientHeight` ignore CSS transforms. When a sticky element is translated, derive any published offset variable from the measured size minus the transform state instead of re-measuring.
- A layout-scoped Svelte context can expose a page-owned snippet to the header without global state. Clear the registered snippet by identity on teardown so an older page cannot remove newer header content, and provide for standalone page tests.
- A shared component that renders either a <button> or an <a> should take one props interface with handlers typed on HTMLElement. A union of button and anchor props leaves inline handlers such as onkeydown={(event) => ...} without a contextual type at call sites, which svelte-check reports as implicit ny.
- In Svelte templates, a // eslint-disable-next-line comment among tag attributes did not suppress a svelte/no-navigation-without-resolve report on a later attribute. Wrap the element in <!-- eslint-disable rule --> and <!-- eslint-enable rule --> comments instead.

## Data and State Management Lessons

- Keep the complete validation issue set as the source for workflow blocking. Derive filtered presentation lists for inline fields and summaries so display changes cannot accidentally make an invalid workflow available.
- Keep validation reported by a transient panel in its persistent parent when another tab must display it; reconcile reported IDs with current data and deduplicate overlapping issues by entity.
- When a failed workflow action retains validation IDs, pass stable entity IDs to the relevant controls and re-check current entity state before rendering feedback so corrected values clear stale errors.

## Accessibility and Interaction Lessons

- `Card` already provides a named, keyboard-focusable content region. Avoid giving an enclosing section the same accessible name, which creates duplicate nested landmarks and makes single-region queries ambiguous.
- When tabs cannot be selected, expose and visibly distinguish their unavailable state for both validation failures and temporary navigation locks; restore availability when the lock clears.
- Before relying on shared disabled-control styles or theme colors, verify that the rendered control carries the required class and that the CSS variables are defined in both themes.
- When color distinguishes interface states, use clearly distinguishable theme colors, verify them in both themes, and retain a visible text label so the distinction does not rely on color alone.
- Text inside a tab contributes to its accessible name even when visually clipped and referenced with `aria-describedby`; use an explicit `aria-label` when the tab's name must remain stable and expose supplemental status through its description.

## Testing and Verification Lessons

- When moving tests outside a test runner's configured include paths, update discovery and run the moved test paths explicitly to confirm they are collected.
- Challenge-layout integration mocks must provide the `$app/state.page.url` API and update it through mocked `$app/navigation.goto`; otherwise the challenge page can load into an error state and valid-header tab interactions never render.
- When reserving button space for alternate labels, retain icons and styled label markup in measurement copies; replacing the whole button text discards icon width.
- Svelte dimension bindings use a shared ResizeObserver. In JSDOM layout tests, provide a minimal observer fixture and mock the measured dimension; exercise resize notifications and verify the element is unobserved on teardown.
- In UI tests, query current semantic roles and names or rendered classes. A stale selector can pass vacuously without checking the visible UI; assert against the actual region or control that owns the behavior.
- When testing route state persisted in the URL, mock SvelteKit `goto` so it updates mocked `page.url`; verify the resulting URL as well as navigation options, including across successive route-state changes.
- In this JSDOM environment, `Blob.stream()` may be unavailable; use `new Response(text).body` when a test needs a readable stream fixture.
- When tab selection awaits persistence, wait for the destination panel or selected state before asserting that the previous panel's local state was cleared; `fireEvent.click` alone does not await the full async transition.
- Navigation should update the visible destination promptly after prerequisites such as persistence succeed, without waiting indefinitely for URL navigation to settle. Test pending or rejected `goto()` calls to ensure the new state remains visible, focused controls keep keyboard context, and navigation failure restores the previous state.
- When testing layout CSS with stylesheet-source assertions, also assert that the rendered owning element carries the class targeted by the selector; otherwise an unused rule can pass the test.
- Make CSS-source assertions tolerant of whitespace and line wrapping so Prettier formatting does not break otherwise valid tests.
- Testing Library's `DEBUG_PRINT_LIMIT` limits individual DOM dumps, not complete role listings or timeout errors. Test the actual Vitest failure output when changing diagnostic formatting; async queries can wrap an earlier error again.
- `Card` renders its children inside a `card-body` region, so card content is not a sibling of the card heading. Tests should resolve the owning card via `closest('.card')` instead of `parentElement`; a structural change to a shared component can break the same `parentElement` assumption across many test files, so grep for the pattern and fix all occurrences together.
- A test that serves pages from the test process must start any program that requests them with an asynchronous spawn. A synchronous child process blocks the event loop, the server cannot answer, and the test waits for the child's timeout.
- Run a new automated audit against a real, multi-component page and triage its findings before reporting them. Synthetic fixtures missed screen-reader-only boxes, label-sized hit areas, and nested scroll areas, which produced hundreds of false findings, and a measurement artifact can look like a real high-severity defect until a short diagnostic prints the underlying numbers.
- In browser scenarios, wait for hydration (`networkidle`) before clicking interactive controls, or the click is lost and the state silently stays unchanged. Switch to dark mode with the app's own toggle (the `theme-dark` class on `<html>`), because the emulated `prefers-color-scheme` does not drive it. Confirm the state change before trusting measurements taken in it.

## Tooling and Workflow Lessons

- Treat planning, diagnosis, review, and list-only requests as read-only until the user explicitly authorizes implementation. A plan or the phrase "start implementation" is not a substitute for the user's current mode switch; if they previously said not to change files or to only create a list, preserve that constraint until they explicitly approve edits.
- When changing a workflow, repository rule, or public contract, audit the canonical Markdown, scoped `AGENTS.md` files, package scripts, ESLint rules and tests, task manifests and templates, repository skills, CI workflows, and PR template. Update conflicting or dependent surfaces together and add focused tests for rule or script behavior.
- When a contract check validates only a template, existing instances drift from it unnoticed. Validate the instances too, and run the new check first to list the real gaps before migrating them.
- Distinguish a GitHub Action's embedded Node runtime from the project Node version configured by `setup-node`; action deprecation warnings may require upgrading the action without changing `.nvmrc` or the package engine range.
- When resolving navigation URLs with arbitrary query strings, use SvelteKit's base-relative pathname form; route-ID resolution can interpret query characters as route syntax.
- In Svelte files with repeated component markup, anchor patches on a unique nearby handler or condition; a repeated tag such as `ButtonGroup` can match an earlier block in the script.
- After running Prettier on a large existing test file, inspect the diff for unrelated legacy reflows and avoid broadening the change.
- When type-aware ESLint reports that a source file is missing from the project service after dependency installation, run `npx svelte-kit sync` to generate SvelteKit's project metadata before changing parser configuration.
- Apply required boolean prefixes to option-object properties as well as local variables. In tests, inspect external option keys such as SvelteKit's `replace` through a typed record and bracket access to satisfy naming rules without suppressions.
- Task manifests may name a new prop in a way that violates the local naming rules (for example icon?: boolean instead of hasIcon). Run ESLint on the first test draft, before the red-test commit, so the rename lands once and the manifest and tests agree.
- On Windows PowerShell 5.1, Select-String has no -Recurse (pipe from Get-ChildItem -Recurse), paths containing [ ] such as SvelteKit route folders need -LiteralPath, and Set-Content -Encoding utf8NoBOM is unavailable. Write files without a BOM through [IO.File]::WriteAllText with UTF8Encoding($false), and filter itest by path substring instead of a bracketed glob. In a double-quoted `node -e` argument, PowerShell consumes backticks and `$` expansions, which corrupts scripts that contain Markdown code spans; write multi-line Node edits to a temporary `.cjs` file outside the repository and run that instead. The same expansion corrupts code written through any double-quoted or unquoted PowerShell string, for example a Svelte `$derived(...)` or a `${value}` template literal; make code edits with the editor tools (`str_replace`, `fs_write`) and use a single-quoted here-string only when a script is unavoidable.
- When an agent helper derives colocated specs for `*.svelte.ts` or `*.svelte.js` modules, strip the `.svelte.ts` or `.svelte.js` suffix before checking `<base>.spec.ts` or `<base>.spec.js`; do not require a `*.svelte.spec.*` filename.

## Documentation and Decision Lessons

- When making settings-only copies, skip runtime-state remapping entirely rather than filtering it afterward; stale or invalid runtime references should not block a setup copy, and import-copy behavior should remain unchanged.

# Repository instructions

Follow these instructions for every task in this repository.

## Agent quick index

Start with these files and paths instead of scanning unrelated areas:

- App behavior and architecture: `PROJECT_DECISIONS.md`
- Code ownership and boundaries: `docs/architecture.md`
- Local workflow and focused validation: `docs/development.md`
- Hosting and diagnostics: `docs/operations.md`
- Release and deployment: `docs/release.md`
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
- Run a focused test with `npm run test:focused -- <path-to-spec>`, lint changed files with `npm run lint:focused -- <paths>`, and format changed files with `npm run format:focused -- <paths>`.

Canonical repository guidance is in plain Markdown under `docs/`:

- [Architecture](docs/architecture.md)
- [Development](docs/development.md)
- [Operations](docs/operations.md)
- [Release](docs/release.md)
- [Task template](docs/task-template.md)

These files are the tool-neutral source of truth. Tool-specific instruction,
prompt, or skill files may only link to or translate this guidance; they must not
become a competing source of repository rules.

## Before changing files

- Check if there are any uncommitted changes in the working tree. If so, ask
  the user on how to proceed with them.
- Never merge into or push to `main`.
- Check if the current branch has an appropriate name for the task and, if not,
  suggest to the user a new branch to create and switch to.
- Before doing any additions or changes to the code, clarify the expected
  behavior and write appropriate tests. Do not write app code while the
  expected behavior is unclear.
- App behavior and architecture is documented in
  [PROJECT_DECISIONS.md](./PROJECT_DECISIONS.md). Refer to these, but when in
  doubt check back with the user. Update the documentation when new decisions
  are made.
  If decisions are made concerning the app's behavior
- Try to split large changes into separate edits that are also commited
  individually.
- Do not run app-wide `npm run check`, `npm run lint` or `npm test`. This will
  be done later by the CI. If necessary, reconfirm with the user if the command
  should be ran.

## Coding guidelines

- Public API documentation is mandatory for every exported symbol, including
  paramters, return types, generics and each public field. When making changes
  to such a symbol, verify that the documentation is still valid.
- Keep helpers module-private when they are not intended for use outside their
  module.
- Prefer clear names and simple designs. Keep functions and components focused,
  avoid duplication.
- Keep component-private classes and their styles within the owning component.
  A component `<style>` block should style classes owned by that component.
  Shared `.css` files may define reusable classes for multiple components.
  Do not use `:global()` in Svelte styles. Explicit `class` props are allowed:
  the component that passes the class owns and styles it.
- Use PascalCase for types, camelCase for identifiers and UPPER_SNAKE_CASE for
  constants.
- Prefix names of booleans with `is`, `are`, `has`, `have` or `can`.
- Write acronyms as words.
- Function parameters must be strictly read-only. Functions must be pure and
  have no side-effects.
- Use strict types and handle errors explicitly. Address compiler diagnostics
  rather than suppressing or bypassing them.
- Keep third-party dependencies to a minimum; suggest using one only when it
  provides clear value and get permission from the user before including them.
- Target WCAG 2.2 Level AA, including semantic markup, keyboard operability,
  visible focus, and support for assistive technologies.
- Make the app usable on mobile devices. Use available space on larger screens
  where possible.
- Every production module and UI component must have its own colocated test
  file covering behavior owned by that unit. Integration tests supplement but
  do not replace module- or component-owned tests.
- Write comments to explain non-obvious intent, not to restate the code.

## After finishing work

- Before the final response, automatically review the session for reusable
  implementation, testing, architecture, or workflow lessons. When work reveals
  a defect pattern, a missing regression test, or a preventive convention that
  could help future sessions avoid the same mistake, add a concise, general
  lesson to the appropriate subsection below. Do not record task-specific
  incidents or repeated implementation details. If no reusable lesson is found,
  explicitly state in the final response that the review found no new lessons;
  do not leave the review implicit.
- Run `npm run format:focused -- <changed-paths>` on every changed file.

# Lessons

## UI Layout Lessons

- Keep control positions stable while users interact with a page at a fixed viewport size; viewport resizing is explicitly outside this stability requirement.
- For auto-sized CSS grids where adding or removing items should not resize remaining items, use `auto-fill` rather than `auto-fit`; `auto-fit` collapses unused tracks and can expand the occupied items.
- Shared form alignment requires parent-owned tracks as well as participating child markup; place custom controls directly inside `FormGroup` and keep each visual row's label, control, and feedback tracks independent.
- `FormGroup` wraps based on available container width. For wider controls, configure `--form-group-min-column-width` and gaps on an owning ancestor instead of replacing its grid or relying on viewport breakpoints; defaults are 160px minimum and 20px column gap.
- JSDOM can verify form-group structure and accessible associations, but not CSS subgrid geometry; verify rendered alignment separately in a browser.
- Svelte scopes selectors in a component's `<style>` block, but a plain `.css`
  file imported by a component is global. Put shared class rules in a dedicated
  stylesheet that owns those class names; use explicit `class` props for
  caller-owned child styling, and avoid `:global()`.
- A scoped selector targeting only a class passed to a child component can be reported unused and omitted by Svelte. Check compiler warnings and, where appropriate, pass styling through inherited CSS custom properties set on a parent-owned element.
- When a Card renders a visible heading around a fieldset, keep the fieldset
  legend for accessible group naming but visually hide it to avoid duplicate
  titles. When changing shared Card styles, audit every Card/fieldset wrapper
  and ensure page-level legend rules do not override the hidden state.
- When a grid layout has unexpected gaps or extra rows, inspect the rendered
  child order, including wrappers around actions. A visually empty wrapper can
  still consume a grid cell; scope layout fixes to the affected component
  variant.
- When a wrapper exists only to carry styling around an absolutely positioned
  control, and has no semantic or layout role of its own, make it
  `display: contents` in the owning reusable component so it does not consume
  flow space or a grid cell. Prefer this shared behavior over caller-specific
  wrapper classes and CSS overrides.
- In compact form grids, account for wrapped labels and controls overlaid near
  the fields. Reserve space for overlays and keep label rows a consistent
  height when inputs need to align.
- Prefer generalized customizations over element-specific fixes.
- Reserve clearance for controls overlapping a native scrollbar outside the scrollport; internal padding moves content but does not shorten the scrollbar track. Keep per-instance scrollbar insets on the scrolling element so nested cards do not inherit them.
- CSS source assertions can guard layout rules, but they do not prove rendered
  geometry. Use focused tests and verify the affected view in a browser when
  available.

## Architecture and Code Organization Lessons

- Before planning route-specific content in the shared header, trace the owning page's state, validation, and save handlers; moving the controls must preserve those behaviors and their lifecycle.
- A layout-scoped Svelte context can expose a page-owned snippet to the header without global state. Clear the registered snippet by identity on teardown so an older page cannot remove newer header content, and provide for standalone page tests.

## Data and State Management Lessons

- Keep the complete validation issue set as the source for workflow blocking. Derive filtered presentation lists for inline fields and summaries so display changes cannot accidentally make an invalid workflow available.
- Keep validation reported by a transient panel in its persistent parent when another tab must display it; reconcile reported IDs with current data and deduplicate overlapping issues by entity.
- When a failed workflow action retains validation IDs, pass stable entity IDs to the relevant controls and re-check current entity state before rendering feedback so corrected values clear stale errors.

## Accessibility and Interaction Lessons

- `Card` already provides a named, keyboard-focusable content region. Avoid
  giving an enclosing section the same accessible name, which creates
  duplicate nested landmarks and makes single-region queries ambiguous.
- When tabs cannot be selected, expose and visibly distinguish their unavailable state for both validation failures and temporary navigation locks; restore availability when the lock clears.
- Before relying on shared disabled-control styles or theme colors, verify that the rendered control carries the required class and that the CSS variables are defined in both themes.
- When color distinguishes interface states, use clearly distinguishable theme colors, verify them in both themes, and retain a visible text label so the distinction does not rely on color alone.git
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
- `Card` renders its children inside a `card-body` region, so card content is
  not a sibling of the card heading. Tests should resolve the owning card via
  `closest('.card')` instead of `parentElement`; a structural change to a
  shared component can break the same `parentElement` assumption across many
  test files, so grep for the pattern and fix all occurrences together.

## Runtime and Error Handling Lessons

## Tooling and Workflow Lessons

- `@typescript-eslint/type-utils` does not export `getParserServices`; use `ESLintUtils.getParserServices` from `@typescript-eslint/utils` instead. Local ESLint rules that call `isTypeReadonly` need both packages: `@typescript-eslint/type-utils` for the readonly check and `@typescript-eslint/utils` for parser context access.
- The `{ from: 'file', name: 'X' }` allow-list form in `@typescript-eslint/type-utils` fails for generic conditional type aliases because `specifierSourceMatches` resolves `type.getSymbol()` before `type.aliasSymbol`, finding the structural result type rather than the alias declaration. For reliable allow-list matching of project-local type aliases in a local rule, check the type reference name symbol directly using `checker.getSymbolAtLocation(tsTypeNode.typeName)`, then follow re-export aliases with `checker.getAliasedSymbol(sym)` when `sym.flags & ts.SymbolFlags.Alias` is set, and compare the resolved symbol's declaration files. Use the original symbol's name for the name check. Note: `getTypeFromTypeNode` does not preserve `aliasSymbol` for instantiated conditional generics in this TypeScript version, so the type object itself cannot be used for this check.

- When resolving navigation URLs with arbitrary query strings, use SvelteKit's base-relative pathname form; route-ID resolution can interpret query characters as route syntax.
- In Svelte files with repeated component markup, anchor patches on a unique nearby handler or condition; a repeated tag such as `ButtonGroup` can match an earlier block in the script.
- After running Prettier on a large existing test file, inspect the diff for unrelated legacy reflows and avoid broadening the change.
- When type-aware ESLint reports that a source file is missing from the project service after dependency installation, run `npm run prepare` to generate SvelteKit's project metadata before changing parser configuration.
- Apply required boolean prefixes to option-object properties as well as local variables. In tests, inspect external option keys such as SvelteKit's `replace` through a typed record and bracket access to satisfy naming rules without suppressions.

## Documentation and Decision Lessons

- When making settings-only copies, skip runtime-state remapping entirely rather than filtering it afterward; stale or invalid runtime references should not block a setup copy, and import-copy behavior should remain unchanged.

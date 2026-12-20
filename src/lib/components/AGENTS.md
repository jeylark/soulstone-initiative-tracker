# Shared UI Components

Before changing reusable UI, styles, or component tests, read the lessons below
that match the change.

When a change to reusable UI or styles affects layout, sizing, focus, theming, or
viewport behavior, decide whether the
[browser feature testing skill](../../../.agents/skills/browser-feature-testing/SKILL.md)
applies, and use it if it does.

## Lessons

### Layout and styling

- Keep control positions stable while users interact with a page at a fixed viewport size; viewport resizing is explicitly outside this stability requirement.
- For auto-sized CSS grids where adding or removing items should not resize remaining items, use `auto-fill` rather than `auto-fit`; `auto-fit` collapses unused tracks and can expand the occupied items.
- Shared form alignment requires parent-owned tracks as well as participating child markup; place custom controls directly inside `FormGroup` and keep each visual row's label, control, and feedback tracks independent.
- `FormGroup` wraps based on available container width. For wider controls, configure `--form-group-min-column-width` and gaps on an owning ancestor instead of replacing its grid or relying on viewport breakpoints; defaults are 160px minimum and 20px column gap.
- JSDOM can verify form-group structure and accessible associations, but not CSS subgrid geometry; verify rendered alignment separately in a browser.
- Svelte scopes selectors in a component's `<style>` block, but a plain `.css` file imported by a component is global. Put shared class rules in a dedicated stylesheet that owns those class names; use explicit `class` props for caller-owned child styling, and avoid `:global()`.
- Route-local CSS imports in Svelte components are prohibited. Put component-private rules in the owning component and shared rules in a dedicated shared stylesheet.
- When a stylesheet is moved, move its source assertions to the owning component/spec, make CSS regexes whitespace-tolerant, and assert that the rendered owning element carries the targeted class or style hook.
- A scoped selector targeting only a class passed to a child component can be reported unused and omitted by Svelte. Check compiler warnings and, where appropriate, pass styling through inherited CSS custom properties set on a parent-owned element.
- When a Card renders a visible heading around a fieldset, keep the fieldset legend for accessible group naming but visually hide it to avoid duplicate titles. When changing shared Card styles, audit every Card/fieldset wrapper and ensure page-level legend rules do not override the hidden state.
- When a grid layout has unexpected gaps or extra rows, inspect the rendered child order, including wrappers around actions. A visually empty wrapper can still consume a grid cell; scope layout fixes to the affected component variant.
- When a wrapper exists only to carry styling around an absolutely positioned control, and has no semantic or layout role of its own, make it `display: contents` in the owning reusable component so it does not consume flow space or a grid cell. Prefer this shared behavior over caller-specific wrapper classes and CSS overrides.
- In compact form grids, account for wrapped labels and controls overlaid near the fields. Reserve space for overlays and keep label rows a consistent height when inputs need to align.
- Prefer generalized customizations over element-specific fixes.
- Reserve clearance for controls overlapping a native scrollbar outside the scrollport; internal padding moves content but does not shorten the scrollbar track. Keep per-instance scrollbar insets on the scrolling element so nested cards do not inherit them.
- `Card` keeps its action group (`isCollapsible` or `actions`) out of the body: the group and the title share a grid row, so do not pass `scrollbarInsetTop` to clear the card's own buttons. Before changing the card title margin, body padding, or the action group's margins, run `e2e/card-actions-clear-content.spec.ts` on one project; CSS-source assertions cannot show overlap.
- A grid without `grid-template-columns` creates an `auto` column whose minimum is the widest item's min-content, so `white-space: nowrap` text can make items wider than the container. Use `minmax(0, 1fr)` when items must fit the container, and measure item width against container width in a browser at the narrowest viewport.
- A native `<input>` keeps its default intrinsic width (about 200px) in a shrink-to-fit container, and `width: 100%` does not override it, so the container stays wide. To size a field by its label and an expected digit count, make only the label wrapper `width: fit-content` and set `width: 0` and `min-width: max(100%, <digit-based length>)` on the input. Leave the message area at full width so messages wrap at the column width instead of forming a narrow column under the field. Measure the rendered width in a browser on every page that uses the field.
- CSS source assertions can guard layout rules, but they do not prove rendered geometry. Use focused tests and verify the affected view in a browser before completing the task; see [Testing conventions](../../../docs/DEVELOPMENT.md#testing-conventions).
- Shrink content that does not fit, such as button labels to icon-only display, with `use:shrinkOnOverflow` on the parent element, not at a viewport breakpoint. Pass ordered steps such as `{ steps: [attributeStep('data-name-hidden'), attributeStep('data-labels-hidden')] }`: while the parent overflows, the next step is applied on top of the earlier ones. Put a placeholder `data-name-hidden={undefined}` for each attribute on the parent (Svelte prunes an attribute selector whose attribute the template never declares), and hide or shrink the content with `.parent[data-name-hidden] .name`. A custom step can be any `{ apply, revert }` pair. Keep a label that must trigger the measurement on one line with `white-space: nowrap`, because wrapped text is not detected as overflow. Keep every label in the DOM, keep the accessible name on an explicit `aria-label`, and mark decorative icons `aria-hidden`. JSDOM computes no layout, so mock `scrollWidth`/`clientWidth` in tests and verify the real thresholds in a browser.
- To change a child component's styling at a breakpoint without :global(), wrap it in a display: contents element and set the child's documented CSS custom property (such as --action-control-height) on the wrapper. Custom properties inherit through display: contents, so the wrapper adds no layout box.

### Component architecture

- Measured dimensions such as `clientHeight` ignore CSS transforms. When a sticky element is translated, derive any published offset variable from the measured size minus the transform state instead of re-measuring.
- A layout-scoped Svelte context can expose a page-owned snippet to the header without global state. Clear the registered snippet by identity on teardown so an older page cannot remove newer header content, and provide for standalone page tests.
- A shared component that renders either a <button> or an <a> should take one props interface with handlers typed on HTMLElement. A union of button and anchor props leaves inline handlers such as onkeydown={(event) => ...} without a contextual type at call sites, which svelte-check reports as implicit `any`.

### Accessibility and interaction

- `Card` already provides a named content region. Avoid giving an enclosing section the same accessible name, which creates duplicate nested landmarks and makes single-region queries ambiguous.
- When tabs cannot be selected, expose and visibly distinguish their unavailable state for both validation failures and temporary navigation locks; restore availability when the lock clears.
- Before relying on shared disabled-control styles or theme colors, verify that the rendered control carries the required class and that the CSS variables are defined in both themes.
- When color distinguishes interface states, use clearly distinguishable theme colors, verify them in both themes, and retain a visible text label so the distinction does not rely on color alone.
- Text inside a tab contributes to its accessible name even when visually clipped and referenced with `aria-describedby`; use an explicit `aria-label` when the tab's name must remain stable and expose supplemental status through its description.

### Component tests

- When reserving button space for alternate labels, retain icons and styled label markup in measurement copies; replacing the whole button text discards icon width.
- Svelte dimension bindings use a shared ResizeObserver. In JSDOM layout tests, provide a minimal observer fixture and mock the measured dimension; exercise resize notifications and verify the element is unobserved on teardown.
- When testing layout CSS with stylesheet-source assertions, also assert that the rendered owning element carries the class targeted by the selector; otherwise an unused rule can pass the test.
- Make CSS-source assertions tolerant of whitespace and line wrapping so Prettier formatting does not break otherwise valid tests.
- `Card` renders its children inside a `card-body` region, so card content is not a sibling of the card heading. Tests should resolve the owning card via `closest('.card')` instead of `parentElement`; a structural change to a shared component can break the same `parentElement` assumption across many test files, so grep for the pattern and fix all occurrences together.

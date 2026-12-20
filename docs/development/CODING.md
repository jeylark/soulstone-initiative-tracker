# Coding conventions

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
  [shared UI lessons](../../src/lib/components/AGENTS.md#layout-and-styling).
  Keep breakpoints for layout changes that do not depend on content size.
- Every production module except index/barrel files and every UI component
  needs a colocated test for its owned behavior. Type-only modules can use
  compile-time assertions. Integration tests supplement, not replace, these
  tests.
- Each production TypeScript module under `src/` has one default export,
  excluding `index.ts` barrels, spec/test files, declaration files, test setup,
  and SvelteKit entry modules. Its filename matches the exported item, in
  kebab case; ESLint enforces both rules.
- Use ALL_UPPER_CASE with underscores between words for Markdown filenames,
  kebab-case for JavaScript and TypeScript filenames, and PascalCase for Svelte
  components. Keep standard
  suffixes like `.spec`, `.config`, `.server`, and `.fixture` lowercase.
  SvelteKit entry filenames starting with `+` are exempt. ESLint checks code
  filenames; `npm run lint` checks Markdown filenames.
- Clarify behavior and add or update focused tests before changing app code.
  Implement changes incrementally and comment only to explain non-obvious
  intent.

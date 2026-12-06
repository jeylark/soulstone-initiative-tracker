# Task: <Name>

## Requirement

Describe the externally observable behavior or implementation boundary.

## Ownership

- Canonical decisions: `PROJECT_DECISIONS.md`
- Owning module: `<path>`
- Related route or component: `<path>`

## Expected behavior

- <Concrete behavior>
- <Failure behavior>
- <Accessibility or mobile behavior, if applicable>

## Test-first validation

- Add or update `<colocated-spec>` before app code.
- Verify focused behavior with:

```sh
npm run test:unit -- --run <path-to-spec>
```

## Implementation boundaries

- Keep changes in the owning module and immediate integration points.
- Do not add dependencies unless a clear existing gap requires one.
- Do not change unrelated models or route structure.

## Completion checks

- Focused tests pass.
- Changed TypeScript/Svelte files pass ESLint.
- Every changed file is formatted.
- Public API documentation remains accurate.
- README or project decisions are updated when the implementation changes a
  documented contract.

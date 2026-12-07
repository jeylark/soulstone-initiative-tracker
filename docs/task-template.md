# Task: <Name>

## Requirement

Describe the externally observable behavior or implementation boundary.

## Ownership

- Canonical decisions: `PROJECT_DECISIONS.md`
- Owning module: `<path>`
- Related route, component, or API: `<path>`

## Implementation anchor

- Production: `<path-to-owner>`
- Colocated test: `<path-to-spec>`
- Immediate integration point, if applicable: `<path>`

## Expected behavior

- <Concrete behavior>
- <Failure behavior>
- <Accessibility or mobile behavior, if applicable>

## Test-first validation

- Add or update `<colocated-spec>` before app code.
- Verify focused behavior with:

```sh
npx vitest run <path-to-spec>
```

## Implementation boundaries

- Keep changes in the owning module and immediate integration points.
- Do not add dependencies unless a clear existing gap requires one.
- Do not change unrelated models or route structure.

## Commit scope

Follow [Commits](development.md#commits). List each intended commit slice and
title here, such as failing tests, implementation, documentation, and `TODO.md`
state updates, so each sub-task is committed separately where feasible.

## Completion checks

- Update the matching `TODO.md` item to in progress before implementation,
  blocked with a reason if work stops, and completed when verification finishes.
- Focused tests pass.
- Changed TypeScript/Svelte files pass ESLint.
- Every changed file is formatted.
- Public API documentation remains accurate.
- README or project decisions are updated when the implementation changes a
  documented contract.

## Change summary

When implementation finishes, report:

- **Behavior changed:** the externally visible behavior or implementation boundary.
- **Files changed:** the production, test, and documentation paths affected.
- **Validation:** the focused tests, lint checks, and format checks run.
- **Decisions:** any `PROJECT_DECISIONS.md` or architecture updates, or explicit
  confirmation that none were required.
- **Residual risk:** known gaps, browser checks not run, or follow-up work.

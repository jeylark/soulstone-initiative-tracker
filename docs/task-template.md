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
- Run `git check-ignore -v <new-paths>` for every new file path. If `.gitignore`
  ignores a path, fix the ignore rule in the first commit instead of forcing the
  file in.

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
title here, such as failing tests, implementation, and documentation, so each
sub-task is committed separately where feasible. Do not list separate commits
for `TODO.md` state changes: the first commit marks the item in progress, and
the last commit deletes this manifest and removes the item. A task that
investigates first and may end without a code change, such as a finding that
does not reproduce, says so here: that outcome ends in a single docs commit
that deletes the manifest and removes the item, with the runs and the
conclusion in the change summary.

## Completion checks

- Mark the matching `TODO.md` item in progress in the task's first commit,
  and blocked with a reason if work stops. When verification finishes, delete
  this manifest and remove the `TODO.md` item in the task's last commit.
- Focused tests pass.
- Changed TypeScript/Svelte files pass ESLint.
- Every changed file is formatted.
- Public API documentation remains accurate.
- Browser checks the task requires have been run before completion, with
  measured results recorded (see
  [Testing conventions](development.md#testing-conventions)). Remove this item
  when the task changes no layout, sizing, or viewport behavior.
- README or project decisions are updated when the implementation changes a
  documented contract.

## Change summary

When implementation finishes, report:

- **Behavior changed:** the externally visible behavior or implementation boundary.
- **Files changed:** the production, test, and documentation paths affected.
- **Validation:** the focused tests, lint checks, and format checks run.
- **Decisions:** any `PROJECT_DECISIONS.md` or architecture updates, or explicit
  confirmation that none were required.
- **Residual risk:** known gaps, browsers, devices, or conditions outside the task's
  scope that were not checked, or follow-up work. Required browser checks are
  not residual risk.

## Retrospective

After the final commit, follow the
[implementation retrospective skill](../.agents/skills/implementation-retrospective/SKILL.md)
and report its findings after the change summary. Make no changes based on the
findings until the user decides.

# Development

## Setup

Install dependencies and start the Vite development server:

```sh
npm install
npm run dev
```

Use Node.js 26 and the repository package lock. Keep new dependencies out unless
they provide clear value that cannot be obtained with existing tools.

## Repository workflow

Use a task-specific Git branch. Never merge into or push to `main`. Before editing,
check the worktree for unrelated changes and preserve them.

Clarify expected behavior and add or update a focused test before changing app
code. For a public API, verify that its documentation still describes its
parameters, return type, generics, and public fields.

## Focused validation

The repository instructions prefer narrow checks while iterating:

```sh
npm run test:focused -- <path-to-spec>
npm run lint:focused -- <changed-paths>
npm run format:focused -- <changed-paths>
```

Use the package scripts instead of calling one-off tool syntax. `lint:check` and
`format:check` are CI-oriented complete scans; routine agent work should use the
focused variants above.

Do not use app-wide `npm run check`, `npm run lint`, or `npm test` for routine
local iteration unless a broad validation is specifically needed. CI owns the
complete gate.

## Testing conventions

- Place a test beside each production module or UI component.
- Test exported behavior and the module's ownership boundary.
- Keep integration tests as supplements rather than replacements for colocated
  unit/component tests.
- Query current semantic roles and names in UI tests.
- Mock SvelteKit navigation state when tests assert route state.
- Use browser verification for layout geometry and viewport behavior that JSDOM
  cannot prove.

## Documentation

Update `PROJECT_DECISIONS.md` when implementation changes an app or architecture
decision. Add only reusable defect patterns to repository guidance. Run
Prettier on every changed file before a commit.

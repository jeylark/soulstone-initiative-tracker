# Focused validation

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
[naming review skill](../../.agents/skills/naming-review/SKILL.md) judges that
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

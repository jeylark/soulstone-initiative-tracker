# Focused validation

The repository instructions prefer narrow checks while iterating:

```sh
npx vitest run <path-to-spec>
npx eslint <changed-paths>
npx prettier --write <changed-paths>
```

Focused test commands can bound large diagnostics while preserving the complete
combined output in a uniquely named temporary log. The commands print the log
path and report when console output is truncated:

```sh
npm run test:summary -- <path-to-spec>
npm run test:node:summary -- <path-to-spec>
npm run test:e2e:summary -- --project=<name> e2e/<spec>
```

The Vitest command uses the `agent` reporter and no color. Console output of up
to 12,000 characters is unchanged; larger output is limited to 14,000
characters of selected lines plus truncation notices, with long lines shortened.
Failure headings and summaries are prioritized, but an exceptionally large
number of failures may cause some to be omitted. Consult the full log for
omitted details. Use `npx vitest run <path-to-spec>`,
`node --test <path-to-spec>`, or
`npm run test:e2e -- --project=<name> e2e/<spec>` for unabridged output. CI and
full-suite commands remain unchanged.

The focused Playwright command uses a unique temporary artifact directory, so
concurrent runs do not delete each other's artifacts. It reports that directory
on failure and respects an explicit `--output`. It never starts the app server.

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
ESLint, or the focused Node/Vitest runners only against relevant changed files
and existing colocated `.spec.mjs`, `.spec.ts`, or `.spec.js` tests. Test output
uses the same bounded logs described above. The helper excludes generated
directories and does not run app-wide Svelte or Vitest checks.

Record the current commit at the start of a task. To check names in all files
changed for that task, run `npm run names:inventory -- --diff <task-start-commit>`
or pass the task's changed paths explicitly. Do not include unrelated earlier
work on a long-lived branch. Stage or commit moves first so Git can detect them.
If the inventory reports omitted names, increase `--max-names` to include them.
For an explicitly requested area review, pass the area path instead. The script
lists each declared name with its context and reference counts and never fails
or edits files. The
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

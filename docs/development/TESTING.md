# Testing conventions

- Place a test beside each production module or UI component.
- Test exported behavior and the module's ownership boundary.
- Tests verify observable behavior and public contracts, not implementation classes, wrapper structure, or incidental markup.
- UI tests verify accessible roles and names, user-visible content, and DOM order instead of implementation-only classes or structure.
- Keep integration tests as supplements rather than replacements for colocated
  unit/component tests.
- Query current semantic roles and names in UI tests.
- Mock SvelteKit navigation state when tests assert route state.
- Use browser verification for layout geometry and viewport behavior that JSDOM
  cannot prove. The repository-neutral
  [browser feature testing skill](../../.agents/skills/browser-feature-testing/SKILL.md)
  describes the desktop and mobile procedure and ships a plain Node script, so
  it works without any particular agent tool. Use it when a change affects
  layout, sizing, focus, theming, or viewport behavior, and do not replace its
  passes with ad-hoc measurement scripts.
- For setup-page browser checks, seed a challenge and use
  `/challenges/{challengeId}`. The setup page is rendered at that challenge URL,
  not `/challenges/{challengeId}/setup`.
- Before any agent-run browser validation in an implementation session,
  including Playwright, the browser-check script, or browser interaction tools,
  ask the user whether they want to perform the checks themselves. If they do,
  do not run browser automation; provide the test steps and wait for their
  results before completing the task. If they do not answer, pause the
  browser-testing stage and do not automate.
  This gate applies to local session testing, not CI.
- The Playwright E2E suite lives in `e2e/` and is configured in
  `playwright.config.ts`. `npm run test:e2e` runs it against an already running
  instance at `BASE_URL` (default `http://localhost:5173`) and never starts a
  server. Install the browsers once with `npx playwright install`, and select one
  project with `-- --project=<name>`. The projects are `mobile-chromium` (Pixel
  7), `mobile-webkit` (iPhone 14), `mobile-firefox` (a phone profile), and
  `desktop-chromium`. The `e2e` matrix of the Container workflow runs one job per
  project against the shared container image. The browser feature testing skill
  uses the same `@playwright/test` package, and `e2e/populate-challenge.mjs` holds
  the seed that both share. The scenarios each use their own challenge, session,
  and browser contexts: `challenge-workflow.spec.ts` (Setup, Roll, Run, a
  reload, and keyboard focus after workflow actions), `live-session.spec.ts` (a DM and a viewer through a turn and the end of
  the session), `viewer-code-errors.spec.ts` (malformed, blank, and unknown
  codes), `viewer-phone.spec.ts` (the viewer flow at 360 px width), and
  `setup-layout.spec.ts` (Setup overflow, nested scrolling, and title/action overlap
  at widths from 320 to 1280 px). The shared
  DM steps are in `e2e/live-session-support.ts`.
- Run a required browser check before marking the task complete. A task
  requires one when its manifest lists it under completion checks, or when it
  changes layout, sizing, or viewport behavior. CSS-source assertions and
  reasoning about CSS do not replace it. When the user prefers to test
  themselves, provide the required steps and wait for their results; the check
  remains unfinished until then. Otherwise, record the widths and measured
  values and commit only after the result matches the expected behavior.
  Required browser checks are never residual risk. If a check cannot run, for
  example because no browser can be installed, stop and ask the user how to
  proceed. Residual risk may list only browsers, devices, and conditions
  outside the task's scope.
- CI runs the complete E2E suite on every project, and a full local run takes a
  long time. Do not run the full suite, meaning `npm run test:e2e` without a
  spec filter or across all projects, without confirming with the user first.
  If the user does not want to test themselves, run only focused browser checks
  for the components or workflows the change affects, for example one spec with
  `npm run test:e2e -- --project=<name> e2e/<spec>` or the browser feature
  testing skill on the changed pages. This avoids duplicating CI. It does not
  replace a check that a manifest requires or that a layout, sizing, or viewport
  change needs.
- Do not start a dev server, preview server, or any other long-running process
  on your own, including through a skill's `--start` option. Ask the user
  first. Check whether the app already answers on the expected port (usually
  `http://localhost:5173`) and reuse it, because the user often has one
  running. If you start a process with permission, stop only the process you
  started, and never stop one you did not start. If every request then fails
  with HTTP 500 and `ENOENT` or `EACCES` for `/app/logs`, start it with
  `SOULSTONE_SERVER_CONFIG=data/config/server.json`, which logs to `data/logs`
  (see [Operations](../OPERATIONS.md#configuration)).
- When moving tests outside a test runner's configured include paths, update discovery and run the moved test paths explicitly to confirm they are collected.

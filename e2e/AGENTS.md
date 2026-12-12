# End-to-End Suite

Specs here run against an already running instance; follow [Testing conventions](../docs/development.md#testing-conventions) and do not start a server without asking.

## Lessons

### Running

- Iterate on one project with `npm run test:e2e -- --project=desktop-chromium e2e/<spec>`. Before running all four projects or the full suite, confirm with the user, because it takes a long time; CI runs the full matrix. `mobile-firefox` and `mobile-webkit` are the slowest, and a wrong selector costs a full matrix run.
- Before running a project for the first time, check that its browser is installed. A missing executable fails every test in that project at launch with `browserType.launch: Executable doesn't exist`; run `npx playwright install`, or ask the user to, before the run.

### Server-rendered forms

- Wait for hydration before submitting a server-rendered form. A submit before the client code loads is a native GET that reloads the page with the field values in the query string, so the app's validation never runs. After `page.goto`, call `page.waitForLoadState('networkidle')`, as `submitViewerCode` in `live-session-support.ts` does.

# Architecture

## Ownership

- `src/routes/` owns SvelteKit URLs and page composition.
- `src/lib/data/` owns challenge-library models, validation, format migrations,
  and browser persistence.
- `src/lib/challenge/` owns challenge files, faction colors, and initiative logic.
- `src/lib/uuid/` owns UUID creation and parsing.
- `src/lib/components/` owns reusable UI components and component utilities,
  grouped by responsibility: `buttons/`, `cards/`, `forms/`, `layout/`,
  `overflow/`, and `turn-order/`. `overflow/` holds `shrinkOnOverflow`, the
  action that makes a parent's content smaller step by step while it overflows
  (see [Coding conventions](DEVELOPMENT.md#coding-conventions)). `forms/` keeps
  `FormGroup`, `InputLabel`, and the shared stylesheet, and its `inputs/`
  subfolder holds the six input controls.
  `ValidationMessage` stays at the top level because buttons and
  form inputs both use it. Import shared components through `#lib/components`.
- `src/lib/server/` owns server-only configuration, diagnostics, live sessions,
  and server state.
- `src/routes/api/` owns HTTP endpoints.
- `eslint/` owns repository-specific ESLint rules.

Keep production modules beside the tests that cover their behavior. A route
integration test may supplement, but does not replace, an owner module test.

## Challenge flow

The challenge domain has four main areas:

1. `src/lib/data/challenge-library/` defines models, validation, and format migrations.
2. `src/lib/data/storage/` sanitizes and persists the browser's IndexedDB challenge library.
3. `src/lib/challenge/files/` reads and writes versioned JSON challenge data.
4. `src/lib/challenge/initiative/` calculates turns and initiative state.

Route code should compose these areas and keep URL state, user feedback, and
workflow navigation in the route or owning panel. Pure challenge behavior belongs
in `src/lib/challenge/` instead of route components.

## Server flow

Server modules provide configuration, diagnostics, live-session state, and
viewer projections. Route endpoints translate HTTP requests into calls at these
boundaries. Session state is intentionally in memory and must not be persisted
in the challenge library.

## Dependency boundaries

| Importing area        | May depend on                                          | Must not depend on                                           |
| --------------------- | ------------------------------------------------------ | ------------------------------------------------------------ |
| `src/routes/`         | Challenge domain, shared components, route-local state | Server-only modules outside API routes or `hooks.server.ts`  |
| `src/lib/challenge/`  | Challenge-domain modules and data                      | Routes, shared UI components, server-only modules            |
| `src/lib/data/`       | Challenge-domain modules and shared utilities          | Routes, shared UI components, server-only modules            |
| `src/lib/components/` | Challenge domain types or pure helpers where needed    | Routes, server-only modules                                  |
| `src/lib/server/`     | Server configuration and server state                  | Routes, shared UI components, browser-only challenge storage |
| `src/routes/api/`     | Server modules and challenge domain boundaries         | Shared UI component internals                                |

A valid route import is `src/routes/challenges/[challengeId]/+page.svelte` using
`src/lib/challenge/` for challenge behavior. An invalid browser import is a page
or shared component importing `#lib/server` or another
`src/lib/server/` module.

Repository ESLint enforces selected ownership boundaries through
[`eslint/project-boundaries.js`](../eslint/project-boundaries.js). Test files,
API routes, and `hooks.server.ts` are explicit exceptions where their server or
integration role requires imports outside browser ownership. Direct server
imports of browser storage are prohibited by the rule. Remaining ownership
boundaries, including server access to browser-only storage through `#lib/data`,
are reviewed through code ownership and colocated tests.

## Public entry points

Use package and library indexes for stable imports when available. Avoid
introducing barrels only to hide an otherwise unclear ownership boundary.

## Behavior test anchors

Use these colocated production/spec pairs to orient focused work:

| Area                             | Production anchor                                                         | Test anchor                                                                |
| -------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Challenge models and validation  | `src/lib/data/challenge-library/validation/validate-challenge-library.ts` | `src/lib/data/challenge-library/validation/validation.spec.ts`             |
| Turn ordering                    | `src/lib/challenge/initiative/turn-order/turn-order.ts`                   | `src/lib/challenge/initiative/turn-order/turn-order.spec.ts`               |
| Challenge JSON and library files | `src/lib/challenge/files/challenge-files/prepare-challenge-import.ts`     | `src/lib/challenge/files/challenge-files/prepare-challenge-import.spec.ts` |
| Shared UI components             | `src/lib/components/cards/Card.svelte`                                    | `src/lib/components/cards/card.spec.ts`                                    |
| Live sessions                    | `src/lib/server/live-sessions.ts`                                         | `src/lib/server/live-sessions.spec.ts`                                     |
| Challenge route composition      | `src/routes/challenges/[challengeId]/+page.svelte`                        | `src/routes/challenges/[challengeId]/+page.spec.ts`                        |
| Session API                      | `src/routes/api/sessions/[sessionId]/+server.ts`                          | `src/routes/api/sessions/[sessionId]/+server.spec.ts`                      |

Integration specs may supplement these anchors, but the owning module or
component remains the primary test location.

## Validation

Unit and component tests use Vitest and JSDOM. Route endpoint tests stay beside
`+server.ts`. Browser smoke coverage should supplement JSDOM for real layout,
keyboard, navigation, and SSE behavior.

The Playwright E2E suite in `e2e/` drives a running instance through four browser
projects. It uses only public routes and the UI, imports no app code, and runs in
CI against the shared container image.

Release tooling lives outside the app. `release/build-bundle.mjs` assembles the
release bundle with its colocated spec, `release/check-version.mjs` checks the
version inputs, `deploy.sh` installs a bundle on the host, and
`.github/workflows/release.yml` runs them. None of it imports app code.

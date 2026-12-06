# Architecture

## Ownership

- `src/routes/` owns SvelteKit URLs and page composition.
- `src/lib/challenge/` owns challenge models, validation, files, initiative logic,
  and browser persistence.
- `src/lib/components/` owns reusable UI components and component utilities.
- `src/lib/server/` owns server-only configuration, diagnostics, live sessions,
  and server state.
- `src/routes/api/` owns HTTP endpoints.
- `eslint/` owns repository-specific ESLint rules.

Keep production modules beside the tests that cover their behavior. A route
integration test may supplement, but does not replace, an owner module test.

## Challenge flow

The challenge domain has four main areas:

1. `core/` defines models, IDs, sanitization, and validation.
2. `files/` reads and writes versioned JSON challenge data.
3. `initiative/` calculates turns and initiative state.
4. `storage/` owns the browser's IndexedDB challenge library.

Route code should compose these areas and keep URL state, user feedback, and
workflow navigation in the route or owning panel. Pure challenge behavior belongs
in `src/lib/challenge/` instead of route components.

## Server flow

Server modules provide configuration, diagnostics, live-session state, and
viewer projections. Route endpoints translate HTTP requests into calls at these
boundaries. Session state is intentionally in memory and must not be persisted
in the challenge library.

## Public entry points

Use package and library indexes for stable imports when available. Avoid
introducing barrels only to hide an otherwise unclear ownership boundary.

## Validation

Unit and component tests use Vitest and JSDOM. Route endpoint tests stay beside
`+server.ts`. Browser smoke coverage should supplement JSDOM for real layout,
keyboard, navigation, and SSE behavior.

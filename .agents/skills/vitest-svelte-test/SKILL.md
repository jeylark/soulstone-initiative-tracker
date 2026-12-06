---
name: vitest-svelte-test
description: 'Create or repair colocated Vitest and Testing Library Svelte tests. Use for components, Svelte modules, routes, server endpoints, and stale or implementation-detail selectors.'
---

# Vitest Svelte Test

Use this skill to build owner-level tests for a production module or component.

## Procedure

1. Place the spec beside the owned production file.
2. Query current accessible roles and names or explicitly justified rendered classes.
3. Test exported behavior and ownership boundaries, not incidental markup.
4. Mock SvelteKit navigation state when route state is asserted.
5. Await async persistence and navigation transitions before asserting destination state.
6. Exercise success, invalid input, unavailable state, and failure behavior.
7. Keep integration specs supplemental to the colocated owner spec.
8. Run the narrowest spec path first.

## Validation

- `npx vitest run <colocated-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Do not accept stale selectors that pass vacuously without checking visible UI behavior.

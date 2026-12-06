---
name: svelte-route-workflow
description: 'Implement SvelteKit route workflows and URL state. Use for challenge/view routes, Setup Roll Run tabs, navigation guards, route-owned state, and route integration tests.'
---

# Svelte Route Workflow

## Procedure

1. Read route ownership and the applicable scoped `AGENTS.md`.
2. Trace page state, save handlers, URL state, and shared-header snippets.
3. Add route integration coverage with the visible destination and current URL.
4. Mock `$app/state.page.url` and navigation consistently in tests.
5. Preserve disabled tabs and navigation locks instead of hiding controls.
6. Remove unknown unavailable query values and preserve unrelated parameters.
7. Verify async save success/failure before navigation state changes.

## Validation

- `npx vitest run <route-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Mock navigation so URL assertions observe the same state as the rendered route.

---
name: browser-ui-workflow
description: 'Implement and verify Svelte UI workflows with semantic controls, stable interactions, accessible feedback, and async state. Use for Setup, Roll, Run, dialogs, tabs, and navigation.'
---

# Browser UI Workflow

Use this skill when a change spans Svelte components or route workflows.

## Procedure

1. Read UI and accessibility lessons in `docs/implementation-lessons.md`.
2. Identify the owner component, route, state handler, and colocated spec.
3. Clarify the interaction, unavailable state, success state, and failure state.
4. Add or update semantic role/name assertions before implementation.
5. Preserve control layout while async operations and alternate labels change.
6. Associate validation feedback with the control and expose transient results accessibly.
7. Restore coherent focus after navigation or async actions.
8. Verify JSDOM behavior, then use a browser for geometry or keyboard interactions JSDOM cannot prove.

## Validation

- `npx vitest run <colocated-component-or-route-spec>`
- `npm run lint:changed -- <changed-path>`
- `npm run format:changed -- <changed-path>`

Follow the current semantic DOM instead of stale CSS or implementation-detail selectors.

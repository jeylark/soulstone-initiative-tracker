# Repository Scripts

Scripts here back the package scripts and task contracts; keep each script's spec beside it.

## Lessons

### Contract checks and helpers

- When a contract check validates only a template, existing instances drift from it unnoticed. Validate the instances too, and run the new check first to list the real gaps before migrating them.
- When an agent helper derives colocated specs for `*.svelte.ts` or `*.svelte.js` modules, strip the `.svelte.ts` or `.svelte.js` suffix before checking `<base>.spec.ts` or `<base>.spec.js`; do not require a `*.svelte.spec.*` filename.

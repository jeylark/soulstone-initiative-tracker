# Source Code

Guidance shared by everything under `src/`; narrower `AGENTS.md` files add local rules.

## Lessons

### Svelte and linting

- In Svelte templates, a // eslint-disable-next-line comment among tag attributes did not suppress a svelte/no-navigation-without-resolve report on a later attribute. Wrap the element in <!-- eslint-disable rule --> and <!-- eslint-enable rule --> comments instead.
- Apply required boolean prefixes to option-object properties as well as local variables. In tests, inspect external option keys such as SvelteKit's `replace` through a typed record and bracket access to satisfy naming rules without suppressions.

### Tests

- Tests verify observable behavior and public contracts, not implementation classes, wrapper structure, or incidental markup.
- For UI tests, prefer accessible roles and names, user-visible content, and DOM order; do not assert implementation-only classes or structure.
- Name unused `it.each` description parameters `description`, not `_name`; the naming-convention lint rule rejects leading underscores.
- Testing Library's `DEBUG_PRINT_LIMIT` limits individual DOM dumps, not complete role listings or timeout errors. Test the actual Vitest failure output when changing diagnostic formatting; async queries can wrap an earlier error again.

### Editing

- In Svelte files with repeated component markup, anchor patches on a unique nearby handler or condition; a repeated tag such as `ButtonGroup` can match an earlier block in the script.
- After running Prettier on a large existing test file, inspect the diff for unrelated legacy reflows and avoid broadening the change.

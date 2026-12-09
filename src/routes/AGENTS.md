# Routes

Follow the [route ownership guidance](../../docs/architecture.md#ownership). Keep this file limited to guidance shared by route descendants; page-specific and API-specific guidance belongs in the corresponding child scope.

## Lessons

### Navigation

- When resolving navigation URLs with arbitrary query strings, use SvelteKit's base-relative pathname form; route-ID resolution can interpret query characters as route syntax.

# Repository ESLint Rules

Before changing repository-specific rules, read the lessons below. Prefer
enforcing a recurring lesson with a rule and a focused spec over prose, and
remove the prose lesson once the rule exists.

## Lessons

### Type-aware linting

- When type-aware ESLint reports that a source file is missing from the project service after dependency installation, run `npx svelte-kit sync` to generate SvelteKit's project metadata before changing parser configuration.

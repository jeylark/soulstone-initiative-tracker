---
name: eslint-rule-maintainer
description: 'Create or repair repository-local ESLint rules and rule tests. Use for readonly parameters, project boundaries, cross-component styles, and parser/type-aware behavior.'
---

# ESLint Rule Maintainer

## Procedure

1. Audit canonical guidance, `eslint.config.js`, existing rules, and neighboring rule specs.
2. Identify the AST/type service behavior and the exact boundary being enforced.
3. Add a focused failing rule spec before implementation.
4. Preserve project-specific conventions and exceptions.
5. Run `npx svelte-kit sync` only if type-aware parsing reports missing project metadata.
6. Register the rule in `eslint.config.js` and format changed files.

## Validation

- `npx vitest run eslint/<rule>.spec.js`
- `npx eslint <changed-source-and-spec-paths>`
- `npm run check:contracts` for workflow/rule contract changes

Do not weaken another rule to accommodate a local implementation.

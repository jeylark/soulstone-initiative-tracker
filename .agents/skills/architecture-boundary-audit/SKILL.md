---
name: architecture-boundary-audit
description: 'Audit or repair repository ownership boundaries. Use for challenge domain, routes, components, server modules, APIs, tests, barrels, and local ESLint boundary rules.'
---

# Architecture Boundary Audit

Use this skill before moving behavior across ownership areas or changing dependency boundaries.

## Procedure

1. Read `docs/architecture.md` and relevant scoped `AGENTS.md` files.
2. Map the importing and imported areas.
3. Keep pure challenge behavior in `src/lib/challenge/`.
4. Keep route composition in `src/routes/` and HTTP adaptation in `src/routes/api/`.
5. Keep shared UI independent of routes and server-only modules.
6. Keep server-only state out of browser and challenge modules.
7. Audit barrels and test exceptions for legitimate integration imports.
8. Update local ESLint rules and focused rule specs when a boundary contract changes.

## Validation

- `npx eslint <changed-paths>`
- `npx vitest run eslint/<rule>.spec.js`
- `npm run check:contracts`

Never solve a boundary violation only by weakening the local boundary rule.

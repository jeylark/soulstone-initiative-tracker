# Repository ESLint Rules

For type-aware custom rules, consult the relevant [Tooling and Workflow Lessons](../docs/implementation-lessons.md#tooling-and-workflow-lessons).

- Use `ESLintUtils.getParserServices` from `@typescript-eslint/utils`; `@typescript-eslint/type-utils` does not export `getParserServices`.
- When matching generic conditional type aliases, resolve the symbol from the type reference and follow re-export aliases. Do not rely on `getTypeFromTypeNode().aliasSymbol` for instantiated conditional types.

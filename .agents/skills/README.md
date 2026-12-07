# Project Agent Skills

This directory contains repository-specific agent skills. VS Code discovers skills through direct folders:
`.agents/skills/<skill-name>/SKILL.md`. Domain folders are not used as discovery roots.

Each skill links to canonical repository guidance rather than replacing it. The authoritative sources remain
`AGENTS.md`, `PROJECT_DECISIONS.md`, `docs/architecture.md`, `docs/development.md`,
`docs/implementation-lessons.md`, `docs/operations.md`, `docs/release.md`, and `docs/tasks/README.md`.

## 1. Implementation and Test Quality

1. [Task Implementer](./task-implementer/SKILL.md) - Discover TODO scope, implement a test-first slice, update task state, and run focused validation.
2. [Challenge Domain Change](./challenge-domain-change/SKILL.md) - Modify models, validation, initiative logic, turn ordering, ties, hooks, and run state safely.
3. [Browser UI Workflow](./browser-ui-workflow/SKILL.md) - Implement and verify Svelte/SvelteKit workflows with accessible, stable controls.
4. [Accessibility Audit](./accessibility-audit/SKILL.md) - Verify WCAG 2.2 AA keyboard, screen-reader, focus, naming, contrast, and disabled states.
5. [Vitest Svelte Test](./vitest-svelte-test/SKILL.md) - Add or update colocated Vitest and Testing Library specs.
6. [Browser Smoke Verification](./browser-smoke-verification/SKILL.md) - Verify geometry, keyboard behavior, navigation, resize, and SSE in a real browser.
7. [Browser Feature Testing](./browser-feature-testing/SKILL.md) - Test features in a real browser on desktop and mobile, including soft keyboard, URL bar, bottom overlays, safe areas, focus, and color schemes.
8. [Challenge Import Export Recovery](./challenge-import-export-recovery/SKILL.md) - Safely process versioned JSON, gzip, merge, restore, partial import, and unreadable records.
9. [Live Session SSE](./live-session-sse/SKILL.md) - Change session credentials, limits, expiry, reconnect behavior, and Server-Sent Events.
10. [Persistence IndexedDB](./persistence-indexeddb/SKILL.md) - Change challenge-library storage, atomic writes, recovery, IDs, and browser drafts.
11. [Architecture Boundary Audit](./architecture-boundary-audit/SKILL.md) - Detect ownership violations across domain, routes, components, server, APIs, and tests.

## 2. Workflow and Tooling

12. [Svelte Route Workflow](./svelte-route-workflow/SKILL.md) - Compose challenge and viewer routes, tabs, URL state, navigation guards, and route tests.
13. [Validation Badge State](./validation-badge-state/SKILL.md) - Keep complete validation issue sets separate from filtered inline and badge presentations.
14. [Layout CSS Verification](./layout-css-verification/SKILL.md) - Change shared CSS, grids, cards, sticky regions, scroll regions, and responsive geometry safely.
15. [Data Migration](./data-migration/SKILL.md) - Add supported challenge-format migrations without silent coercion or unsupported-version guessing.
16. [Release Docker Smoke](./release-docker-smoke/SKILL.md) - Build and smoke-test Docker/Compose releases, mounts, startup, routes, and rollback.
17. [Hosting Operations Diagnostics](./hosting-operations-diagnostics/SKILL.md) - Diagnose containers, permissions, reverse proxies, SSE, health, logs, and configuration.
18. [Logging Security Audit](./logging-security-audit/SKILL.md) - Audit structured logs for redaction, context, stack traces, and prohibited challenge or credential data.
19. [ESLint Rule Maintainer](./eslint-rule-maintainer/SKILL.md) - Add and test repository-local ESLint rules and project-boundary checks.
20. [Focused Task Validation](./focused-task-validation/SKILL.md) - Select and run changed-file formatting, lint, test, and contract validation only.
21. [Task Contract Maintainer](./task-contract-maintainer/SKILL.md) - Maintain task manifests, TODO links, canonical templates, and workflow contract validation.

## 3. Security, Session, and Documentation Support

22. [Security Review](./security-review/SKILL.md) - Review authorization, bearer credentials, imports, configuration, logs, and browser/server trust boundaries.
23. [Project Documentation Sync](./project-doc-sync/SKILL.md) - Keep decisions, architecture, lessons, README, TODO, and task manifests consistent.
24. [Release Version Consistency](./release-version-consistency/SKILL.md) - Reconcile package, Docker, Compose, source, and release versions.
25. [Focused Session Failure Tests](./focused-session-failure-tests/SKILL.md) - Test session limits, authorization, expiry, SSE failures, persistence failures, and imports.
26. [Cross Device Live Session Test](./cross-device-live-session-test/SKILL.md) - Exercise DM/viewer flows across browser contexts and reconnect scenarios.
27. [Visual Regression](./visual-regression/SKILL.md) - Capture and compare Setup, Roll, Run, import dialogs, tabs, and mobile states.
28. [Model Fuzz Validation](./model-fuzz-validation/SKILL.md) - Stress-test turn ordering, factions, hooks, ties, IDs, sibling indices, and invalid drafts.
29. [Fixture Migration Generator](./fixture-migration-generator/SKILL.md) - Generate versioned readable, unreadable, partial, unsupported, and migrated fixtures.
30. [Performance Benchmarks](./performance-benchmarks/SKILL.md) - Measure large turn lists, storage operations, layout updates, and SSE fanout only when warranted.
31. [Changelog Release Note](./changelog-release-note/SKILL.md) - Produce tool-neutral behavior, file, validation, decision, and residual-risk summaries.

## 4. Specialized Domain Workflows

32. [Faction Color Contrast](./faction-color-contrast/SKILL.md) - Audit light/dark faction surface contrast and CIELAB palette separation.
33. [Initiative Roller Animation](./initiative-roller-animation/SKILL.md) - Add roll animation without destabilizing card widths, rerolls, or narrow layouts.
34. [QR Code Join](./qr-code-join/SKILL.md) - Implement direct QR session links, code normalization, lookup states, and mobile rendering.
35. [Button Group Layout](./button-group-layout/SKILL.md) - Stabilize button groups across alternate labels, icons, wrapping, resize, and font loading.
36. [App Shell Layout](./app-shell-layout/SKILL.md) - Maintain the root header, theme control, route-owned snippets, and mobile header behavior.
37. [Challenge Copy ID Remapper](./challenge-copy-id-remapper/SKILL.md) - Remap IDs and setup references for challenge and import copies.
38. [NPC Name Identifier](./npc-name-identifier/SKILL.md) - Preserve and validate NPC identifiers, uniqueness, defaults, recovery, and turn labels.
39. [Spawn Editing Workflow](./spawn-editing-workflow/SKILL.md) - Manage Spawn editing state, locked entities, collected results, relocking, and round transitions.
40. [Theme Preference](./theme-preference/SKILL.md) - Maintain localStorage theme behavior and SSR hydration without mixing theme into challenge data.
41. [Design Skill Review](./design-skill-review/SKILL.md) - Review UI density, control patterns, card usage, accessibility, and existing design conventions.

## Existing Skill

- [Create Task](./create-task/SKILL.md) - Create a repository task from the canonical TODO, manifest, decision, architecture, and development sources.

## Usage

Create or change one skill with its own implementation step and commit. Reference canonical repository guidance, keep procedures
self-contained, and prefer one-level `references/` or `scripts/` assets only when they remove real ambiguity or repeated work.

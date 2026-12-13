# Project Agent Skills

This directory contains repository-specific agent skills. VS Code discovers skills through direct folders:
`.agents/skills/<skill-name>/SKILL.md`. Domain folders are not used as discovery roots.

A skill links to canonical repository guidance where it exists and may carry its own procedure where it does not.
It must not contradict the authoritative sources: `AGENTS.md`, `PROJECT_DECISIONS.md`, `docs/architecture.md`,
`docs/development.md`, `docs/operations.md`, `docs/release.md`, and `docs/tasks/README.md`.

## Skills

- [Task Implementer](./task-implementer/SKILL.md) - Implement repository tasks test-first using TODO items and task manifests.
- [Create Task](./create-task/SKILL.md) - Create a repository task from its canonical template and backlog.
- [Implementation Retrospective](./implementation-retrospective/SKILL.md) - Review a finished implementation session for costly steps, rework, and repeatable work.
- [Create Pull Request](./create-pull-request/SKILL.md) - Prepare or open a GitHub pull request for a completed change.
- [Browser Feature Testing](./browser-feature-testing/SKILL.md) - Test features in a real browser on desktop and mobile, including soft keyboard, URL bar, bottom overlays, safe areas, focus, and color schemes.
- [Browser Smoke Verification](./browser-smoke-verification/SKILL.md) - Verify responsive layout, keyboard navigation, URL state, and SSE streams in a real browser.
- [Naming Review](./naming-review/SKILL.md) - Review whether names in changed code or an existing path still fit their context, using a name inventory script. Reports only.
- [Release Version Consistency](./release-version-consistency/SKILL.md) - Reconcile package, Docker, Compose, source, and release versions.

## Usage

Create or change one skill with its own implementation step and commit. Reference canonical repository guidance, keep procedures
self-contained, and prefer one-level `references/` or `scripts/` assets only when they remove real ambiguity or repeated work.

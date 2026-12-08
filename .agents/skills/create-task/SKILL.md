---
name: create-task
description: Create a new repository task from its canonical template and backlog.
---

# Create a repository task

Follow the [task discovery contract](../../../docs/tasks/README.md), use the
[canonical task template](../../../docs/task-template.md), and apply the focused
workflow in [Development](../../../docs/development.md). These Markdown sources
remain authoritative for task scope, status, and validation.

## Lessons

- Task manifests may name a new prop in a way that violates the local naming rules (for example icon?: boolean instead of hasIcon). Run ESLint on the first test draft, before the red-test commit, so the rename lands once and the manifest and tests agree.

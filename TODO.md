# Project TODOs

This backlog tracks product work from `PROJECT_DECISIONS.md`. The domain layer
already contains challenge models and validation, IndexedDB persistence,
challenge file processing, and turn-order generation; the remaining work is to
connect and complete the user-facing and server workflows around those
foundations.

Tool-neutral implementation boundaries for open items are indexed in
[docs/tasks/README.md](docs/tasks/README.md). Use
[docs/task-template.md](docs/task-template.md) for new task manifests.

## Task states

Keep task state in this file:

- `- [ ]` means open.
- `- [ ] **In progress:**` means work has started.
- `- [ ] **Blocked: <reason>:**` means work is paused by an identified blocker.
- `- [x]` means complete. Move completed items to `Completed` and keep the task
  manifest linked unless repository policy later requires archiving it.

Update the matching item when work starts, when it becomes blocked, and when it
finishes. If work is paused by a blocker, add the reason now rather than waiting
for a later session. Do not leave an item marked in progress after the task is
complete or blocked.

## Open

### 2. Initiative and encounter play

#### Rolling

- [2.16: Add an animated "rolling" effect for initiative rolls](docs/tasks/2.16-animated-initiative-rolls.md).

### 3. Challenge library and file workflows

- [4.11: Add QR-code joining to the read-only view](docs/tasks/4.11-qr-code-joining.md).

### 5. Hosting and operations

- [5.6: Verify container permissions and production behavior for the mounted config directory](docs/tasks/5.6-config-directory-permissions.md).
- [5.7: Verify container permissions and production behavior for the mounted log directory](docs/tasks/5.7-log-directory-permissions.md).

### 6. Quality and release readiness

- [6.5: Add focused tests alongside each workflow](docs/tasks/6.5-focused-session-failure-tests.md), including session limits, authorization, inactivity expiry, SSE updates, and persistence or import failure cases.
- [6.1: Complete accessibility checks for challenge setup and DM workflows](docs/tasks/6.1-challenge-workflow-accessibility.md), including keyboard, screen-reader, visible-focus, and WCAG 2.2 AA checks.
- [6.2: Complete accessibility checks for import/export and viewer workflows](docs/tasks/6.2-import-export-viewer-accessibility.md), including keyboard, screen-reader, visible-focus, and WCAG 2.2 AA checks.
- [6.3: Verify mobile layouts and efficient use of larger screens for challenge setup](docs/tasks/6.3-challenge-setup-mobile-layout.md).

## Completed

- No completed tasks recorded yet.

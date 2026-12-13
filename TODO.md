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

When a task finishes, delete its item here and its manifest in `docs/tasks/`
instead of marking it complete. Do not use `- [x]` or a `Completed` section;
git history records finished work.

Update the matching item when work starts and when it becomes blocked. If work is
paused by a blocker, add the reason now rather than waiting for a later session.
Do not leave an item marked in progress after the task is finished or blocked.

## Open

### 2. Initiative and encounter play

#### Rolling

- [ ] [2.16: Add an animated "rolling" effect for initiative rolls](docs/tasks/2.16-animated-initiative-rolls.md)

### 4. Live sessions and read-only view

- [ ] [4.11: Add QR-code joining to the read-only view](docs/tasks/4.11-qr-code-joining.md)

### 5. Visual design

These tasks are independent of each other and can be done in any order.

- [ ] [5.1: Add an accessible faction palette, migrate existing data, and bump the app to 0.2.0](docs/tasks/5.1-faction-palette-migration.md)
- [ ] [5.2: Give the app distinct light and dark themes that follow the system setting](docs/tasks/5.2-light-dark-themes.md)
- [ ] [5.3: Self-host the Young Serif and Atkinson Hyperlegible Next fonts](docs/tasks/5.3-typography.md)
- [ ] [5.4: Show the logo on the landing page, the app name in the header, and a readable footer](docs/tasks/5.4-logo-header-landing.md)
- [ ] [5.5: Derive nested card backgrounds from their depth and remove the card variants](docs/tasks/5.5-card-depth-backgrounds.md)
- [ ] [5.6: Use collapsible sections instead of cards for page sections](docs/tasks/5.6-collapsible-sections.md)
- [ ] [5.7: Animate the turn order when it advances](docs/tasks/5.7-turn-order-motion.md)
- [ ] [5.8: Size buttons and checkboxes for touch screens](docs/tasks/5.8-touch-targets.md)
- [ ] [5.9: Fix Next turn to the bottom edge on phones and enlarge the read-only view](docs/tasks/5.9-run-screen-layout.md)

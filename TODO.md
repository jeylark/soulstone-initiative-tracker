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

### 5. Hosting and operations

- [ ] [5.6: Verify container permissions and production behavior for the mounted config directory](docs/tasks/5.6-config-directory-permissions.md)
- [ ] [5.7: Verify container permissions and production behavior for the mounted log directory](docs/tasks/5.7-log-directory-permissions.md)

### 6. Quality and release readiness

- [ ] [6.1: Complete accessibility checks for challenge setup and DM workflows](docs/tasks/6.1-challenge-workflow-accessibility.md), including keyboard, screen-reader, visible-focus, and WCAG 2.2 AA checks.
- [ ] [6.2: Complete accessibility checks for import/export and viewer workflows](docs/tasks/6.2-import-export-viewer-accessibility.md), including keyboard, screen-reader, visible-focus, and WCAG 2.2 AA checks.
- [ ] [6.3: Verify mobile layouts and efficient use of larger screens for challenge setup](docs/tasks/6.3-challenge-setup-mobile-layout.md)
- [ ] [6.5: Add focused tests alongside each workflow](docs/tasks/6.5-focused-session-failure-tests.md), including session limits, authorization, inactivity expiry, SSE updates, and persistence or import failure cases.
- [ ] [6.6: Verify focus handling of scrollable card bodies on mobile](docs/tasks/6.6-card-body-focus-visibility.md); an unconfirmed finding, so reproduce and measure before changing code.

### 7. Mobile and desktop density improvements

- [x] [7.4: Reduce turn order card and list sizing universally](docs/tasks/7.4-turn-order-card-density.md); implement after 7.6, which defines the `--mobile-card-padding` token.
- [ ] [7.7: Reduce entity list and form group row gaps in Setup on mobile](docs/tasks/7.7-setup-entity-list-formgroup-gaps-mobile.md)
- [ ] [7.8: Reduce form control and button min-height on mobile](docs/tasks/7.8-form-control-button-height-mobile.md)
- [ ] [7.9: Reduce Setup card header font sizes on mobile](docs/tasks/7.9-setup-card-header-font-size-mobile.md)
- [ ] [7.10: Show icon-only add buttons in Setup on mobile](docs/tasks/7.10-setup-add-buttons-icon-mobile.md)
- [ ] [7.11: Reduce saved challenge roster density on mobile](docs/tasks/7.11-mobile-challenge-roster-density.md)
- [ ] [7.12: Audit Run and landing first-screen density on mobile](docs/tasks/7.12-audit-mobile-first-screen-density.md)
- [ ] [7.13: Remove top spacing between the header and ViewPage content](docs/tasks/7.13-view-top-spacing-removal.md)
- [ ] [7.14: Use a 16px font size for text-entry controls on mobile](docs/tasks/7.14-mobile-input-font-size-ios-zoom.md); implement after 7.8, which changes the same mobile block of `form-controls.css`.
- [ ] [7.15: Use stable viewport units for landing page and body sizing](docs/tasks/7.15-stable-viewport-units-landing-body.md); coordinate edits to `+page.svelte` with 7.12.

## Completed

- [x] [7.5: Reduce Roll view initiative card width and gaps on mobile](docs/tasks/7.5-roll-initiative-card-mobile-density.md)
- [x] [7.6: Introduce mobile card padding token and reduce Setup section gaps on mobile](docs/tasks/7.6-mobile-card-padding-token-setup-section-gaps.md)
- [x] [7.3: Reduce ViewPage h1 size universally](docs/tasks/7.3-viewpage-heading-resize.md)
- [x] [7.2: Scroll-hide the sticky header on mobile](docs/tasks/7.2-scroll-hide-header-mobile.md)
- [x] [7.1: Shrink sticky header on mobile and collapse inactive tab labels](docs/tasks/7.1-mobile-header-height-tab-abbreviation.md)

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

### 1. Card presentation

- [ ] [1.1: Challenge list and turn order card presentation](docs/tasks/1.1-challenge-and-turn-order-card-presentation.md)

### 2. Initiative and encounter play

#### Rolling

- [ ] [2.16: Roll initiative cards: stable readable size and animated rolls](docs/tasks/2.16-roll-card-sizing-and-animation.md)

#### Setup

- [ ] [2.18: Allow adding NPCs after clearing an NPC identifier](docs/tasks/2.18-add-npc-after-blank-identifier.md)
- [ ] [2.20: Rename "Start hidden" to "Is hidden" for a running challenge and sync it with the turn order list](docs/tasks/2.20-running-challenge-is-hidden-sync.md)

### 3. Run view

- [ ] [3.1: Run controls: automatic turn order regeneration and Previous turn](docs/tasks/3.1-run-controls-regeneration-and-previous-turn.md)

### 4. Live sessions and read-only view

- [ ] [4.11: Add QR-code joining to the read-only view](docs/tasks/4.11-qr-code-joining.md)

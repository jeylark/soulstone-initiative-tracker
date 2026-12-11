# Handoff: move collapsing from EntityListItem into Card

Branch: `feat/7.1-collapsible-entity-list-item` (stay on it; the user declined a rename).
Delete this file in the final commit of the work.

## Goal

The branch made every `EntityListItem` collapsible. The user needs specific cards
to be collapsible instead. Collapsing moves into `Card` as an opt-in. No existing
card opts in yet, so `EntityListItem` no longer collapses.

## Decisions from the user

1. No card opts in yet. Implement the capability only.
2. `Card` owns an action group in its top corner. `EntityListItem` passes its
   remove button into that group through a snippet. The collapse toggle sits
   directly left of the caller's button.
3. The collapsed state survives a reload. The user also wrote "no persisting in
   storage". I read that as "not in the challenge library, exports, or a
   session" and kept `sessionStorage` (key `soulstone-collapsed-cards`). Confirm
   this with the user. Without any storage, surviving a reload is not possible.
4. `isCollapsible` and `isScrollable` stay independent props. `EntityListItem`
   and the three Setup section cards keep `isScrollable={false}`.
5. Stay on the current branch.

## Implemented (uncommitted until the WIP commit that carries this file)

- `src/lib/components/Card.svelte`
  - New props: `isCollapsible`, `persistenceKey`, `actions` (Snippet, one small button).
  - Removed props: `isBodyCollapsed`. `hasOverlayAction` stays, and is also implied by `isCollapsible` or `actions`.
  - Renders `.card-actions` (absolute, top-end corner, flex, 4px gap) holding the toggle and then the `actions` snippet.
  - The body gets `id` (`${titleId}-body`), `hidden` while collapsed (content stays mounted), and `tabindex` only when scrollable.
  - Classes: `card--collapsed` (min-block-size 26px, header margin-block-end 0), `card--actions-double` (header max-width `100% - 72px`; single button is 48px).
  - Session storage helpers live in the module script.
- `src/lib/components/EntityListItem.svelte`: no collapse code. The remove button is a `removeAction` snippet passed as `actions`. It is disabled when `isRemoveDisabled` or the fieldset `disabled` is set, because the button is no longer inside the fieldset.
- `src/lib/components/EntityList.svelte`: no longer passes `persistenceKey`.
- Specs updated: `Card.spec.ts` (new `collapsing` block), `EntityListItem.spec.ts` (collapsing block removed, remove button now in `.card-actions`), `NpcTypeEditor.spec.ts`, `SetupPanel.spec.ts`, `CreatureEditor.integration.spec.ts`, `FactionEditor.integration.spec.ts`. The route specs scoped remove-button lookups with `within(fieldset)`. They now use `within(fieldset.closest('.card'))`, because the button moved out of the fieldset.

## Verified so far

- `npx vitest run src/lib/components/Card.spec.ts src/lib/components/EntityListItem.spec.ts src/lib/components/EntityList.spec.ts`: 84 tests pass.
- `npx vitest run src/routes/challenges` before the last edits: 3 failures, all faction-remove lookups. I then changed those lookups to `within(...closest('.card'))`. The re-run was interrupted, so that fix is unverified.

## Remaining work

1. Run `npx prettier --write` and `npx eslint` on every changed file (the last Prettier/ESLint run on `SetupPanel.spec.ts` and `FactionEditor.integration.spec.ts` was interrupted).
2. Run `npx vitest run src/lib/components src/routes/challenges`. Run it with output filtered by `Select-String`, because unfiltered runs have hung the tool. Fix any remaining failures. Faction cards may use a different structure than creature cards.
3. Run `npx svelte-check --tsconfig ./tsconfig.json` only if the user agrees to a broad check, or check changed files through `get_diagnostics`.
4. Update `PROJECT_DECISIONS.md` (line starting "Every EntityListItem card is collapsible"). New text: `Card` is collapsible on opt-in through `isCollapsible` (toggle in the card's action group, `aria-expanded`/`aria-controls`, body hidden but mounted, starts expanded, `persistenceKey` keeps state in `sessionStorage` key `soulstone-collapsed-cards`, not saved in the challenge library, exports, or sessions). No card opts in yet. Keep the `isScrollable={false}` sentence, and say it is independent of collapsing.
5. Browser checks (required by AGENTS.md for layout changes). Ask the user before starting a dev server, or reuse one already running. The remove button moved from the fieldset into `.card-actions`, so measure on `/challenges/[id]` Setup at `mobile`, `mobile-small`, and `desktop`, in both themes:
   - the remove button sits at the same distance from the card border as on `main`;
   - the title never overlaps the button;
   - the scrollable body starts below the button (`EntityListItem` passes `scrollbarInsetTop` 28; `main` used 24; decide which is right);
   - keyboard focus order and visible focus work.
   Also test a collapsible `Card` with a temporary opt-in, then remove it. Use the browser feature testing skill.
6. Commit in separate tool calls, one `git commit` per call (stage in an earlier call). Suggested slices: `refactor: move collapsing from EntityListItem into Card` (code and specs), `docs: record collapsible cards`, then removal of this file.
7. After the final commit, follow `.agents/skills/implementation-retrospective/SKILL.md` and report its findings.

## Notes and open points

- The existing `ButtonGroup` component was not used. It is an equal-width grid with an 8px gap that snapshots its buttons once on mount, so it does not fit conditional or relabelled buttons. `Card` uses a plain flex container with a 4px gap, the same spacing as before. Tell the user.
- `UiButton`'s `isOverlayAction` prop is now unused by the app. It is still tested in `UiButton.spec.ts`. Ask before removing it.
- Only one `$props.id()` is allowed per component, so the body id is derived from the title id.
- Background `npx vitest` runs with redirected output did not produce files in this environment. Run foreground commands with filtered output.

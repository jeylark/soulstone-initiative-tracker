# Handoff: collapse button labels only on overflow

Branch: `fix/collapse-labels-on-overflow` (branched from `main`). Delete this file when the work is finished.

## Goal

Buttons and button groups used to drop their text label below 760px (a media query). They must instead collapse to icon-only only when the group, with all labels shown, is wider than its parent or would wrap.

## Done (committed, unit tests green)

- New `src/lib/components/label-collapse.ts` with the `collapseLabels` Svelte action and `COLLAPSED_LABELS_ATTRIBUTE`, plus `label-collapse.spec.ts`. Exported from `src/lib/components/index.ts`.
  - Each measurement removes `data-labels-collapsed`, then sets it again if the group is clipped (`scrollWidth > clientWidth`), a `.ui-button` descendant is clipped, or a direct child starts below the first child's bottom (wrapped).
  - Runs on mount, then on resize of the group or its parent (`ResizeObserver`), on content changes (`MutationObserver`), and after `document.fonts.ready`. Observer-driven measures are deferred one `requestAnimationFrame` to avoid ResizeObserver loop errors.
- Three consumers switched from media queries to `use:collapseLabels` plus `.group[data-labels-collapsed] .label { display: none; }`:
  - `EntityList.svelte`: `.entity-list-actions`, label `.entity-list-add-label`.
  - `src/routes/+layout.svelte`: `.header-content`, label `.header-label` (home link and theme toggle).
  - `src/routes/challenges/[challengeId]/+page.svelte`: `.workflow-tabs`, label `.tab-label--collapsible` (inactive tabs only).
- Each consumer declares `data-labels-collapsed={undefined}` in its template. Without it Svelte reports `css_unused_selector` and drops the rule. Verified with the Svelte compiler: no warnings.
- Docs updated: `PROJECT_DECISIONS.md` (tabs, add buttons, header, new action) and the matching lesson in `src/lib/components/AGENTS.md`.
- Specs updated: `EntityList.spec.ts`, `layout.spec.ts`, `[challengeId]/+page.spec.ts`.
- Checked: focused vitest (23 files, 293 tests), ESLint on changed files, Prettier, `npm run check:contracts`.

## Not done

1. **Required browser verification.** Not started. The repo rules require it for layout and viewport changes (`docs/development.md#testing-conventions`, `.agents/skills/browser-feature-testing/SKILL.md`). A dev server already answered on `http://localhost:5173` when last checked; reuse it and do not start or stop one without asking. Measure and record widths for:
   - Setup add buttons (Add Faction, Player, NPC, NPC Type, Turn) at about 360, 480, 760 and 1200px: labels stay visible while the buttons fit on one row, collapse together once they would wrap, and return when widened.
   - Header at about 320 to 400px on a challenge page: home and theme labels collapse before the tab labels. Check that tab labels return once the header labels have collapsed and the tabs fit.
   - Workflow tabs: the active tab keeps its label. Check both themes and a validation badge on a tab.
   - No oscillation (collapse and expand flicker) while dragging the viewport width, and no `ResizeObserver loop` errors in the console.
   - The `Load` and `Copy` buttons in `ButtonGroup` were never icon-only, so they need no change.
2. Open design choice to confirm with the user: priority is header labels first, then tab labels. It falls out of the independent measurements, not from explicit ordering code. Change it if the user wants tabs to keep labels longer.
3. Possible follow-up: `e2e/` tests that assert the labels at 360px (`viewer-phone.spec.ts` style). Check whether any existing E2E assumes labels are hidden below 760px (`git grep -n "Add Faction\|Dark mode" e2e`).
4. After the final commit of the finished work, run the implementation retrospective skill (`.agents/skills/implementation-retrospective/SKILL.md`) and report its findings. Do not act on them until the user decides.

## Resume

```sh
git switch fix/collapse-labels-on-overflow
npx vitest run src/lib/components/label-collapse.spec.ts src/lib/components/EntityList.spec.ts src/routes/layout.spec.ts challengeId
npx eslint src/lib/components src/routes/+layout.svelte
```

Then run the browser checks above and open a pull request following `docs/pull-request-workflow.md`.

# Challenge Pages

Follow the [challenge flow](../../../docs/architecture.md#challenge-flow) and the lessons below. Layout, accessibility, and CSS-test lessons for shared UI are in the [shared components guidance](../../lib/components/AGENTS.md#lessons).

- Before moving route-specific content into shared UI, trace the page's state, validation, save handlers, and teardown so their lifecycle is preserved.
- Do not import route-local stylesheets from setup or challenge components; keep component-private rules in their owning Svelte component.
- For tests of URL-persisted route state, mock `goto` so it updates `page.url`; assert the resulting URL and navigation options across successive state changes.

## Lessons

### Validation feedback

- Keep validation reported by a transient panel in its persistent parent when another tab must display it; reconcile reported IDs with current data and deduplicate overlapping issues by entity.
- When a failed workflow action retains validation IDs, pass stable entity IDs to the relevant controls and re-check current entity state before rendering feedback so corrected values clear stale errors.

### Shell commands

- PowerShell treats the brackets in `[challengeId]` as a wildcard, so `cd`, `Get-ChildItem`, and `Get-Content` with a plain path fail or match nothing. Pass these paths with `-LiteralPath`; quoted paths work as is for `npx vitest`, `npx eslint`, `npx prettier`, and `git`.

### Route tests

- Challenge-layout integration mocks must provide the `$app/state.page.url` API and update it through mocked `$app/navigation.goto`; otherwise the challenge page can load into an error state and valid-header tab interactions never render.
- When tab selection awaits persistence, wait for the destination panel or selected state before asserting that the previous panel's local state was cleared; `fireEvent.click` alone does not await the full async transition.
- Navigation should update the visible destination promptly after prerequisites such as persistence succeed, without waiting indefinitely for URL navigation to settle. Test pending or rejected `goto()` calls to ensure the new state remains visible, focused controls keep keyboard context, and navigation failure restores the previous state.

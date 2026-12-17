---
name: browser-feature-testing
description: 'Test a web feature in a real browser on desktop and mobile. Use for viewport and touch behavior, soft keyboard, collapsing URL bar, bottom overlays and safe areas, focus and keyboard flows, color schemes, and evidence that JSDOM cannot prove.'
---

# Browser Feature Testing

Use this skill to prove how a feature behaves in a real browser at desktop and mobile sizes, including
the viewport changes that happen on phones: the soft keyboard, the collapsing URL bar, system bars and
toolbars fixed to the bottom, and safe-area insets. It works for any web app. The caller supplies the
URL, the paths, the feature steps, and the theme mechanism. Unit and component tests stay the owner of
logic. Follow [Development](../../../docs/development.md) for repository workflow.

## Procedure

1. Write the test plan from [the template](references/test-plan-template.md): feature, entry paths, user
   actions, and what must hold at each viewport and condition. Before any
   agent-run browser pass, ask the user whether they want to perform the checks
   themselves. If they do, do not run the browser-check script, Playwright, or
   browser interaction tools; share the plan and wait for their results. If
   they do not answer, pause the browser-testing stage. Continue with agent-run
   testing only if they do not want to test themselves.
2. Get the app running and note its base URL. In this repository, first check whether the app already
   answers and reuse it, and ask the user before starting any server (see
   [Development](../../../docs/development.md#testing-conventions)). Where starting is allowed, the script does this for you with `--start "<command>"`: it
   starts the app, waits until the base URL answers, and stops it afterwards. An app that already answers
   is reused and left running. With another browser tool, start the app yourself and stop it when done.
3. Choose the tool. Prefer a browser tool you already have (a browser MCP server, DevTools) and follow
   the passes below by hand. Without one, or to automate the generic checks, use
   [the script](#automated-checks). Use both when a feature flow needs scripted steps.
4. Desktop pass at 1280×800: layout, feature flow, keyboard navigation, visible focus.
5. Mobile pass with touch emulation at 390×844, 360×640, 768×1024, and landscape 844×390: no horizontal
   scrolling, targets of at least 24×24 CSS px (WCAG 2.2 SC 2.5.8), no hover-only controls, fields at
   16px or larger, and header, tabs, and button groups that wrap without clipping.
6. Mobile viewport dynamics pass, below.
7. Keyboard and focus pass: Tab through the page. Every stop needs a visible focus indicator and must not
   sit under a fixed or sticky bar (WCAG 2.2 SC 2.4.11).
8. Color scheme pass: repeat the key states in light and dark. Use the app's own mechanism for a manual
   toggle, such as `--local-storage key=value`, `--init-script`, or a click in a scenario script.
9. URL state: reload, go back and forward, and open the URL directly in a fresh context.
10. Record evidence and residual risk as the template describes.

## Mobile viewport dynamics

Real phones change the viewport while the page is open. Test each condition on the touch profiles.

| Condition            | What happens on a phone                                                                                 | Emulation                                                                                                                                                                                                                                                                                                             | Typical fix                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `keyboard-resize`    | Firefox and older Android Chrome shrink the layout viewport.                                            | Viewport height shrinks by 300px (200px landscape).                                                                                                                                                                                                                                                                   | Do not rely on `100vh` for the page height. Let the page scroll.                                                            |
| `keyboard-visual`    | iOS Safari and current Android Chrome keep the layout viewport and shrink only `window.visualViewport`. | Layout stays full, a keyboard bar covers the bottom, `visualViewport` is replaced by a fake that fires `resize` and `scroll`.                                                                                                                                                                                         | Keep fields scrollable into view, add `scroll-margin`, avoid `overflow: hidden` on the page, or listen to `visualViewport`. |
| `landscape-keyboard` | Rotation with the keyboard open leaves little room.                                                     | Portrait profile rotated, 200px keyboard.                                                                                                                                                                                                                                                                             | Same as above. Give dialogs `max-height` with `dvh` and scrolling.                                                          |
| `urlbar-toggle`      | The URL bar hides on scroll, so `vh` and the visible height differ and layout can move.                 | Viewport toggles between full height and 56px shorter. `svh` and `lvh` are pinned to the bar-shown and bar-hidden heights, as on phones; `vh` and `dvh` follow the resize. Scroll anchoring is turned off, because Safari has none. A move that only comes from the scroll resetting at the page end is not reported. | Use `svh` for minimum heights, `dvh` for fill, or avoid sizing by viewport height.                                          |
| `bottom-overlay`     | Android navigation bars and bottom browser toolbars cover the page bottom.                              | A fixed 48px bar that takes pointer events.                                                                                                                                                                                                                                                                           | Add bottom padding or `env(safe-area-inset-bottom)` after the last control.                                                 |

Safe areas (`--safe-area`) emulate a notch and home indicator through the Chromium protocol, so
`env(safe-area-inset-*)` returns real values. A page that sets `viewport-fit=cover` must use them.

Emulation reproduces the layout consequences. It does not reproduce a real keyboard, real browser chrome,
or iOS rendering. Say so in the evidence.

Without the script, approximate each condition in DevTools device mode: resize the height by the keyboard
size, resize between two heights for the URL bar, and add a bottom bar from the console:

```js
const bar = document.createElement('div');
bar.style.cssText =
	'position:fixed;left:0;right:0;bottom:0;height:48px;z-index:2147483647;background:rgba(0,0,0,.35)';
document.body.append(bar);
```

Then focus each field, scroll to the end of the page, and check that nothing needed is covered.

## Automated checks

The script drives Chromium through the project's `@playwright/test`, the same package the E2E suite
uses. Run `npm install` once, then `npx playwright install chromium` to download the browser. If
either fails, use another browser tool.

```sh
node .agents/skills/browser-feature-testing/scripts/browser-check.mjs \
  --start "npm run dev -- --port 5173" --base-url http://localhost:5173 \
  --path / --path /some/page \
  --viewports desktop,mobile --color-schemes light,dark --conditions all --safe-area
```

Options and defaults: `--help`. Each run writes screenshots and `report.json` to the output directory
(printed at the end), prints findings grouped by run, and exits 1 when a finding reaches `--fail-on`
(default `medium`). Exit code 2 means invalid arguments. Exit code 3 means nothing answers at `--base-url` (start the app and rerun, or pass `--start`) or the
app or browser could not be started. The script checks this before launching a browser, and the message
includes the end of the start command's output. The whole process tree of a
started app is stopped on success, on failure, and on Ctrl-C.

| Check                                                         | Severity          | Meaning                                                                                            |
| ------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------- |
| `horizontal-overflow`, `content-beyond-viewport`              | high, medium      | The page scrolls sideways or content is cut off at an edge.                                        |
| `small-target`                                                | medium            | Smaller than 24×24 px with no spacing exception. Native, unstyled controls can be false positives. |
| `small-input-font`                                            | medium            | Field text under 16px makes iOS zoom on focus.                                                     |
| `clipped-content`                                             | medium, low       | `overflow` hides text. Ellipsis alone is low.                                                      |
| `viewport-unit`                                               | medium, low       | `vh` with no `svh` or `dvh` counterpart. `min-height` and custom properties are low.               |
| `hover-only`                                                  | low               | Content appears on `:hover` with no focus rule. Confirm a touch path exists.                       |
| `viewport-meta`, `zoom-locked`, `safe-area`                   | high, medium, low | Missing viewport tag, blocked zoom, `viewport-fit` and `env()` mismatch.                           |
| `missing-focus-indicator`                                     | high              | Focus changes no visible style.                                                                    |
| `obscured-focus`                                              | high, medium      | A focused element is covered by the keyboard, an overlay, or a fixed or sticky bar.                |
| `unreachable-bottom`                                          | high, medium      | The last control stays under a bottom bar even at the end of the page.                             |
| `dialog-action-obscured`                                      | high, medium      | A dialog button is covered with the keyboard open.                                                 |
| `viewport-jump`                                               | medium            | Content moved on screen when the viewport height changed.                                          |
| `console-error`, `page-error`, `request-failed`, `http-error` | high, medium      | Errors the page reported while loading.                                                            |

A finding is evidence to examine, not a verdict. Confirm it in the browser before changing the app, and
fix the cause named in the table above.

## Pages that need data

When a page only shows its controls after data exists, pass `--setup-script <file>`. The file is an
ES module whose default export `async ({ page, baseUrl, route, profile, colorScheme, condition })`
prepares the data through the UI. Each run gets a fresh browser context, so the script runs before
every run and the app starts from the same state. The object it returns fills `{name}` tokens in
`--path`, for example `--path "/items/{id}"`. A token the script did not return fails the run.

This repository ships `scripts/setup-populated-challenge.mjs`. It creates a valid challenge through the UI.
For setup-page checks, use `/challenges/{challengeId}` after seeding; `/challenges/{challengeId}/setup`
is not the setup route in this application. The script creates:
it names the challenge, adds a faction, an NPC type, a player, and an NPC, and records every
initiative result on the Roll tab. The player has two manually rolled turns plus one turn of each
initiative kind that shows a number field: a static value, a fixed position from the top, and two turns
placed before the same target with indices 1 and 2. The manual turns get distinct values (10, then 9),
so no tie needs resolving, and the NPC rolls for itself. Setup passes validation, so the Roll and Run tabs open and Run can
generate a turn order. The seed ends on the Run tab with the order not yet generated, so a scenario can
test Run before and after generation. It returns `{ challengeId }`:

```sh
node .agents/skills/browser-feature-testing/scripts/browser-check.mjs \
  --base-url http://localhost:5173 \
  --setup-script .agents/skills/browser-feature-testing/scripts/setup-populated-challenge.mjs \
  --path "/challenges/{challengeId}" --path "/challenges/{challengeId}?tab=roll" \
  --viewports mobile --color-schemes light,dark
```

The steps live in `e2e/populate-challenge.mjs`, which the E2E suite shares. In your own scenario
script, import `populateChallenge(page, baseUrl)` from there instead of copying the steps. To seed other data, copy the file and change the steps. Keep the returned names
stable so existing `--path` values still work. Do not pass `--setup-script` with scenario scripts
that already prepare their own data.

## Scripting a feature flow

Generic checks cannot know what the feature should do. Script the flow with the same emulation:

```js
import {
	launchBrowser,
	openSession
} from './.agents/skills/browser-feature-testing/scripts/browser-check.mjs';
import {
	resolveConditions,
	resolveProfiles
} from './.agents/skills/browser-feature-testing/scripts/viewports.mjs';

const browser = await launchBrowser();
const [mobile] = resolveProfiles(['mobile']);
const [keyboard] = resolveConditions(['keyboard-visual'], mobile);
const session = await openSession({
	browser,
	profile: mobile,
	condition: keyboard,
	colorScheme: 'dark'
});
try {
	const { page } = session;
	await page.goto('http://localhost:5173/some/page');
	await page.waitForLoadState('networkidle'); // wait for hydration before acting
	await page.getByLabel('Name').fill('Example'); // prefer roles, labels, and text over CSS selectors
	await page.getByRole('button', { name: 'Save' }).click();
	await page.getByText('Saved').waitFor(); // assert the user-visible outcome
} finally {
	await session.close();
	await browser.close();
}
```

In the page, `window.__browserCheck` offers `showOverlay`, `setVisualViewportHeight`,
`scrollFocusedIntoView`, `measureFocusedField`, `collectPinned`, and `measureLastTarget`. The evaluators
`findObscuredFocus` and `findUnreachableBottom` in `scripts/mobile-conditions.mjs` judge the measurements.
When a page needs data before it is worth checking, such as one created through the UI, prepare it in the
script and then run the standard passes on it with `focusPass`, `keyboardPass`, `urlBarPass`, and
`overlayPass` from `scripts/browser-check.mjs`. `keyboardPass` also takes `isMeasured: true`, which
adds a `measurements` array to its result: per focused field, the rectangle after scrolling, the
visible area, the keyboard region, and the pinned bars. Use it to record numbers for clean runs.
Pair the passes with `auditMetrics` and `collectMetrics` from
`scripts/page-audit.mjs` for the layout checks.
To start the app from a scenario script, call `startServer({ command, baseUrl })` from
`scripts/dev-server.mjs` and `await server.stop()` in the `finally` block.
Scripts go in a temporary location, not the repository, unless the user asks for a kept test.
The exception is a keyboard or focus flow. When a task manifest requires one, or a fix changes where
focus goes, write the flow as assertions in a spec of the project's E2E suite (`e2e/` in this
repository) and run that spec on one project. A script that prints values for you to judge cannot fail
by itself, and unit tests that mock the router cannot see the framework's real focus handling.

## Measuring element positions

To answer "where is this control at this size, and how far must the user scroll to reach it?", use
`measureElements` and `formatMeasurementTable` from `scripts/measure-elements.mjs` in a scenario script.
Put the page in the state to measure, then pass labelled locators. Each row reports the position in
document coordinates, whether the element is `visible`, `partly` visible, `below` or `above` the
viewport, or `missing`, and the scroll in CSS pixels that reveals it. The result also has the viewport,
the scroll offset, the document height, and whether the page scrolls horizontally. The table pastes into
a task manifest or report.

For a size that is not a built-in profile, such as 320×568, spread a profile and override its size:

```js
const [mobile] = resolveProfiles(['mobile']);
const session = await openSession({
	browser,
	profile: { ...mobile, name: 'phone-320x568', width: 320, height: 568 },
	colorScheme: 'light'
});
// ...reach the state, then:
console.log(
	formatMeasurementTable(
		await measureElements(session.page, [
			{ label: 'Next turn', locator: session.page.getByRole('button', { name: 'Next turn' }) }
		])
	)
);
```

Measure after each state change, because the result describes the page at that moment. Take it at scroll
position 0 for a first-screen question.

## Sweeping the viewport width

To find where a layout changes state, such as where button labels collapse or a row wraps, resize one
page through a list of widths and read the state at each. Use one session and `page.setViewportSize`.
A new session per width repeats the setup and loses the state the previous step reached. Sweep down and
back up, because a state that depends on the previous width, or flickers, only shows in both directions.
Print one line per width, or only the widths where the state changes, so the thresholds are visible.

```js
const [mobile] = resolveProfiles(['mobile']);
const session = await openSession({
	browser,
	profile: { ...mobile, name: 'sweep', width: 1200, height: 800 },
	colorScheme: 'light'
});
const { page } = session;
const errors = [];
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
page.on('pageerror', (error) => errors.push(String(error)));
// ...reach the state to test, for example with populateChallenge(page, baseUrl)

const readState = () =>
	page.evaluate(() => ({
		// Read the attribute, class or computed style that shows the state under test.
		collapsed: [...document.querySelectorAll('[data-labels-hidden]')].length,
		overflowsX: document.documentElement.scrollWidth > document.documentElement.clientWidth
	}));

const down = Array.from({ length: 181 }, (_, index) => 1200 - index * 5); // 1200 to 300
const widths = [...down, ...down.toReversed()];
let previous = '';
for (const width of widths) {
	await page.setViewportSize({ width, height: 800 });
	await page.waitForTimeout(80); // observers and animation frames need a moment to settle
	const state = JSON.stringify(await readState());
	if (state !== previous) console.log(width, state);
	previous = state;
}
console.log('console errors', errors);
```

Judge the output as follows:

- A threshold that differs between the downward and the upward sweep means the layout depends on its
  history and can flicker. Investigate it.
- After the last width, wait 500ms and read the state again. A different result means the layout never
  settles.
- Take a closer look at every width that changes state: print the measurements behind the state
  (`scrollWidth`, `clientWidth`, element widths) before deciding it is wrong. A state that changes at an
  unexpected width is often the correct response to a narrower container, such as a grid column.
- Switch themes with the app's own toggle and repeat the sweep, as in [Lessons](#lessons).

## Lessons

- When a control's accessible name changes after an action, keep its locator valid across both states (for example, match `Collapse` or `Expand`), and assert the expected accessible name separately.
- Run a new automated audit against a real, multi-component page and triage its findings before reporting them. Synthetic fixtures missed screen-reader-only boxes, label-sized hit areas, and nested scroll areas, which produced hundreds of false findings, and a measurement artifact can look like a real high-severity defect until a short diagnostic prints the underlying numbers.
- In browser scenarios, wait for hydration (`networkidle`) before clicking interactive controls, or the click is lost and the state silently stays unchanged. Switch to dark mode with the app's own toggle (the `theme-dark` class on `<html>`), because the emulated `prefers-color-scheme` does not drive it. Confirm the state change before trusting measurements taken in it.
- Before reading colors for a contrast ratio, wait out the theme transition (`--transition-theme`, 160ms) after a theme toggle, or the text still has the previous theme's color. Chromium can return computed colors as `color(srgb r g b)` with channels from 0 to 1 instead of `rgb()` with 0 to 255. Convert both forms before computing luminance.

## Limits

- Chromium only. Firefox and WebKit behavior is not tested. Report engines you skipped.
- Emulated keyboard, URL bar, and system bars approximate real devices. Real-device checks are out of
  scope here and remain residual risk.
- Focus measurement briefly blurs and refocuses each element, which runs the app's focus handlers again.
- `--local-storage` values are set on every page load, so they override changes the app makes itself.
- Pinned-element detection ignores bars taller than half the viewport and the container of the focused
  element.
- The static `vh` scan reads same-origin stylesheets only.

## Validation

- Report each run: profile, condition, color scheme, result, and screenshot or DOM evidence.
- State which viewports, conditions, and engines were skipped and why.
- Keep browser evidence separate from unit and component test coverage.
- Do not commit screenshots or reports unless the user asks.

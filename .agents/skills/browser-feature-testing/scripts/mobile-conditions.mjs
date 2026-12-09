/**
 * Mobile viewport dynamics for browser feature testing: soft keyboards, collapsing URL bars,
 * bottom-fixed overlays, and fixed or sticky bars that can hide focused content.
 *
 * The pure functions work on rectangles in viewport coordinates and judge coverage. The
 * in-page `installProbe` defines `window.__browserCheck`, which measures and emulates. Nothing
 * here knows about a specific app.
 */

/**
 * @typedef {import('./page-audit.mjs').Finding} Finding
 * @typedef {import('./viewports.mjs').Condition} Condition
 */

/**
 * @typedef {object} Rect
 * @property {number} x Left edge in CSS pixels.
 * @property {number} y Top edge in CSS pixels.
 * @property {number} width Width in CSS pixels.
 * @property {number} height Height in CSS pixels.
 */

/**
 * @typedef {object} Region
 * @property {string} name What covers the area, for example `keyboard` or `pinned: header`.
 * @property {Rect} rect Covered area in viewport coordinates.
 */

/**
 * @typedef {object} AnchorState
 * @property {string} selector Selector path of the tracked element.
 * @property {number} scrollY Page scroll offset in CSS pixels.
 * @property {number} anchorTop Distance of the element from the top of the viewport.
 * @property {number} viewportHeight Layout viewport height in CSS pixels.
 * @property {number} [scrollHeight] Document scroll height in CSS pixels.
 */

/** Overlap below this share of an element is treated as rounding noise. */
const MIN_COVERED_RATIO = 0.05;
/** Overlap at or above this share counts as completely covered. */
const FULL_COVERED_RATIO = 0.999;
/** Largest on-screen shift, in CSS pixels, that does not count as a jump. */
const JUMP_TOLERANCE = 2;
/** Stand-in for infinity when building areas outside the visible viewport. */
const FAR = 1e6;

/**
 * @param {Condition} condition Condition from `resolveConditions`.
 * @returns {Region | null} The area the keyboard covers inside the layout viewport. Only the
 *   `visual` keyboard model covers layout space. In the `resize` model the layout viewport
 *   already excludes the keyboard, so there is nothing to cover.
 */
export function computeKeyboardRegion(condition) {
	if (condition.kind !== 'keyboard' || condition.model !== 'visual') return null;
	const { layoutViewport, sizePx } = condition;
	return {
		name: 'keyboard',
		rect: { x: 0, y: layoutViewport.height - sizePx, width: layoutViewport.width, height: sizePx }
	};
}

/**
 * @param {Rect} rect Element rectangle in viewport coordinates.
 * @param {readonly Region[]} regions Areas that cover content.
 * @param {{ width: number, height: number }} [visibleArea] Visible viewport. Anything of the
 *   element outside it counts as covered.
 * @returns {number} Share of the element's area that is covered, from 0 to 1. Overlapping
 *   regions count once, and merely touching an edge covers nothing.
 */
export function coveredRatio(rect, regions, visibleArea) {
	return measureCoverage(rect, regions, visibleArea).ratio;
}

/**
 * @param {Rect} rect Element rectangle.
 * @param {readonly Region[]} regions Areas that cover content.
 * @param {{ width: number, height: number }} [visibleArea] Visible viewport.
 * @returns {{ ratio: number, names: string[] }} Covered share and the names of every cover that
 *   overlaps the element at all.
 */
function measureCoverage(rect, regions, visibleArea) {
	const area = rect.width * rect.height;
	if (area <= 0) return { ratio: 0, names: [] };

	const covers = regions.map((region) => ({ name: region.name, rect: region.rect }));
	if (visibleArea) {
		const { width, height } = visibleArea;
		for (const outside of [
			{ x: -FAR, y: height, width: 2 * FAR, height: FAR },
			{ x: -FAR, y: -FAR, width: 2 * FAR, height: FAR },
			{ x: -FAR, y: -FAR, width: FAR, height: 2 * FAR },
			{ x: width, y: -FAR, width: FAR, height: 2 * FAR }
		]) {
			covers.push({ name: 'outside the visible viewport', rect: outside });
		}
		// An element larger than the viewport, such as a scrolling panel, is never fully inside
		// it. It only counts as outside when none of it is visible.
		const isLarger = rect.width > width || rect.height > height;
		if (isLarger && intersect(rect, { x: 0, y: 0, width, height })) covers.length = regions.length;
	}

	const overlaps = covers
		.map((cover) => ({ name: cover.name, overlap: intersect(rect, cover.rect) }))
		.filter((entry) => entry.overlap !== null);
	const names = [...new Set(overlaps.map((entry) => entry.name))];
	return { ratio: unionArea(overlaps.map((entry) => entry.overlap)) / area, names };
}

/**
 * @param {Rect} first First rectangle.
 * @param {Rect} second Second rectangle.
 * @returns {Rect | null} The shared area, or `null` when the rectangles only touch or are apart.
 */
function intersect(first, second) {
	const left = Math.max(first.x, second.x);
	const top = Math.max(first.y, second.y);
	const right = Math.min(first.x + first.width, second.x + second.width);
	const bottom = Math.min(first.y + first.height, second.y + second.height);
	return right > left && bottom > top
		? { x: left, y: top, width: right - left, height: bottom - top }
		: null;
}

/**
 * @param {readonly Rect[]} rects Rectangles that may overlap.
 * @returns {number} Area of their union.
 */
function unionArea(rects) {
	const edges = [...new Set(rects.flatMap((rect) => [rect.x, rect.x + rect.width]))].sort(
		(left, right) => left - right
	);
	let total = 0;
	for (let index = 0; index < edges.length - 1; index += 1) {
		const [left, right] = [edges[index], edges[index + 1]];
		const intervals = rects
			.filter((rect) => rect.x <= left && rect.x + rect.width >= right)
			.map((rect) => [rect.y, rect.y + rect.height])
			.sort((first, second) => first[0] - second[0]);
		let covered = 0;
		let end = -Infinity;
		for (const [start, stop] of intervals) {
			covered += Math.max(0, stop - Math.max(start, end));
			end = Math.max(end, stop);
		}
		total += covered * (right - left);
	}
	return total;
}

/**
 * @param {{ ratio: number, names: string[] }} coverage Measured coverage.
 * @returns {'high' | 'medium' | null} High when completely covered, medium when partly, and
 *   `null` when clear or only rounding noise.
 */
function severityOf({ ratio }) {
	if (ratio >= FULL_COVERED_RATIO) return 'high';
	return ratio > MIN_COVERED_RATIO ? 'medium' : null;
}

/**
 * @param {{ selector: string, rect: Rect }} field The focused element.
 * @param {readonly Region[]} regions Keyboard, overlays, and fixed or sticky bars.
 * @param {{ width: number, height: number }} [visibleArea] Visible viewport.
 * @returns {Finding[]} A finding when the focused element is covered (WCAG 2.2 SC 2.4.11).
 */
export function findObscuredFocus(field, regions, visibleArea) {
	const coverage = measureCoverage(field.rect, regions, visibleArea);
	const severity = severityOf(coverage);
	if (!severity) return [];

	const names = coverage.names.join(', ');
	return [
		{
			check: 'obscured-focus',
			severity,
			selector: field.selector,
			detail:
				severity === 'high'
					? `Focused element is completely covered by: ${names} (WCAG 2.2 SC 2.4.11 Focus Not Obscured).`
					: `${percent(coverage.ratio)}% of the focused element is covered by: ${names}.`
		}
	];
}

/**
 * @param {{ selector: string, rect: Rect } | null} lastTarget The lowest interactive element
 *   after scrolling to the end of the page, or `null` when there is none.
 * @param {readonly Region[]} regions Bottom overlays and bottom-pinned bars.
 * @param {{ width: number, height: number }} [visibleArea] Visible viewport.
 * @returns {Finding[]} A finding when content at the end of the page cannot be reached.
 */
export function findUnreachableBottom(lastTarget, regions, visibleArea) {
	if (!lastTarget) return [];
	const coverage = measureCoverage(lastTarget.rect, regions, visibleArea);
	const severity = severityOf(coverage);
	if (!severity) return [];

	const subject =
		severity === 'high'
			? 'The last interactive element is completely'
			: `${percent(coverage.ratio)}% of the last interactive element is`;
	return [
		{
			check: 'unreachable-bottom',
			severity,
			selector: lastTarget.selector,
			detail: `${subject} covered by: ${coverage.names.join(', ')}, even when scrolled to the end. Add bottom padding or safe-area spacing.`
		}
	];
}

/**
 * @param {readonly { selector: string, label: string, rect: Rect }[]} actions Buttons inside an
 *   open dialog.
 * @param {readonly Region[]} regions Keyboard, overlays, and fixed or sticky bars.
 * @param {{ width: number, height: number }} [visibleArea] Visible viewport.
 * @returns {Finding[]} One finding per dialog action that is covered.
 */
export function findObscuredDialogActions(actions, regions, visibleArea) {
	return actions.flatMap((action) => {
		const coverage = measureCoverage(action.rect, regions, visibleArea);
		const severity = severityOf(coverage);
		if (!severity) return [];

		const names = coverage.names.join(', ');
		return [
			{
				check: 'dialog-action-obscured',
				severity,
				selector: action.selector,
				detail:
					severity === 'high'
						? `Dialog action "${action.label}" is completely covered by: ${names}.`
						: `Dialog action "${action.label}" is ${percent(coverage.ratio)}% covered by: ${names}.`
			}
		];
	});
}

/**
 * @param {AnchorState} before Anchor measured before the viewport changed.
 * @param {AnchorState} after The same anchor measured afterwards.
 * @param {number} [tolerance] Largest shift in CSS pixels that still counts as stable.
 * @returns {boolean} Whether the element moved on screen by more than the tolerance.
 */
export function pageJumped(before, after, tolerance = JUMP_TOLERANCE) {
	return Math.abs(after.anchorTop - before.anchorTop) > tolerance;
}

/**
 * A taller viewport can leave less room to scroll, so the browser lowers the scroll offset to
 * the page end. On a phone the URL bar hides as part of the scroll, so that reset never happens.
 *
 * @param {AnchorState} before Anchor measured before the viewport changed.
 * @param {AnchorState} after The same anchor measured afterwards.
 * @param {number} [tolerance] Allowed difference in CSS pixels.
 * @returns {boolean} Whether the move comes only from the scroll offset resetting at the
 *   page end, while the element kept its position in the document.
 */
function scrollReset(before, after, tolerance = JUMP_TOLERANCE) {
	if (after.scrollHeight === undefined || after.scrollY >= before.scrollY - tolerance) return false;
	const isAtEnd = after.scrollY >= after.scrollHeight - after.viewportHeight - tolerance;
	const documentShift = after.anchorTop + after.scrollY - (before.anchorTop + before.scrollY);
	return isAtEnd && Math.abs(documentShift) <= tolerance;
}

/**
 * @param {AnchorState | null} before Anchor measured before the viewport height changed.
 * @param {AnchorState | null} after The same anchor measured afterwards.
 * @returns {Finding[]} A finding when content moved on screen as the viewport height changed,
 *   which happens when layout depends on a viewport unit or on the visible height.
 */
export function findViewportJump(before, after) {
	if (!before || !after || !pageJumped(before, after) || scrollReset(before, after)) return [];
	const distance = Math.round(Math.abs(after.anchorTop - before.anchorTop));
	return [
		{
			check: 'viewport-jump',
			severity: 'medium',
			selector: before.selector,
			detail: `Content moved ${distance}px on screen (top ${round(before.anchorTop)}px to ${round(after.anchorTop)}px, scroll ${round(before.scrollY)}px to ${round(after.scrollY)}px) when the viewport height changed from ${before.viewportHeight}px to ${after.viewportHeight}px.`
		}
	];
}

/**
 * @param {number} ratio Share from 0 to 1.
 * @returns {number} The share as a whole percent.
 */
function percent(ratio) {
	return Math.round(ratio * 100);
}

/**
 * @param {number} value Pixel value.
 * @returns {number} The value rounded to one decimal place.
 */
function round(value) {
	return Math.round(value * 10) / 10;
}

/**
 * Defines `window.__browserCheck` with the measuring and emulating helpers. Runs inside the
 * page, so it must stay free of references to anything outside its own body. Use it as an init
 * script (`addInitScript`) when `shouldFakeVisualViewport` is set, so the fake exists before the
 * app reads `window.visualViewport`. Otherwise a plain `evaluate` after load is enough.
 *
 * Helpers: `showOverlay(name, heightPx)`, `clearOverlay(name)`,
 * `setVisualViewportHeight(height, offsetTop)`, `scrollFocusedIntoView(visibleHeight)`,
 * `measureFocusedField()`, `collectPinned()`, `measureLastTarget()`,
 * `measureDialogActions()`, `captureAnchor()`, `measureAnchor()`, and
 * `pinStableViewportUnits({ small, large })`.
 *
 * @param {{ interactiveSelector: string, shouldFakeVisualViewport?: boolean }} options Selector
 *   for operable elements (usually `INTERACTIVE_SELECTOR`) and whether to replace
 *   `window.visualViewport` with a controllable fake.
 * @returns {void}
 */
export function installProbe(options) {
	const { interactiveSelector, shouldFakeVisualViewport } = options;
	const marker = 'data-browser-check';
	const margin = 8;
	let anchorElement = null;
	let fakeViewport = null;
	const viewportState = { height: null, offsetTop: 0 };

	const escapeIdent = (value) => value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
	const describe = (element) => {
		const parts = [];
		let current = element;
		while (
			current &&
			current !== document.body &&
			current !== document.documentElement &&
			parts.length < 3
		) {
			if (current.id) {
				parts.unshift(`#${escapeIdent(current.id)}`);
				break;
			}
			const tag = current.localName;
			const classes = Array.from(current.classList)
				.slice(0, 2)
				.map((name) => `.${escapeIdent(name)}`)
				.join('');
			let part = `${tag}${classes}`;
			const parent = current.parentElement;
			if (parent) {
				const sameTag = Array.from(parent.children).filter((sibling) => sibling.localName === tag);
				if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(current) + 1})`;
			}
			parts.unshift(part);
			current = parent;
		}
		return parts.join(' > ') || element.localName;
	};
	const toRect = (box) => ({ x: box.left, y: box.top, width: box.width, height: box.height });
	const isRendered = (element) => {
		const style = getComputedStyle(element);
		if (style.display === 'none' || style.visibility === 'hidden') return false;
		const box = element.getBoundingClientRect();
		return box.width > 0 && box.height > 0;
	};
	const isPinned = (element) => {
		for (let current = element; current; current = current.parentElement) {
			const position = getComputedStyle(current).position;
			if (position === 'fixed' || position === 'sticky') return true;
		}
		return false;
	};
	const isProbeElement = (element) => element.closest(`[${marker}]`) !== null;
	const activeField = () => {
		const element = document.activeElement;
		return element && element !== document.body && element !== document.documentElement
			? element
			: null;
	};
	const labelOf = (element) =>
		(element.getAttribute('aria-label') || element.textContent || '')
			.replace(/\s+/g, ' ')
			.trim()
			.slice(0, 40);
	const anchorState = (element) => ({
		selector: describe(element),
		scrollY: window.scrollY,
		anchorTop: element.getBoundingClientRect().top,
		viewportHeight: window.innerHeight,
		scrollHeight: document.documentElement.scrollHeight
	});

	if (shouldFakeVisualViewport) {
		fakeViewport = new EventTarget();
		Object.defineProperties(fakeViewport, {
			width: { get: () => window.innerWidth },
			height: { get: () => viewportState.height ?? window.innerHeight },
			offsetLeft: { value: 0 },
			offsetTop: { get: () => viewportState.offsetTop },
			pageLeft: { get: () => window.scrollX },
			pageTop: { get: () => window.scrollY + viewportState.offsetTop },
			scale: { value: 1 }
		});
		Object.defineProperty(window, 'visualViewport', {
			configurable: true,
			get: () => fakeViewport
		});
	}

	window.__browserCheck = {
		showOverlay(name, heightPx) {
			this.clearOverlay(name);
			const bar = document.createElement('div');
			bar.setAttribute(marker, name);
			bar.setAttribute('aria-hidden', 'true');
			for (const [property, value] of Object.entries({
				position: 'fixed',
				left: '0px',
				right: '0px',
				bottom: '0px',
				height: `${heightPx}px`,
				'z-index': '2147483647',
				'pointer-events': 'auto',
				background: 'rgba(0, 0, 0, 0.35)'
			})) {
				bar.style.setProperty(property, value);
			}
			(document.body ?? document.documentElement).append(bar);
			return {
				name,
				rect: {
					x: 0,
					y: window.innerHeight - heightPx,
					width: window.innerWidth,
					height: heightPx
				}
			};
		},

		clearOverlay(name) {
			for (const bar of document.querySelectorAll(`[${marker}="${name}"]`)) bar.remove();
		},

		setVisualViewportHeight(height, offsetTop = 0) {
			if (!fakeViewport) {
				throw new Error('Install the probe with shouldFakeVisualViewport before changing it.');
			}
			viewportState.height = height;
			viewportState.offsetTop = offsetTop;
			fakeViewport.dispatchEvent(new Event('resize'));
			fakeViewport.dispatchEvent(new Event('scroll'));
		},

		scrollFocusedIntoView(visibleHeight) {
			const element = activeField();
			if (!element) return { scrolledBy: 0 };
			// Browsers scroll every scrollable ancestor, not just the page, to reveal a field.
			element.scrollIntoView?.({ block: 'nearest' });
			const box = element.getBoundingClientRect();
			let delta = 0;
			if (box.bottom > visibleHeight) delta = box.bottom - visibleHeight + margin;
			else if (box.top < 0) delta = box.top - margin;
			// Browsers scroll the innermost scroll area first, then those around it, then the page.
			let remaining = delta;
			for (
				let node = element.parentElement;
				remaining > 0 && node && node !== document.body && node !== document.documentElement;
				node = node.parentElement
			) {
				const canScroll = /(auto|scroll)/.test(getComputedStyle(node).overflowY);
				if (!canScroll || node.scrollHeight <= node.clientHeight) continue;
				const before = node.scrollTop;
				node.scrollTop = before + remaining;
				remaining -= node.scrollTop - before;
			}
			if (remaining !== 0) window.scrollBy({ top: remaining, behavior: 'instant' });
			return { scrolledBy: delta };
		},

		measureFocusedField() {
			const element = activeField();
			return element
				? { selector: describe(element), rect: toRect(element.getBoundingClientRect()) }
				: null;
		},

		collectPinned() {
			const pinned = [];
			for (const element of document.body.querySelectorAll('*')) {
				if (isProbeElement(element)) continue;
				const position = getComputedStyle(element).position;
				if ((position !== 'fixed' && position !== 'sticky') || !isRendered(element)) continue;
				const box = element.getBoundingClientRect();
				if (box.height > window.innerHeight / 2 || element.contains(document.activeElement)) {
					continue;
				}
				pinned.push({
					selector: describe(element),
					position,
					anchor: box.top + box.height / 2 < window.innerHeight / 2 ? 'top' : 'bottom',
					rect: toRect(box)
				});
			}
			return pinned;
		},

		measureLastTarget() {
			window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
			let last = null;
			let lastBottom = -Infinity;
			for (const element of document.querySelectorAll(interactiveSelector)) {
				if (isProbeElement(element) || isPinned(element) || !isRendered(element)) continue;
				const bottom = element.getBoundingClientRect().bottom + window.scrollY;
				if (bottom > lastBottom) {
					lastBottom = bottom;
					last = element;
				}
			}
			if (!last) return null;
			// The page is at its end. Inner scroll areas still need scrolling to the control.
			last.scrollIntoView?.({ block: 'nearest' });
			return { selector: describe(last), rect: toRect(last.getBoundingClientRect()) };
		},

		measureDialogActions() {
			const actions = new Set();
			const dialogs = document.querySelectorAll(
				'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]'
			);
			for (const dialog of dialogs) {
				if (!isRendered(dialog)) continue;
				for (const button of dialog.querySelectorAll(
					'button, [role="button"], input[type="submit"], input[type="button"]'
				)) {
					if (isRendered(button)) actions.add(button);
				}
			}
			return [...actions].map((button) => ({
				selector: describe(button),
				label: labelOf(button),
				rect: toRect(button.getBoundingClientRect())
			}));
		},

		captureAnchor() {
			anchorElement = null;
			for (const element of document.body.querySelectorAll('*')) {
				if (element.children.length > 0 || !element.textContent.trim()) continue;
				if (isProbeElement(element) || isPinned(element) || !isRendered(element)) continue;
				const box = element.getBoundingClientRect();
				if (box.bottom > 0 && box.top < window.innerHeight) {
					anchorElement = element;
					return anchorState(element);
				}
			}
			return null;
		},

		measureAnchor() {
			return anchorElement && anchorElement.isConnected ? anchorState(anchorElement) : null;
		},

		pinStableViewportUnits({ small, large }) {
			// Headless Chromium has no URL bar, so svh and lvh follow every resize. Phones keep them
			// at the bar-shown and bar-hidden heights, so rewrite them to those fixed pixel values.
			const heights = { svh: small, lvh: large };
			const unitPattern = /(-?(?:\d+\.?\d*|\.\d+))(svh|lvh)\b/g;
			const toPixels = (value) =>
				value.replace(
					unitPattern,
					(_, amount, unit) => `${Math.round(Number(amount) * heights[unit]) / 100}px`
				);
			let pinned = 0;
			const visit = (rules) => {
				for (const rule of rules) {
					if (rule.cssRules) visit(rule.cssRules);
					if (!rule.style) continue;
					for (const property of Array.from(rule.style)) {
						const value = rule.style.getPropertyValue(property);
						if (!/(svh|lvh)\b/.test(value)) continue;
						const priority = rule.style.getPropertyPriority(property);
						rule.style.setProperty(property, toPixels(value), priority);
						pinned += 1;
					}
				}
			};
			for (const sheet of document.styleSheets) {
				let rules;
				try {
					rules = sheet.cssRules;
				} catch {
					continue;
				}
				visit(rules);
			}
			return pinned;
		}
	};
}

/**
 * Element position measurement for browser feature testing.
 *
 * Answers "where is this control at this viewport, and how far must the user scroll to reach it?"
 * `measureElements` reads the page through Playwright locators. `locatePosition` and
 * `formatMeasurementTable` are pure, so the judgement and the output are testable without a
 * browser. Nothing here knows about a specific app.
 */

/**
 * @typedef {object} Rect
 * @property {number} x Left edge in CSS pixels, relative to the document.
 * @property {number} y Top edge in CSS pixels, relative to the document.
 * @property {number} width Width in CSS pixels.
 * @property {number} height Height in CSS pixels.
 */

/**
 * @typedef {'visible' | 'partly' | 'below' | 'above'} Visibility
 */

/**
 * @typedef {object} Position
 * @property {Visibility} visibility Whether the element is fully, partly, or not in the viewport.
 * @property {number} scrollToReveal Vertical scroll in CSS pixels that brings the element fully
 *   into view. Positive scrolls down, negative scrolls up, and 0 needs no scroll. An element
 *   taller than the viewport reports the scroll that aligns its top edge.
 */

/**
 * @typedef {object} Measurement
 * @property {string} label Name the caller gave the element.
 * @property {Rect | null} rect Document coordinates, or `null` when the element is not rendered.
 * @property {Visibility | 'missing'} visibility Position relative to the viewport.
 * @property {number | null} scrollToReveal Scroll needed, or `null` when the element is missing.
 */

/**
 * @typedef {object} PageMeasurements
 * @property {{ width: number, height: number }} viewport Layout viewport size.
 * @property {number} scrollY Vertical scroll offset when measured.
 * @property {number} documentHeight Height of the whole document.
 * @property {boolean} hasHorizontalScroll Whether the document is wider than the viewport.
 * @property {Measurement[]} elements One entry per requested element, in request order.
 */

/**
 * Classifies a rectangle against the viewport.
 *
 * @param {Rect} rect Element rectangle in document coordinates.
 * @param {{ width: number, height: number }} viewport Layout viewport size.
 * @param {number} scrollY Current vertical scroll offset.
 * @returns {Position} Visibility and the scroll that reveals the element.
 */
export function locatePosition(rect, viewport, scrollY) {
	const top = rect.y - scrollY;
	const bottom = top + rect.height;
	const isOutsideHorizontally = rect.x < 0 || rect.x + rect.width > viewport.width;

	if (top >= viewport.height) {
		return { visibility: 'below', scrollToReveal: Math.round(bottom - viewport.height) };
	}
	if (bottom <= 0) {
		return { visibility: 'above', scrollToReveal: Math.round(top) };
	}
	if (top < 0) {
		return { visibility: 'partly', scrollToReveal: Math.round(top) };
	}
	if (bottom > viewport.height) {
		const scroll = Math.min(bottom - viewport.height, top);
		return { visibility: 'partly', scrollToReveal: Math.round(scroll) };
	}
	return { visibility: isOutsideHorizontally ? 'partly' : 'visible', scrollToReveal: 0 };
}

/**
 * Measures elements on the current page at its current viewport and scroll position.
 *
 * @param {import('playwright').Page} page A page that has finished the state to measure.
 * @param {{ label: string, locator: import('playwright').Locator }[]} targets Elements to measure.
 *   A locator that matches several elements measures the first.
 * @returns {Promise<PageMeasurements>} Measurements in document coordinates.
 */
export async function measureElements(page, targets) {
	const viewport = page.viewportSize();
	const scroll = await page.evaluate(() => ({
		scrollY: Math.round(window.scrollY),
		documentHeight: document.documentElement.scrollHeight,
		hasHorizontalScroll: document.documentElement.scrollWidth > window.innerWidth
	}));

	const elements = [];
	for (const { label, locator } of targets) {
		const box = (await locator.count()) > 0 ? await locator.first().boundingBox() : null;
		if (!box) {
			elements.push({ label, rect: null, visibility: 'missing', scrollToReveal: null });
			continue;
		}
		const rect = {
			x: Math.round(box.x),
			y: Math.round(box.y + scroll.scrollY),
			width: Math.round(box.width),
			height: Math.round(box.height)
		};
		elements.push({ label, rect, ...locatePosition(rect, viewport, scroll.scrollY) });
	}
	return { viewport, ...scroll, elements };
}

/**
 * Renders measurements as a Markdown table that can be pasted into a task manifest or report.
 *
 * @param {PageMeasurements} measurements Result of `measureElements`.
 * @returns {string} Markdown table, one row per element.
 */
export function formatMeasurementTable(measurements) {
	const rows = measurements.elements.map(({ label, rect, visibility, scrollToReveal }) => {
		const position = rect ? `${rect.x},${rect.y} ${rect.width}×${rect.height}` : 'not rendered';
		const scroll = scrollToReveal === null ? 'n/a' : String(scrollToReveal);
		return `| ${label} | ${position} | ${visibility} | ${scroll} |`;
	});
	return [
		'| Element | Position | Visibility | Scroll to reveal |',
		'| --- | --- | --- | --- |',
		...rows
	].join('\n');
}

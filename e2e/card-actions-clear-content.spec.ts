import { expect, test, type Page } from '@playwright/test';
import { startLiveSessionAsDm, submitViewerCode, turnOrderEntries } from './live-session-support';

/** The narrowest supported phone and a desktop viewport. */
const viewports = [
	{ width: 320, height: 568 },
	{ width: 1280, height: 800 }
];

/** Overlap up to this many CSS pixels in either direction counts as touching, not covering. */
const TOLERANCE_PX = 1;

/**
 * Lists content in each card that the card's own action buttons cover. Content is text (measured
 * by its line boxes, so a wide block with short text does not count), form controls, buttons,
 * and images, including those of nested cards.
 */
async function findCoveredContent(page: Page): Promise<string[]> {
	return page.evaluate((tolerance) => {
		const isShown = (element: Element) => {
			const rect = element.getBoundingClientRect();
			return (
				rect.width > 0 &&
				rect.height > 0 &&
				getComputedStyle(element).visibility !== 'hidden' &&
				element.closest('[hidden]') === null
			);
		};
		const replacedElementSelector = 'input, select, textarea, button, svg, img';
		const contentRects = (element: Element): DOMRect[] => {
			if (element.matches(replacedElementSelector)) return [element.getBoundingClientRect()];
			const range = document.createRange();
			return [...element.childNodes]
				.filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
				.flatMap((node) => {
					range.selectNodeContents(node);
					return [...range.getClientRects()];
				});
		};
		const covered: string[] = [];
		for (const card of document.querySelectorAll('.card')) {
			const body = card.querySelector(
				':scope > .card-body, :scope > .card-body-motion > .card-body'
			);
			const buttons = [...card.querySelectorAll(':scope > .card-actions button')].filter(isShown);
			if (!body || buttons.length === 0) continue;
			const content = [...body.querySelectorAll('*')].filter(
				(element) => isShown(element) && element.parentElement?.closest('svg') === null
			);
			for (const button of buttons) {
				const action = button.getBoundingClientRect();
				for (const element of content) {
					const isCovered = contentRects(element).some(
						(rect) =>
							Math.min(action.right, rect.right) - Math.max(action.left, rect.left) > tolerance &&
							Math.min(action.bottom, rect.bottom) - Math.max(action.top, rect.top) > tolerance
					);
					if (isCovered) {
						const name = element.getAttribute('aria-label') ?? element.textContent ?? '';
						covered.push(
							`${button.getAttribute('aria-label')} covers "${name.trim().slice(0, 60) || element.tagName}"`
						);
					}
				}
			}
		}
		return covered;
	}, TOLERANCE_PX);
}

for (const viewport of viewports) {
	test(`card actions cover no card content at ${viewport.width}x${viewport.height}`, async ({
		browser,
		baseURL
	}) => {
		const { dmContext, dmPage, viewerCode, stopLiveSession } = await startLiveSessionAsDm(
			browser,
			baseURL ?? ''
		);
		const viewerContext = await browser.newContext({ baseURL, viewport });
		try {
			await dmPage.setViewportSize(viewport);
			const challengeUrl = dmPage.url().replace(/\?.*$/, '');
			for (const tab of ['setup', 'roll', 'run']) {
				await dmPage.goto(`${challengeUrl}?tab=${tab}`);
				await dmPage.waitForLoadState('networkidle');
				await expect(dmPage.getByRole('tab', { name: new RegExp(tab, 'i') })).toHaveAttribute(
					'aria-selected',
					'true'
				);
				expect(await findCoveredContent(dmPage), `${tab} tab`).toEqual([]);
			}
			await dmPage.goto('/challenges');
			await dmPage.waitForLoadState('networkidle');
			await expect(dmPage.getByRole('button', { name: 'Create new challenge' })).toBeVisible();
			expect(await findCoveredContent(dmPage), 'challenge list').toEqual([]);

			const viewerPage = await viewerContext.newPage();
			await submitViewerCode(viewerPage, viewerCode);
			await expect(turnOrderEntries(viewerPage).first()).toBeVisible();
			expect(await findCoveredContent(viewerPage), 'viewer').toEqual([]);
		} finally {
			try {
				await stopLiveSession();
			} finally {
				await viewerContext.close();
				await dmContext.close();
			}
		}
	});
}

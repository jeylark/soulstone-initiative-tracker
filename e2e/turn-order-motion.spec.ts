import { expect, test, type Page } from '@playwright/test';
import { startLiveSessionAsDm, submitViewerCode, turnOrderEntries } from './live-session-support';

async function observeTurnMotion(page: Page): Promise<void> {
	await page.evaluate(() => {
		const animate = Element.prototype.animate;
		document.documentElement.dataset.turnMotionDurations = '';
		Element.prototype.animate = function (keyframes, options) {
			const animation = animate.call(this, keyframes, options);
			if (this.matches('ol[aria-label="Generated turn order"] > li')) {
				const durations = document.documentElement.dataset.turnMotionDurations;
				document.documentElement.dataset.turnMotionDurations = [
					durations,
					String(animation.effect?.getTiming().duration)
				]
					.filter(Boolean)
					.join(',');
			}
			return animation;
		};
	});
}

async function getTurnLabels(page: Page): Promise<string[]> {
	return turnOrderEntries(page).locator('.turn-order-creature-name').allTextContents();
}

test('animates turn rotations in DM and viewer lists with reduced-motion support', async ({
	browser,
	baseURL
}) => {
	test.setTimeout(120_000);
	const { dmContext, dmPage, viewerCode, stopLiveSession } = await startLiveSessionAsDm(
		browser,
		baseURL ?? ''
	);
	const viewerContext = await browser.newContext({
		baseURL,
		viewport: { width: 390, height: 844 }
	});
	try {
		await dmPage.setViewportSize({ width: 1280, height: 800 });
		const viewerPage = await viewerContext.newPage();
		await submitViewerCode(viewerPage, viewerCode);
		await expect(turnOrderEntries(viewerPage).first()).toBeVisible();
		await observeTurnMotion(dmPage);
		await observeTurnMotion(viewerPage);

		const dmOrderBefore = await getTurnLabels(dmPage);
		const viewerOrderBefore = await getTurnLabels(viewerPage);
		await dmPage.getByRole('button', { name: 'Next turn' }).click();

		await expect
			.poll(() => getTurnLabels(dmPage))
			.toEqual([...dmOrderBefore.slice(1), dmOrderBefore[0] ?? '']);
		await expect
			.poll(() => getTurnLabels(viewerPage))
			.toEqual([...viewerOrderBefore.slice(1), viewerOrderBefore[0] ?? '']);
		await expect
			.poll(() =>
				dmPage
					.locator('html')
					.getAttribute('data-turn-motion-durations')
					.then((durations) => durations?.split(',').includes('250'))
			)
			.toBe(true);
		await expect
			.poll(() =>
				viewerPage
					.locator('html')
					.getAttribute('data-turn-motion-durations')
					.then((durations) => durations?.split(',').includes('250'))
			)
			.toBe(true);

		await dmPage.emulateMedia({ reducedMotion: 'reduce' });
		await viewerPage.emulateMedia({ reducedMotion: 'reduce' });
		const reducedMotionOrder = await getTurnLabels(dmPage);
		const reducedMotionViewerOrder = await getTurnLabels(viewerPage);
		await dmPage.getByRole('button', { name: 'Next turn' }).click();
		await expect.poll(() => getTurnLabels(dmPage)).not.toEqual(reducedMotionOrder);
		await expect.poll(() => getTurnLabels(viewerPage)).not.toEqual(reducedMotionViewerOrder);
		await expect
			.poll(() =>
				dmPage
					.locator('html')
					.getAttribute('data-turn-motion-durations')
					.then((durations) => durations?.split(',').includes('0'))
			)
			.toBe(true);
		await expect
			.poll(() =>
				viewerPage
					.locator('html')
					.getAttribute('data-turn-motion-durations')
					.then((durations) => durations?.split(',').includes('0'))
			)
			.toBe(true);
	} finally {
		try {
			await stopLiveSession();
		} finally {
			await viewerContext.close();
			await dmContext.close();
		}
	}
});

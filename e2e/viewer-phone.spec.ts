import { expect, test } from '@playwright/test';
import { startLiveSessionAsDm, submitViewerCode, turnOrderEntries } from './live-session-support';

// A small phone viewport on every project, so the desktop project covers it too.
test.use({ viewport: { width: 360, height: 640 }, hasTouch: true });

test('the viewer joins and reads the turn order on a phone viewport', async ({
	page,
	browser,
	baseURL
}) => {
	const { dmContext, viewerCode, stopLiveSession } = await startLiveSessionAsDm(
		browser,
		baseURL ?? ''
	);
	try {
		await page.goto('/view');
		await expect(page.getByLabel('Session code')).toBeInViewport();
		await expect(page.getByRole('button', { name: 'Join session' })).toBeInViewport();

		await submitViewerCode(page, viewerCode);
		await expect(turnOrderEntries(page).first()).toBeVisible();

		const hasHorizontalOverflow = await page.evaluate(
			() => document.documentElement.scrollWidth > document.documentElement.clientWidth
		);
		expect(hasHorizontalOverflow).toBe(false);
	} finally {
		try {
			await stopLiveSession();
		} finally {
			await dmContext.close();
		}
	}
});

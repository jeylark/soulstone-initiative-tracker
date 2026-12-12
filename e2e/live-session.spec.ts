import { expect, test } from '@playwright/test';
import { startLiveSessionAsDm, submitViewerCode, turnOrderEntries } from './live-session-support';

test('a viewer follows the DM through turns until the session ends', async ({
	browser,
	baseURL
}) => {
	const { dmContext, dmPage, viewerCode } = await startLiveSessionAsDm(browser, baseURL ?? '');
	const viewerContext = await browser.newContext({ baseURL });
	try {
		const viewerPage = await viewerContext.newPage();
		await submitViewerCode(viewerPage, viewerCode);

		await expect(viewerPage).toHaveURL(new RegExp(`/view/${viewerCode}$`));
		await expect(turnOrderEntries(viewerPage).first()).toBeVisible();
		const firstEntryBefore = await turnOrderEntries(viewerPage).first().innerText();
		const focusBefore = await viewerPage.evaluate(() => document.activeElement?.tagName);

		// The viewer page receives the update through its event stream, without a reload.
		await dmPage.getByRole('button', { name: 'Next turn' }).click();
		await expect(turnOrderEntries(viewerPage).first()).not.toHaveText(firstEntryBefore);
		// An update neither moves focus nor raises an alert.
		expect(await viewerPage.evaluate(() => document.activeElement?.tagName)).toBe(focusBefore);
		await expect(viewerPage.getByRole('alert')).toHaveCount(0);

		dmPage.once('dialog', (dialog) => void dialog.accept());
		await dmPage.getByRole('button', { name: 'End live session' }).click();
		await expect(viewerPage.getByText('This live session has ended.')).toBeVisible();
	} finally {
		await viewerContext.close();
		await dmContext.close();
	}
});

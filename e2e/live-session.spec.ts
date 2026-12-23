import { expect, test } from '@playwright/test';
import { startLiveSessionAsDm, submitViewerCode, turnOrderEntries } from './live-session-support';

test('a viewer follows the DM through turns until the session ends', async ({
	browser,
	baseURL
}) => {
	const { dmContext, dmPage, viewerCode, stopLiveSession } = await startLiveSessionAsDm(
		browser,
		baseURL ?? ''
	);
	const viewerContext = await browser.newContext({ baseURL });
	let hasEndedSession = false;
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
		const endResponse = dmPage.waitForResponse(
			(response) =>
				new URL(response.url()).pathname.startsWith('/api/sessions/') &&
				response.request().method() === 'DELETE'
		);
		await dmPage.getByRole('button', { name: 'End live session' }).click();
		expect((await endResponse).status()).toBe(204);
		hasEndedSession = true;
		await expect(viewerPage.getByText('This live session has ended.')).toBeVisible();
	} finally {
		try {
			if (!hasEndedSession) await stopLiveSession();
		} finally {
			await viewerContext.close();
			await dmContext.close();
		}
	}
});

test('test cleanup ends the live session and releases its viewer code', async ({
	browser,
	baseURL,
	page
}) => {
	const { dmContext, dmPage, viewerCode, stopLiveSession } = await startLiveSessionAsDm(
		browser,
		baseURL ?? ''
	);
	try {
		const cleanupRequest = dmPage.waitForRequest(
			(request) =>
				new URL(request.url()).pathname.startsWith('/api/sessions/') &&
				request.method() === 'DELETE'
		);
		await stopLiveSession();
		expect((await cleanupRequest).headers()['content-type']).toBe('application/json');
		await submitViewerCode(page, viewerCode);
		await expect(page.getByLabel('Session code')).toHaveAccessibleDescription(/No active session/);
	} finally {
		await dmContext.close();
	}
});

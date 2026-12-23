import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

/** Locates the entries of the generated turn order, on the DM's Run tab and on the viewer page. */
export function turnOrderEntries(page: Page) {
	return page.locator('ol[aria-label="Generated turn order"] > li');
}

/**
 * Opens a separate browser context for the DM, creates a challenge, generates its turn order,
 * and starts a live session. The context is separate so that the DM's IndexedDB and the viewer's
 * state never mix.
 *
 * @returns The DM's context and page, viewer code, and a function to end the session.
 */
export async function startLiveSessionAsDm(
	browser: Browser,
	baseURL: string
): Promise<{
	dmContext: BrowserContext;
	dmPage: Page;
	viewerCode: string;
	stopLiveSession: () => Promise<void>;
}> {
	const dmContext = await browser.newContext({ baseURL });
	const dmPage = await dmContext.newPage();
	await populateChallenge(dmPage, baseURL);
	await dmPage.getByRole('button', { name: 'Start challenge' }).click();
	await expect(turnOrderEntries(dmPage).first()).toBeVisible();
	const [createResponse] = await Promise.all([
		dmPage.waitForResponse(
			(response) =>
				new URL(response.url()).pathname === '/api/sessions' &&
				response.request().method() === 'POST'
		),
		dmPage.getByRole('button', { name: 'Start live session' }).click()
	]);
	expect(createResponse.status(), 'Live session creation').toBe(201);
	const created: unknown = await createResponse.json();
	if (
		typeof created !== 'object' ||
		created === null ||
		!('session' in created) ||
		typeof created.session !== 'object' ||
		created.session === null ||
		!('id' in created.session) ||
		typeof created.session.id !== 'string' ||
		!('reconnectToken' in created) ||
		typeof created.reconnectToken !== 'string'
	) {
		throw new Error('Live session creation returned an invalid response.');
	}
	const { id } = created.session;
	const { reconnectToken } = created;
	const stopLiveSession = async () => {
		const status = await dmPage.evaluate(
			async ({ sessionId, credential }) => {
				const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
					method: 'DELETE',
					headers: {
						authorization: `Bearer ${credential}`,
						'content-type': 'application/json'
					}
				});
				return response.status;
			},
			{ sessionId: id, credential: reconnectToken }
		);
		expect(status, 'Live session cleanup').toBe(204);
	};
	try {
		const viewerCodeOutput = dmPage.locator('.live-session output');
		await expect(viewerCodeOutput).toHaveText(/^[A-Z0-9]{4,8}$/);
		return {
			dmContext,
			dmPage,
			viewerCode: (await viewerCodeOutput.textContent()) ?? '',
			stopLiveSession
		};
	} catch (error) {
		try {
			await stopLiveSession();
		} catch (cleanupError) {
			throw new AggregateError([error, cleanupError], 'Live session setup and cleanup failed.', {
				cause: cleanupError
			});
		} finally {
			await dmContext.close();
		}
		throw error;
	}
}

/** Types a code on the `/view` entry page and submits it. */
export async function submitViewerCode(page: Page, code: string): Promise<void> {
	await page.goto('/view');
	// The form is server-rendered. A submit before the client code has loaded is a native GET that
	// reloads the page with the code in the query string, so wait for the module requests to settle.
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Session code').fill(code);
	await page.getByRole('button', { name: 'Join session' }).click();
}

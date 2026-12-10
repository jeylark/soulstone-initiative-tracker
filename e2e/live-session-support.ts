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
 * @returns The DM's context and page, and the viewer code shown on the Run tab.
 */
export async function startLiveSessionAsDm(
	browser: Browser,
	baseURL: string
): Promise<{ dmContext: BrowserContext; dmPage: Page; viewerCode: string }> {
	const dmContext = await browser.newContext({ baseURL });
	const dmPage = await dmContext.newPage();
	await populateChallenge(dmPage, baseURL);
	await dmPage.getByRole('button', { name: 'Generate turn order' }).click();
	await expect(turnOrderEntries(dmPage).first()).toBeVisible();
	await dmPage.getByRole('button', { name: 'Start live session' }).click();
	const viewerCodeOutput = dmPage.locator('.live-session output');
	await expect(viewerCodeOutput).toHaveText(/^[A-Z0-9]{4,8}$/);
	return { dmContext, dmPage, viewerCode: (await viewerCodeOutput.textContent()) ?? '' };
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

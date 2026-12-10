import { expect, test } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

test('a challenge goes through Setup, Roll, and Run and survives a reload', async ({
	page,
	baseURL
}) => {
	// Setup and Roll are driven by the shared seed. Each test has its own browser context, so the
	// challenge lives in this test's IndexedDB only.
	const { challengeId } = await populateChallenge(page, baseURL ?? '');

	await page.getByRole('button', { name: 'Generate turn order' }).click();
	await expect(page.getByRole('region', { name: 'Turn cards' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Next turn' })).toBeEnabled();

	await page.reload();

	await expect(page).toHaveURL(new RegExp(`/challenges/${challengeId}`));
	await expect(page.getByRole('region', { name: 'Turn cards' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Generate turn order' })).toBeDisabled();

	await page.goto('/challenges');
	await expect(page.getByRole('link', { name: /^Load .*Browser check challenge/ })).toBeVisible();
});

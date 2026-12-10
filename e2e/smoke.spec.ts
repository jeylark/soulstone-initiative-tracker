import { expect, test } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

test('the start page opens', async ({ page }) => {
	await page.goto('/');

	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a populated challenge reaches the Run tab', async ({ page, baseURL }) => {
	const { challengeId } = await populateChallenge(page, baseURL ?? '');

	expect(challengeId).not.toBe('');
	await expect(page.getByRole('button', { name: 'Generate turn order' })).toBeVisible();
});

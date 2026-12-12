import { expect, test } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

test('library download and upload keep keyboard focus and announce their results', async ({
	page,
	baseURL
}) => {
	await populateChallenge(page, baseURL ?? '');
	await page.goto('/challenges');
	// The buttons work only after hydration; an earlier click does nothing.
	await page.waitForLoadState('networkidle');

	const download = page.getByRole('button', { name: 'Download Library' });
	await download.focus();
	const [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
	await expect(page.getByRole('status')).toHaveText('Library downloaded.');
	await expect(download).toBeFocused();

	const upload = page.getByRole('button', { name: 'Upload Library' });
	const fileInput = page.getByLabel('Library JSON file');
	await upload.focus();
	await fileInput.setInputFiles({
		name: 'broken.json',
		mimeType: 'application/json',
		buffer: Buffer.from('not json')
	});
	await expect(page.getByText('The challenge library could not be uploaded.')).toBeVisible();
	await expect(upload).toBeFocused();

	await fileInput.setInputFiles(await file.path());
	await expect(page.getByRole('heading', { name: 'Import library' })).toBeFocused();
	const choice = page.getByRole('combobox').first();
	await expect(choice).toHaveAccessibleDescription(/already uses this ID/);
	await page.keyboard.press('Tab');
	await expect(choice).toBeFocused();
	await choice.selectOption('copy');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('status')).toContainText('imported');
	await expect(upload).toBeFocused();
});

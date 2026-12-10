import { expect, test } from '@playwright/test';
import { submitViewerCode } from './live-session-support';

// These scenarios need no DM and no session: every code below is rejected before or by the join
// request, so each test stays on the entry page.

test('a malformed code shows an inline error and does not navigate', async ({ page }) => {
	await submitViewerCode(page, 'AB1');

	await expect(page.getByText('Enter a 4- or 8-character code.')).toBeVisible();
	await expect(page).toHaveURL(/\/view$/);
});

test('a blank code asks for a code and does not navigate', async ({ page }) => {
	await submitViewerCode(page, '');

	await expect(page.getByText('Enter a session code.')).toBeVisible();
	await expect(page).toHaveURL(/\/view$/);
});

test('a well-formed code that matches no session shows an inline error', async ({ page }) => {
	await submitViewerCode(page, 'ZZZZ');

	await expect(page.getByRole('button', { name: 'Join session' })).toBeEnabled();
	await expect(page.getByLabel('Session code')).toHaveAttribute('aria-invalid', 'true');
	await expect(page).toHaveURL(/\/view$/);
});

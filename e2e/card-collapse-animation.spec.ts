import { expect, test } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

test('collapsible cards animate and respect reduced motion', async ({ page, baseURL }) => {
	test.setTimeout(120_000);
	const { challengeId } = await populateChallenge(page, baseURL ?? '');
	await page.goto(`/challenges/${challengeId}?tab=setup`);
	await page.waitForLoadState('networkidle');

	const toggle = page.getByRole('button', { name: /^(Collapse|Expand) Players$/ });
	const card = toggle.locator('xpath=../..');
	const motion = card.locator(':scope > .card-body-motion');
	await expect(motion).toHaveCSS('transition-duration', '0.2s');
	const expandedHeight = await card.evaluate((element) => element.getBoundingClientRect().height);

	await toggle.focus();
	await page.keyboard.press('Enter');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(toggle).toBeFocused();
	await expect
		.poll(() => card.evaluate((element) => element.getBoundingClientRect().height))
		.toBeLessThan(expandedHeight);

	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect(motion).toHaveCSS('transition-duration', '0s');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect
		.poll(() => card.evaluate((element) => element.getBoundingClientRect().height))
		.toBeGreaterThan(expandedHeight - 1);
});

test('collapsed faction and section expose nested validation errors', async ({ page, baseURL }) => {
	test.setTimeout(120_000);
	const { challengeId } = await populateChallenge(page, baseURL ?? '');
	await page.setViewportSize({ width: 320, height: 568 });
	await page.goto(`/challenges/${challengeId}?tab=setup`);
	await page.waitForLoadState('networkidle');
	await page.getByRole('textbox', { name: 'Character name: Player 1' }).fill('');

	const factionToggle = page.getByRole('button', { name: /^(Collapse|Expand) Players$/ });
	await expect(factionToggle).not.toHaveAttribute('aria-describedby');
	await factionToggle.click();
	await expect(factionToggle).toHaveAccessibleDescription('1 validation error');
	const card = factionToggle.locator('xpath=../..');
	const overlaps = await card.evaluate((element) => {
		const heading = element.querySelector(':scope > .card-header')!.getBoundingClientRect();
		const actions = element.querySelector(':scope > .card-actions')!.getBoundingClientRect();
		return heading.right > actions.left && heading.bottom > actions.top;
	});
	expect(overlaps).toBe(false);

	const sectionToggle = page.getByRole('button', { name: /^(Collapse|Expand) Factions$/ });
	await sectionToggle.click();
	await expect(sectionToggle).toHaveAccessibleDescription('1 validation error');
	await sectionToggle.click();
	await factionToggle.click();
	await page.getByRole('textbox', { name: 'Character name:' }).fill('Player 1');
	await factionToggle.click();
	await expect(factionToggle).not.toHaveAttribute('aria-describedby');
});

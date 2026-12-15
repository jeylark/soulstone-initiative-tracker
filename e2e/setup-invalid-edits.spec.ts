import { expect, test } from '@playwright/test';

test('Setup adds and removes entities while validation reports problems', async ({ page }) => {
	page.on('dialog', (dialog) => void dialog.accept());
	await page.goto('/challenges');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'Create new challenge' }).click();
	await page.waitForURL(/\/challenges\/[^/?#]+/);

	const enemies = page.getByRole('group', { name: 'Enemies' });
	await page.getByRole('button', { name: 'Add NPC Type', exact: true }).click();
	await enemies.getByRole('button', { name: 'Add NPC', exact: true }).click();
	await enemies.getByRole('button', { name: 'Add NPC', exact: true }).click();

	// A blank challenge name and two NPCs with the same blank identifier are invalid.
	await page.getByRole('textbox', { name: 'Challenge name' }).fill('');
	const identifiers = page.getByRole('textbox', { name: 'NPC identifier' });
	await identifiers.nth(0).fill('');
	await identifiers.nth(1).fill('');
	await expect(page.getByText('Challenge name must not be blank.')).toBeVisible();
	await expect(page.getByText('NPC identifiers must be unique within each type.')).toHaveCount(2);

	// Adding still works.
	const removeFactionButtons = page.getByRole('button', { name: /^Remove faction / });
	const factionCount = await removeFactionButtons.count();
	await page.getByRole('button', { name: 'Add Faction', exact: true }).click();
	await expect(removeFactionButtons).toHaveCount(factionCount + 1);
	await enemies.getByRole('button', { name: 'Add Player', exact: true }).click();
	await enemies.getByRole('button', { name: 'Add NPC', exact: true }).click();
	await page.getByRole('button', { name: 'Add NPC Type', exact: true }).click();
	await expect(page.getByRole('button', { name: /^Remove NPC type / })).toHaveCount(2);
	await page
		.getByRole('button', { name: /^Add turn for / })
		.first()
		.click();
	const secondTurnRemoval = page.getByRole('button', { name: /^Remove Turn 2 for / });
	await expect(secondTurnRemoval).toHaveCount(1);

	// Removing still works, and the problems stay reported.
	await secondTurnRemoval.click();
	await expect(secondTurnRemoval).toHaveCount(0);
	await page
		.getByRole('button', { name: /^Remove NPC type / })
		.first()
		.click();
	await expect(page.getByRole('button', { name: /^Remove NPC type / })).toHaveCount(1);
	await removeFactionButtons.last().click();
	await expect(removeFactionButtons).toHaveCount(factionCount);
	await expect(page.getByText('Challenge name must not be blank.')).toBeVisible();
});

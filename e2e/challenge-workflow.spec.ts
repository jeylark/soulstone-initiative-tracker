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

test('keyboard focus stays in context across Setup, Roll, and tab changes', async ({
	page,
	baseURL
}) => {
	// The seed ends on the Run tab with every result recorded.
	await populateChallenge(page, baseURL ?? '');

	// Tab changes update the URL through SvelteKit, which resets focus to the body afterwards.
	const runTab = page.getByRole('tab', { name: 'Run' });
	const rollTab = page.getByRole('tab', { name: 'Roll' });
	const setupTab = page.getByRole('tab', { name: 'Setup' });
	await runTab.focus();
	await page.keyboard.press('ArrowLeft');
	await expect(page).toHaveURL(/[?&]tab=roll/);
	await expect(rollTab).toHaveAttribute('aria-selected', 'true');
	await expect(rollTab).toBeFocused();
	await page.keyboard.press('Home');
	await expect(page).not.toHaveURL(/[?&]tab=/);
	await expect(setupTab).toBeFocused();

	// Removing the last turn moves focus to the remove button before it.
	const removeLastTurn = page.getByRole('button', { name: 'Remove Turn 6 for Player 1' });
	await removeLastTurn.focus();
	await page.keyboard.press('Enter');
	await expect(removeLastTurn).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Remove Turn 5 for Player 1' })).toBeFocused();

	// Declining a removal confirmation leaves focus on the remove button.
	const removeFaction = page.getByRole('button', { name: 'Remove faction Players' });
	page.once('dialog', (dialog) => void dialog.dismiss());
	await removeFaction.focus();
	await page.keyboard.press('Enter');
	await expect(removeFaction).toBeFocused();

	// A new NPC gives the Roll tab an unrolled app turn.
	await page.getByRole('button', { name: 'Add NPC', exact: true }).first().click();
	await expect(rollTab).not.toHaveAttribute('aria-disabled', 'true');
	await rollTab.click();
	const rollButton = page.getByRole('button', { name: /^Roll initiative for / });
	await rollButton.focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: /^Reroll initiative for / }).last()).toBeFocused();

	// Equal results for two turns of the same faction create a tie.
	await page.getByLabel('Initiative for Player 1 - Turn 2').fill('10');
	const tie = page.getByRole('group', { name: 'Tie 1' });
	await expect(page.getByRole('region', { name: 'Initiative ties' })).toHaveCount(1);

	const confirm = page.getByRole('button', { name: 'Confirm default order for tie 1' });
	await confirm.focus();
	await page.keyboard.press('Enter');
	await expect(confirm).toBeDisabled();
	await expect(tie).toBeFocused();

	// Moving the first turn to the end disables its "later" control, so focus moves to "earlier".
	await page.getByRole('button', { name: 'Move Player 1 - Turn 1 later' }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Move Player 1 - Turn 1 earlier' })).toBeFocused();
});

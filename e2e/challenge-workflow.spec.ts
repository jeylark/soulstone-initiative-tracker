import { expect, test } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

test('a challenge goes through Setup, Roll, and Run and survives a reload', async ({
	page,
	baseURL
}) => {
	// Setup and Roll are driven by the shared seed. Each test has its own browser context, so the
	// challenge lives in this test's IndexedDB only.
	const { challengeId } = await populateChallenge(page, baseURL ?? '');

	await page.getByRole('button', { name: 'Start challenge' }).click();
	await expect(page.getByRole('region', { name: 'Turn cards' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Next turn' })).toBeEnabled();

	await page.reload();

	await expect(page).toHaveURL(new RegExp(`/challenges/${challengeId}`));
	await expect(page.getByRole('region', { name: 'Turn cards' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Start challenge' })).toBeDisabled();

	await page.goto('/challenges');
	await expect(page.getByRole('link', { name: /^Load .*Browser check challenge/ })).toBeVisible();
});

test('faction colors and turns remain distinguishable in both themes', async ({
	page,
	baseURL
}) => {
	test.setTimeout(120_000);
	const { challengeId } = await populateChallenge(page, baseURL ?? '');
	await page.goto(`/challenges/${challengeId}`);
	await page.waitForLoadState('networkidle');

	const colors = ['Sapphire', 'Vermilion', 'Slate', 'Amber', 'Violet', 'Teal', 'Magenta', 'Gold'];
	const group = page.getByRole('group', { name: 'Faction color for Players' });
	for (const theme of ['light', 'dark']) {
		const switchToTheme = page.getByRole('button', {
			name: theme === 'light' ? 'Light mode' : 'Dark mode'
		});
		if (await switchToTheme.isVisible()) await switchToTheme.click();
		const first = group.getByRole('radio', { name: colors[0] });
		await first.focus();
		await page.keyboard.press('Space');
		for (const [index, color] of colors.entries()) {
			const radio = group.getByRole('radio', { name: color });
			await expect(radio).toBeFocused();
			await expect(radio).toBeChecked();
			await expect(radio.locator('..').locator('[data-faction-marker]')).toBeVisible();
			const outline = await radio.evaluate((element) => {
				const style = getComputedStyle(element);
				return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
			});
			expect(outline.style).not.toBe('none');
			expect(outline.width).toBeGreaterThan(0);
			if (index < colors.length - 1) await page.keyboard.press('ArrowRight');
		}
	}

	await group.getByRole('radio', { name: 'Sapphire' }).check();
	await page.getByRole('tab', { name: 'Run' }).click();
	await page.getByRole('button', { name: 'Start challenge' }).click();
	const items = page.getByRole('list', { name: 'Generated turn order' }).getByRole('listitem');
	await expect(items.first()).toHaveAttribute('aria-current', 'step');
	await expect(items.first().getByText('Now', { exact: false })).toBeVisible();
	await expect(items.first().locator('[data-faction-marker]')).toBeVisible();
	await expect(items.nth(1).getByText('Now', { exact: false })).toHaveCount(0);

	for (const theme of ['light', 'dark']) {
		const switchToTheme = page.getByRole('button', {
			name: theme === 'light' ? 'Light mode' : 'Dark mode'
		});
		if (await switchToTheme.isVisible()) await switchToTheme.click();
		await page.waitForTimeout(200);
		const measured = await items.evaluateAll((entries) => {
			const readCard = (entry: Element) => {
				const tone = entry.querySelector('.faction-tone');
				const card = tone?.querySelector('.faction-card');
				const marker = tone?.querySelector('[data-faction-marker]');
				const heading = card?.querySelector('.card-header');
				if (!(tone instanceof HTMLElement) || !(card instanceof HTMLElement) || !marker || !heading)
					throw new Error('Expected a faction card, marker, and heading.');
				const probe = document.createElement('span');
				probe.style.backgroundColor = 'var(--faction-active)';
				tone.append(probe);
				const active = getComputedStyle(probe).backgroundColor;
				probe.style.backgroundColor = 'var(--faction-dimmed)';
				const dimmed = getComputedStyle(probe).backgroundColor;
				probe.remove();
				const markerRect = marker.getBoundingClientRect();
				const headingRect = heading.getBoundingClientRect();
				return {
					background: getComputedStyle(card).backgroundColor,
					edge: getComputedStyle(card).borderInlineStartWidth,
					active,
					dimmed,
					marker: { left: markerRect.left, top: markerRect.top, bottom: markerRect.bottom },
					heading: { left: headingRect.left, top: headingRect.top, bottom: headingRect.bottom }
				};
			};
			return {
				current: readCard(entries[0]),
				next: readCard(entries[1]),
				overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				viewport: { width: innerWidth, height: innerHeight }
			};
		});
		expect(measured.current.background).toBe(measured.current.active);
		expect(measured.next.background).toBe(measured.next.dimmed);
		expect(measured.next.edge).toBe('4px');
		expect(measured.current.marker.bottom).toBeGreaterThan(measured.current.heading.top);
		expect(measured.current.marker.top).toBeLessThan(measured.current.heading.bottom);
		expect(measured.overflow).toBeLessThanOrEqual(0);
		console.info(theme, JSON.stringify(measured));
	}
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

	// Ending the challenge saves its read-only state and moves focus to the completion status.
	await page.getByRole('tab', { name: 'Run' }).click();
	const endChallenge = page.getByRole('button', { name: 'End Challenge' });
	page.once('dialog', (dialog) => void dialog.accept());
	await endChallenge.focus();
	await page.keyboard.press('Enter');
	await expect(page.getByText('Challenge ended. This challenge is read-only.')).toBeFocused();
	await expect(endChallenge).toBeDisabled();
	await page.reload();
	await expect(page.getByRole('button', { name: 'End Challenge' })).toBeDisabled();
});

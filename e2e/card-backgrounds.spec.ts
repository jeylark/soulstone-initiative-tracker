import { expect, test, type Page } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

async function measureCards(page: Page) {
	return page.locator('.card').evaluateAll((cards) => {
		const canvas = document.createElement('canvas');
		canvas.width = 1;
		canvas.height = 1;
		const context = canvas.getContext('2d');
		if (!context) throw new Error('Canvas 2D context is unavailable');

		function rgb(color: string) {
			if (!context) throw new Error('Canvas 2D context is unavailable');
			context.clearRect(0, 0, 1, 1);
			context.fillStyle = color;
			context.fillRect(0, 0, 1, 1);
			return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
		}

		function luminance(color: number[]) {
			const [red, green, blue] = color.map((value) => {
				const channel = value / 255;
				return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
			});
			return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
		}

		return cards.map((card) => {
			const style = getComputedStyle(card);
			const background = rgb(style.backgroundColor);
			const foreground = rgb(style.color);
			const surface = rgb(style.getPropertyValue('--color-surface').trim());
			const parentCard = card.parentElement?.closest('.card');
			const parentBackground = parentCard
				? rgb(getComputedStyle(parentCard).backgroundColor)
				: null;
			const backgroundLuminance = luminance(background);
			const foregroundLuminance = luminance(foreground);
			return {
				title: card.querySelector(':scope > .card-header')?.textContent?.trim() ?? '',
				depthMix: style.getPropertyValue('--card-depth-mix').trim(),
				isAccented: card.classList.contains('card--accented'),
				isMuted: card.classList.contains('card--muted'),
				background,
				parentBackground,
				surface,
				contrast:
					(Math.max(backgroundLuminance, foregroundLuminance) + 0.05) /
					(Math.min(backgroundLuminance, foregroundLuminance) + 0.05)
			};
		});
	});
}

test('Setup and Run card backgrounds preserve theme colors and readable text', async ({
	page,
	baseURL
}) => {
	test.setTimeout(120_000);
	await populateChallenge(page, baseURL ?? '');
	await page.getByRole('tab', { name: 'Setup' }).click();
	await page
		.getByRole('group', { name: 'Enemies' })
		.getByRole('button', { name: 'Add NPC' })
		.click();
	await page.getByRole('tab', { name: 'Roll' }).click();
	await page.getByRole('button', { name: 'Roll all remaining' }).click();
	await page.getByRole('tab', { name: 'Run' }).click();
	await page.getByRole('button', { name: 'Start challenge' }).click();
	await expect(page.getByRole('region', { name: 'Turn cards' })).toBeVisible();

	for (const theme of ['light', 'dark']) {
		const isDark = await page
			.locator('html')
			.evaluate((element) => element.classList.contains('theme-dark'));
		if (isDark !== (theme === 'dark')) {
			await page.getByRole('button', { name: /^(Light|Dark) mode$/ }).click();
			await expect(page.locator('html')).toHaveClass(
				theme === 'dark' ? /theme-dark/ : /^(?!.*theme-dark)/
			);
			await page.waitForTimeout(200);
		}
		for (const viewport of [
			{ width: 1280, height: 800 },
			{ width: 390, height: 844 },
			{ width: 360, height: 640 },
			{ width: 768, height: 1024 },
			{ width: 844, height: 390 }
		]) {
			await page.setViewportSize(viewport);
			await page.getByRole('tab', { name: 'Setup' }).click();
			await expect(page.getByLabel('Challenge name')).toBeVisible();
			const setup = await measureCards(page);
			const plain = setup.find((card) => card.title === 'Challenge settings');
			expect(plain, `${theme} ${viewport.width}: top-level card`).toBeDefined();
			expect(plain?.background, `${theme} ${viewport.width}: surface background`).toEqual(
				plain?.surface
			);
			expect(new Set(setup.map((card) => card.depthMix)).size).toBeGreaterThanOrEqual(4);
			for (const card of setup) {
				expect(
					card.contrast,
					`${theme} ${viewport.width}: Setup ${card.title}`
				).toBeGreaterThanOrEqual(4.5);
				if (card.parentBackground) {
					expect(card.background, `${theme} ${viewport.width}: nested ${card.title}`).not.toEqual(
						card.parentBackground
					);
				}
			}

			await page.getByRole('tab', { name: 'Run' }).click();
			await expect(page.getByRole('region', { name: 'Turn cards' })).toBeVisible();
			const run = await measureCards(page);
			const accented = run.filter((card) => card.isAccented && !card.isMuted);
			expect(accented.length).toBeGreaterThan(0);
			const players = accented.find((card) => card.title === 'Players');
			const enemies = accented.find((card) => card.title === 'Enemies');
			expect(players).toBeDefined();
			expect(enemies).toBeDefined();
			const factionDifference = Math.hypot(
				...(players?.background.map(
					(channel, index) => channel - (enemies?.background[index] ?? channel)
				) ?? [])
			);
			expect(factionDifference, `${theme}: faction tint separation`).toBeGreaterThan(15);
			for (const card of accented) {
				expect(
					card.contrast,
					`${theme} ${viewport.width}: Run ${card.title}`
				).toBeGreaterThanOrEqual(4.5);
			}
			const hidden = page.getByRole('checkbox', { name: /^Hidden from viewers:/ }).first();
			await hidden.check();
			const muted = (await measureCards(page)).find((card) => card.isMuted);
			expect(muted).toBeDefined();
			expect(muted?.contrast, `${theme} ${viewport.width}: muted Run card`).toBeGreaterThanOrEqual(
				4.5
			);
			await hidden.uncheck();
			console.log(
				`${theme} ${viewport.width}x${viewport.height}: surface ${plain?.background.join(',')}; ` +
					`Setup minimum ${Math.min(...setup.map((card) => card.contrast)).toFixed(2)}:1; ` +
					`Run minimum ${Math.min(...accented.map((card) => card.contrast)).toFixed(2)}:1; ` +
					`muted ${muted?.contrast.toFixed(2)}:1; faction RGB distance ${factionDifference.toFixed(1)}`
			);
		}
	}
});

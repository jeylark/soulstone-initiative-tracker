import { expect, test, type Page } from '@playwright/test';
import { populateChallenge } from './populate-challenge.mjs';

/** Mobile widths around the 640px and 759px breakpoints, plus a wide desktop viewport. */
const viewports = [
	{ width: 320, height: 568 },
	{ width: 390, height: 844 },
	{ width: 640, height: 800 },
	{ width: 641, height: 800 },
	{ width: 759, height: 900 },
	{ width: 1280, height: 800 }
];

const longName = 'Extraordinarily-long-name-that-keeps-going '.repeat(2).trim();

interface SetupLayoutProblems {
	/** Pixels the page is wider than the viewport. */
	horizontalOverflow: number;
	/** Elements other than the page that scroll vertically on their own. */
	nestedScrollers: string[];
	/** Card titles that overlap their collapse or remove actions. */
	titleActionOverlaps: string[];
	/** Cards that extend past the right edge of their parent. */
	cardsWiderThanParent: string[];
}

/** Measures the rendered Setup layout for overflow, nested scrolling, and title/action overlap. */
async function measureSetupLayout(page: Page): Promise<SetupLayoutProblems> {
	return page.evaluate(() => {
		const root = document.documentElement;
		const nestedScrollers = [...document.querySelectorAll('*')]
			.filter((element) => {
				if (element === root || element === document.body) return false;
				const { overflowY } = getComputedStyle(element);
				return /(auto|scroll)/.test(overflowY) && element.scrollHeight > element.clientHeight + 1;
			})
			.map((element) => String(element.className || element.tagName));
		const cards = [...document.querySelectorAll('.card')];
		const titleActionOverlaps = cards
			.filter((card) => {
				const title = card.querySelector(':scope > .card-header')?.getBoundingClientRect();
				const actions = card.querySelector(':scope > .card-actions')?.getBoundingClientRect();
				return Boolean(
					title &&
					actions &&
					title.right > actions.left &&
					title.left < actions.right &&
					title.bottom > actions.top &&
					title.top < actions.bottom
				);
			})
			.map((card) => card.querySelector(':scope > .card-header')?.textContent?.trim() ?? '');
		const cardsWiderThanParent = cards
			.filter((card) => {
				const parent = card.parentElement?.getBoundingClientRect();
				return Boolean(parent && card.getBoundingClientRect().right > parent.right + 1);
			})
			.map((card) => card.querySelector(':scope > .card-header')?.textContent?.trim() ?? '');
		return {
			horizontalOverflow: root.scrollWidth - root.clientWidth,
			nestedScrollers,
			titleActionOverlaps,
			cardsWiderThanParent
		};
	});
}

test('Setup stays within the viewport, never scrolls cards, and keeps titles clear of actions', async ({
	page,
	baseURL
}) => {
	test.setTimeout(120_000);
	const { challengeId } = await populateChallenge(page, baseURL ?? '');
	await page.goto(`/challenges/${challengeId}`);
	await page.getByLabel('Challenge name').waitFor();

	// Several factions, creatures, and turns, with names long enough to wrap in every card.
	await page.getByRole('button', { name: 'Add Faction', exact: true }).first().click();
	await page.getByRole('button', { name: 'Add Player', exact: true }).first().click();
	await page.getByRole('button', { name: 'Add Player', exact: true }).first().click();
	const textboxes = page.getByRole('textbox');
	const textboxCount = await textboxes.count();
	for (let index = 0; index < textboxCount; index += 1) {
		await textboxes.nth(index).fill(longName);
	}

	for (const viewport of viewports) {
		await page.setViewportSize(viewport);
		// WebKit can report no active animations while nested card bounds are still moving.
		await expect
			.poll(
				async () => {
					const snapshot = () =>
						page.evaluate(() => ({
							activeAnimations: document
								.getAnimations()
								.filter((animation) => animation.playState === 'running' || animation.pending)
								.length,
							bounds: [...document.querySelectorAll('.card, .flex-container')].map((element) => {
								const { x, y, width, height } = element.getBoundingClientRect();
								return [x, y, width, height].map((value) => Math.round(value * 10) / 10);
							})
						}));
					const before = await snapshot();
					await page.waitForTimeout(250);
					const middle = await snapshot();
					await page.waitForTimeout(250);
					const after = await snapshot();
					return (
						before.activeAnimations === 0 &&
						middle.activeAnimations === 0 &&
						after.activeAnimations === 0 &&
						JSON.stringify(before.bounds) === JSON.stringify(middle.bounds) &&
						JSON.stringify(middle.bounds) === JSON.stringify(after.bounds)
					);
				},
				{ timeout: 15_000, message: `Layout settles at ${viewport.width}px` }
			)
			.toBe(true);
		const problems = await measureSetupLayout(page);
		expect(problems, `Setup layout at ${viewport.width}px`).toEqual({
			horizontalOverflow: 0,
			nestedScrollers: [],
			titleActionOverlaps: [],
			cardsWiderThanParent: []
		});
	}
});

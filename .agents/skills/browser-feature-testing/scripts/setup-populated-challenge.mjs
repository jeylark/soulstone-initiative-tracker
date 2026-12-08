/**
 * Setup script for `browser-check.mjs --setup-script` in this repository. It creates a new
 * challenge through the UI and fills it with a name, a faction, an NPC type, a player, an NPC,
 * and their turns, then records every initiative result. The challenge passes Setup validation,
 * so the Roll and Run tabs open, and Run can generate a turn order.
 *
 * Usage:
 *   node .agents/skills/browser-feature-testing/scripts/browser-check.mjs \
 *     --base-url http://localhost:5173 \
 *     --setup-script .agents/skills/browser-feature-testing/scripts/setup-populated-challenge.mjs \
 *     --path "/challenges/{challengeId}" --path "/challenges/{challengeId}?tab=roll"
 *
 * Scenario scripts can import `populateChallenge` instead of copying the steps.
 */

/**
 * Creates and fills a valid challenge in the page's browser context. Challenges live in the
 * context's IndexedDB, so a later `page.goto` in the same context sees them.
 *
 * @param {import('playwright').Page} page A page in the context to seed.
 * @param {string} baseUrl Origin of the running app.
 * @returns {Promise<{ challengeId: string }>} The id of the new challenge.
 */
export async function populateChallenge(page, baseUrl) {
	const origin = baseUrl.replace(/\/$/, '');
	await page.goto(`${origin}/challenges`);
	await page.getByRole('button', { name: 'Create new challenge' }).click();
	await page.waitForURL(/\/challenges\/[^/?#]+/);
	const challengeId = new URL(page.url()).pathname.split('/').at(2) ?? '';

	// The new challenge already has Players and Enemies factions. Add one more faction and an
	// NPC type, which the NPC needs, then one creature of each kind.
	await page.getByRole('button', { name: 'Add Faction', exact: true }).first().click();
	await page.getByRole('button', { name: 'Add NPC Type', exact: true }).first().click();
	await page.getByRole('button', { name: 'Add Player', exact: true }).first().click();
	await page.getByRole('button', { name: 'Add NPC', exact: true }).first().click();
	await page
		.getByRole('button', { name: /^Add turn for / })
		.first()
		.click();

	// A blank name is a Setup issue that blocks the Roll and Run tabs.
	await page.getByLabel('Challenge name').fill('Browser check challenge');
	await page.getByText('Challenge name must not be blank.').waitFor({ state: 'detached' });

	// Switch tabs in the app instead of reloading, so the unsaved name cannot be lost. The tab stays
	// aria-disabled until Setup is valid, and a click before that does nothing, so wait for it.
	const openTab = async (name) => {
		const tab = page.getByRole('tab', { name });
		await page.locator(`[role=tab][aria-label="${name}"]:not([aria-disabled=true])`).waitFor();
		await tab.click();
	};
	await openTab('Roll');

	// Record every initiative result on the Roll tab so Run can generate a turn order. The player
	// turns get distinct values, so no tie needs resolving, and the one NPC rolls for itself.
	const playerTurns = page.getByLabel(/^Initiative for Player 1 - Turn \d+$/);
	await playerTurns.first().waitFor();
	const turnCount = await playerTurns.count();
	for (let index = 0; index < turnCount; index += 1) {
		await playerTurns.nth(index).fill(String(10 - index));
	}
	await page.getByRole('button', { name: 'Roll all remaining' }).click();

	// The Run tab only opens when Setup is valid, so reaching it proves the name and creatures are
	// accepted. The turn order stays ungenerated for the caller.
	await openTab('Run');
	await page.getByRole('button', { name: 'Generate turn order' }).waitFor();
	return { challengeId };
}

/**
 * @param {{ page: import('playwright').Page, baseUrl: string }} context Provided by `browser-check.mjs`.
 * @returns {Promise<{ challengeId: string }>} Values for `{challengeId}` in `--path`.
 */
export default function setup({ page, baseUrl }) {
	return populateChallenge(page, baseUrl);
}

/**
 * Setup script for `browser-check.mjs --setup-script` in this repository. It creates a new
 * challenge through the UI and fills it with a faction, an NPC type, a player, an NPC, and a
 * turn for the player, so Setup, Roll, and Run have realistic content to check.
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
 * Creates and fills a challenge in the page's browser context. Challenges live in the
 * context's IndexedDB, so a later `page.goto` in the same context sees them.
 *
 * @param {import('playwright').Page} page A page in the context to seed.
 * @param {string} baseUrl Origin of the running app.
 * @returns {Promise<{ challengeId: string }>} The id of the new challenge.
 */
export async function populateChallenge(page, baseUrl) {
	await page.goto(`${baseUrl.replace(/\/$/, '')}/challenges`);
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
	return { challengeId };
}

/**
 * @param {{ page: import('playwright').Page, baseUrl: string }} context Provided by `browser-check.mjs`.
 * @returns {Promise<{ challengeId: string }>} Values for `{challengeId}` in `--path`.
 */
export default function setup({ page, baseUrl }) {
	return populateChallenge(page, baseUrl);
}

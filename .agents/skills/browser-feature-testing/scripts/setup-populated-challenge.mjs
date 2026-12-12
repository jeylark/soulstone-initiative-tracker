/**
 * Setup script for `browser-check.mjs --setup-script` in this repository. It creates a new
 * challenge through the UI and fills it with a name, a faction, an NPC type, a player, an NPC,
 * and their turns, including a static, a fixed-position, and two relative-position turns, then
 * records every initiative result. The challenge passes Setup validation,
 * so the Roll and Run tabs open, and Run can generate a turn order.
 *
 * The steps live in `e2e/populate-challenge.mjs`, which the E2E suite shares.
 *
 * Usage:
 *   node .agents/skills/browser-feature-testing/scripts/browser-check.mjs \
 *     --base-url http://localhost:5173 \
 *     --setup-script .agents/skills/browser-feature-testing/scripts/setup-populated-challenge.mjs \
 *     --path "/challenges/{challengeId}" --path "/challenges/{challengeId}?tab=roll"
 */

import { populateChallenge } from '../../../../e2e/populate-challenge.mjs';

/**
 * @param {{ page: import('playwright').Page, baseUrl: string }} context Provided by `browser-check.mjs`.
 * @returns {Promise<{ challengeId: string }>} Values for `{challengeId}` in `--path`.
 */
export default function setup({ page, baseUrl }) {
	return populateChallenge(page, baseUrl);
}

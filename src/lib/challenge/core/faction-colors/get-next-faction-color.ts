import FACTION_COLORS from './faction-colors';
import type { Faction, FactionColor } from '#lib/challenge';

/**
 * Chooses the first unused palette color, reusing the first option when all are taken.
 * @param factions Factions whose selected colors should be treated as already used.
 * @returns The preferred unused color, or the first palette color when all are used.
 */

export default function getNextFactionColor(
	factions: readonly Readonly<Pick<Faction, 'color'>>[]
): FactionColor {
	const usedColors = new Set(factions.map(({ color }) => color));
	return FACTION_COLORS.find(({ value }) => !usedColors.has(value))?.value ?? 'sapphire';
}

import FACTION_COLORS from './faction-colors';
import type { FactionColor } from '#lib/challenge';

/**
 * Checks whether a value is a supported faction color.
 * @param value Candidate value to check.
 * @returns `true` when the value is a member of the faction palette.
 */
export default function isFactionColor(value: unknown): value is FactionColor {
	return FACTION_COLORS.some((color) => color.value === value);
}

import type { Faction, FactionColor } from './model';

/** A named faction-color choice and its rendered swatch. */
interface FactionColorOption {
	/** Stable semantic identifier persisted in challenge data. */
	readonly value: FactionColor;
	/** Human-readable color name shown in the selector. */
	readonly label: string;
	/** Active hex color tuned for the light theme's surface. */
	readonly lightHex: string;
	/** Active hex color tuned for the dark theme's surface. */
	readonly darkHex: string;
	/** CSS `light-dark()` active color that follows the active theme's `color-scheme`. */
	readonly hex: string;
	/** Dimmed background tint for the light theme. */
	readonly lightDimmedHex: string;
	/** Dimmed background tint for the dark theme. */
	readonly darkDimmedHex: string;
	/** CSS `light-dark()` dimmed tint that follows the active theme's `color-scheme`. */
	readonly dimmedHex: string;
}

/**
 * Builds a palette option whose CSS color switches with the active theme.
 * @param value Stable semantic identifier.
 * @param label Human-readable name.
 * @param lightHex Active hex color for the light theme.
 * @param darkHex Active hex color for the dark theme.
 * @param lightDimmedHex Dimmed background tint for the light theme.
 * @param darkDimmedHex Dimmed background tint for the dark theme.
 * @returns The complete palette option.
 */
function color(
	value: FactionColor,
	label: string,
	lightHex: string,
	darkHex: string,
	lightDimmedHex: string,
	darkDimmedHex: string
): FactionColorOption {
	return {
		value,
		label,
		lightHex,
		darkHex,
		hex: `light-dark(${lightHex}, ${darkHex})`,
		lightDimmedHex,
		darkDimmedHex,
		dimmedHex: `light-dark(${lightDimmedHex}, ${darkDimmedHex})`
	};
}

/** Palette of supported faction colors in default-selection preference order. */
export const FACTION_COLORS: readonly FactionColorOption[] = [
	color('sapphire', 'Sapphire', '#1d34f2', '#cee6ff', '#dbdffd', '#455168'),
	color('vermilion', 'Vermilion', '#500c0c', '#fc3900', '#e3d8d8', '#512426'),
	color('slate', 'Slate', '#222a40', '#6f97c0', '#dcdde0', '#2c3d58'),
	color('amber', 'Amber', '#c7810e', '#e3a16a', '#f6ebd8', '#4b3f41'),
	color('violet', 'Violet', '#620ea5', '#a25aff', '#e6d8f1', '#3a2d68'),
	color('teal', 'Teal', '#1a8258', '#8af7c3', '#daebe4', '#335658'),
	color('magenta', 'Magenta', '#ef19b2', '#d75471', '#fcdaf3', '#472b43'),
	color('gold', 'Gold', '#705207', '#fee445', '#e8e3d7', '#525138')
];

/**
 * Checks whether a value is a supported faction color.
 * @param value Candidate value to check.
 * @returns `true` when the value is a member of the faction palette.
 */
export function isFactionColor(value: unknown): value is FactionColor {
	return FACTION_COLORS.some((color) => color.value === value);
}

/**
 * Chooses the first unused palette color, reusing the first option when all are taken.
 * @param factions Factions whose selected colors should be treated as already used.
 * @returns The preferred unused color, or the first palette color when all are used.
 */
export function getNextFactionColor(
	factions: readonly Readonly<Pick<Faction, 'color'>>[]
): FactionColor {
	const usedColors = new Set(factions.map(({ color }) => color));
	return FACTION_COLORS.find(({ value }) => !usedColors.has(value))?.value ?? 'sapphire';
}

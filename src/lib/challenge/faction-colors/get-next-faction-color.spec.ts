import { describe, expect, it } from 'vitest';
import FACTION_COLORS from './faction-colors';
import getNextFactionColor from './get-next-faction-color';

describe('getNextFactionColor', () => {
	it('chooses the first palette color when no factions exist', () => {
		expect(getNextFactionColor([])).toBe('sapphire');
	});

	it('chooses the first unused color in palette order', () => {
		expect(getNextFactionColor([{ color: 'sapphire' }])).toBe('vermilion');
	});

	it('reuses the first palette color when all colors are used', () => {
		const factions = FACTION_COLORS.map(({ value }) => ({ color: value }));

		expect(getNextFactionColor(factions)).toBe('sapphire');
	});
});

import { describe, expect, it } from 'vitest';
import FACTION_COLORS from './faction-colors';
import isFactionColor from './is-faction-color';

describe('isFactionColor', () => {
	it.each(FACTION_COLORS.map(({ value }) => value))('accepts supported color %s', (value) => {
		expect(isFactionColor(value)).toBe(true);
	});

	it.each(['blue', 'green', 'red', 'pink', 'olive', 'ultraviolet', '', null, undefined, 1])(
		'rejects unsupported color %s',
		(value) => {
			expect(isFactionColor(value)).toBe(false);
		}
	);
});

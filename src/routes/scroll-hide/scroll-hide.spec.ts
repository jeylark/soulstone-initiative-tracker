import { describe, expect, it } from 'vitest';
import { nextHeaderOffset } from './next-header-offset.ts';

const base = { offset: 0, scrollY: 100, previousScrollY: 100, maxOffset: 40 };

describe('nextHeaderOffset', () => {
	it('increases the offset when scrolling down', () => {
		expect(nextHeaderOffset({ ...base, scrollY: 110, previousScrollY: 100 })).toBe(10);
		expect(nextHeaderOffset({ ...base, offset: 10, scrollY: 125, previousScrollY: 110 })).toBe(25);
	});

	it('decreases the offset toward zero when scrolling up', () => {
		expect(nextHeaderOffset({ ...base, offset: 30, scrollY: 90, previousScrollY: 100 })).toBe(20);
		expect(nextHeaderOffset({ ...base, offset: 5, scrollY: 50, previousScrollY: 100 })).toBe(0);
	});

	it('clamps the offset to the maximum', () => {
		expect(nextHeaderOffset({ ...base, offset: 30, scrollY: 200, previousScrollY: 100 })).toBe(40);
	});

	it('resets the offset when at or above the top of the page', () => {
		expect(nextHeaderOffset({ ...base, offset: 30, scrollY: 0, previousScrollY: 20 })).toBe(0);
		expect(nextHeaderOffset({ ...base, offset: 30, scrollY: -25, previousScrollY: 0 })).toBe(0);
	});

	it('keeps the offset when the scroll position is unchanged', () => {
		expect(nextHeaderOffset({ ...base, offset: 17 })).toBe(17);
	});

	it('returns zero when the header has no height to hide', () => {
		expect(nextHeaderOffset({ ...base, maxOffset: 0, scrollY: 300, previousScrollY: 100 })).toBe(0);
	});

	it('clamps an offset that exceeds a shrunken maximum', () => {
		expect(nextHeaderOffset({ ...base, offset: 50, maxOffset: 40 })).toBe(40);
	});
});

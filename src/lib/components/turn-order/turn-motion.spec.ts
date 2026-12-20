import { describe, expect, it } from 'vitest';
import { cubicOut } from 'svelte/easing';
import getTurnMotionParameters from './get-turn-motion-parameters';

describe('turn motion', () => {
	it('uses a 250 ms ease-out animation when reduced motion is not preferred', () => {
		const query: Record<string, unknown> = {};
		query['matches'] = false;
		const matchMedia = () => query as unknown as MediaQueryList;

		expect(getTurnMotionParameters(matchMedia)).toEqual({
			duration: 250,
			easing: cubicOut
		});
	});

	it('uses a 0 ms duration when reduced motion is preferred', () => {
		const query: Record<string, unknown> = {};
		query['matches'] = true;
		const matchMedia = () => query as unknown as MediaQueryList;

		expect(getTurnMotionParameters(matchMedia)).toEqual({
			duration: 0,
			easing: cubicOut
		});
	});

	it('uses the 250 ms animation when matchMedia is missing', () => {
		expect(getTurnMotionParameters(undefined)).toEqual({
			duration: 250,
			easing: cubicOut
		});
	});
});

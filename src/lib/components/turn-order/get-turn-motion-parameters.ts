import type { FlipParams } from 'svelte/animate';
import { cubicOut } from 'svelte/easing';

const TURN_MOTION_DURATION_MS = 250;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

type MatchMedia = (query: string) => MediaQueryList;

function getBrowserMatchMedia(): MatchMedia | undefined {
	return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
		? window.matchMedia.bind(window)
		: undefined;
}

/** Returns the turn-list FLIP parameters for the current reduced-motion preference. */
export default function getTurnMotionParameters(
	matchMedia: MatchMedia | undefined = getBrowserMatchMedia()
): FlipParams {
	if (!matchMedia) {
		return { duration: TURN_MOTION_DURATION_MS, easing: cubicOut };
	}

	const query = matchMedia(REDUCED_MOTION_QUERY) as unknown as Record<string, unknown>;
	return {
		duration: query['matches'] === true ? 0 : TURN_MOTION_DURATION_MS,
		easing: cubicOut
	};
}

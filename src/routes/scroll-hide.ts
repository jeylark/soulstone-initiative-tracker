export interface HeaderOffsetInput {
	/** Current upward translation of the header in pixels. */
	readonly offset: number;
	readonly scrollY: number;
	readonly previousScrollY: number;
	/** Largest offset allowed, normally the measured header height. */
	readonly maxOffset: number;
}

/**
 * Returns the header's upward translation after a scroll event. The offset follows the scroll
 * distance one to one, is clamped to `[0, maxOffset]`, and resets at the top of the page
 * (including negative overscroll values).
 */
export const nextHeaderOffset = ({
	offset,
	scrollY,
	previousScrollY,
	maxOffset
}: HeaderOffsetInput): number => {
	if (scrollY <= 0) return 0;
	return Math.min(Math.max(offset + (scrollY - previousScrollY), 0), Math.max(maxOffset, 0));
};

import type HeaderOffsetInput from './header-offset-input';

/**
 * Returns the header's upward translation after a scroll event. The offset follows the scroll
 * distance one to one, is clamped to `[0, maxOffset]`, and resets at the top of the page
 * (including negative overscroll values).
 */

const nextHeaderOffset = ({
	offset,
	scrollY,
	previousScrollY,
	maxOffset
}: HeaderOffsetInput): number => {
	if (scrollY <= 0) return 0;
	return Math.min(Math.max(offset + (scrollY - previousScrollY), 0), Math.max(maxOffset, 0));
};

export default nextHeaderOffset;

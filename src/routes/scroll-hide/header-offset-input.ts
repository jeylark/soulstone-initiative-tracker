export default interface HeaderOffsetInput {
	/** Current upward translation of the header in pixels. */
	readonly offset: number;
	readonly scrollY: number;
	readonly previousScrollY: number;
	/** Largest offset allowed, normally the measured header height. */
	readonly maxOffset: number;
}

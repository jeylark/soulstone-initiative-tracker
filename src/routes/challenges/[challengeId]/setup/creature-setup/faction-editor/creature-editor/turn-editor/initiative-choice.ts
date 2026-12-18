/** Initiative placement choices exposed by the turn editor. */
type InitiativeChoice =
	/** Calculate initiative in the app. */
	| 'roll-app'
	/** Enter an initiative result manually. */
	| 'roll-manual'
	/** Use a fixed initiative value. */
	| 'static'
	/** Place the turn at a fixed position from the top. */
	| 'fixed-top'
	/** Place the turn at a fixed position from the bottom. */
	| 'fixed-bottom'
	/** Place the turn before another turn. */
	| 'relative-before'
	/** Place the turn after another turn. */
	| 'relative-after';

	export type { InitiativeChoice as default };
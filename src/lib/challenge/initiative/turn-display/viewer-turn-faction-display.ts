import type { Faction } from '#lib/data';

/** Minimal faction details needed to display one viewer-visible turn. */
export default interface ViewerTurnFactionDisplay {
	/** Faction name shown as the turn-card title. */
	readonly name: string;
	/** Faction color used to tint the turn card. */
	readonly color: Faction['color'];
}

import type ViewerTurnFactionDisplay from './viewer-turn-faction-display';

/** Display metadata retained for a viewer-visible turn. */
export default interface ViewerTurnDisplay {
	/** Faction title and color, or undefined when the faction is missing. */
	readonly faction: ViewerTurnFactionDisplay | undefined;
	/** Creature label shown on the turn card. */
	readonly label: string;
	/** Whether the card should be styled as hidden; viewer entries are never hidden. */
	readonly isHidden: false;
}

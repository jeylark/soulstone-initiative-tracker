import type FactionColor from './faction-color';
import type StableId from './stable-id';

/** Group used to organize creatures in a challenge's turn order. */

export default interface Faction {
	/** Unique faction identifier. */
	id: StableId;
	/** Faction's display name. */
	name: string;
	/** Palette color selected to identify this faction. */
	color: FactionColor;
}

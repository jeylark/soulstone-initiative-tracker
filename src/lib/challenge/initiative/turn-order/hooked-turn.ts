import type { StableId } from '#lib/data';

type FixedTurn = {
	readonly id: StableId;
	readonly kind: 'fixed-position';
	readonly from: 'top' | 'bottom';
	readonly position: number;
};

type RelativeTurn = {
	readonly id: StableId;
	readonly kind: 'relative-position';
	readonly relation: 'before' | 'after';
	readonly index?: number;
	readonly targetTurnId: StableId;
};

type HookedTurn = FixedTurn | RelativeTurn;

export type { HookedTurn as default };

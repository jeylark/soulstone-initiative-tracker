import { describe, expect, it } from 'vitest';
import migrateVersion1 from './migrate-version-1';

describe('version 1 challenge data migration', () => {
	it('changes only the version, retaining drafts, raw records, dates and run state', () => {
		const source = {
			formatVersion: 1,
			challenges: [
				{
					id: 'challenge-id',
					createdAt: new Date('2026-01-01T00:00:00.000Z'),
					fairnessWeight: -1,
					creatures: [{ id: 'creature-id', turns: [{ id: 'turn-id' }] }],
					runState: {
						initiativeResults: { ['turn-id']: 9 },
						generatedTurnOrder: [{ kind: 'turn', turnId: 'turn-id' }, { kind: 'spawn' }]
					}
				},
				{ name: 'Unreadable', creatures: null }
			],
			unknownField: 'preserved'
		};
		const original = structuredClone(source);

		expect(migrateVersion1(source)).toEqual({ ...original, formatVersion: '0.1.1' });
		expect(source).toEqual(original);
	});

	it.each([
		null,
		[],
		{ formatVersion: 1, challenges: null },
		{ formatVersion: 2, challenges: [] },
		{ challenges: [] }
	])('rejects unsafe source envelopes without modifying them: %j', (source) => {
		const original = structuredClone(source);
		expect(() => migrateVersion1(source)).toThrow();
		expect(source).toEqual(original);
	});
});

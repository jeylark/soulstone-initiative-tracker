import { describe, expect, it } from 'vitest';
import { migrateVersion0_1_1 } from './migration';

describe('version 0.1.1 challenge data migration', () => {
	it('maps every legacy faction color to a unique new identifier', () => {
		const source = {
			formatVersion: '0.1.1',
			challenges: [
				{
					id: 'challenge-id',
					factions: [
						{ id: 'faction-blue', color: 'blue' },
						{ id: 'faction-red', color: 'red' },
						{ id: 'faction-green', color: 'green' },
						{ id: 'faction-amber', color: 'amber' },
						{ id: 'faction-violet', color: 'violet' },
						{ id: 'faction-teal', color: 'teal' },
						{ id: 'faction-pink', color: 'pink' },
						{ id: 'faction-olive', color: 'olive' }
					],
					runState: {
						initiativeResults: { turnId: 9 },
						tieDecisions: [['turnId']],
						generatedTurnOrder: [{ kind: 'turn', turnId: 'turnId' }, { kind: 'spawn' }]
					}
				},
				{ name: 'Unreadable', creatures: null, factions: [{ color: 'unknown' }] }
			],
			unknownField: 'preserved'
		};
		const original = structuredClone(source);
		const migrated = migrateVersion0_1_1(source);

		expect(migrated).toEqual({
			...source,
			formatVersion: '0.2.0',
			challenges: [
				{
					...source.challenges[0],
					factions: [
						{ id: 'faction-blue', color: 'sapphire' },
						{ id: 'faction-red', color: 'vermilion' },
						{ id: 'faction-green', color: 'slate' },
						{ id: 'faction-amber', color: 'amber' },
						{ id: 'faction-violet', color: 'violet' },
						{ id: 'faction-teal', color: 'teal' },
						{ id: 'faction-pink', color: 'magenta' },
						{ id: 'faction-olive', color: 'gold' }
					]
				},
				source.challenges[1]
			]
		});
		expect(new Set(migrated.challenges[0]?.factions.map(({ color }) => color)).size).toBe(8);
		expect(source).toEqual(original);
	});

	it.each([
		null,
		[],
		{ formatVersion: '0.1.0', challenges: [] },
		{ formatVersion: '0.1.1', challenges: null },
		{ challenges: [] }
	])('rejects unsafe source envelopes without modifying them: %j', (source) => {
		const original = structuredClone(source);
		expect(() => migrateVersion0_1_1(source)).toThrow();
		expect(source).toEqual(original);
	});
});

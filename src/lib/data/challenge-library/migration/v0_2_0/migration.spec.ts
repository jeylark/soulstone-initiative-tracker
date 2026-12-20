import { describe, expect, it } from 'vitest';
import migrateVersion020 from './migrate-version-0-2-0';

describe('version 0.2.0 challenge data migration', () => {
	it('marks existing challenges unfinished without modifying the source', () => {
		const source = {
			formatVersion: '0.2.0',
			challenges: [
				{ name: 'Saved', isFinished: true },
				{ name: 'Unreadable', creatures: null }
			]
		};
		const original = structuredClone(source);

		expect(migrateVersion020(source)).toEqual({
			formatVersion: '0.2.1',
			challenges: [
				{ name: 'Saved', isFinished: false },
				{ name: 'Unreadable', creatures: null, isFinished: false }
			]
		});
		expect(source).toEqual(original);
	});

	it.each([null, [], { formatVersion: '0.2.0', challenges: null }, { challenges: [] }])(
		'rejects unsafe source envelopes without modifying them: %j',
		(source) => {
			const original = structuredClone(source);
			expect(() => migrateVersion020(source)).toThrow();
			expect(source).toEqual(original);
		}
	);
});

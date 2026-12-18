import { describe, expect, it } from 'vitest';
import { getChallengeFormat, migrateChallengeFormat } from './format-migration';

describe('challenge format migration', () => {
	it('detects and migrates a version 1 library to the current format', () => {
		const source = {
			formatVersion: 1,
			challenges: [{ name: 'Unmodified', factions: [{ color: 'blue' }] }]
		};
		expect(getChallengeFormat(source)).toBe('legacy');
		expect(migrateChallengeFormat(source)).toEqual({
			formatVersion: '0.2.1',
			challenges: [{ name: 'Unmodified', factions: [{ color: 'sapphire' }], isFinished: false }]
		});
		expect(source.formatVersion).toBe(1);
		expect(source.challenges[0]?.factions[0]?.color).toBe('blue');
	});

	it('migrates a library already at format 0.1.1', () => {
		const source = {
			formatVersion: '0.1.1',
			challenges: [{ factions: [{ color: 'green' }] }]
		};
		expect(getChallengeFormat(source)).toBe('legacy');
		expect(migrateChallengeFormat(source)).toEqual({
			formatVersion: '0.2.1',
			challenges: [{ factions: [{ color: 'slate' }], isFinished: false }]
		});
	});

	it('recognizes the current version without migration', () => {
		const source = { formatVersion: '0.2.1', challenges: [] };
		expect(getChallengeFormat(source)).toBe('current');
		expect(migrateChallengeFormat(source)).toEqual(source);
	});

	it('migrates a library already at format 0.2.0', () => {
		const source = { formatVersion: '0.2.0', challenges: [{ name: 'Saved' }] };
		expect(getChallengeFormat(source)).toBe('legacy');
		expect(migrateChallengeFormat(source)).toEqual({
			formatVersion: '0.2.1',
			challenges: [{ name: 'Saved', isFinished: false }]
		});
	});

	it.each([2, '0.1.0', '0.1.2', 'invalid', null])(
		'rejects unsupported version %j',
		(formatVersion) => {
			expect(() => getChallengeFormat({ formatVersion, challenges: [] })).toThrow(
				/unsupported.*version/i
			);
		}
	);

	it('rejects malformed envelopes', () => {
		expect(() => getChallengeFormat(null)).toThrow(/library/i);
		expect(() => migrateChallengeFormat({ formatVersion: 1, challenges: null })).toThrow();
	});
});

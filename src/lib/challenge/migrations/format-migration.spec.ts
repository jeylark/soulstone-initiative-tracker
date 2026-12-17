import { describe, expect, it } from 'vitest';
import { getChallengeFormat, migrateChallengeFormat } from './format-migration';

describe('challenge format migration', () => {
	it('detects and migrates a version 1 library to the current format', () => {
		const source = { formatVersion: 1, challenges: [{ name: 'Unmodified' }] };
		expect(getChallengeFormat(source)).toBe('legacy');
		expect(migrateChallengeFormat(source)).toEqual({
			formatVersion: '0.1.1',
			challenges: source.challenges
		});
		expect(source.formatVersion).toBe(1);
	});

	it('recognizes the current version without migration', () => {
		const source = { formatVersion: '0.1.1', challenges: [] };
		expect(getChallengeFormat(source)).toBe('current');
		expect(migrateChallengeFormat(source)).toEqual(source);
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

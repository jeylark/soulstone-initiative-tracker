import { describe, expect, it } from 'vitest';
import { CHALLENGE_FORMAT_VERSION } from '#lib/data';
import parseChallengeLibraryJson from './parse-challenge-library-json';
import jsonFilesTestSupport from './json-files-test-support';

const { library } = jsonFilesTestSupport;

describe('parseChallengeLibraryJson', () => {
	it('loads a whole library from JSON', () => {
		const parsedLibrary = parseChallengeLibraryJson(JSON.stringify(library));

		expect(parsedLibrary).toEqual(library);
		expect(parsedLibrary.challenges[0]?.createdAt).toBeInstanceOf(Date);
		expect(parsedLibrary.challenges[0]?.updatedAt).toBeInstanceOf(Date);
	});

	it('reports malformed JSON explicitly', () => {
		expect(() => parseChallengeLibraryJson('{')).toThrowError(
			expect.objectContaining({ code: 'invalid-json' })
		);
	});

	it('reports validation issues for malformed library data', () => {
		const invalidJson = JSON.stringify({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: null
		});

		expect(() => parseChallengeLibraryJson(invalidJson)).toThrowError(
			expect.objectContaining({
				code: 'invalid-library',
				issues: expect.arrayContaining([expect.objectContaining({ path: '$.challenges' })])
			})
		);
	});

	it('rejects unsupported format versions without returning data', () => {
		const invalidJson = JSON.stringify({ ...library, formatVersion: 2 });

		expect(() => parseChallengeLibraryJson(invalidJson)).toThrowError(
			expect.objectContaining({
				code: 'unsupported-version',
				issues: [{ path: '$.formatVersion', message: 'Unsupported challenge library version.' }]
			})
		);
	});
});

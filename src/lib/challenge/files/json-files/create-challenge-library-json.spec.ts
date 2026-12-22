import { describe, expect, it } from 'vitest';
import createChallengeLibraryJson from './create-challenge-library-json';
import jsonFilesTestSupport from './json-files-test-support';

const { library } = jsonFilesTestSupport;

describe('createChallengeLibraryJson', () => {
	it('serializes a whole library as readable, versioned JSON', () => {
		const json = createChallengeLibraryJson(library);

		expect(json).toContain('\n  "formatVersion": "0.2.1"');
		expect(JSON.parse(json).challenges[0]).toMatchObject({
			createdAt: library.challenges[0]?.createdAt.toISOString(),
			updatedAt: library.challenges[0]?.updatedAt.toISOString(),
			isFinished: false
		});
		expect(JSON.parse(json).challenges[0]).not.toHaveProperty('initiativeRollModes');
		expect(JSON.parse(json).challenges[0].creatures[0].turns[0].initiative).toEqual({
			kind: 'roll',
			mode: 'manual'
		});
		expect(JSON.parse(json).challenges[0].factions[0].color).toBe('sapphire');
	});

	it('does not export unmodeled session credentials', () => {
		const libraryWithCredential = { ...library, viewerCode: 'not-for-export' };

		expect(createChallengeLibraryJson(libraryWithCredential)).not.toContain('not-for-export');
	});
});

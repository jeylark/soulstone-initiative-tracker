import { describe, expect, it } from 'vitest';
import createChallengeJson from './create-challenge-json';
import { createUuid } from '#lib/common';
import jsonFilesTestSupport from './json-files-test-support';

const { firstChallengeId, library } = jsonFilesTestSupport;

describe('createChallengeJson', () => {
	it('exports a single challenge as a single-challenge file', () => {
		const challengeFile = JSON.parse(createChallengeJson(library, firstChallengeId));

		expect(challengeFile.challenges).toHaveLength(1);
		expect(challengeFile.challenges[0]).toMatchObject({
			id: firstChallengeId,
			createdAt: library.challenges[0]?.createdAt.toISOString()
		});
	});

	it('rejects exporting a challenge that does not exist', () => {
		expect(() => createChallengeJson(library, createUuid())).toThrowError(
			expect.objectContaining({ code: 'challenge-not-found' })
		);
	});
});

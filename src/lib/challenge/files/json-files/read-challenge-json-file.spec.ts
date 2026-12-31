import { describe, expect, it } from 'vitest';
import { CHALLENGE_FORMAT_VERSION } from '#lib/data';
import readChallengeJsonFile from './read-challenge-json-file';
import jsonFilesTestSupport from './json-files-test-support';

const { createChallenge, firstChallengeId, library } = jsonFilesTestSupport;

describe('readChallengeJsonFile', () => {
	it('requires confirmation for a single-challenge legacy file and preserves run state', async () => {
		const source = { formatVersion: 1, challenges: [library.challenges[0]] };
		const file = new File([JSON.stringify(source)], 'legacy-challenge.json');
		await expect(readChallengeJsonFile(file, async () => false)).rejects.toMatchObject({
			code: 'migration-declined'
		});
		await expect(readChallengeJsonFile(file, async () => true)).resolves.toMatchObject({
			content: { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [library.challenges[0]] },
			isPartial: false
		});
	});

	it('reads a single challenge JSON file with an explicit complete result', async () => {
		const file = new File(
			[
				JSON.stringify({
					formatVersion: CHALLENGE_FORMAT_VERSION,
					challenges: [library.challenges[0]]
				})
			],
			'challenge.json',
			{ type: 'application/json' }
		);

		await expect(readChallengeJsonFile(file)).resolves.toEqual({
			content: {
				formatVersion: CHALLENGE_FORMAT_VERSION,
				challenges: [library.challenges[0]]
			},
			unreadableFields: [],
			isPartial: false
		});
	});

	it('returns recoverable content and unreadable fields for a partial read', async () => {
		const challenge = createChallenge(firstChallengeId, 'Aria', 'The Old Keep');
		const partialFile = new File(
			[
				JSON.stringify({
					formatVersion: CHALLENGE_FORMAT_VERSION,
					challenges: [{ ...challenge, id: 'invalid-id' }]
				})
			],
			'challenge.json',
			{ type: 'application/json' }
		);

		await expect(readChallengeJsonFile(partialFile)).resolves.toEqual({
			content: {
				formatVersion: CHALLENGE_FORMAT_VERSION,
				challenges: []
			},
			unreadableFields: [expect.objectContaining({ path: '$.challenges[0].id' })],
			isPartial: true
		});
	});

	it.each([
		['malformed JSON', '{', 'invalid-json'],
		[
			'an unsupported version',
			JSON.stringify({ ...library, formatVersion: 2 }),
			'unsupported-version'
		]
	])('rejects a single-challenge file with %s', async (description, json, code) => {
		const file = new File([json], 'challenge.json', { type: 'application/json' });

		await expect(readChallengeJsonFile(file)).rejects.toMatchObject({ code });
	});

	it('rejects a corrupt gzip single-challenge file', async () => {
		const file = new File([new Uint8Array([0x1f, 0x8b, 0x00, 0x01])], 'broken.json.gz');

		await expect(readChallengeJsonFile(file)).rejects.toMatchObject({ code: 'file-read-failed' });
	});

	it('rejects an empty file', async () => {
		await expect(readChallengeJsonFile(new File([], 'empty.json'))).rejects.toMatchObject({
			code: 'invalid-json'
		});
	});
});

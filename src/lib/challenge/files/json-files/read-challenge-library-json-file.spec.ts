import { describe, expect, it, vi } from 'vitest';
import { CHALLENGE_FORMAT_VERSION } from '#lib/data';
import readChallengeLibraryJsonFile from './read-challenge-library-json-file';
import jsonFilesTestSupport from './json-files-test-support';

const { library } = jsonFilesTestSupport;

describe('readChallengeLibraryJsonFile', () => {
	it('reads JSON library files', async () => {
		const file = new File([JSON.stringify(library)], 'backup.json', {
			type: 'application/json'
		});

		await expect(readChallengeLibraryJsonFile(file)).resolves.toEqual(library);
	});

	it('requires confirmation before migrating a legacy file', async () => {
		const source = {
			...library,
			formatVersion: 1,
			challenges: library.challenges.map((challenge) => ({
				...challenge,
				factions: challenge.factions.map((faction) => ({ ...faction, color: 'blue' }))
			}))
		};
		const file = new File([JSON.stringify(source)], 'legacy.json');
		const confirmMigration = vi.fn(async () => false);
		await expect(readChallengeLibraryJsonFile(file, confirmMigration)).rejects.toMatchObject({
			code: 'migration-declined'
		});
		expect(confirmMigration).toHaveBeenCalledOnce();
		confirmMigration.mockResolvedValue(true);
		await expect(readChallengeLibraryJsonFile(file, confirmMigration)).resolves.toEqual(library);
	});

	it('does not silently migrate a legacy file without a confirmation callback', async () => {
		const file = new File([JSON.stringify({ ...library, formatVersion: 1 })], 'legacy.json');
		await expect(readChallengeLibraryJsonFile(file)).rejects.toMatchObject({
			code: 'migration-required'
		});
	});

	it('maps legacy faction colors when migrating a format 0.1.1 library file', async () => {
		const challenge = library.challenges[0];
		const source = {
			formatVersion: '0.1.1',
			challenges: [
				{
					...challenge,
					factions: [{ ...challenge?.factions[0], color: 'blue' }]
				}
			]
		};
		const file = new File([JSON.stringify(source)], 'legacy.json');

		await expect(readChallengeLibraryJsonFile(file, async () => true)).resolves.toMatchObject({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [{ factions: [{ color: 'sapphire' }] }]
		});
	});

	it('initializes completion state when migrating a format 0.2.0 library file', async () => {
		const source = {
			formatVersion: '0.2.0',
			challenges: [{ ...library.challenges[0], isFinished: true }]
		};
		const file = new File([JSON.stringify(source)], 'legacy.json');

		await expect(readChallengeLibraryJsonFile(file, async () => true)).resolves.toMatchObject({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [{ isFinished: false }]
		});
	});

	it('reads existing gzip backups', async () => {
		const source = new Response(JSON.stringify(library)).body;
		expect(source).not.toBeNull();
		const compressedBody = new Response(source!.pipeThrough(new CompressionStream('gzip')));
		const gzipFile = new File([await compressedBody.arrayBuffer()], 'backup.json.gz');

		await expect(readChallengeLibraryJsonFile(gzipFile)).resolves.toEqual(library);
	});

	it('rejects a corrupt gzip file', async () => {
		const file = new File([new Uint8Array([0x1f, 0x8b, 0x00, 0x01])], 'broken.json.gz');

		await expect(readChallengeLibraryJsonFile(file)).rejects.toMatchObject({
			code: 'file-read-failed'
		});
	});

	it.each([
		['malformed JSON', '{', 'invalid-json'],
		[
			'an unsupported version',
			JSON.stringify({ ...library, formatVersion: 2 }),
			'unsupported-version'
		],
		[
			'a malformed challenge list',
			JSON.stringify({ formatVersion: CHALLENGE_FORMAT_VERSION, challenges: null }),
			'invalid-library'
		],
		['a non-object document', '[]', 'invalid-library']
	])('rejects a library file with %s without returning data', async (description, json, code) => {
		const file = new File([json], 'backup.json', { type: 'application/json' });

		await expect(readChallengeLibraryJsonFile(file)).rejects.toMatchObject({ code });
	});

	it('rejects an empty file', async () => {
		await expect(readChallengeLibraryJsonFile(new File([], 'empty.json'))).rejects.toMatchObject({
			code: 'invalid-json'
		});
	});
});

import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import {
	CHALLENGE_FORMAT_VERSION,
	type Challenge,
	type ChallengeLibrary,
	type StableId
} from '#lib/data';
import { createUuid } from '#lib/common';
import parseChallengeLibraryJson from './parse-challenge-library-json';
import createChallengeLibraryJson from './create-challenge-library-json';
import downloadChallengeLibraryJson from './download-challenge-library-json';
import downloadLegacyChallengeLibraryJson from './download-legacy-challenge-library-json';
import createChallengeJson from './create-challenge-json';
import parseChallengeJson from './parse-challenge-json';
import downloadChallengeJson from './download-challenge-json';
import readChallengeLibraryJsonFile from './read-challenge-library-json-file';
import readChallengeJsonFile from './read-challenge-json-file';
import ChallengeJsonFileError from './challenge-json-file-error';

const firstChallengeId = createUuid();
const secondChallengeId = createUuid();

function createChallenge(id: StableId, characterName: string, name: string): Challenge {
	const factionId = createUuid();
	const turnId = createUuid();

	return {
		id,
		name,
		createdAt: new Date('2025-01-02T03:04:05.000Z'),
		updatedAt: new Date('2025-01-02T03:04:05.000Z'),
		factions: [{ id: factionId, name: 'Adventurers', color: 'sapphire' }],
		npcTypes: [],
		fairnessWeight: 3,
		isFinished: false,
		creatures: [
			{
				id: createUuid(),
				kind: 'character',
				name: characterName,
				initiativeStat: 4,
				factionId,
				isHidden: false,
				turns: [{ id: turnId, initiative: { kind: 'roll', mode: 'manual' } }]
			}
		],
		runState: {
			initiativeResults: { [turnId]: 12 },
			generatedTurnOrder: [{ kind: 'turn', turnId }, { kind: 'spawn' }]
		}
	};
}

const library: ChallengeLibrary = {
	formatVersion: CHALLENGE_FORMAT_VERSION,
	challenges: [
		createChallenge(firstChallengeId, 'Aria', 'The Old Keep'),
		createChallenge(secondChallengeId, 'Bram', 'The Sunken Vault')
	]
};

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function stubObjectUrl(
	createObjectUrl: (blob: Blob) => string,
	revokeObjectUrl: (url: string) => void
): void {
	const urlConstructor = class extends URL {};
	Reflect.set(urlConstructor, 'createObjectURL', createObjectUrl);
	Reflect.set(urlConstructor, 'revokeObjectURL', revokeObjectUrl);
	vi.stubGlobal('URL', urlConstructor);
}

describe('challenge and library JSON files', () => {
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

	it('loads a whole library from JSON', () => {
		const json = createChallengeLibraryJson(library);

		const parsedLibrary = parseChallengeLibraryJson(json);

		expect(parsedLibrary).toEqual(library);
		expect(parsedLibrary.challenges[0]?.createdAt).toBeInstanceOf(Date);
		expect(parsedLibrary.challenges[0]?.updatedAt).toBeInstanceOf(Date);
	});

	it('exports a single challenge as a single-challenge file', () => {
		const json = createChallengeJson(library, firstChallengeId);
		const challengeFile = JSON.parse(json);

		expect(challengeFile.challenges[0].createdAt).toBe(
			library.challenges[0]?.createdAt.toISOString()
		);
		expect(parseChallengeJson(json).challenges).toEqual([library.challenges[0]]);
	});

	it('rejects challenge files containing more than one challenge', () => {
		const json = createChallengeLibraryJson(library);

		expect(() => parseChallengeJson(json)).toThrow(ChallengeJsonFileError);
	});

	it('reports malformed JSON explicitly', () => {
		expect(() => parseChallengeLibraryJson('{')).toThrowError(
			expect.objectContaining({
				code: 'invalid-json'
			})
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

	it('reads JSON library files', async () => {
		const file = new File([createChallengeLibraryJson(library)], 'backup.json', {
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
					factions: [{ ...challenge.factions[0], color: 'blue' }]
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
		const file = new File([createChallengeJson(library, firstChallengeId)], 'challenge.json', {
			type: 'application/json'
		});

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
		const partialFile = new File(
			[
				JSON.stringify({
					formatVersion: CHALLENGE_FORMAT_VERSION,
					challenges: [{ ...library.challenges[0], id: 'invalid-id' }]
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

	it('downloads a challenge as a plain JSON file', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:challenge');
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(createObjectUrl, revokeObjectUrl);
		const downloadedFileNames: string[] = [];
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			const anchor = document.querySelector<HTMLAnchorElement>('a[download]');
			if (anchor) downloadedFileNames.push(anchor.download);
		});

		await downloadChallengeJson(library, firstChallengeId);

		expect(createObjectUrl).toHaveBeenCalledOnce();
		expect(click).toHaveBeenCalledOnce();
		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:challenge');
		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		expect(blob.type).toBe('application/json');
		expect(await blob.text()).toBe(createChallengeJson(library, firstChallengeId));
		expect(downloadedFileNames).toEqual(['the-old-keep.json']);
	});

	it('downloads a complete library backup as a plain JSON file', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:library');
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(createObjectUrl, revokeObjectUrl);
		const downloadedFileNames: string[] = [];
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			const anchor = document.querySelector<HTMLAnchorElement>('a[download]');
			if (anchor) downloadedFileNames.push(anchor.download);
		});

		await downloadChallengeLibraryJson(library);

		expect(createObjectUrl).toHaveBeenCalledOnce();
		expect(click).toHaveBeenCalledOnce();
		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:library');
		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		expect(blob.type).toBe('application/json');
		expect(await blob.text()).toBe(createChallengeLibraryJson(library));
		expect(downloadedFileNames).toEqual(['soulstone-challenge-library.json']);
	});

	it('backs up the original version and unreadable records before migration', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:legacy');
		stubObjectUrl(createObjectUrl, vi.fn());
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const source = {
			formatVersion: 1,
			challenges: [{ name: 'Unreadable', creatures: null }]
		};
		await downloadLegacyChallengeLibraryJson(source);
		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		expect(JSON.parse(await blob.text())).toEqual(source);
	});

	it('refuses to create a lossy version 1 backup', async () => {
		await expect(
			downloadLegacyChallengeLibraryJson({ formatVersion: 1, challenges: [{ value: NaN }] })
		).rejects.toMatchObject({ code: 'invalid-library' });
	});

	it('refuses to back up unsupported values without discarding them', async () => {
		const cases = [
			{ value: undefined },
			{ value: Infinity },
			{ value: new Map([['key', 'value']]) },
			{ value: new Date('2026-01-01T00:00:00.000Z') },
			{ createdAt: '2026-01-01T00:00:00.000Z' }
		];
		for (const record of cases) {
			await expect(
				downloadLegacyChallengeLibraryJson({ formatVersion: 1, challenges: [record] })
			).rejects.toMatchObject({ code: 'invalid-library' });
		}
	});

	it('reads existing gzip backups after switching downloads to plain JSON', async () => {
		const source = new Response(createChallengeLibraryJson(library)).body;
		assert(source);
		const compressedBody = new Response(source.pipeThrough(new CompressionStream('gzip')));
		const gzipFile = new File([await compressedBody.arrayBuffer()], 'backup.json.gz');

		await expect(readChallengeLibraryJsonFile(gzipFile)).resolves.toEqual(library);
	});

	it('downloads library JSON without gzip compression', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:json');
		stubObjectUrl(createObjectUrl, vi.fn());
		const downloadedFileNames: string[] = [];
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			const anchor = document.querySelector<HTMLAnchorElement>('a[download]');
			if (anchor) downloadedFileNames.push(anchor.download);
		});

		await downloadChallengeLibraryJson(library);

		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		const bytes = new Uint8Array(await blob.arrayBuffer());
		expect([bytes[0], bytes[1]]).not.toEqual([0x1f, 0x8b]);
		expect(blob.type).toBe('application/json');
		expect(downloadedFileNames[0]).toBe('soulstone-challenge-library.json');
		await expect(readChallengeLibraryJsonFile(new File([bytes], 'backup.json'))).resolves.toEqual(
			library
		);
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
		]
	])('rejects a single-challenge file with %s', async (description, json, code) => {
		const file = new File([json], 'challenge.json', { type: 'application/json' });

		await expect(readChallengeJsonFile(file)).rejects.toMatchObject({ code });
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

	it('rejects a corrupt gzip single-challenge file', async () => {
		const file = new File([new Uint8Array([0x1f, 0x8b, 0x00, 0x01])], 'broken.json.gz');

		await expect(readChallengeJsonFile(file)).rejects.toMatchObject({ code: 'file-read-failed' });
	});

	it('rejects an empty file', async () => {
		await expect(readChallengeJsonFile(new File([], 'empty.json'))).rejects.toMatchObject({
			code: 'invalid-json'
		});
		await expect(readChallengeLibraryJsonFile(new File([], 'empty.json'))).rejects.toMatchObject({
			code: 'invalid-json'
		});
	});

	it('does not start a download for an invalid library or a missing challenge', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:unused');
		stubObjectUrl(createObjectUrl, vi.fn());
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

		await expect(
			downloadChallengeLibraryJson({ ...library, formatVersion: 2 })
		).rejects.toBeInstanceOf(ChallengeJsonFileError);
		await expect(downloadChallengeJson(library, createUuid())).rejects.toMatchObject({
			code: 'challenge-not-found'
		});

		expect(createObjectUrl).not.toHaveBeenCalled();
		expect(click).not.toHaveBeenCalled();
	});

	it('reports a failed download and still cleans up the link and object URL', async () => {
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(() => 'blob:failing', revokeObjectUrl);
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			throw new Error('Blocked');
		});

		await expect(downloadChallengeLibraryJson(library)).rejects.toMatchObject({
			code: 'download-failed'
		});

		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:failing');
		expect(document.querySelector('a[download]')).toBeNull();
	});

	it('reports an unavailable browser download API', async () => {
		const urlConstructor = class extends URL {};
		Reflect.set(urlConstructor, 'createObjectURL', undefined);
		vi.stubGlobal('URL', urlConstructor);

		await expect(downloadChallengeLibraryJson(library)).rejects.toMatchObject({
			code: 'browser-unavailable'
		});
	});

	it('rejects exporting a challenge that does not exist', () => {
		expect(() => createChallengeJson(library, createUuid())).toThrowError(
			expect.objectContaining({ code: 'challenge-not-found' })
		);
	});
});

import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CHALLENGE_FORMAT_VERSION,
	validateChallengeLibrary,
	type ChallengeLibrary,
	loadChallengeLibrary,
	saveChallengeLibrary
} from '#lib/data';
import { createUuid } from '#lib/common';
import { createChallengeJson, readChallengeJsonFile } from '#lib/challenge';
import prepareChallengeImport from './prepare-challenge-import';
import ChallengeImportError from './challenge-import-error';
import challengeFilesTestSupport from './challenge-files-test-support';

const {
	['DATABASE_NAME']: databaseName,
	challengeId,
	createChallenge,
	emptyLibrary,
	library,
	factionId,
	creatureId,
	turnId,
	secondTurnId
} = challengeFilesTestSupport;
let indexedDbFactory: IDBFactory;

function deleteDatabase(): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = indexedDbFactory.deleteDatabase(databaseName);
		request.onsuccess = () => resolve();
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('Deleting the test database was blocked.'));
	});
}

function createJsonFile(json: string): File {
	return new File([json], 'challenge.json', { type: 'application/json' });
}

async function readChallengeFile(json: string) {
	return readChallengeJsonFile(createJsonFile(json));
}

beforeEach(async () => {
	indexedDbFactory = new IDBFactory();
	await deleteDatabase();
});

afterEach(async () => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	await deleteDatabase();
});

describe('challenge file workflows', () => {
	it('assigns fresh IDs to every copied entity even without local identity collisions', async () => {
		const readResult = await readChallengeFile(createChallengeJson(library, challengeId));
		const copied = prepareChallengeImport(emptyLibrary, readResult, {
			resolution: 'copy'
		}).challenge;
		expect(copied.id).not.toBe(challengeId);
		expect(copied.factions[0]?.id).not.toBe(factionId);
		expect(copied.creatures[0]?.id).not.toBe(creatureId);
		expect(copied.creatures[0]?.turns[0]?.id).not.toBe(turnId);
		expect(copied.creatures[0]?.turns[1]?.id).not.toBe(secondTurnId);
		expect(
			validateChallengeLibrary({ formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [copied] })
				.isValid
		).toBe(true);
	});

	it('prepares a single challenge import without persisting it', async () => {
		const readResult = await readChallengeFile(createChallengeJson(library, challengeId));
		const preparedImport = prepareChallengeImport(emptyLibrary, readResult);

		expect(preparedImport.challenge).toEqual(library.challenges[0]);
		expect(preparedImport.library).toEqual(library);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(emptyLibrary);
		await saveChallengeLibrary(preparedImport.library, indexedDbFactory);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(library);
	});

	it('round-trips finite setup-invalid values in a challenge file', async () => {
		const challenge = createChallenge();
		challenge.fairnessWeight = -1;
		const character = challenge.creatures[0];
		if (character?.kind === 'character') character.initiativeStat = 0;
		const invalidSetupLibrary = { ...library, challenges: [challenge] };
		const readResult = await readChallengeFile(
			createChallengeJson(invalidSetupLibrary, challenge.id)
		);

		const preparedImport = prepareChallengeImport(emptyLibrary, readResult);

		expect(preparedImport.challenge).toEqual(challenge);
	});

	it('requires confirmation for a partially invalid file and rejects it without a valid challenge', async () => {
		const partialFile = createJsonFile(
			JSON.stringify({
				...library,
				challenges: [{ ...library.challenges[0], id: 'invalid-id' }]
			})
		);

		const readResult = await readChallengeJsonFile(partialFile);

		expect(() => prepareChallengeImport(emptyLibrary, readResult)).toThrow(
			expect.objectContaining({
				code: 'partial-import-required',
				issues: [expect.objectContaining({ path: '$.challenges[0].id' })]
			})
		);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: []
		});

		expect(() =>
			prepareChallengeImport(emptyLibrary, readResult, { partialImport: 'import-valid' })
		).toThrow(expect.objectContaining({ code: 'no-importable-data' }));
	});

	it('rejects partial imports when the caller chooses to abort', async () => {
		const partialFile = createJsonFile(
			JSON.stringify({
				...library,
				challenges: [{ ...library.challenges[0], id: 'invalid-id' }]
			})
		);

		const readResult = await readChallengeJsonFile(partialFile);

		expect(() =>
			prepareChallengeImport(emptyLibrary, readResult, { partialImport: 'abort' })
		).toThrow(expect.objectContaining({ code: 'partial-import-aborted' }));
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: []
		});
	});

	it('requires an explicit choice when the challenge ID already exists', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);
		const readResult = await readChallengeFile(createChallengeJson(library, challengeId));

		expect(() => prepareChallengeImport(library, readResult)).toThrow(
			expect.objectContaining({ code: 'challenge-conflict', challengeId })
		);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(library);
	});

	it('does not replace a challenge that is active', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);
		const replacement = { ...library, challenges: [createChallenge(challengeId, 'Updated')] };
		const readResult = await readChallengeFile(createChallengeJson(replacement, challengeId));

		expect(() =>
			prepareChallengeImport(library, readResult, {
				resolution: 'replace',
				activeChallengeIds: new Set([challengeId])
			})
		).toThrow(ChallengeImportError);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(library);
	});

	it('replaces an inactive matching challenge', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);
		const replacement = { ...library, challenges: [createChallenge(challengeId, 'Updated')] };

		const readResult = await readChallengeFile(createChallengeJson(replacement, challengeId));
		const preparedImport = prepareChallengeImport(library, readResult, {
			resolution: 'replace',
			activeChallengeIds: new Set()
		});

		expect(preparedImport.challenge.name).toBe('Updated');
		await saveChallengeLibrary(preparedImport.library, indexedDbFactory);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(replacement);
	});

	it('imports a copy with fresh IDs and preserved references and run state', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);

		const readResult = await readChallengeFile(createChallengeJson(library, challengeId));
		const copyStartedAt = new Date();
		const preparedImport = prepareChallengeImport(library, readResult, {
			resolution: 'copy'
		});
		const copiedChallenge = preparedImport.challenge;
		await saveChallengeLibrary(preparedImport.library, indexedDbFactory);
		const updatedLibrary = await loadChallengeLibrary(indexedDbFactory);
		const validation = validateChallengeLibrary(updatedLibrary);

		expect(copiedChallenge.id).not.toBe(challengeId);
		expect(copiedChallenge.factions[0]?.color).toBe('sapphire');
		expect(copiedChallenge.createdAt).not.toBe(library.challenges[0]?.createdAt);
		expect(copiedChallenge.updatedAt).not.toBe(library.challenges[0]?.updatedAt);
		expect(copiedChallenge.createdAt.getTime()).toBeGreaterThanOrEqual(copyStartedAt.getTime());
		expect(copiedChallenge.updatedAt.getTime()).toBe(copiedChallenge.createdAt.getTime());
		expect(copiedChallenge.createdAt).not.toBe(copiedChallenge.updatedAt);
		expect(copiedChallenge.creatures[0]?.id).not.toBe(creatureId);
		expect(copiedChallenge.creatures[0]?.isHidden).toBe(true);
		expect(copiedChallenge.creatures[0]?.turns[0]?.id).not.toBe(turnId);
		expect(copiedChallenge.runState?.initiativeResults).toEqual({
			[copiedChallenge.creatures[0]?.turns[1]?.id ?? '']: 13
		});
		expect(copiedChallenge.creatures[0]?.turns[0]?.initiative).toMatchObject({
			kind: 'relative-position',
			index: 1,
			targetTurnId: copiedChallenge.creatures[0]?.turns[1]?.id
		});
		expect(copiedChallenge.runState?.tieDecisions).toEqual([
			[copiedChallenge.creatures[0]?.turns[1]?.id, copiedChallenge.creatures[0]?.turns[0]?.id]
		]);
		expect(copiedChallenge.runState?.generatedTurnOrder).toEqual([
			{ kind: 'turn', turnId: copiedChallenge.creatures[0]?.turns[0]?.id },
			{ kind: 'turn', turnId: copiedChallenge.creatures[0]?.turns[1]?.id },
			{ kind: 'spawn' }
		]);
		expect(copiedChallenge.runState?.undoableRotations).toBe(1);
		expect(updatedLibrary.challenges).toHaveLength(2);
		expect(updatedLibrary.challenges[0]?.createdAt).toBeInstanceOf(Date);
		expect(updatedLibrary.challenges[1]?.createdAt).toBeInstanceOf(Date);
		expect(validation.isValid).toBe(true);
	});

	it('remaps Spawn editing references when importing a copy', async () => {
		const editing = createChallenge();
		editing.npcTypes = [{ id: createUuid(), name: 'Skeleton', initiativeStat: 2 }];
		editing.runState = {
			initiativeResults: { [secondTurnId]: 13 },
			generatedTurnOrder: [{ kind: 'spawn' }],
			spawnEdit: {
				newCreatureIds: [creatureId],
				newNpcTypeIds: [editing.npcTypes[0].id],
				newTurnIds: [turnId],
				lockedInitiativeTurnIds: [secondTurnId]
			}
		};
		const editingLibrary: ChallengeLibrary = {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [editing]
		};

		const readResult = await readChallengeFile(createChallengeJson(editingLibrary, challengeId));
		const copy = prepareChallengeImport(library, readResult, { resolution: 'copy' }).challenge;

		expect(copy.runState?.spawnEdit).toEqual({
			newCreatureIds: [copy.creatures[0]?.id],
			newNpcTypeIds: [copy.npcTypes[0]?.id],
			newTurnIds: [copy.creatures[0]?.turns[0]?.id],
			lockedInitiativeTurnIds: [copy.creatures[0]?.turns[1]?.id]
		});
		expect(copy.runState?.spawnEdit?.newCreatureIds[0]).not.toBe(creatureId);
		expect(copy.runState?.generatedTurnOrder).toEqual([{ kind: 'spawn' }]);
		expect(
			validateChallengeLibrary({ formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [copy] })
				.isValid
		).toBe(true);
	});

	it('round-trips Spawn editing state through a JSON file', async () => {
		const editing = createChallenge();
		editing.runState = {
			initiativeResults: { [secondTurnId]: 13 },
			generatedTurnOrder: [{ kind: 'spawn' }],
			spawnEdit: {
				newCreatureIds: [],
				newNpcTypeIds: [],
				newTurnIds: [turnId],
				lockedInitiativeTurnIds: [secondTurnId]
			}
		};
		const editingLibrary: ChallengeLibrary = {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [editing]
		};

		const readResult = await readChallengeFile(createChallengeJson(editingLibrary, challengeId));
		const imported = prepareChallengeImport(emptyLibrary, readResult, {
			resolution: 'replace',
			activeChallengeIds: new Set()
		}).challenge;

		expect(imported.runState?.spawnEdit).toEqual(editing.runState.spawnEdit);
	});

	it('copies only modeled fields when preparing existing challenges for an import', async () => {
		const challengeWithExtraFields = {
			...library.challenges[0],
			privateChallengeField: 'not-for-copy',
			creatures: library.challenges[0].creatures.map((creature) => ({
				...creature,
				privateCreatureField: 'not-for-copy'
			}))
		};
		const libraryWithExtraFields = {
			...library,
			challenges: [challengeWithExtraFields]
		};
		const readResult = await readChallengeFile(createChallengeJson(library, challengeId));

		const preparedImport = prepareChallengeImport(libraryWithExtraFields, readResult, {
			resolution: 'copy'
		});
		const copiedChallenge = preparedImport.library.challenges[0];

		expect(copiedChallenge).not.toHaveProperty('privateChallengeField');
		expect(copiedChallenge?.creatures[0]).not.toHaveProperty('privateCreatureField');
	});
});

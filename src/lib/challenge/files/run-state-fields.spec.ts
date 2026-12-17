import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
	CHALLENGE_FORMAT_VERSION,
	type Challenge,
	type ChallengeLibrary,
	type ChallengeRunState
} from '../core/model';
import { sanitizeChallengeLibraryData } from '../core/raw-sanitizer';
import { createUuid } from '../core/uuid';
import { validateChallengeLibrary } from '../core/validation';
import { loadChallengeLibrary, saveChallengeLibrary } from '../storage/storage';
import { copyChallenge } from './challenge-copy';
import { prepareChallengeImport } from './challenge-files';
import { createChallengeJson, readChallengeJsonFile } from './json-files';

const factionId = createUuid();
const creatureId = createUuid();
const firstTurnId = createUuid();
const secondTurnId = createUuid();

// `satisfies Required<...>` makes the type checker reject this object when a field is added to
// `ChallengeRunState`. Add the new field here, and each pipeline below then has to carry it.
const fullRunState = {
	initiativeResults: { [firstTurnId]: 12, [secondTurnId]: 12 },
	generatedTurnOrder: [
		{ kind: 'spawn' },
		{ kind: 'turn', turnId: firstTurnId },
		{ kind: 'turn', turnId: secondTurnId }
	],
	spawnCount: 2,
	undoableRotations: 1,
	tieDecisions: [[secondTurnId, firstTurnId]],
	spawnEdit: {
		newCreatureIds: [creatureId],
		newNpcTypeIds: [],
		newTurnIds: [secondTurnId],
		lockedInitiativeTurnIds: [firstTurnId]
	}
} satisfies Required<ChallengeRunState>;

function createChallenge(): Challenge {
	return {
		id: createUuid(),
		name: 'Run state fields',
		createdAt: new Date('2025-01-02T03:04:05.000Z'),
		updatedAt: new Date('2025-01-02T03:04:05.000Z'),
		factions: [{ id: factionId, name: 'Adventurers', color: 'sapphire' }],
		npcTypes: [],
		fairnessWeight: 3,
		isFinished: false,
		creatures: [
			{
				id: creatureId,
				kind: 'character',
				name: 'Aria',
				factionId,
				isHidden: false,
				turns: [
					{ id: firstTurnId, initiative: { kind: 'roll', mode: 'manual' } },
					{ id: secondTurnId, initiative: { kind: 'roll', mode: 'manual' } }
				]
			}
		],
		runState: structuredClone(fullRunState) as ChallengeRunState
	};
}

function fieldNames(runState: object | undefined): string[] {
	return Object.keys(runState ?? {}).sort();
}

const expectedFieldNames = fieldNames(fullRunState);

describe('run state fields', () => {
	it('starts from a valid challenge that sets every run state field', () => {
		const library: ChallengeLibrary = {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [createChallenge()]
		};

		expect(validateChallengeLibrary(library).isValid).toBe(true);
		expect(fieldNames(createChallenge().runState)).toEqual(expectedFieldNames);
	});

	it('keeps every field when sanitizing raw library data', () => {
		const library = { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [createChallenge()] };

		const sanitized = sanitizeChallengeLibraryData(library) as ChallengeLibrary;

		expect(sanitized.challenges[0]?.runState).toEqual(fullRunState);
	});

	it('keeps every field when copying a challenge', () => {
		const copy = copyChallenge(createChallenge());

		expect(copy.runState).toEqual(fullRunState);
	});

	it('keeps every field through a JSON file and an import that replaces', async () => {
		const challenge = createChallenge();
		const library: ChallengeLibrary = {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [challenge]
		};
		const readResult = await readChallengeJsonFile(
			new File([createChallengeJson(library, challenge.id)], 'challenge.json')
		);

		const imported = prepareChallengeImport(
			{ formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [] },
			readResult,
			{
				resolution: 'replace',
				activeChallengeIds: new Set()
			}
		).challenge;

		expect(imported.runState).toEqual(fullRunState);
	});

	it('keeps every field when an import creates a copy with fresh IDs', async () => {
		const challenge = createChallenge();
		const library: ChallengeLibrary = {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [challenge]
		};
		const readResult = await readChallengeJsonFile(
			new File([createChallengeJson(library, challenge.id)], 'challenge.json')
		);

		const copy = prepareChallengeImport(library, readResult, { resolution: 'copy' }).challenge;

		expect(fieldNames(copy.runState)).toEqual(expectedFieldNames);
		expect(copy.runState?.spawnCount).toBe(fullRunState.spawnCount);
		expect(copy.runState?.undoableRotations).toBe(fullRunState.undoableRotations);
	});

	it('keeps every field through saved storage', async () => {
		const factory = new IDBFactory();
		const library: ChallengeLibrary = {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [createChallenge()]
		};

		await saveChallengeLibrary(library, factory);
		const loaded = await loadChallengeLibrary(factory);

		expect(loaded.challenges[0]?.runState).toEqual(fullRunState);
	});
});

import { createUuid } from '#lib/common';
import {
	CHALLENGE_FORMAT_VERSION,
	type Challenge,
	type ChallengeLibrary,
	type StableId
} from '#lib/data';
import { vi } from 'vitest';

const DATABASE_NAME = 'soulstone-challenge-library';
const challengeId = createUuid();
const factionId = createUuid();
const creatureId = createUuid();
const turnId = createUuid();
const secondTurnId = createUuid();

function createChallenge(id: StableId = challengeId, name = 'The Old Keep'): Challenge {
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
				id: creatureId,
				kind: 'character',
				name: 'Aria',
				initiativeStat: 2,
				factionId,
				isHidden: true,
				turns: [
					{
						id: turnId,
						initiative: {
							kind: 'relative-position',
							relation: 'before',
							index: 1,
							targetTurnId: secondTurnId
						}
					},
					{ id: secondTurnId, initiative: { kind: 'roll', mode: 'app' } }
				]
			}
		],
		runState: {
			initiativeResults: { [secondTurnId]: 13 },
			tieDecisions: [[secondTurnId, turnId]],
			undoableRotations: 1,
			generatedTurnOrder: [
				{ kind: 'turn', turnId },
				{ kind: 'turn', turnId: secondTurnId },
				{ kind: 'spawn' }
			]
		}
	};
}

const library: ChallengeLibrary = {
	formatVersion: CHALLENGE_FORMAT_VERSION,
	challenges: [createChallenge()]
};
const emptyLibrary: ChallengeLibrary = { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [] };

function stubObjectUrl(
	createObjectUrl: (blob: Blob) => string,
	revokeObjectUrl: (url: string) => void
): void {
	const urlConstructor = class extends URL {};
	Reflect.set(urlConstructor, 'createObjectURL', createObjectUrl);
	Reflect.set(urlConstructor, 'revokeObjectURL', revokeObjectUrl);
	vi.stubGlobal('URL', urlConstructor);
}

const challengeFilesTestSupport = {
	['DATABASE_NAME']: DATABASE_NAME,
	challengeId,
	factionId,
	creatureId,
	turnId,
	secondTurnId,
	createChallenge,
	library,
	emptyLibrary,
	stubObjectUrl
};

export { challengeFilesTestSupport as default };

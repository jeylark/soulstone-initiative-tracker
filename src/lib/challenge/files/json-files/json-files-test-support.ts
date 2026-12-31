import {
	CHALLENGE_FORMAT_VERSION,
	type Challenge,
	type ChallengeLibrary,
	type StableId
} from '#lib/data';
import { createUuid } from '#lib/common';
import { vi } from 'vitest';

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

function stubObjectUrl(
	createObjectUrl: (blob: Blob) => string,
	revokeObjectUrl: (url: string) => void
): void {
	const urlConstructor = class extends URL {};
	Reflect.set(urlConstructor, 'createObjectURL', createObjectUrl);
	Reflect.set(urlConstructor, 'revokeObjectURL', revokeObjectUrl);
	vi.stubGlobal('URL', urlConstructor);
}

const jsonFilesTestSupport = { firstChallengeId, library, createChallenge, stubObjectUrl };

export { jsonFilesTestSupport as default };

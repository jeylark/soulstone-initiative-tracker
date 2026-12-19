import type { Challenge, StableId } from '#lib/challenge';
import createSetupChallenge from './create-setup-challenge';

/** Creates a valid running challenge paused at Spawn with one locked character turn. */
export default function createSpawnEditChallenge(): Challenge {
	const challenge = createSetupChallenge();
	const turnId = '00000000-0000-4000-8000-000000000012' as StableId;
	challenge.name = 'Spawn edit';
	challenge.creatures = [
		{
			id: '00000000-0000-4000-8000-000000000013' as StableId,
			kind: 'character',
			name: 'Aria',
			factionId: challenge.factions[0]!.id,
			isHidden: false,
			turns: [{ id: turnId, initiative: { kind: 'roll', mode: 'manual' } }]
		}
	];
	challenge.runState = {
		initiativeResults: { [turnId]: 12 },
		generatedTurnOrder: [{ kind: 'spawn' }],
		spawnCount: 2,
		spawnEdit: {
			newCreatureIds: [],
			newNpcTypeIds: [],
			newTurnIds: [],
			lockedInitiativeTurnIds: [turnId]
		}
	};
	return challenge;
}

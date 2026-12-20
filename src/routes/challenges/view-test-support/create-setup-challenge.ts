import type { Challenge, StableId } from '#lib/data';
import setupChallengeId from './setup-challenge-id';

export default function createSetupChallenge(): Challenge {
	const createdAt = new Date('2026-01-01T00:00:00.000Z');
	return {
		id: setupChallengeId,
		name: '',
		createdAt,
		updatedAt: createdAt,
		factions: [
			{
				id: '00000000-0000-4000-8000-000000000002' as StableId,
				name: 'Players',
				color: 'sapphire'
			},
			{
				id: '00000000-0000-4000-8000-000000000003' as StableId,
				name: 'Enemies',
				color: 'vermilion'
			}
		],
		npcTypes: [],
		fairnessWeight: 3,
		isFinished: false,
		creatures: []
	};
}

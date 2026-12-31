import { describe, expect, it } from 'vitest';
import { createUuid } from '#lib/common';
import type Challenge from '../challenge';
import { type StableId } from '../challenge';
import getChallengeSetupIssues from './get-challenge-setup-issues';

function createChallenge(): { challenge: Challenge; turnId: StableId } {
	const challengeId = createUuid();
	const factionId = createUuid();
	const creatureId = createUuid();
	const turnId = createUuid();

	return {
		turnId,
		challenge: {
			id: challengeId,
			name: 'Setup validation',
			createdAt: new Date('2026-01-01T00:00:00.000Z'),
			updatedAt: new Date('2026-01-01T00:00:00.000Z'),
			factions: [{ id: factionId, name: 'Players', color: 'sapphire' }],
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
					turns: [{ id: turnId, initiative: { kind: 'roll', mode: 'manual' } }]
				}
			],
			runState: { initiativeResults: { [turnId]: -1 } }
		}
	};
}

describe('getChallengeSetupIssues', () => {
	it('collects missing references and invalid saved progress as repairable Setup issues', () => {
		const { challenge, turnId } = createChallenge();
		challenge.creatures[0]!.factionId = createUuid();

		expect(getChallengeSetupIssues(challenge)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ path: '$.creatures[0].factionId' }),
				expect.objectContaining({ path: `$.runState.initiativeResults.${turnId}` })
			])
		);
		challenge.creatures[0]!.factionId = challenge.factions[0]!.id;
		delete challenge.runState;
		expect(getChallengeSetupIssues(challenge)).toEqual([]);
	});
});

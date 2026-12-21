import { describe, expect, it } from 'vitest';
import { createUuid } from '#lib/common';
import { CHALLENGE_FORMAT_VERSION } from '#lib/data';
import copyChallengeSettings from './copy-challenge-settings';
import challengeFilesTestSupport from './challenge-files-test-support';

const { createChallenge, factionId, secondTurnId, turnId } = challengeFilesTestSupport;

describe('copyChallengeSettings', () => {
	it('copies setup settings with fresh IDs and without run state', () => {
		const npcTypeId = createUuid();
		const npcCreatureId = createUuid();
		const npcTurnId = createUuid();
		const source = createChallenge();
		source.npcTypes = [{ id: npcTypeId, name: 'Skeleton', initiativeStat: 2 }];
		source.creatures.push({
			id: npcCreatureId,
			kind: 'npc',
			creatureTypeId: npcTypeId,
			identifier: 'A',
			factionId,
			isHidden: false,
			turns: [{ id: npcTurnId, initiative: { kind: 'static', value: 8 } }]
		});
		source.runState = {
			initiativeResults: { [secondTurnId]: 13, [npcTurnId]: 8 },
			tieDecisions: [[secondTurnId, turnId]],
			spawnCount: 2,
			undoableRotations: 3,
			spawnEdit: {
				newCreatureIds: [npcCreatureId],
				newNpcTypeIds: [npcTypeId],
				newTurnIds: [npcTurnId],
				lockedInitiativeTurnIds: [secondTurnId]
			},
			generatedTurnOrder: [{ kind: 'turn', turnId: secondTurnId }, { kind: 'spawn' }]
		};
		source.isFinished = true;
		const original = structuredClone(source);
		const copyStartedAt = Date.now();

		const copied = copyChallengeSettings(source, {
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [source]
		});
		const copyFinishedAt = Date.now();
		const sourceIds = [
			source.id,
			...source.factions.map(({ id }) => id),
			...source.npcTypes.map(({ id }) => id),
			...source.creatures.flatMap((creature) => [
				creature.id,
				...creature.turns.map(({ id }) => id)
			])
		];
		const copiedIds = [
			copied.id,
			...copied.factions.map(({ id }) => id),
			...copied.npcTypes.map(({ id }) => id),
			...copied.creatures.flatMap((creature) => [
				creature.id,
				...creature.turns.map(({ id }) => id)
			])
		];
		const copiedCharacter = copied.creatures.find((creature) => creature.kind === 'character');
		const copiedNpc = copied.creatures.find((creature) => creature.kind === 'npc');

		expect(copied.name).toBe(source.name);
		expect(copied.fairnessWeight).toBe(source.fairnessWeight);
		expect(copied.isFinished).toBe(false);
		expect(copied.factions[0]).toMatchObject({ name: 'Adventurers', color: 'sapphire' });
		expect(copied.npcTypes[0]).toMatchObject({ name: 'Skeleton', initiativeStat: 2 });
		expect(copiedCharacter).toMatchObject({
			kind: 'character',
			name: 'Aria',
			isHidden: true,
			factionId: copied.factions[0]?.id,
			turns: [
				{
					initiative: {
						kind: 'relative-position',
						relation: 'before',
						index: 1,
						targetTurnId:
							copiedCharacter?.kind === 'character' ? copiedCharacter.turns[1]?.id : undefined
					}
				},
				{ initiative: { kind: 'roll', mode: 'app' } }
			]
		});
		expect(copiedNpc).toMatchObject({
			kind: 'npc',
			creatureTypeId: copied.npcTypes[0]?.id,
			identifier: 'A',
			turns: [{ initiative: { kind: 'static', value: 8 } }]
		});
		expect(copiedIds).toHaveLength(sourceIds.length);
		expect(new Set(copiedIds).size).toBe(copiedIds.length);
		expect(copiedIds.some((id) => sourceIds.includes(id))).toBe(false);
		expect(copied.createdAt.getTime()).toBeGreaterThanOrEqual(copyStartedAt);
		expect(copied.createdAt.getTime()).toBeLessThanOrEqual(copyFinishedAt);
		expect(copied.updatedAt.getTime()).toBe(copied.createdAt.getTime());
		expect(copied.createdAt).not.toBe(copied.updatedAt);
		expect(copied).not.toHaveProperty('runState');
		expect(source).toEqual(original);
	});
});

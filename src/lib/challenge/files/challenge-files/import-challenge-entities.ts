import { type DeepReadonly } from '#lib/common';
import { type Challenge, type StableId } from '#lib/data';
import { createUuid, parseUuid } from '#lib/common';

function createUniqueId(usedIds: Set<string>): StableId {
	let id = createUuid();
	while (usedIds.has(id.toLowerCase())) id = createUuid();
	usedIds.add(id.toLowerCase());
	return id;
}

export default function importChallengeEntities(
	challenge: DeepReadonly<Challenge>,
	usedIds: Set<string>,
	options: Readonly<{ areIdsAlwaysFresh?: boolean; isRunStateIncluded?: boolean }> = {}
): Readonly<{
	challenge: Challenge;
}> {
	const entityIdMap = new Map<string, StableId>();
	const turnIdMap = new Map<string, StableId>();
	const mapId = (id: StableId): StableId => {
		const normalizedId = id.toLowerCase();
		const existing = entityIdMap.get(normalizedId);
		if (existing) return existing;
		const mappedId =
			options.areIdsAlwaysFresh || usedIds.has(normalizedId) ? createUniqueId(usedIds) : id;
		usedIds.add(mappedId.toLowerCase());
		entityIdMap.set(normalizedId, mappedId);
		return mappedId;
	};
	const mapEntityId = (id: string): StableId =>
		entityIdMap.get(id.toLowerCase()) ?? (id as StableId);
	const mapTurnId = (id: string): StableId => {
		const mappedId = turnIdMap.get(id.toLowerCase());
		if (mappedId) return mappedId;
		const parsedId = parseUuid(id);
		if (!parsedId) throw new Error('Validated turn reference is not a UUID.');
		return parsedId;
	};

	const challengeId = mapId(challenge.id);
	challenge.factions.forEach(({ id }) => mapId(id));
	challenge.npcTypes.forEach(({ id }) => mapId(id));
	challenge.creatures.forEach((creature) => {
		mapId(creature.id);
		creature.turns.forEach(({ id }) => {
			turnIdMap.set(id.toLowerCase(), mapId(id));
		});
	});

	const factions = challenge.factions.map(({ id, name, color }) => ({
		id: mapId(id),
		name,
		color
	}));
	const npcTypes = challenge.npcTypes.map(({ id, name, initiativeStat }) => ({
		id: mapId(id),
		name,
		initiativeStat
	}));
	const creatures = challenge.creatures.map((creature) => {
		const factionId = entityIdMap.get(creature.factionId.toLowerCase()) ?? creature.factionId;
		const turns = creature.turns.map((turn) => {
			const initiative =
				turn.initiative?.kind === 'relative-position'
					? {
							...turn.initiative,
							targetTurnId: mapTurnId(turn.initiative.targetTurnId)
						}
					: turn.initiative;
			return { ...turn, id: mapId(turn.id), initiative };
		});
		const creatureId = mapId(creature.id);
		if (creature.kind === 'character') return { ...creature, id: creatureId, factionId, turns };
		return {
			...creature,
			id: creatureId,
			factionId,
			creatureTypeId:
				entityIdMap.get(creature.creatureTypeId.toLowerCase()) ?? creature.creatureTypeId,
			turns
		};
	});

	const runState =
		options.isRunStateIncluded === false || challenge.runState === undefined
			? undefined
			: {
					initiativeResults: Object.fromEntries(
						Object.entries(challenge.runState.initiativeResults).map(([id, value]) => [
							mapTurnId(id),
							value
						])
					),
					...(challenge.runState.tieDecisions === undefined
						? {}
						: {
								tieDecisions: challenge.runState.tieDecisions.map((group) =>
									group.map((turnId) => mapTurnId(turnId))
								)
							}),
					...(challenge.runState.spawnCount === undefined
						? {}
						: { spawnCount: challenge.runState.spawnCount }),
					...(challenge.runState.undoableRotations === undefined
						? {}
						: { undoableRotations: challenge.runState.undoableRotations }),
					...(challenge.runState.spawnEdit === undefined
						? {}
						: {
								spawnEdit: {
									newCreatureIds: challenge.runState.spawnEdit.newCreatureIds.map(mapEntityId),
									newNpcTypeIds: challenge.runState.spawnEdit.newNpcTypeIds.map(mapEntityId),
									newTurnIds: challenge.runState.spawnEdit.newTurnIds.map(mapTurnId),
									lockedInitiativeTurnIds:
										challenge.runState.spawnEdit.lockedInitiativeTurnIds.map(mapTurnId)
								}
							}),
					...(challenge.runState.generatedTurnOrder === undefined
						? {}
						: {
								generatedTurnOrder: challenge.runState.generatedTurnOrder.map((entry) =>
									entry.kind === 'turn'
										? { kind: 'turn' as const, turnId: mapTurnId(entry.turnId) }
										: { kind: 'spawn' as const }
								)
							})
				};

	return {
		challenge: {
			id: challengeId,
			name: challenge.name,
			createdAt: new Date(challenge.createdAt.getTime()),
			updatedAt: new Date(challenge.updatedAt.getTime()),
			factions,
			npcTypes,
			fairnessWeight: challenge.fairnessWeight,
			isFinished: challenge.isFinished,
			creatures,
			...(runState === undefined ? {} : { runState })
		}
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Changes a version 0.2.0 library envelope to format 0.2.1 and initializes completion state.
 * @param value Untrusted original challenge-library data.
 * @returns A detached copy with unfinished challenges and the updated format marker.
 * @throws If the source is not a version 0.2.0 library with a challenges array.
 */
export default function migrateVersion020(value: unknown): Record<string, unknown> {
	if (!isRecord(value) || value.formatVersion !== '0.2.0' || !Array.isArray(value.challenges)) {
		throw new Error('Expected a version 0.2.0 challenge library with a challenges array.');
	}

	const challenges: unknown[] = structuredClone(value.challenges);
	return {
		...structuredClone(value),
		formatVersion: '0.2.1',
		challenges: challenges.map((challenge) =>
			isRecord(challenge) ? { ...challenge, isFinished: false } : challenge
		)
	};
}

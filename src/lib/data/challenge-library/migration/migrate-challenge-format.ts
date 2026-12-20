import getChallengeFormat from './get-challenge-format';
import ChallengeFormatError from './challenge-format-error';
import migrationSteps from './migration-steps';

/**
 * Applies the migration chain to a supported challenge-library envelope.
 * @param value Original library data.
 * @returns A detached current-format copy.
 * @throws If the format is unsupported or the source cannot be migrated.
 */
export default function migrateChallengeFormat(value: unknown): unknown {
	let result = structuredClone(value);
	const visited = new Set<number | string>();
	while (getChallengeFormat(result) === 'legacy') {
		if (typeof result !== 'object' || result === null || !('formatVersion' in result)) {
			throw new ChallengeFormatError('invalid-library', 'Expected a challenge library object.');
		}
		const formatVersion = result.formatVersion;
		const step = migrationSteps.find((entry) => entry.source === formatVersion);
		if (!step || visited.has(step.source)) {
			throw new ChallengeFormatError(
				'unsupported-version',
				'The challenge migration chain is invalid.'
			);
		}
		visited.add(step.source);
		result = step.migrate(result);
		if (
			typeof result !== 'object' ||
			result === null ||
			!('formatVersion' in result) ||
			result.formatVersion !== step.target
		) {
			throw new ChallengeFormatError(
				'invalid-library',
				'A challenge migration returned an unexpected version.'
			);
		}
	}
	return result;
}

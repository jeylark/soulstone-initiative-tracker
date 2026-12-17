import { migrateVersion1 } from './v1/migration';
import { migrateVersion011 } from './v0_1_1/migration';
import { migrateVersion020 } from './v0_2_0/migration';
import { CHALLENGE_FORMAT_VERSION } from '../core/model';

const migrationSteps: readonly Readonly<{
	source: number | string;
	target: number | string;
	migrate: (value: unknown) => unknown;
}>[] = [
	{ source: 1, target: '0.1.1', migrate: migrateVersion1 },
	{ source: '0.1.1', target: '0.2.0', migrate: migrateVersion011 },
	{ source: '0.2.0', target: '0.2.1', migrate: migrateVersion020 }
];

/** Whether data is current or requires migration. */
export type ChallengeFormat = 'legacy' | 'current';

/** A malformed or unsupported challenge-library envelope. */
export class ChallengeFormatError extends Error {
	/** Whether the envelope is malformed or has an unsupported version. */
	readonly code: 'invalid-library' | 'unsupported-version';

	/**
	 * @param code Category of the format error.
	 * @param message Explanation suitable for diagnostics.
	 */
	constructor(code: ChallengeFormatError['code'], message: string) {
		super(message);
		this.name = 'ChallengeFormatError';
		this.code = code;
	}
}

/**
 * Checks whether a library uses a recognized older format.
 * @param value Untrusted library envelope.
 * @returns Whether the envelope's version has a migration step.
 */
export function isLegacyChallengeFormat(value: unknown): boolean {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		'formatVersion' in value &&
		value.formatVersion !== CHALLENGE_FORMAT_VERSION &&
		migrationSteps.some((step) => step.source === value.formatVersion)
	);
}

/**
 * Identifies a supported challenge-library format without changing it.
 * @param value Untrusted library envelope.
 * @returns Whether the format is current or needs migration.
 * @throws {ChallengeFormatError} If the envelope or version is unsupported.
 */
export function getChallengeFormat(value: unknown): ChallengeFormat {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw new ChallengeFormatError('invalid-library', 'Expected a challenge library object.');
	}
	if (!('formatVersion' in value)) {
		throw new ChallengeFormatError('invalid-library', 'The challenge library version is missing.');
	}
	if (value.formatVersion === CHALLENGE_FORMAT_VERSION) return 'current';
	if (isLegacyChallengeFormat(value)) return 'legacy';
	throw new ChallengeFormatError(
		'unsupported-version',
		'Unsupported challenge library version. Use a compatible app version.'
	);
}

/**
 * Applies the migration chain to a supported challenge-library envelope.
 * @param value Original library data.
 * @returns A detached current-format copy.
 * @throws If the format is unsupported or the source cannot be migrated.
 */
export function migrateChallengeFormat(value: unknown): unknown {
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

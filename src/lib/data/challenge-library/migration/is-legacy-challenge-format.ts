import CHALLENGE_FORMAT_VERSION from './challenge-format-version';
import migrationSteps from './migration-steps';

/**
 * Checks whether a library uses a recognized older format.
 * @param value Untrusted library envelope.
 * @returns Whether the envelope's version has a migration step.
 */
export default function isLegacyChallengeFormat(value: unknown): boolean {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		'formatVersion' in value &&
		value.formatVersion !== CHALLENGE_FORMAT_VERSION &&
		migrationSteps.some((step) => step.source === value.formatVersion)
	);
}

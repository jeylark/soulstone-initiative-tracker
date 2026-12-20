import CHALLENGE_FORMAT_VERSION from './challenge-format-version';
import type ChallengeFormat from './challenge-format';
import ChallengeFormatError from './challenge-format-error';
import isLegacyChallengeFormat from './is-legacy-challenge-format';

/**
 * Identifies a supported challenge-library format without changing it.
 * @param value Untrusted library envelope.
 * @returns Whether the format is current or needs migration.
 * @throws {ChallengeFormatError} If the envelope or version is unsupported.
 */
export default function getChallengeFormat(value: unknown): ChallengeFormat {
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

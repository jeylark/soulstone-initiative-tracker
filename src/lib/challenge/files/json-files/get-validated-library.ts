import {
	CHALLENGE_FORMAT_VERSION,
	type ChallengeLibrary,
	validateChallengeLibrary
} from '#lib/challenge';
import ChallengeJsonFileError from './challenge-json-file-error';

export default function getValidatedLibrary(value: unknown): ChallengeLibrary {
	const result = validateChallengeLibrary(value);
	if (result.isValid) return result.value;

	const hasFormatVersion = typeof value === 'object' && value !== null && 'formatVersion' in value;
	const isUnsupportedVersion =
		hasFormatVersion &&
		result.issues.some((issue) => issue.path === '$.formatVersion') &&
		value.formatVersion !== CHALLENGE_FORMAT_VERSION;
	throw new ChallengeJsonFileError(
		isUnsupportedVersion ? 'unsupported-version' : 'invalid-library',
		isUnsupportedVersion
			? 'This file uses an unsupported format version. Use a compatible app version to open it.'
			: 'The challenge library file contains invalid data.',
		result.issues
	);
}

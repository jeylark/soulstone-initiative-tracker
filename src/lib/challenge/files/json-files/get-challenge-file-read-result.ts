import {
	CHALLENGE_FORMAT_VERSION,
	type ChallengeLibrary,
	validateChallengeLibrary,
	type ValidationIssue
} from '#lib/challenge';
import type ChallengeFileReadResult from './challenge-file-read-result';
import ChallengeJsonFileError from './challenge-json-file-error';
import isRecord from './is-record';
import sanitizeLibrary from './sanitize-library';

export default function getChallengeFileReadResult(value: unknown): ChallengeFileReadResult {
	if (!isRecord(value)) {
		throw new ChallengeJsonFileError('invalid-library', 'The challenge file is not an object.', [
			{ path: '$', message: 'Expected a challenge library object.' }
		]);
	}
	if (value.formatVersion !== CHALLENGE_FORMAT_VERSION) {
		throw new ChallengeJsonFileError(
			'unsupported-version',
			'This file uses an unsupported format version. Use a compatible app version to open it.',
			[{ path: '$.formatVersion', message: 'Unsupported challenge library version.' }]
		);
	}

	const issues: ValidationIssue[] = [];
	let challenge: ChallengeLibrary['challenges'][number] | undefined;
	if (!Array.isArray(value.challenges)) {
		issues.push({ path: '$.challenges', message: 'Expected an array.' });
	} else if (value.challenges.length !== 1) {
		issues.push({
			path: '$.challenges',
			message: 'A challenge file must contain exactly one challenge; challenge data was skipped.'
		});
	} else {
		const result = validateChallengeLibrary({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: value.challenges
		});
		if (!result.isValid) {
			issues.push(...result.issues);
		} else {
			challenge = result.value.challenges[0];
		}
	}

	const content = sanitizeLibrary({
		formatVersion: CHALLENGE_FORMAT_VERSION,
		challenges: challenge ? [challenge] : []
	});
	return {
		content,
		unreadableFields: issues,
		isPartial: issues.length > 0
	};
}

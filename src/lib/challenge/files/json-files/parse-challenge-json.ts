import { type ChallengeLibrary } from '#lib/challenge';
import ChallengeJsonFileError from './challenge-json-file-error';
import parseLibrary from './parse-library';

/**
 * Parses a JSON document containing exactly one challenge.
 * @param json JSON text to parse.
 * @returns The validated single-challenge library.
 * @throws {ChallengeJsonFileError} If the JSON or library is invalid, the version is unsupported,
 * or the document does not contain exactly one challenge.
 */

export default function parseChallengeJson(json: string): ChallengeLibrary {
	const library = parseLibrary(json);
	if (library.challenges.length !== 1) {
		throw new ChallengeJsonFileError(
			'invalid-challenge-file',
			'A challenge file must contain exactly one challenge.'
		);
	}
	return library;
}

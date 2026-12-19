import { type ChallengeLibrary } from '#lib/challenge';
import parseLibrary from './parse-library';

/**
 * Parses and validates a complete challenge-library backup.
 * @param json JSON text to parse.
 * @returns The validated challenge library.
 * @throws {ChallengeJsonFileError} If the JSON is malformed, invalid, or uses an unsupported version.
 */

export default function parseChallengeLibraryJson(json: string): ChallengeLibrary {
	return parseLibrary(json);
}

import serializeLibrary from './serialize-library';
import getValidatedLibrary from './get-validated-library';

/**
 * Creates a readable, versioned JSON backup of the complete challenge library.
 * @param value Candidate library data to validate and serialize.
 * @returns Pretty-printed JSON containing only modeled library fields.
 * @throws {ChallengeJsonFileError} If the value is invalid or cannot be serialized.
 */

export default function createChallengeLibraryJson(value: unknown): string {
	return serializeLibrary(getValidatedLibrary(value));
}

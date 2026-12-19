import { type ChallengeLibrary } from '#lib/challenge';
import getValidatedLibrary from './get-validated-library';
import parseJson from './parse-json';
import sanitizeLibrary from './sanitize-library';

export default function parseLibrary(json: string): ChallengeLibrary {
	return sanitizeLibrary(getValidatedLibrary(parseJson(json)));
}

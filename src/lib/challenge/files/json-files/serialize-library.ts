import { type DeepReadonly } from '#lib/common';
import { type ChallengeLibrary } from '#lib/data';
import ChallengeJsonFileError from './challenge-json-file-error';
import sanitizeLibrary from './sanitize-library';

export default function serializeLibrary(library: DeepReadonly<ChallengeLibrary>): string {
	try {
		return `${JSON.stringify(sanitizeLibrary(library), null, 2)}\n`;
	} catch (cause) {
		throw new ChallengeJsonFileError(
			'invalid-library',
			'Unable to serialize the challenge library as JSON.',
			[],
			cause
		);
	}
}

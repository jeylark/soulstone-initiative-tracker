import { type DeepReadonly } from '#lib/common';
import { type ChallengeLibrary } from '#lib/data';
import { copyChallenge } from '#lib/challenge';

export default function sanitizeLibrary(library: DeepReadonly<ChallengeLibrary>): ChallengeLibrary {
	return {
		formatVersion: library.formatVersion,
		challenges: library.challenges.map(copyChallenge)
	};
}

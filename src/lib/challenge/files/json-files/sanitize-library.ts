import { type DeepReadonly } from '#lib';
import { type ChallengeLibrary, copyChallenge } from '#lib/challenge';

export default function sanitizeLibrary(library: DeepReadonly<ChallengeLibrary>): ChallengeLibrary {
	return {
		formatVersion: library.formatVersion,
		challenges: library.challenges.map(copyChallenge)
	};
}

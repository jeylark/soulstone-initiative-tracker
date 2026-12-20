import type ChallengeLibrary from '../challenge-library';
import { CHALLENGE_FORMAT_VERSION } from '../challenge-library';

function createEmptyChallengeLibrary(): ChallengeLibrary {
	return {
		formatVersion: CHALLENGE_FORMAT_VERSION,
		challenges: []
	};
}

export default createEmptyChallengeLibrary;

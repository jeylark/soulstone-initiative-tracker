import type ChallengeLibraryLoadResult from './challenge-library-load-result';
import type UnreadableChallenge from './unreadable-challenge';
import { CHALLENGE_FORMAT_VERSION, validateReadableChallengeLibrary } from '../challenge-library';
import { sanitizeChallengeLibraryData } from './raw-sanitizer';
import createEmptyChallengeLibrary from './create-empty-challenge-library';
import getStoredChallenges from './get-stored-challenges';

function recoverLibrary(value: unknown): ChallengeLibraryLoadResult {
	const savedChallenges = getStoredChallenges(value);
	const unreadableChallenges: UnreadableChallenge[] = [];
	let library = createEmptyChallengeLibrary();
	for (const [index, challenge] of savedChallenges.entries()) {
		const candidateIndex = library.challenges.length;
		const candidate = sanitizeChallengeLibraryData({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [challenge]
		});
		const sanitized = (candidate as Readonly<{ challenges: readonly unknown[] }>).challenges[0];
		const result = validateReadableChallengeLibrary({
			...library,
			challenges: [...library.challenges, sanitized]
		});
		if (result.isValid) {
			library = result.value;
		} else {
			const record =
				typeof challenge === 'object' && challenge !== null
					? (challenge as Readonly<Record<string, unknown>>)
					: undefined;
			unreadableChallenges.push({
				index,
				...(typeof record?.name === 'string' ? { name: record.name } : {}),
				...(typeof record?.id === 'string' ? { id: record.id } : {}),
				issues: result.issues.map((issue) => ({
					...issue,
					path: issue.path.replace(`$.challenges[${candidateIndex}]`, `$.challenges[${index}]`)
				}))
			});
		}
	}
	return { library, unreadableChallenges };
}

export default recoverLibrary;

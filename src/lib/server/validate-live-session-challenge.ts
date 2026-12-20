import {
	CHALLENGE_FORMAT_VERSION,
	validateChallengeLibrary,
	type ValidationIssue,
	type Challenge
} from '#lib/data';

type LiveSessionChallengeResult =
	| Readonly<{ isValid: true; challenge: Challenge }>
	| Readonly<{ isValid: false; issues: readonly ValidationIssue[] }>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses and validates a challenge snapshot received as JSON.
 *
 * @param value Untrusted challenge data, with dates serialized as ISO strings.
 * @returns A validated challenge with `Date` instances, or all validation issues.
 */
function validateLiveSessionChallenge(value: unknown): LiveSessionChallengeResult {
	if (!isRecord(value)) {
		return {
			isValid: false,
			issues: [{ path: '$.challenge', message: 'Expected a challenge object.' }]
		};
	}

	const challenge = { ...value };
	for (const key of ['createdAt', 'updatedAt'] as const) {
		if (typeof challenge[key] === 'string') challenge[key] = new Date(challenge[key]);
	}
	const result = validateChallengeLibrary({
		formatVersion: CHALLENGE_FORMAT_VERSION,
		challenges: [challenge]
	});
	if (!result.isValid) return { isValid: false, issues: result.issues };
	const validatedChallenge = result.value.challenges[0];
	if (!validatedChallenge) {
		return {
			isValid: false,
			issues: [{ path: '$.challenge', message: 'A challenge is required.' }]
		};
	}
	return { isValid: true, challenge: validatedChallenge };
}

export default validateLiveSessionChallenge;

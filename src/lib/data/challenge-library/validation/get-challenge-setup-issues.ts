import type { DeepReadonly } from '#lib/common';
import { CHALLENGE_FORMAT_VERSION } from '../migration';
import type Challenge from '../challenge';
import validateChallengeSetup from './validate-challenge-setup';
import validateChallengeLibrary from './validate-challenge-library';
import type ValidationIssue from './validation-issue';

/**
 * Collects all current setup and saved-data errors for an editable challenge.
 * @param challenge Structurally readable challenge whose fields and references may be invalid.
 * @returns Live blocking issues with challenge-relative paths, preferring existing inline Setup messages.
 */
export default function getChallengeSetupIssues(
	challenge: DeepReadonly<Challenge>
): readonly ValidationIssue[] {
	const issues = [...validateChallengeSetup(challenge)];
	const result = validateChallengeLibrary({
		formatVersion: CHALLENGE_FORMAT_VERSION,
		challenges: [challenge]
	});
	if (!result.isValid) {
		for (const issue of result.issues) {
			const path = issue.path.replace('$.challenges[0]', '$');
			if (!issues.some((existing) => existing.path === path)) issues.push({ ...issue, path });
		}
	}
	return issues;
}

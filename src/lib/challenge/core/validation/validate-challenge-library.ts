import type { ChallengeLibrary } from '#lib/challenge';
import validateLibrary from './validate-library';
import type ValidationResult from './validation-result';

/**
 * Validates untrusted runtime data as a challenge library, including entity IDs
 * and references between factions, NPC types, turns, and run state.
 * @param value Untrusted value to validate.
 * @returns A discriminated result containing either the validated library or all issues.
 */

export default function validateChallengeLibrary(
	value: unknown
): ValidationResult<ChallengeLibrary> {
	return validateLibrary(value, true);
}

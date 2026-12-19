import type { ChallengeLibrary } from '#lib/challenge';
import validateLibrary from './validate-library';
import type ValidationResult from './validation-result';

/**
 * Checks that library data can be safely edited, without requiring valid setup or saved progress.
 * @param value Sanitized untrusted library data to check for model shape and unique identities.
 * @returns A typed editable library, or structural issues; numeric and reference errors remain for Setup.
 */

export default function validateReadableChallengeLibrary(
	value: unknown
): ValidationResult<ChallengeLibrary> {
	return validateLibrary(value, false);
}

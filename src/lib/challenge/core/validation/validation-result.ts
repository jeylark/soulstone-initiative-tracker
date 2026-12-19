import type ValidationIssue from './validation-issue';

/** Successful validation result containing the validated value. */
interface ValidValidationResult<T> {
	/** Discriminant that is `true` when validation succeeds. */
	readonly isValid: true;
	/** The input narrowed to the requested validated type. */
	readonly value: T;
}
/** Failed validation result containing all detected issues. */
interface InvalidValidationResult {
	/** Discriminant that is `false` when validation fails. */
	readonly isValid: false;
	/** Validation issues found in the supplied value. */
	readonly issues: readonly ValidationIssue[];
}
/**
 * Result of checking unknown data against a runtime model.
 * @typeParam T Type expected when validation succeeds.
 */

type ValidationResult<T> = Readonly<ValidValidationResult<T> | InvalidValidationResult>;
export type { ValidationResult as default };

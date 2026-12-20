import type { ValidationIssue } from '../challenge-library';

/** An unreadable challenge retained in browser storage but excluded from the editable library. */
interface UnreadableChallenge {
	/** Original zero-based position in the saved library. */
	readonly index: number;
	/** Saved challenge name when it is a string, including an empty draft name. */
	readonly name?: string;
	/** Saved challenge identifier when it is a string. */
	readonly id?: string;
	/** Structural issues with paths referring to the original saved positions. */
	readonly issues: readonly ValidationIssue[];
}

export default UnreadableChallenge;

import { type DeepReadonly } from '#lib/common';
import { type ChallengeLibrary, type ValidationIssue } from '#lib/data';

export default interface ChallengeFileReadResult {
	/** Valid content recovered from the challenge file. */
	readonly content: DeepReadonly<ChallengeLibrary>;
	/** Paths and reasons for fields or sections that could not be read. */
	readonly unreadableFields: readonly ValidationIssue[];
	/** Whether any portion of the file was skipped or could not be recovered. */
	readonly isPartial: boolean;
}

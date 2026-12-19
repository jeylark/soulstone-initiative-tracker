import type { StableId } from '#lib/challenge';
import type PartialImportResolution from './partial-import-resolution';

/** Choices for handling unreadable sections and duplicate challenge IDs. */

type ChallengeImportOptions = Readonly<{
	/** Required for partial files: import recovered content or abort. */
	partialImport?: PartialImportResolution;
}> &
	(
		| Readonly<{
				/** Leave unset when there is no ID conflict; conflicts require `copy` or `replace`. */
				resolution?: undefined;
		  }>
		| Readonly<{
				/** Keep the existing challenge and import this challenge as a copy with fresh IDs. */
				resolution: 'copy';
		  }>
		| Readonly<{
				/** Replace the existing inactive challenge with the imported challenge. */
				resolution: 'replace';
				/** Challenge IDs currently used by active sessions; these cannot be replaced. */
				activeChallengeIds: ReadonlySet<StableId>;
		  }>
	);
export type { ChallengeImportOptions as default };

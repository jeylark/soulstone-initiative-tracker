import { type DeepReadonly } from '#lib/common';
import { type ChallengeLibrary } from '#lib/data';
import { type ChallengeFileReadResult } from '#lib/challenge';
import mergeImportedChallenge from './merge-imported-challenge';
import PartialChallengeImportError from './partial-challenge-import-error';
import type ChallengeImportOptions from './challenge-import-options';
import type PartialImportResolution from './partial-import-resolution';
import type PreparedChallengeImport from './prepared-challenge-import';

function resolvePartialImport(
	readResult: DeepReadonly<ChallengeFileReadResult>,
	resolution?: PartialImportResolution
): DeepReadonly<ChallengeLibrary> {
	if (resolution === 'abort') {
		throw new PartialChallengeImportError(
			'partial-import-aborted',
			readResult.unreadableFields,
			'Import was aborted because the file contains invalid sections.'
		);
	}
	if (readResult.isPartial && resolution !== 'import-valid') {
		throw new PartialChallengeImportError(
			'partial-import-required',
			readResult.unreadableFields,
			'The file contains invalid sections. Choose whether to import only valid data or abort.'
		);
	}
	return readResult.content;
}

/**
 * Prepares one challenge for the current library without persisting it.
 * @param library Current library to merge the challenge into.
 * @param readResult Result returned by `readChallengeJsonFile`.
 * @param options Partial-file and duplicate-challenge resolution choices.
 * @returns Candidate library and imported challenge; the caller must persist the library separately.
 * @throws {PartialChallengeImportError} If partial content is not accepted or no valid challenge remains.
 * @throws {ChallengeImportError} If an existing challenge needs a resolution or cannot be replaced.
 */

export default function prepareChallengeImport(
	library: DeepReadonly<ChallengeLibrary>,
	readResult: DeepReadonly<ChallengeFileReadResult>,
	options?: ChallengeImportOptions
): PreparedChallengeImport {
	const importedLibrary = resolvePartialImport(readResult, options?.partialImport);
	if (importedLibrary.challenges.length !== 1) {
		throw new PartialChallengeImportError(
			'no-importable-data',
			readResult.unreadableFields,
			'The file does not contain a valid challenge to import.'
		);
	}
	return mergeImportedChallenge(library, importedLibrary, options);
}

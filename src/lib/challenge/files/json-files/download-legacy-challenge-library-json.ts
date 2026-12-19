import { isLegacyChallengeFormat } from '#lib/challenge';
import ChallengeJsonFileError from './challenge-json-file-error';
import LIBRARY_FILE_NAME from './library-file-name';
import canBackUpValue from './can-back-up-value';
import isRecord from './is-record';
import downloadJsonFile from './download-json-file';

/**
 * Starts a lossless JSON backup of the original legacy library.
 * @param value Original legacy library, including unreadable records.
 * @returns A promise that resolves when the browser download has started.
 * @throws {ChallengeJsonFileError} If the original cannot be represented safely or downloaded.
 */

export default async function downloadLegacyChallengeLibraryJson(value: unknown): Promise<void> {
	if (
		!isRecord(value) ||
		!isLegacyChallengeFormat(value) ||
		!Array.isArray(value.challenges) ||
		!canBackUpValue(value, '', new Set())
	) {
		throw new ChallengeJsonFileError(
			'invalid-library',
			'The original library cannot be backed up safely as JSON.'
		);
	}
	await downloadJsonFile(LIBRARY_FILE_NAME, `${JSON.stringify(value, null, 2)}\n`);
}

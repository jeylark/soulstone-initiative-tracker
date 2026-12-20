import ChallengeJsonFileError from './challenge-json-file-error';
import LIBRARY_FILE_NAME from './library-file-name';
import canBackUpValue from './can-back-up-value';
import downloadJsonFile from './download-json-file';

/**
 * Starts a JSON backup of the raw library value before a physical schema upgrade.
 * @param value Original stored library, including fields the current model cannot read.
 * @returns A promise that resolves when the browser download has started.
 * @throws {ChallengeJsonFileError} If the value cannot be represented safely or downloaded.
 */

export default async function downloadStoredChallengeLibraryJson(value: unknown): Promise<void> {
	if (!canBackUpValue(value, '', new Set())) {
		throw new ChallengeJsonFileError(
			'invalid-library',
			'The original library cannot be backed up safely as JSON.'
		);
	}
	await downloadJsonFile(LIBRARY_FILE_NAME, `${JSON.stringify(value, null, 2)}\n`);
}

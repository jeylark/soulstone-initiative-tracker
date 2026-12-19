import LIBRARY_FILE_NAME from './library-file-name';
import downloadJsonFile from './download-json-file';
import createChallengeLibraryJson from './create-challenge-library-json';

/**
 * Downloads an uncompressed JSON backup of the complete challenge library.
 * @param value Candidate library data to validate and download.
 * @returns A promise that resolves once the browser download has started.
 * @throws {ChallengeJsonFileError} If the value is invalid or the browser cannot download the file.
 */

export default async function downloadChallengeLibraryJson(value: unknown): Promise<void> {
	await downloadJsonFile(LIBRARY_FILE_NAME, createChallengeLibraryJson(value));
}

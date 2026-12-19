import { type ChallengeLibrary } from '#lib/challenge';
import sanitizeLibrary from './sanitize-library';
import getValidatedLibrary from './get-validated-library';
import readFile from './read-file';
import prepareFileValue from './prepare-file-value';

/**
 * Reads and validates a complete library backup from a browser-selected file.
 * @param file User-selected backup file, either gzip-compressed or plain JSON.
 * @param confirmMigration Optional confirmation for an older supported format.
 * @returns The validated challenge library.
 * @throws {ChallengeJsonFileError} If the file cannot be read, is invalid, or uses an unsupported version.
 */

export default async function readChallengeLibraryJsonFile(
	file: Readonly<File>,
	confirmMigration?: () => Promise<boolean>
): Promise<ChallengeLibrary> {
	return sanitizeLibrary(
		getValidatedLibrary(await prepareFileValue(await readFile(file), confirmMigration))
	);
}

import type ChallengeFileReadResult from './challenge-file-read-result';
import getChallengeFileReadResult from './get-challenge-file-read-result';
import readFile from './read-file';
import prepareFileValue from './prepare-file-value';

/**
 * Reads a single-challenge file and reports any content that could not be recovered.
 * Malformed JSON and unsupported versions are rejected; challenge data is retained only when its complete structure and references validate.
 * @param file User-selected single-challenge file, either gzip-compressed or plain JSON.
 * @param confirmMigration Optional confirmation for an older supported format.
 * @returns Recovered content, unreadable-field details, and whether the read was partial.
 * @throws {ChallengeJsonFileError} If the file cannot be read, is malformed JSON, or uses an unsupported version.
 */

export default async function readChallengeJsonFile(
	file: Readonly<File>,
	confirmMigration?: () => Promise<boolean>
): Promise<ChallengeFileReadResult> {
	return getChallengeFileReadResult(await prepareFileValue(await readFile(file), confirmMigration));
}

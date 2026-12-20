import { join } from 'node:path';

const LOG_FILE_NAME = 'diagnostics.jsonl';

/**
 * Builds the path of the active diagnostic log file.
 *
 * @param logDirectory Absolute log directory, usually the configured `logDirectory`.
 * @returns Path of the active log file in that directory.
 */
function resolveLogFilePath(logDirectory: string): string {
	return join(logDirectory, LOG_FILE_NAME);
}

export default resolveLogFilePath;

import { isLegacyChallengeFormat, migrateChallengeFormat } from '#lib/challenge';
import ChallengeJsonFileError from './challenge-json-file-error';
import isRecord from './is-record';
import parseJson from './parse-json';

export default async function prepareFileValue(
	json: string,
	confirmMigration?: () => Promise<boolean>
): Promise<unknown> {
	const value = parseJson(json);
	if (!isRecord(value) || !isLegacyChallengeFormat(value)) return value;
	if (!Array.isArray(value.challenges)) {
		throw new ChallengeJsonFileError(
			'invalid-library',
			'The challenge library file contains invalid data.',
			[{ path: '$.challenges', message: 'Expected an array.' }]
		);
	}
	if (!confirmMigration) {
		throw new ChallengeJsonFileError(
			'migration-required',
			'Confirm migration before importing this older file.'
		);
	}
	if (!(await confirmMigration())) {
		throw new ChallengeJsonFileError('migration-declined', 'The older file was not migrated.');
	}
	return migrateChallengeFormat(value);
}

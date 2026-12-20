import { validateReadableChallengeLibrary } from '../challenge-library';
import { isLegacyChallengeFormat } from '../challenge-library/migration';
import ChallengeLibraryValidationError from './challenge-library-validation-error';
import ChallengeLibraryMigrationRequiredError from './challenge-library-migration-required-error';

function getStoredChallenges(value: unknown): readonly unknown[] {
	const record =
		typeof value === 'object' && value !== null && !Array.isArray(value)
			? (value as Readonly<Record<string, unknown>>)
			: undefined;
	if (isLegacyChallengeFormat(value)) {
		if (!Array.isArray(record?.challenges)) {
			throw new ChallengeLibraryValidationError([
				{ path: '$.challenges', message: 'Expected an array.' }
			]);
		}
		throw new ChallengeLibraryMigrationRequiredError(value);
	}
	const result = validateReadableChallengeLibrary({
		formatVersion: record?.formatVersion,
		challenges: []
	});
	if (!result.isValid) {
		throw new ChallengeLibraryValidationError(
			result.issues.map((issue) =>
				issue.path === '$.formatVersion'
					? {
							...issue,
							message: 'Unsupported challenge library version. Use a compatible app version.'
						}
					: issue
			)
		);
	}
	if (!Array.isArray(record?.challenges)) {
		throw new ChallengeLibraryValidationError([
			{ path: '$.challenges', message: 'Expected an array.' }
		]);
	}
	return Array.from(record.challenges);
}

export default getStoredChallenges;

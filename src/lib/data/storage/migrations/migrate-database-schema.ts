import { createVersion1DatabaseSchema, V1_SCHEMA_VERSION } from './v1';
import TARGET_SCHEMA_VERSION from './v1/target-schema-version';
import migrateVersion1ToVersion2 from './v1/migrate-version-1-to-version-2';

const VERSION_1 = V1_SCHEMA_VERSION;
const VERSION_2 = TARGET_SCHEMA_VERSION;

const migrationSteps: readonly Readonly<{
	source: number;
	target: number;
	migrate: (database: IDBDatabase) => void;
}>[] = [
	{ source: 0, target: VERSION_1, migrate: createVersion1DatabaseSchema },
	{ source: VERSION_1, target: VERSION_2, migrate: () => migrateVersion1ToVersion2() }
];

/** Applies the required physical schema steps from the stored version to the storage target version. */
export default function migrateDatabaseSchema(
	database: IDBDatabase,
	sourceVersion: number,
	targetVersion: number
): void {
	if (sourceVersion > targetVersion) {
		throw new Error('A database schema cannot be migrated to an earlier version.');
	}

	let version = sourceVersion;
	while (version < targetVersion) {
		const step = migrationSteps.find((candidate) => candidate.source === version);
		if (!step) throw new Error(`No database migration exists from version ${version}.`);
		if (step.target > targetVersion) {
			throw new Error(
				`Database migration from version ${version} exceeds target ${targetVersion}.`
			);
		}
		step.migrate(database);
		version = step.target;
	}
}

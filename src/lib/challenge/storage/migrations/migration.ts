import { createVersion1DatabaseSchema } from './v1/schema';
import { migrateVersion1ToVersion2 } from './v1/migration';

export const DATABASE_VERSION = 2;

const migrationSteps: readonly Readonly<{
	source: number;
	target: number;
	migrate: (database: IDBDatabase) => void;
}>[] = [
	{ source: 0, target: 1, migrate: createVersion1DatabaseSchema },
	{ source: 1, target: 2, migrate: () => migrateVersion1ToVersion2() }
];

/** Applies each required physical schema migration during an IndexedDB upgrade transaction. */
export function upgradeDatabase(database: IDBDatabase, oldVersion: number): void {
	let version = oldVersion;
	while (version < DATABASE_VERSION) {
		const step = migrationSteps.find((candidate) => candidate.source === version);
		if (!step) throw new Error(`No database migration exists from version ${version}.`);
		step.migrate(database);
		version = step.target;
	}
}

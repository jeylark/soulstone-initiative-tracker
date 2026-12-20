export const SCHEMA_VERSION = 1;
export const OBJECT_STORE_NAME = 'challengeLibrary';
export const LIBRARY_KEY = 'current';

/** Creates the version 1 schema with one object store and out-of-line keys. */
export function createVersion1DatabaseSchema(database: IDBDatabase): void {
	database.createObjectStore(OBJECT_STORE_NAME);
}

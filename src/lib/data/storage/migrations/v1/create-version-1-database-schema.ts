import OBJECT_STORE_NAME from './object-store-name';

/** Creates the version 1 schema with one object store and out-of-line keys. */
function createVersion1DatabaseSchema(database: IDBDatabase): void {
	database.createObjectStore(OBJECT_STORE_NAME);
}

export default createVersion1DatabaseSchema;

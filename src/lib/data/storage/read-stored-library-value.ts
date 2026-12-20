import openDatabase from './open-database';
import readStoredLibraryValueFromDatabase from './read-stored-library-value-from-database';

async function readStoredLibraryValue(
	indexedDbFactory: Readonly<IDBFactory>
): Promise<Readonly<{ hasValue: boolean; value: unknown }>> {
	const database = await openDatabase(indexedDbFactory);
	try {
		return await readStoredLibraryValueFromDatabase(database);
	} finally {
		database.close();
	}
}

export default readStoredLibraryValue;

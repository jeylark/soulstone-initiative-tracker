import { loadChallengeLibrary } from '#lib/challenge';

export default async function seedStoredChallengeLibrary(value: unknown): Promise<void> {
	await loadChallengeLibrary();
	const database = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = globalThis.indexedDB.open('soulstone-challenge-library');
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction('challengeLibrary', 'readwrite');
			transaction.objectStore('challengeLibrary').put(value, 'current');
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => reject(transaction.error);
			transaction.onabort = () => reject(transaction.error);
		});
	} finally {
		database.close();
	}
}

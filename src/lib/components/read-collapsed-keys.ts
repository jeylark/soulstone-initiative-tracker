import COLLAPSED_STORAGE_KEY from './collapsed-storage-key';

/** Reads valid collapsed identities from session storage. Malformed state returns an empty list. */
function readCollapsedKeys(): string[] {
	try {
		const stored: unknown = JSON.parse(sessionStorage.getItem(COLLAPSED_STORAGE_KEY) ?? '[]');
		return Array.isArray(stored)
			? stored.filter((key): key is string => typeof key === 'string')
			: [];
	} catch {
		return [];
	}
}

export default readCollapsedKeys;

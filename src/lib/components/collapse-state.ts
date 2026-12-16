/** Session-storage key holding the keys of collapsed cards and sections. */
export const COLLAPSED_STORAGE_KEY = 'soulstone-collapsed-cards';

/** Reads valid collapsed identities from session storage. Malformed state returns an empty list. */
export function readCollapsedKeys(): string[] {
	try {
		const stored: unknown = JSON.parse(sessionStorage.getItem(COLLAPSED_STORAGE_KEY) ?? '[]');
		return Array.isArray(stored)
			? stored.filter((key): key is string => typeof key === 'string')
			: [];
	} catch {
		return [];
	}
}

/** Updates one collapsed identity while preserving all other stored identities. */
export function writeCollapsedKey(key: string, isCollapsed: boolean): void {
	const others = readCollapsedKeys().filter((stored) => stored !== key);
	try {
		sessionStorage.setItem(
			COLLAPSED_STORAGE_KEY,
			JSON.stringify(isCollapsed ? [...others, key] : others)
		);
	} catch {
		// Storage can be full or blocked; the collapsed state then lasts until reload.
	}
}

import COLLAPSED_STORAGE_KEY from './collapsed-storage-key';
import readCollapsedKeys from './read-collapsed-keys';

/** Updates one collapsed identity while preserving all other stored identities. */
function writeCollapsedKey(key: string, isCollapsed: boolean): void {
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

export default writeCollapsedKey;

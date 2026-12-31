import { beforeEach, describe, expect, it, vi } from 'vitest';
import writeCollapsedKey from './write-collapsed-key';

const storageKey = 'soulstone-collapsed-cards';

beforeEach(() => {
	sessionStorage.clear();
	vi.restoreAllMocks();
});

describe('writeCollapsedKey', () => {
	it('keeps storage updates scoped to the requested key', () => {
		sessionStorage.setItem(storageKey, JSON.stringify(['card-1']));

		writeCollapsedKey('card-2', true);
		expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['card-1', 'card-2']);

		writeCollapsedKey('card-1', false);
		expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['card-2']);
	});

	it('keeps the requested state when storage is blocked', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('Blocked', 'SecurityError');
		});

		writeCollapsedKey('card-1', true);

		expect(sessionStorage.getItem(storageKey)).toBeNull();
	});
});

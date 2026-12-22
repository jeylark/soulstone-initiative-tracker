import { beforeEach, describe, expect, it } from 'vitest';
import readCollapsedKeys from './read-collapsed-keys';

const storageKey = 'soulstone-collapsed-cards';

beforeEach(() => {
	sessionStorage.clear();
});

describe('readCollapsedKeys', () => {
	it('reads valid stored keys', () => {
		sessionStorage.setItem(storageKey, JSON.stringify(['card-1', 'card-2']));

		expect(readCollapsedKeys()).toEqual(['card-1', 'card-2']);
	});

	it('falls back to no keys for malformed or non-array state', () => {
		sessionStorage.setItem(storageKey, '{not json');
		expect(readCollapsedKeys()).toEqual([]);

		sessionStorage.setItem(storageKey, JSON.stringify({ key: 'card-1' }));
		expect(readCollapsedKeys()).toEqual([]);
	});
});

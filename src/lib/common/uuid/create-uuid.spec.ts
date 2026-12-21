import { describe, expect, it } from 'vitest';
import createUuid from './create-uuid';

describe('createUuid', () => {
	it('creates version 4 UUIDs', () => {
		expect(createUuid()).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
		);
	});
});

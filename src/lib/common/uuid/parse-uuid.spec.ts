import { describe, expect, it } from 'vitest';
import parseUuid from './parse-uuid';

describe('parseUuid', () => {
	it.each(['01234567-89ab-4cde-8abc-0123456789ab', '01234567-89AB-4CDE-8ABC-0123456789AB'])(
		'parses valid UUID %s without changing its casing',
		(value) => {
			expect(parseUuid(value)).toBe(value);
		}
	);

	it.each([
		'',
		'not-a-uuid',
		'01234567-89ab-9cde-8abc-0123456789ab',
		'01234567-89ab-4cde-7abc-0123456789ab',
		'01234567-89ab-4cde-8abc-0123456789a'
	])('rejects malformed UUID %s', (value) => {
		expect(parseUuid(value)).toBeNull();
	});
});

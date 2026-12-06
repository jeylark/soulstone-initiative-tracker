import { describe, expect, it } from 'vitest';
import type { ValidationIssue } from '#lib/challenge';
import { issueMessage } from './issue-messages';

describe('issueMessage', () => {
	it('returns an undefined message for a path without issues', () => {
		const issues: readonly ValidationIssue[] = [];

		expect(issueMessage(issues, '$.name')).toBeUndefined();
	});

	it('joins messages for matching setup field issues', () => {
		const issues: readonly ValidationIssue[] = [
			{ path: '$.name', message: 'Name is required.' },
			{ path: '$.factions[0].name', message: 'Faction name is required.' },
			{ path: '$.name', message: 'Name must be unique.' }
		];

		expect(issueMessage(issues, '$.name')).toBe('Name is required. Name must be unique.');
	});
});

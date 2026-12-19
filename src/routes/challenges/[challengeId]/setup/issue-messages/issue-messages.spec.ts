import { describe, expect, it } from 'vitest';
import type { ValidationIssue } from '#lib/challenge';
import countInlineIssues from './count-inline-issues';
import issueMessage from './issue-message';

describe('issueMessage', () => {
	it('returns an undefined message for a path without issues', () => {
		const issues: readonly ValidationIssue[] = [];

		expect(issueMessage(issues, '$.name')).toBeUndefined();
	});

	describe('countInlineIssues', () => {
		it('counts only inline issues under whole matching paths without double counting', () => {
			const issues: readonly ValidationIssue[] = [
				{ path: '$.factions[0].name', message: 'Faction name.' },
				{ path: '$.creatures[0].name', message: 'Creature name.' },
				{ path: '$.creatures[0].turns[0].initiative.position', message: 'Turn position.' },
				{ path: '$.creatures[10].name', message: 'Another creature.' },
				{ path: '$.creatures[0].id', message: 'Summary-only issue.' },
				{ path: '$.runState', message: 'Saved progress.' }
			];

			expect(countInlineIssues(issues, ['$.factions[0]', '$.creatures[0]'])).toBe(3);
			expect(countInlineIssues(issues, ['$.creatures[0]', '$.creatures'])).toBe(3);
			expect(countInlineIssues(issues, ['$.name'])).toBe(0);
		});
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

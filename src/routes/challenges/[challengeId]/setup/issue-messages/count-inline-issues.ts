import type { ValidationIssue } from '#lib/challenge';
import isInlineSetupIssue from './is-inline-setup-issue';

/**
 * Counts inline issues beneath any of the supplied challenge-relative paths.
 * @param issues Setup validation issues for the challenge.
 * @param paths Paths owned by the section or card.
 * @returns The number of matching issues, counting each issue once.
 */

export default function countInlineIssues(
	issues: readonly ValidationIssue[],
	paths: readonly string[]
): number {
	return issues.filter(
		(issue) =>
			isInlineSetupIssue(issue) &&
			paths.some(
				(path) =>
					issue.path === path ||
					issue.path.startsWith(`${path}.`) ||
					issue.path.startsWith(`${path}[`)
			)
	).length;
}

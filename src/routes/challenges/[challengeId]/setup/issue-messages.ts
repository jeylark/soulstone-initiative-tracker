import type { ValidationIssue } from '#lib/challenge';

const INLINE_SETUP_ISSUE_PATHS = [
	/^\$\.(name|fairnessWeight)$/,
	/^\$\.factions\[\d+\]\.(name|color)$/,
	/^\$\.npcTypes\[\d+\]\.(name|initiativeStat)$/,
	/^\$\.creatures\[\d+\]\.(name|identifier|initiativeStat|factionId|creatureTypeId)$/,
	/^\$\.creatures\[\d+\]\.turns\[\d+\]\.initiative(?:\.(position|index|targetTurnId|value))?$/
];

/**
 * Whether an issue is displayed beside a Setup field.
 * @param issue Validation issue to classify.
 * @returns Whether Setup has an inline field for this issue.
 */
export function isInlineSetupIssue(issue: ValidationIssue): boolean {
	return INLINE_SETUP_ISSUE_PATHS.some((path) => path.test(issue.path));
}

/**
 * Counts inline issues beneath any of the supplied challenge-relative paths.
 * @param issues Setup validation issues for the challenge.
 * @param paths Paths owned by the section or card.
 * @returns The number of matching issues, counting each issue once.
 */
export function countInlineIssues(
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

/**
 * Finds the validation message for one setup field.
 * @param issues Setup validation issues for the challenge.
 * @param path Data path of the field, such as `$.creatures[0].name`.
 * @returns The messages for the path joined with spaces, or `undefined` when the field is valid.
 */
export function issueMessage(issues: readonly ValidationIssue[], path: string): string | undefined {
	const messages = issues.filter((issue) => issue.path === path).map((issue) => issue.message);
	return messages.length > 0 ? messages.join(' ') : undefined;
}

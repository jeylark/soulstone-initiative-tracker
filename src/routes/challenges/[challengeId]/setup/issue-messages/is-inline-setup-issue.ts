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
export default function isInlineSetupIssue(issue: ValidationIssue): boolean {
	return INLINE_SETUP_ISSUE_PATHS.some((path) => path.test(issue.path));
}



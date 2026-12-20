const FACTION_COLOR_MIGRATION: Readonly<Record<string, string>> = {
	blue: 'sapphire',
	red: 'vermilion',
	green: 'slate',
	amber: 'amber',
	violet: 'violet',
	teal: 'teal',
	pink: 'magenta',
	olive: 'gold'
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function migrateFaction(value: unknown): unknown {
	if (!isRecord(value) || typeof value.color !== 'string') return value;
	const color = FACTION_COLOR_MIGRATION[value.color];
	return color ? { ...value, color } : value;
}

function migrateChallenge(value: unknown): unknown {
	if (!isRecord(value) || !Array.isArray(value.factions)) return value;
	return { ...value, factions: value.factions.map(migrateFaction) };
}

/**
 * Changes a version 0.1.1 library envelope to format 0.2.0 and maps its faction colors.
 * @param value Untrusted original challenge-library data.
 * @returns A detached copy with migrated faction identifiers and format marker.
 * @throws If the source is not a version 0.1.1 library with a challenges array.
 */
export default function migrateVersion011(value: unknown): Record<string, unknown> {
	if (!isRecord(value) || value.formatVersion !== '0.1.1' || !Array.isArray(value.challenges)) {
		throw new Error('Expected a version 0.1.1 challenge library with a challenges array.');
	}

	const copy = structuredClone(value);
	if (!Array.isArray(copy.challenges)) {
		throw new Error('Expected a version 0.1.1 challenge library with a challenges array.');
	}

	return {
		...copy,
		formatVersion: '0.2.0',
		challenges: copy.challenges.map(migrateChallenge)
	};
}

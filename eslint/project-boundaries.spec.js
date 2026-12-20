import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import projectBoundaries from './project-boundaries.js';

const ruleTester = new RuleTester({
	languageOptions: {
		parser: ts.parser,
		parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }
	}
});

describe('project-boundaries', () => {
	it('allows imports at documented ownership boundaries', () => {
		expect(
			ruleTester.run('project-boundaries', projectBoundaries, {
				valid: [
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/routes/api/sessions/+server.ts'
					},
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/hooks.server.ts'
					},
					{
						code: "import type { Challenge } from '#lib/data';",
						filename: '/repo/src/routes/challenges/+page.svelte.ts'
					},
					{
						code: "import { Card } from '#lib/components';",
						filename: '/repo/src/routes/challenges/+page.svelte'
					},
					{
						code: "import { createUuid } from '#lib/common';",
						filename: '/repo/src/lib/components/cards/EntityList.svelte'
					},
					{
						code: "import { validateChallengeLibrary, type Challenge } from '#lib/data';",
						filename: '/repo/src/lib/server/live-sessions.ts'
					},
					{
						code: "import { helper } from '../data/storage-tools';",
						filename: '/repo/src/lib/server/live-sessions.ts'
					}
				],
				invalid: [
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/routes/challenges/+page.ts',
						errors: [{ messageId: 'serverImport' }]
					},
					{
						code: "import { Card } from '#lib/components';",
						filename: '/repo/src/lib/challenge/files/copy-challenge.ts',
						errors: [{ messageId: 'challengeComponentImport' }]
					},
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/lib/data/challenge-library/challenge/challenge.ts',
						errors: [{ messageId: 'challengeServerImport' }]
					},
					{
						code: "import { Card } from '#lib/components';",
						filename: '/repo/src/lib/data/challenge-library/challenge/challenge.ts',
						errors: [{ messageId: 'challengeComponentImport' }]
					},
					{
						code: "import '../routes/challenges/+page.svelte';",
						filename: '/repo/src/lib/data/challenge-library/challenge/challenge.ts',
						errors: [{ messageId: 'challengeRouteImport' }]
					},
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/lib/components/cards/Card.svelte',
						errors: [{ messageId: 'serverImport' }]
					},
					{
						code: "import '../routes/challenges/+page.svelte';",
						filename: '/repo/src/lib/components/cards/Card.svelte',
						errors: [{ messageId: 'componentRouteImport' }]
					},
					{
						code: "import { Card } from '#lib/components';",
						filename: '/repo/src/lib/server/live-sessions.ts',
						errors: [{ messageId: 'serverComponentImport' }]
					},
					{
						code: "import { loadChallengeLibrary } from '../data/storage';",
						filename: '/repo/src/lib/server/live-sessions.ts',
						errors: [{ messageId: 'serverStorageImport' }]
					},
					{
						code: "import { loadChallengeLibrary } from '../data/storage/storage';",
						filename: '/repo/src/lib/server/live-sessions.ts',
						errors: [{ messageId: 'serverStorageImport' }]
					},
					{
						code: "import { loadChallengeLibrary } from '#lib/data/storage';",
						filename: '/repo/src/lib/server/live-sessions.ts',
						errors: [{ messageId: 'serverStorageImport' }]
					},
					{
						code: "import { loadChallengeLibrary } from '$lib/data/storage/storage';",
						filename: '/repo/src/lib/server/live-sessions.ts',
						errors: [{ messageId: 'serverStorageImport' }]
					}
				]
			})
		).toBeUndefined();
	});

	it('is collected by the repository test configuration', () => {
		expect(projectBoundaries.meta?.docs?.description).toBeTypeOf('string');
	});
});

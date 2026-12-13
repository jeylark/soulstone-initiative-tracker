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
						code: "import { Challenge } from '#lib/challenge';",
						filename: '/repo/src/routes/challenges/+page.svelte.ts'
					},
					{
						code: "import { Card } from '#lib/components';",
						filename: '/repo/src/routes/challenges/+page.svelte'
					},
					{
						code: "import { createUuid } from '#lib/challenge';",
						filename: '/repo/src/lib/components/cards/EntityList.svelte'
					}
				],
				invalid: [
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/routes/challenges/+page.ts',
						errors: [{ messageId: 'serverImport' }]
					},
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/lib/challenge/core/model.ts',
						errors: [{ messageId: 'challengeServerImport' }]
					},
					{
						code: "import { Card } from '#lib/components';",
						filename: '/repo/src/lib/challenge/core/model.ts',
						errors: [{ messageId: 'challengeComponentImport' }]
					},
					{
						code: "import '../routes/challenges/+page.svelte';",
						filename: '/repo/src/lib/challenge/core/model.ts',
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
					}
				]
			})
		).toBeUndefined();
	});

	it('is collected by the repository test configuration', () => {
		expect(projectBoundaries.meta?.docs?.description).toBeTypeOf('string');
	});
});

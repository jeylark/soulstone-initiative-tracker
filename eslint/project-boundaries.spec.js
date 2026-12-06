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
	it('reports server-only imports outside server route modules', () => {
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
					}
				],
				invalid: [
					{
						code: "import { liveSessionRegistry } from '#lib/server';",
						filename: '/repo/src/routes/challenges/+page.ts',
						errors: [{ messageId: 'serverImport' }]
					}
				]
			})
		).toBeUndefined();
	});

	it('is collected by the repository test configuration', () => {
		expect(projectBoundaries.meta?.docs?.description).toBeTypeOf('string');
	});
});

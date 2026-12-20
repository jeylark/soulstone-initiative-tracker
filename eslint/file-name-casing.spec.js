import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import rule from './file-name-casing.js';

const ruleTester = new RuleTester({
	languageOptions: {
		parser: ts.parser,
		parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }
	}
});

describe('file-name-casing', () => {
	it('requires kebab-case JavaScript and TypeScript filenames and PascalCase Svelte filenames', () => {
		expect(
			ruleTester.run('file-name-casing', rule, {
				valid: [
					{ code: 'export default 1;', filename: '/repo/src/create-thing.ts' },
					{ code: 'export default 1;', filename: '/repo/src/create-thing.spec.ts' },
					{ code: 'export default 1;', filename: '/repo/src/feature.integration.spec.ts' },
					{ code: 'export default 1;', filename: '/repo/src/hooks.server.ts' },
					{ code: 'export default 1;', filename: '/repo/src/hooks.server.spec.ts' },
					{ code: 'export default 1;', filename: '/repo/src/app.d.ts' },
					{ code: 'export default 1;', filename: '/repo/eslint.config.js' },
					{ code: 'export default 1;', filename: '/repo/src/CardPanel.svelte' },
					{ code: 'export default 1;', filename: '/repo/src/CardPanel.spec.svelte' },
					{ code: 'export default 1;', filename: '/repo/src/FormGroup.fixture.svelte' },
					{ code: 'export const GET = () => {};', filename: '/repo/src/routes/+server.ts' },
					{ code: 'export const GET = () => {};', filename: '/repo/src/routes/+page.ts' },
					{ code: 'export default 1;', filename: '/repo/src/routes/+page.svelte' }
				],
				invalid: [
					{
						code: 'export default 1;',
						filename: '/repo/src/createThing.ts',
						errors: [{ messageId: 'kebabCase' }]
					},
					{
						code: 'export default 1;',
						filename: '/repo/src/DeepReadonly.ts',
						errors: [{ messageId: 'kebabCase' }]
					},
					{
						code: 'export default 1;',
						filename: '/repo/src/feature.SPEC.ts',
						errors: [{ messageId: 'kebabCase' }]
					},
					{
						code: 'export default 1;',
						filename: '/repo/src/CardPanel.spec.ts',
						errors: [{ messageId: 'kebabCase' }]
					},
					{
						code: 'export default 1;',
						filename: '/repo/src/card-panel.svelte',
						errors: [{ messageId: 'pascalCase' }]
					},
					{
						code: 'export default 1;',
						filename: '/repo/src/URL.svelte',
						errors: [{ messageId: 'pascalCase' }]
					},
					{
						code: 'export default 1;',
						filename: '/repo/src/layout-test-support.svelte',
						errors: [{ messageId: 'pascalCase' }]
					}
				]
			})
		).toBeUndefined();
	});
});

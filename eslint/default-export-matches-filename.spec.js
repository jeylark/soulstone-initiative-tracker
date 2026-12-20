import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import rule from './default-export-matches-filename.js';

const ruleTester = new RuleTester({
	languageOptions: {
		parser: ts.parser,
		parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }
	}
});

describe('default-export-matches-filename', () => {
	it('matches default exports to kebab-case or exact-name filenames', () => {
		expect(
			ruleTester.run('default-export-matches-filename', rule, {
				valid: [
					{
						code: 'export default function createThing() {}',
						filename: '/repo/src/lib/create-thing.ts'
					},
					{
						code: 'export default class ThingError {}',
						filename: '/repo/src/lib/thing-error.ts'
					},
					{
						code: 'export default class DeepReadonly {}',
						filename: '/repo/src/lib/DeepReadonly.ts'
					},
					{
						code: 'export default function createVersion1DatabaseSchema() {}',
						filename: '/repo/src/lib/create-version-1-database-schema.ts'
					},
					{
						code: 'export default function migrateVersion011() {}',
						filename: '/repo/src/lib/migrate-version011.ts'
					},
					{
						code: 'interface Thing {}\nexport type { Thing as default };',
						filename: '/repo/src/lib/thing.ts'
					},
					{
						code: 'const FACTION_COLORS = [];\nexport { FACTION_COLORS as default };',
						filename: '/repo/src/lib/faction-colors.ts'
					},
					{
						code: 'export default function createThing() {}',
						filename: '/repo/src/lib/index.ts'
					},
					{
						code: 'export default function createThing() {}',
						filename: '/repo/src/lib/create-thing.spec.ts'
					},
					{
						code: 'export const POST = () => new Response();',
						filename: '/repo/src/routes/api/+server.ts'
					},
					{
						code: 'export const POST = () => new Response();',
						filename: '/repo/src/hooks.server.ts'
					},
					{
						code: 'export const init = () => {};',
						filename: '/repo/src/hooks.client.ts'
					},
					{
						code: 'export const match = (param: string) => param.length > 0;',
						filename: '/repo/src/params/uuid.ts'
					}
				],
				invalid: [
					{
						code: 'export default function createThing() {}',
						filename: '/repo/src/lib/thing.ts',
						errors: [
							{
								messageId: 'filenameMismatch',
								data: {
									filename: 'thing',
									name: 'createThing',
									expected: 'create-thing'
								}
							}
						]
					},
					{
						code: 'export default function () {}',
						filename: '/repo/src/lib/thing.ts',
						errors: [{ messageId: 'uncheckableDefault' }]
					},
					{
						code: 'export default function hooksServer() {}',
						filename: '/repo/src/lib/hooks.server.ts',
						errors: [
							{
								messageId: 'filenameMismatch',
								data: {
									filename: 'hooks.server',
									name: 'hooksServer',
									expected: 'hooks-server'
								}
							}
						]
					}
				]
			})
		).toBeUndefined();
	});
});

import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import rule from './one-default-export-per-file.js';

const ruleTester = new RuleTester({
	languageOptions: {
		parser: ts.parser,
		parserOptions: { ecmaVersion: 'latest', sourceType: 'module' }
	}
});

describe('one-default-export-per-file', () => {
	it('requires exactly one default export in production src TypeScript files', () => {
		expect(
			ruleTester.run('one-default-export-per-file', rule, {
				valid: [
					{
						code: 'export default function createThing() {}',
						filename: '/repo/src/lib/create-thing.ts'
					},
					{
						code: 'interface Thing {}\nexport type { Thing as default };',
						filename: '/repo/src/lib/thing.ts'
					},
					{
						code: 'const value = 1;',
						filename: '/repo/src/lib/index.ts'
					},
					{
						code: 'export const value = 1;',
						filename: '/repo/src/lib/example.spec.ts'
					},
					{
						code: 'export default interface Thing {}',
						filename: '/repo/src/types/thing.ts'
					},
					{
						code: 'export const value = 1;',
						filename: '/repo/src/routes/api/+server.ts'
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
					},
					{
						code: 'export {};',
						filename: '/repo/src/app.d.ts'
					},
					{
						code: 'setupTestEnvironment();',
						filename: '/repo/src/test-setup.ts'
					}
				],
				invalid: [
					{
						code: 'const value = 1;',
						filename: '/repo/src/lib/value.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export const value = 1;',
						filename: '/repo/src/lib/value.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export default 1;\nexport const value = 1;',
						filename: '/repo/src/lib/value.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export * from "./other";',
						filename: '/repo/src/lib/value.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export interface Thing {}',
						filename: '/repo/src/types/thing.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export type Thing = string;',
						filename: '/repo/src/types/thing.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export const value = 1;',
						filename: '/repo/src/routes/helper.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					},
					{
						code: 'export const handle = () => {};',
						filename: '/repo/src/lib/hooks.server.ts',
						errors: [{ messageId: 'oneDefaultExport' }]
					}
				]
			})
		).toBeUndefined();
	});
});

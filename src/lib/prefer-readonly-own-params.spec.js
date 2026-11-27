import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import rule from '../../eslint/prefer-readonly-own-params.js';

const ruleTester = new RuleTester({
	languageOptions: {
		parser: ts.parser,
		parserOptions: {
			projectService: {
				allowDefaultProject: ['*.ts']
			},
			tsconfigRootDir: import.meta.dirname
		}
	}
});

describe('prefer-readonly-own-params', () => {
	it('reports mutable parameters on own function declarations and passes on callbacks and type signatures', () => {
		expect(
			ruleTester.run('prefer-readonly-own-params', rule, {
				valid: [
					// Arrow function passed as call argument — callback, not checked.
					{
						code: 'declare function run(cb: (x: string[]) => void): void; run((x) => x.length);',
						filename: 'test.ts'
					},
					// Function expression passed as call argument — callback, not checked.
					{
						code: 'declare function run(cb: (x: string[]) => void): void; run(function(x) { return x.length; });',
						filename: 'test.ts'
					},
					// Arrow function passed as new argument — callback, not checked.
					{
						code: 'declare class Runner { constructor(cb: (x: string[]) => void) {} } new Runner((x) => x.length);',
						filename: 'test.ts'
					},
					// Type alias containing TSFunctionType — not visited by this rule.
					{
						code: 'type Fn = (x: string[]) => void;',
						filename: 'test.ts'
					},
					// Function declaration with a readonly array parameter — valid.
					{
						code: 'function f(x: readonly string[]) { return x.length; }',
						filename: 'test.ts'
					},
					// Arrow function assigned to a variable with an explicit function type —
					// params have no annotation, types come from contextual typing, not checked.
					{
						code: 'type Fn = (x: string[]) => void; const f: Fn = (x) => x.length;',
						filename: 'test.ts'
					},
					// DeepReadonly<T> parameter with allow entry — treated as readonly.
					// Uses a bare string specifier because the { from: 'file' } form fails
					// for conditional type aliases: specifierSourceMatches resolves
					// type.getSymbol() before type.aliasSymbol, finding the structural
					// result type rather than the alias declaration.
					{
						code: `
							type DeepReadonly<T> = T extends object ? { readonly [P in keyof T]: DeepReadonly<T[P]> } : T;
							interface Data { value: string[] }
							function f(x: DeepReadonly<Data>) { return x.value; }
						`,
						filename: 'test.ts',
						options: [{ allow: ['DeepReadonly'] }]
					}
				],
				invalid: [
					// Function declaration with a mutable array parameter — error.
					{
						code: 'function f(x: string[]) { return x.length; }',
						filename: 'test.ts',
						errors: [{ messageId: 'shouldBeReadonly' }]
					},
					// Standalone arrow function with a mutable array parameter — error.
					{
						code: 'const f = (x: string[]) => x.length;',
						filename: 'test.ts',
						errors: [{ messageId: 'shouldBeReadonly' }]
					},
					// Standalone function expression with a mutable array parameter — error.
					{
						code: 'const f = function(x: string[]) { return x.length; };',
						filename: 'test.ts',
						errors: [{ messageId: 'shouldBeReadonly' }]
					}
				]
			})
		).toBeUndefined();
	});
});

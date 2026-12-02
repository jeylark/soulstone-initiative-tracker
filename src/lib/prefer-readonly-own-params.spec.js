import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import rule from '../../eslint/prefer-readonly-own-params.js';

// tsconfigRootDir points to src/lib so test filenames like 'test.ts' are
// resolved relative to that directory. Imports from './DeepReadonly' reach the
// real project file at src/lib/DeepReadonly.ts.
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

// allow entry for tests: no path qualifier since the test program CWD is
// src/lib rather than the workspace root, making path-relative resolution
// unreliable in the test runner. The production config uses
// { path: 'src/lib/DeepReadonly.ts' } which works correctly during real linting.
const deepReadonlyAllow = [{ from: 'file', name: 'DeepReadonly' }];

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
					// DeepReadonly<T> imported from the project's own file — no error.
					// The rule checks the type reference symbol via getSymbolAtLocation
					// and follows re-export aliases to find the original declaration file,
					// because getTypeFromTypeNode does not preserve aliasSymbol for
					// instantiated conditional generic aliases.
					{
						code: `
							import type { DeepReadonly } from './DeepReadonly';
							interface Data { value: string[] }
							function f(x: DeepReadonly<Data>) { return x.value; }
						`,
						filename: 'test.ts',
						options: [{ allow: deepReadonlyAllow }]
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

import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';
import noGlobalSvelteStyles from './eslint/no-cross-component-styles.js';
import noRemovedGotoOptions from './eslint/no-removed-goto-options.js';
import oneDefaultExportPerFile from './eslint/one-default-export-per-file.js';
import defaultExportMatchesFilename from './eslint/default-export-matches-filename.js';
import fileNameCasing from './eslint/file-name-casing.js';
import projectBoundaries from './eslint/project-boundaries.js';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['src/**/*.{js,ts,svelte}'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte']
			}
		},
		rules: {
			'@typescript-eslint/naming-convention': [
				'error',
				{
					selector: 'typeLike',
					format: ['PascalCase'],
					custom: {
						regex: '^(?!.*[A-Z]{2,})[A-Z][A-Za-z0-9]*$',
						match: true
					}
				},
				{
					selector: 'import',
					format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
					custom: {
						regex:
							'^(?:(?!.*[A-Z]{2,})[a-z][A-Za-z0-9]*|[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)$',
						match: true
					}
				},
				{
					selector: 'variable',
					format: ['camelCase', 'UPPER_CASE'],
					custom: {
						regex: '^(?:(?!.*[A-Z]{2,})[a-z][A-Za-z0-9]*|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)$',
						match: true
					}
				},
				{
					selector: ['variable', 'parameter', 'property', 'accessor'],
					types: ['boolean'],
					format: null,
					custom: {
						regex: '^(is|are|has|have|had|can)[A-Z]',
						match: true
					}
				},
				{
					selector: 'classProperty',
					modifiers: ['static', 'readonly'],
					format: ['UPPER_CASE']
				},
				{
					selector: ['property', 'parameter', 'function', 'method', 'accessor'],
					format: ['camelCase'],
					custom: {
						regex: '^(?!.*[A-Z]{2,})[a-z][A-Za-z0-9]*$',
						match: true
					}
				},
				{
					selector: 'default',
					format: ['camelCase'],
					custom: {
						regex: '^(?!.*[A-Z]{2,})[a-z][A-Za-z0-9]*$',
						match: true
					}
				}
			]
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		files: ['src/**/*.spec.{js,ts}'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: "CallExpression[callee.property.name='stream'][arguments.length=0]",
					message:
						'Blob.stream() may be unavailable in JSDOM; use new Response(text).body for a readable stream fixture.'
				}
			],
			'no-restricted-imports': [
				'error',
				...['node:child_process', 'child_process'].map((name) => ({
					name,
					importNames: ['spawnSync', 'execSync', 'execFileSync'],
					message:
						'A synchronous child process blocks the test event loop, so a test server cannot answer it; use an asynchronous spawn.'
				}))
			]
		}
	},
	{
		files: ['src/**/*.{js,ts,svelte}'],
		plugins: {
			local: {
				rules: {
					'no-global-svelte-styles': noGlobalSvelteStyles,
					'no-removed-goto-options': noRemovedGotoOptions,
					'one-default-export-per-file': oneDefaultExportPerFile,
					'default-export-matches-filename': defaultExportMatchesFilename,
					'project-boundaries': projectBoundaries
				}
			}
		},
		rules: {
			'local/no-global-svelte-styles': 'error',
			'local/no-removed-goto-options': 'error',
			'local/one-default-export-per-file': 'error',
			'local/default-export-matches-filename': 'error',
			'local/project-boundaries': 'error'
		}
	},
	{
		files: ['**/*.{js,ts,svelte}'],
		plugins: {
			fileName: {
				rules: {
					casing: fileNameCasing
				}
			}
		},
		rules: {
			'fileName/casing': 'error'
		}
	}
);

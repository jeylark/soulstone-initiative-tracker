import { ESLint, RuleTester } from 'eslint';
import { describe, expect, it } from 'vitest';
import rule from './no-removed-goto-options.js';

const ruleTester = new RuleTester({
	languageOptions: { parserOptions: { ecmaVersion: 'latest', sourceType: 'module' } }
});

describe('no-removed-goto-options', () => {
	it('reports keepFocus and noScroll in goto options and allows current options', () => {
		expect(
			ruleTester.run('no-removed-goto-options', rule, {
				valid: [
					"goto('/a', { replace: true, reset: false });",
					"goto('/a');",
					"goto('/a', options);",
					// Other functions may use these names.
					"navigate('/a', { keepFocus: true });"
				],
				invalid: [
					{
						code: "goto('/a', { replace: true, keepFocus: true });",
						errors: [{ messageId: 'removedOption', data: { name: 'keepFocus' } }]
					},
					{
						code: "goto('/a', { ['noScroll']: true, 'keepFocus': true });",
						errors: [
							{ messageId: 'removedOption', data: { name: 'noScroll' } },
							{ messageId: 'removedOption', data: { name: 'keepFocus' } }
						]
					}
				]
			})
		).toBeUndefined();
	});

	it('is enabled for Svelte components in src', async () => {
		const eslint = new ESLint();
		const [result] = await eslint.lintText(
			"<script lang=\"ts\">\n\timport { goto } from '$app/navigation';\n\tvoid goto('/a', { ['keepFocus']: true });\n</script>\n",
			{ filePath: 'src/routes/+page.svelte' }
		);

		expect(result?.fatalErrorCount).toBe(0);
		expect(result?.messages.map((message) => message.ruleId)).toContain(
			'local/no-removed-goto-options'
		);
	}, 60000);
});

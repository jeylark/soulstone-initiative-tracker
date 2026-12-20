import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Lints text as an existing source file so the type-aware project service accepts it.
const sourcePath = 'src/lib/components/turn-order/css-length.ts';

/** @param {string} text */
async function lintSource(text) {
	const eslint = new ESLint();
	const [result] = await eslint.lintText(text, { filePath: sourcePath });
	// A parse or project-service error would make every "not reported" assertion pass vacuously.
	expect(result?.fatalErrorCount).toBe(0);
	return (result?.messages ?? []).map((message) => message.ruleId);
}

describe('import naming convention', { timeout: 60000 }, () => {
	it.each([
		"import FACTION_COLORS from './css-length';",
		"import * as MAX_VALUES_2 from './css-length';",
		"import factionColors from './css-length';",
		"import FactionColor from './css-length';"
	])('allows %s', async (source) => {
		expect(await lintSource(source)).not.toContain('@typescript-eslint/naming-convention');
	});

	it.each(['BAD__NAME', 'bad_name'])('reports invalid import name %s', async (name) => {
		expect(await lintSource(`import ${name} from './css-length';`)).toContain(
			'@typescript-eslint/naming-convention'
		);
	});
});

describe('boolean naming convention', { timeout: 60000 }, () => {
	it.each(['isReady', 'areReady', 'hasFocus', 'haveFocus', 'canRoll', 'hadFocus'])(
		'allows the %s prefix',
		async (name) => {
			expect(await lintSource(`export const ${name} = Boolean(globalThis);\n`)).not.toContain(
				'@typescript-eslint/naming-convention'
			);
		}
	);

	it('reports a boolean without an allowed prefix', async () => {
		expect(await lintSource('export const wasFocused = Boolean(globalThis);\n')).toContain(
			'@typescript-eslint/naming-convention'
		);
	});
});

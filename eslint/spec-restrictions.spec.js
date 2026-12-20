import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Lints text as an existing spec file so the type-aware project service accepts it.
const specPath = 'src/lib/components/cards/card.spec.ts';

/** @param {string} text */
async function lintSpec(text) {
	const eslint = new ESLint();
	const [result] = await eslint.lintText(text, { filePath: specPath });
	// A parse or project-service error would make every "allows" assertion pass vacuously.
	expect(result?.fatalErrorCount).toBe(0);
	return (result?.messages ?? []).map((message) => message.ruleId);
}

describe('spec file restrictions', { timeout: 60000 }, () => {
	it('reports Blob.stream() calls', async () => {
		expect(await lintSpec('const stream = new Blob(["a"]).stream();\n')).toContain(
			'no-restricted-syntax'
		);
	});

	it('allows readable stream fixtures built from a Response', async () => {
		expect(await lintSpec('const stream = new Response("a").body;\n')).not.toContain(
			'no-restricted-syntax'
		);
	});

	it('reports synchronous child process imports', async () => {
		expect(
			await lintSpec('import { spawnSync } from "node:child_process";\nspawnSync("a");\n')
		).toContain('no-restricted-imports');
	});

	it('allows asynchronous child process imports', async () => {
		expect(
			await lintSpec('import { spawn } from "node:child_process";\nspawn("a");\n')
		).not.toContain('no-restricted-imports');
	});
});

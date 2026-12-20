import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(new URL('./focused-agent-check.mjs', import.meta.url));

test('focused test command fails when required source has no colocated spec', async () => {
	const root = await mkdtemp(join(tmpdir(), 'focused-agent-check-'));
	const sourceDirectory = join(root, 'src');

	try {
		await mkdir(sourceDirectory);
		await writeFile(join(sourceDirectory, 'missing.ts'), 'export {};');
		const result = spawnSync(process.execPath, [scriptPath, 'test', 'src/missing.ts'], {
			cwd: root,
			encoding: 'utf8'
		});

		assert.equal(result.status, 1);
		assert.match(result.stderr, /src\/missing\.ts/);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

test('focused test command runs the colocated Node spec for a changed MJS script', async () => {
	const root = await mkdtemp(join(tmpdir(), 'focused-agent-check-'));
	const scriptsDirectory = join(root, 'scripts');

	try {
		await mkdir(scriptsDirectory);
		await writeFile(join(scriptsDirectory, 'sample.mjs'), 'export {};');
		await writeFile(
			join(scriptsDirectory, 'sample.spec.mjs'),
			"import test from 'node:test';\ntest('focused Node spec', () => {});\n"
		);
		const environment = { ...process.env };
		delete environment.NODE_TEST_CONTEXT;
		const result = spawnSync(process.execPath, [scriptPath, 'test', 'scripts/sample.mjs'], {
			cwd: root,
			encoding: 'utf8',
			env: environment
		});

		assert.equal(result.status, 0, result.stderr);
		assert.match(`${result.stdout}${result.stderr}`, /focused Node spec/);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

test('focused lint command checks Markdown filename casing', async () => {
	const root = await mkdtemp(join(tmpdir(), 'focused-agent-check-'));
	const docsDirectory = join(root, 'docs');

	try {
		await mkdir(docsDirectory);
		await writeFile(join(docsDirectory, 'lower-case.md'), '# Invalid name\n');
		const result = spawnSync(process.execPath, [scriptPath, 'lint', 'docs/lower-case.md'], {
			cwd: root,
			encoding: 'utf8'
		});

		assert.equal(result.status, 1);
		assert.match(`${result.stdout}${result.stderr}`, /ALL_UPPER_CASE/);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

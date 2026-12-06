import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { selectTestSpecs } from './focused-agent-test-selection.mjs';

test('selectTestSpecs selects a colocated spec for a changed production file', () => {
	const result = selectTestSpecs(
		['src/lib/challenge/model.ts'],
		(path) => path === 'src/lib/challenge/model.spec.ts'
	);

	assert.deepEqual(result, {
		specs: ['src/lib/challenge/model.spec.ts'],
		missing: []
	});
});

test('selectTestSpecs reports a production file without its own spec', () => {
	const result = selectTestSpecs(
		['src/lib/challenge/model.ts'],
		(path) => path === 'src/lib/challenge/index.spec.ts'
	);

	assert.deepEqual(result, {
		specs: ['src/lib/challenge/index.spec.ts'],
		missing: ['src/lib/challenge/model.ts']
	});
});

test('selectTestSpecs does not require tests for docs, test files, or barrels', () => {
	const result = selectTestSpecs(
		['docs/development.md', 'src/lib/challenge/model.spec.ts', 'src/lib/challenge/index.ts'],
		() => false
	);

	assert.deepEqual(result, {
		specs: ['src/lib/challenge/model.spec.ts'],
		missing: []
	});
});

test('selectTestSpecs matches specs for Svelte TypeScript modules', () => {
	const result = selectTestSpecs(
		['src/lib/state.svelte.ts'],
		(path) => path === 'src/lib/state.spec.ts'
	);

	assert.deepEqual(result, {
		specs: ['src/lib/state.spec.ts'],
		missing: []
	});
});

test('focused test command fails before running Vitest when a spec is missing', async () => {
	const root = await mkdtemp(join(tmpdir(), 'focused-agent-check-'));
	const sourceDirectory = join(root, 'src');
	const scriptPath = fileURLToPath(new URL('./focused-agent-check.mjs', import.meta.url));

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

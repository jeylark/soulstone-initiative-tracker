import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { findMissingRelativeLinks, validateTaskTemplate } from './check-task-contract.mjs';

test('findMissingRelativeLinks reports missing Markdown targets', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		await writeFile(join(directory, 'source.md'), '[Missing](docs/missing.md)\n');
		assert.deepEqual(await findMissingRelativeLinks(join(directory, 'source.md')), [
			'docs/missing.md'
		]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskTemplate requires discovery and commit fields', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		await mkdir(join(directory, 'docs'), { recursive: true });
		const templatePath = join(directory, 'docs', 'task-template.md');
		await writeFile(
			templatePath,
			'# Task: <Name>\n\n## Ownership\n\n## Implementation anchor\n\n## Commit scope\n'
		);
		assert.deepEqual(await validateTaskTemplate(templatePath), []);
		await writeFile(templatePath, '# Task: <Name>\n');
		assert.deepEqual(await validateTaskTemplate(templatePath), [
			'Missing ## Ownership',
			'Missing ## Implementation anchor',
			'Missing ## Commit scope'
		]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

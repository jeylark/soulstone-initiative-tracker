import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
	hasByteOrderMark,
	findMissingRelativeLinks,
	validateTaskManifestIndex,
	validateTaskManifestSections,
	validateTaskTemplate
} from './check-task-contract.mjs';

const completeManifest = [
	'# 1.1: Example',
	'## Requirement',
	'## Ownership',
	'## Implementation anchor',
	'## Expected behavior',
	'## Test-first validation',
	'## Implementation boundaries',
	'## Commit scope',
	'## Completion checks',
	'## Change summary',
	'## Retrospective',
	''
].join('\n\n');

test('validateTaskManifestSections accepts a manifest with every template section', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const manifestPath = join(directory, '1.1-example.md');
		await writeFile(manifestPath, completeManifest);
		assert.deepEqual(await validateTaskManifestSections(manifestPath), []);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskManifestSections reports each missing template section', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const manifestPath = join(directory, '1.1-example.md');
		await writeFile(
			manifestPath,
			completeManifest
				.replace('## Commit scope', 'Commit scope text')
				.replace('## Change summary', '### Change summary')
		);
		assert.deepEqual(await validateTaskManifestSections(manifestPath), [
			'Missing ## Commit scope',
			'Missing ## Change summary'
		]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskManifestSections requires the Retrospective section', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const manifestPath = join(directory, '1.1-example.md');
		await writeFile(manifestPath, completeManifest.replace('## Retrospective', ''));
		assert.deepEqual(await validateTaskManifestSections(manifestPath), [
			'Missing ## Retrospective'
		]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskManifestSections ignores headings inside fenced code blocks', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const manifestPath = join(directory, '1.1-example.md');
		await writeFile(
			manifestPath,
			completeManifest.replace('## Commit scope', '```md\n## Commit scope\n```')
		);
		assert.deepEqual(await validateTaskManifestSections(manifestPath), ['Missing ## Commit scope']);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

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

test('validateTaskManifestIndex accepts unique manifests linked from TODO.md', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const tasksDirectory = join(directory, 'docs', 'tasks');
		const todoPath = join(directory, 'TODO.md');
		await mkdir(tasksDirectory, { recursive: true });
		await writeFile(join(tasksDirectory, '2.16-animated-rolls.md'), '# Animated rolls\n');
		await writeFile(join(tasksDirectory, '6.1-accessibility.md'), '# Accessibility\n');
		await writeFile(join(tasksDirectory, 'README.md'), '# Task index\n');
		await writeFile(join(tasksDirectory, 'AGENTS.md'), '# Task guidance\n');
		await writeFile(
			todoPath,
			'[2.16: Animated rolls](docs/tasks/2.16-animated-rolls.md)\n' +
				'[6.1: Accessibility](docs/tasks/6.1-accessibility.md)\n'
		);

		assert.deepEqual(await validateTaskManifestIndex(todoPath, tasksDirectory), []);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskManifestIndex rejects completed items and a Completed section in TODO.md', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const tasksDirectory = join(directory, 'docs', 'tasks');
		const todoPath = join(directory, 'TODO.md');
		await mkdir(tasksDirectory, { recursive: true });
		await writeFile(join(tasksDirectory, '2.1-one.md'), '# First\n');
		await writeFile(
			todoPath,
			'## Open\n\n' +
				'- [ ] [2.1: First](docs/tasks/2.1-one.md)\n' +
				'- [x] 3.1: Finished task\n' +
				'- [X] 3.2: Another finished task\n\n' +
				'## Completed\n'
		);

		assert.deepEqual(await validateTaskManifestIndex(todoPath, tasksDirectory), [
			'TODO.md: completed item must be removed with its manifest: - [X] 3.2: Another finished task',
			'TODO.md: completed item must be removed with its manifest: - [x] 3.1: Finished task',
			'TODO.md: remove the Completed section; delete finished tasks instead'
		]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskManifestIndex reports duplicate, malformed, and unindexed tasks', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const tasksDirectory = join(directory, 'docs', 'tasks');
		const todoPath = join(directory, 'TODO.md');
		await mkdir(tasksDirectory, { recursive: true });
		await writeFile(join(tasksDirectory, '2.1-one.md'), '# First\n');
		await writeFile(join(tasksDirectory, '2.1-two.md'), '# Second\n');
		await writeFile(join(tasksDirectory, '3.1-one.md'), '# Third\n');
		await writeFile(join(tasksDirectory, 'bad-name.md'), '# Invalid\n');
		await writeFile(
			todoPath,
			'[2.1: First](docs/tasks/2.1-one.md)\n' +
				'[9.9: Third](docs/tasks/3.1-one.md)\n' +
				'[5.1: Missing](docs/tasks/5.1-missing.md)\n'
		);

		assert.deepEqual(await validateTaskManifestIndex(todoPath, tasksDirectory), [
			'TODO.md: missing task manifest docs/tasks/5.1-missing.md',
			'TODO.md: task ID 9.9 does not match 3.1 in docs/tasks/3.1-one.md',
			'docs/tasks/2.1-two.md: duplicate task ID 2.1 (also docs/tasks/2.1-one.md)',
			'docs/tasks/2.1-two.md: missing link from TODO.md',
			'docs/tasks/3.1-one.md: duplicate task slug one (also docs/tasks/2.1-one.md)',
			'docs/tasks/bad-name.md: invalid task manifest filename',
			'docs/tasks/bad-name.md: missing link from TODO.md'
		]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('hasByteOrderMark detects a leading BOM and ignores BOM-free files', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const withBom = join(directory, 'with-bom.md');
		const withoutBom = join(directory, 'without-bom.md');
		await writeFile(withBom, Buffer.from([0xef, 0xbb, 0xbf, 0x23, 0x20, 0x41]));
		await writeFile(withoutBom, '# A\n');
		assert.equal(await hasByteOrderMark(withBom), true);
		assert.equal(await hasByteOrderMark(withoutBom), false);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

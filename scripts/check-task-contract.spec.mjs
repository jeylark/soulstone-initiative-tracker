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
	validateTaskReferences,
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
		const templatePath = join(directory, 'docs', 'TASK_TEMPLATE.md');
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

test('validateTaskManifestIndex accepts uniquely named manifests and skips guidance files', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const tasksDirectory = join(directory, 'docs', 'tasks');
		await mkdir(tasksDirectory, { recursive: true });
		await writeFile(join(tasksDirectory, '2.16_ANIMATED_ROLLS.md'), '# Animated rolls\n');
		await writeFile(join(tasksDirectory, '6.1_ACCESSIBILITY.md'), '# Accessibility\n');
		await writeFile(join(tasksDirectory, 'README.md'), '# Task index\n');
		await writeFile(join(tasksDirectory, 'AGENTS.md'), '# Task guidance\n');

		assert.deepEqual(await validateTaskManifestIndex(tasksDirectory), []);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('validateTaskManifestIndex reports duplicate and malformed manifest names', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const tasksDirectory = join(directory, 'docs', 'tasks');
		await mkdir(tasksDirectory, { recursive: true });
		await writeFile(join(tasksDirectory, '2.1_ONE.md'), '# First\n');
		await writeFile(join(tasksDirectory, '2.1_TWO.md'), '# Second\n');
		await writeFile(join(tasksDirectory, '3.1_ONE.md'), '# Third\n');
		await writeFile(join(tasksDirectory, '2.2_BAD-SLUG.md'), '# Invalid separator\n');
		await writeFile(join(tasksDirectory, 'bad-name.md'), '# Invalid\n');

		assert.deepEqual(await validateTaskManifestIndex(tasksDirectory), [
			'docs/tasks/2.1_TWO.md: duplicate task ID 2.1 (also docs/tasks/2.1_ONE.md)',
			'docs/tasks/2.2_BAD-SLUG.md: invalid task manifest filename',
			'docs/tasks/3.1_ONE.md: duplicate task slug ONE (also docs/tasks/2.1_ONE.md)',
			'docs/tasks/bad-name.md: invalid task manifest filename'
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

async function withTaskFiles(manifests, run) {
	const directory = await mkdtemp(join(tmpdir(), 'contract-check-'));
	try {
		const tasksDirectory = join(directory, 'docs', 'tasks');
		await mkdir(tasksDirectory, { recursive: true });
		for (const [name, content] of Object.entries(manifests)) {
			await writeFile(join(tasksDirectory, name), content);
		}
		return await run(tasksDirectory);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

test('validateTaskReferences accepts references to existing tasks and ignores WCAG criteria', async () => {
	const issues = await withTaskFiles(
		{
			'1.1_FIRST.md':
				'# 1.1: First\n\n- Related tasks: 1.2 changes the same file, and WCAG 2.2 AA.\n',
			'1.2_SECOND.md': '# 1.2: Second\n\nCoordinate with tasks 1.1 and 1.2. See SC 2.4.11.\n'
		},
		validateTaskReferences
	);
	assert.deepEqual(issues, []);
});

test('validateTaskReferences reports references to tasks that no longer exist', async () => {
	const issues = await withTaskFiles(
		{
			'1.1_FIRST.md': [
				'# 1.1: First',
				'',
				'- Related tasks: 7.8 also changes the file. Implement',
				'  after 7.8.',
				'- Also see 1.2.',
				'Do not change tasks 1.2, 3.1 through 3.3.',
				''
			].join('\n'),
			'1.2_SECOND.md': '# 1.2: Second\n\nImplement after 9.9.\n'
		},
		validateTaskReferences
	);
	assert.deepEqual(issues, [
		'docs/tasks/1.1_FIRST.md: references missing task 3.1',
		'docs/tasks/1.1_FIRST.md: references missing task 3.3',
		'docs/tasks/1.1_FIRST.md: references missing task 7.8',
		'docs/tasks/1.2_SECOND.md: references missing task 9.9'
	]);
});

test('validateTaskReferences checks references in Markdown outside task manifests', async () => {
	const issues = await withTaskFiles(
		{ '1.1_ACTIVE.md': '# Active task\n' },
		async (tasksDirectory) => {
			await writeFile(
				join(tasksDirectory, '..', 'decisions.md'),
				'The turn list motion was tracked under task 5.7.\n'
			);
			return validateTaskReferences(tasksDirectory);
		}
	);

	assert.deepEqual(issues, ['docs/decisions.md: references missing task 5.7']);
});

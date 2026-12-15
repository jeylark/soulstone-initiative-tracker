/**
 * Runs the name inventory CLI against small fixture repositories created in a temporary directory.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptPath = join(dirname(fileURLToPath(import.meta.url)), 'name-inventory.mjs');
const repositories = [];

after(() => {
	for (const directory of repositories) rmSync(directory, { recursive: true, force: true });
});

function git(directory, ...args) {
	const result = spawnSync(
		'git',
		['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args],
		{ cwd: directory, encoding: 'utf8' }
	);
	assert.equal(result.status, 0, result.stderr);
	return result.stdout;
}

function writeFiles(directory, files) {
	for (const [path, content] of Object.entries(files)) {
		const target = join(directory, path);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, content);
	}
}

/** Creates a git repository whose first commit contains the given files. */
function makeRepository(files) {
	const directory = mkdtempSync(join(tmpdir(), 'name-inventory-'));
	repositories.push(directory);
	git(directory, 'init', '-q');
	writeFiles(directory, files);
	git(directory, 'add', '-A');
	git(directory, 'commit', '-q', '-m', 'base');
	return directory;
}

function run(directory, ...args) {
	return spawnSync(process.execPath, [scriptPath, ...args], { cwd: directory, encoding: 'utf8' });
}

function inventory(directory, ...args) {
	const result = run(directory, ...args, '--format', 'json');
	assert.equal(result.status, 0, result.stderr);
	return JSON.parse(result.stdout);
}

function fileEntry(report, path) {
	const entry = report.files.find((file) => file.path === path);
	assert.ok(entry, `expected an entry for ${path}`);
	return entry;
}

function nameEntry(file, name, kind) {
	const entry = file.names.find(
		(candidate) => candidate.name === name && (!kind || candidate.kind === kind)
	);
	assert.ok(entry, `expected ${kind ?? 'a'} name ${name} in ${file.path}`);
	return entry;
}

const typescriptFixture = `/** Computes totals for the tracker. */
export interface Totals {
	sum: number;
	label?: string;
}
export type Mode = 'a' | 'b';
export function addAll(values: number[], _: number): number {
	let total = 0;
	for (let i = 0; i < values.length; i++) {
		total += values[i];
	}
	const { alpha, beta: gamma } = { alpha: 1, beta: 2 };
	return total + alpha + gamma;
}
const hidden = 1;
export const visible = hidden;
`;

const svelteFixture = `<!-- Shows one card. -->
<script lang="ts">
	let { title, isOpen = false }: { title: string; isOpen?: boolean } = $props();
	const heading = $derived(title.toUpperCase());
</script>

{#snippet row(item: string)}
	{@const shout = item.toUpperCase()}
	<li class="card-row">{shout}</li>
{/snippet}

<ul>{@render row(heading)}</ul>

<style>
	.card-row { --row-gap: 4px; margin: 0.5rem; }
	.card-title:hover { color: red; }
</style>
`;

const cssFixture = `:root { --brand-color: red; }
.btn-primary { color: var(--brand-color); }
`;

describe('name inventory names', () => {
	const directory = makeRepository({
		'src/mod.ts': typescriptFixture,
		'src/lib/Card.svelte': svelteFixture,
		'src/app.css': cssFixture
	});
	const report = inventory(directory, 'src');

	test('lists TypeScript names with kind, line, and exported flag', () => {
		const file = fileEntry(report, 'src/mod.ts');
		assert.equal(file.folder, 'src');
		assert.equal(file.unit, 'mod');
		assert.equal(file.doc, 'Computes totals for the tracker.');
		const expected = [
			['Totals', 'interface', 2, true],
			['sum', 'property', 3, false],
			['label', 'property', 4, false],
			['Mode', 'type', 6, true],
			['addAll', 'function', 7, true],
			['values', 'parameter', 7, false],
			['total', 'variable', 8, false],
			['gamma', 'variable', 12, false],
			['hidden', 'variable', 15, false],
			['visible', 'variable', 16, true]
		];
		for (const [name, kind, line, exported] of expected) {
			const entry = nameEntry(file, name, kind);
			assert.equal(entry.line, line, `${name} line`);
			assert.equal(entry.exported, exported, `${name} exported`);
		}
	});

	test('skips names that carry no information', () => {
		const names = fileEntry(report, 'src/mod.ts').names.map((entry) => entry.name);
		for (const skipped of ['_', 'i', 'alpha', 'beta']) {
			assert.ok(!names.includes(skipped), `${skipped} should be skipped`);
		}
	});

	test('lists Svelte script, snippet, template constant, and style names', () => {
		const file = fileEntry(report, 'src/lib/Card.svelte');
		assert.equal(file.unit, 'Card');
		assert.equal(file.doc, 'Shows one card.');
		const expected = [
			['title', 'prop', 3, true],
			['isOpen', 'prop', 3, true],
			['heading', 'variable', 4, false],
			['row', 'snippet', 7, false],
			['item', 'parameter', 7, false],
			['shout', 'variable', 8, false],
			['card-row', 'css-class', 15, false],
			['--row-gap', 'css-custom-property', 15, false],
			['card-title', 'css-class', 16, false]
		];
		for (const [name, kind, line, exported] of expected) {
			const entry = nameEntry(file, name, kind);
			assert.equal(entry.line, line, `${name} line`);
			assert.equal(entry.exported, exported, `${name} exported`);
		}
		assert.equal(
			file.names.filter((entry) => entry.name === 'title').length,
			1,
			'a prop is not repeated as a type property'
		);
	});

	test('lists CSS classes and custom properties', () => {
		const file = fileEntry(report, 'src/app.css');
		assert.equal(nameEntry(file, '--brand-color', 'css-custom-property').line, 1);
		assert.equal(nameEntry(file, 'btn-primary', 'css-class').line, 2);
		assert.equal(file.names.filter((entry) => entry.name === '--brand-color').length, 1);
	});

	test('prints Markdown by default', () => {
		const result = run(directory, 'src/mod.ts');
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /^## src\/mod\.ts$/m);
		assert.match(result.stdout, /\| addAll \| function \| 7 \| yes \|/);
	});
});

describe('name inventory references', () => {
	const directory = makeRepository({
		'src/a.ts': 'export const count = 1;\nexport const local = 2;\nexport const unusedName = 3;\n',
		'src/b.ts': "import { count, local } from './a';\nconsole.log(count + count, local);\n",
		'other/c.ts': 'const counter = 1;\nexport { counter };\n',
		'other/d.ts': 'export const total = count * 2;\n'
	});
	const file = fileEntry(inventory(directory, 'src/a.ts'), 'src/a.ts');

	test('counts files with whole-word matching, not occurrences', () => {
		assert.equal(nameEntry(file, 'count').references, 2);
		assert.equal(nameEntry(file, 'unusedName').references, 0);
	});

	test('marks a name public when a file outside its folder references it', () => {
		assert.equal(nameEntry(file, 'count').public, true);
		assert.equal(nameEntry(file, 'local').references, 1);
		assert.equal(nameEntry(file, 'local').public, false);
		assert.equal(nameEntry(file, 'unusedName').public, false);
	});
});

describe('name inventory diff mode', () => {
	const message = (className) => `<script lang="ts">
	let { text }: { text: string } = $props();
</script>

<p class="${className}">{text}</p>

<style>
	.${className} { color: red; margin: 0; padding: 0; font-size: 1rem; line-height: 1.5; }
	.${className}-icon { width: 1rem; height: 1rem; }
</style>
`;

	test('reports a moved file with its old path and stale terms', () => {
		const directory = makeRepository({
			'src/lib/components/forms/InputMessage.svelte': message('form-control-message'),
			'src/lib/untouched.ts': 'export const untouched = 1;\n'
		});
		mkdirSync(join(directory, 'src/lib/components'), { recursive: true });
		renameSync(
			join(directory, 'src/lib/components/forms/InputMessage.svelte'),
			join(directory, 'src/lib/components/ValidationMessage.svelte')
		);
		git(directory, 'add', '-A');
		const report = inventory(directory, '--diff', 'HEAD');
		assert.deepEqual(
			report.files.map((file) => file.path),
			['src/lib/components/ValidationMessage.svelte']
		);
		const file = report.files[0];
		assert.equal(file.oldPath, 'src/lib/components/forms/InputMessage.svelte');
		assert.deepEqual(file.staleTerms, ['form']);
		nameEntry(file, 'form-control-message', 'css-class');
	});

	test('reports no stale terms when the old and new names share the word', () => {
		const directory = makeRepository({
			'src/forms/InputMessage.svelte': message('form-control-message')
		});
		renameSync(
			join(directory, 'src/forms/InputMessage.svelte'),
			join(directory, 'src/forms/ValidationMessage.svelte')
		);
		git(directory, 'add', '-A');
		const file = inventory(directory, '--diff', 'HEAD').files[0];
		assert.equal(file.oldPath, 'src/forms/InputMessage.svelte');
		assert.deepEqual(file.staleTerms, []);
	});

	test('selects changed and new files, including untracked ones', () => {
		const directory = makeRepository({
			'src/one.ts': 'export const one = 1;\n',
			'src/two.ts': 'export const two = 2;\n'
		});
		writeFiles(directory, {
			'src/one.ts': 'export const one = 1;\nexport const added = 3;\n',
			'src/three.ts': 'export const three = 3;\n'
		});
		const report = inventory(directory, '--diff', 'HEAD');
		assert.deepEqual(report.files.map((file) => file.path).sort(), ['src/one.ts', 'src/three.ts']);
		assert.equal(report.files[0].oldPath, undefined);
	});

	test('limits a long-lived branch review to task changes since its recorded base', () => {
		const directory = makeRepository({
			'src/unrelated.ts': 'export const original = 1;\n',
			'src/forms/InputMessage.svelte': message('form-control-message')
		});
		writeFiles(directory, { 'src/unrelated.ts': 'export const unrelatedBranchChange = 2;\n' });
		git(directory, 'add', '-A');
		git(directory, 'commit', '-q', '-m', 'earlier branch work');
		const taskBase = git(directory, 'rev-parse', 'HEAD').trim();
		writeFiles(directory, { 'src/committed.ts': 'export const taskCommit = 1;\n' });
		git(directory, 'add', '-A');
		git(directory, 'commit', '-q', '-m', 'task slice');
		renameSync(
			join(directory, 'src/forms/InputMessage.svelte'),
			join(directory, 'src/ValidationMessage.svelte')
		);
		git(directory, 'add', '-A');
		writeFiles(directory, { 'src/untracked.ts': 'export const taskUntracked = 1;\n' });

		const report = inventory(directory, '--diff', taskBase);
		assert.deepEqual(report.files.map((file) => file.path).sort(), [
			'src/ValidationMessage.svelte',
			'src/committed.ts',
			'src/untracked.ts'
		]);
		assert.equal(
			fileEntry(report, 'src/ValidationMessage.svelte').oldPath,
			'src/forms/InputMessage.svelte'
		);
	});
});

describe('name inventory failure behavior', () => {
	test('lists a file that does not parse and still reports the others', () => {
		const directory = makeRepository({
			'src/bad.ts': 'export const = ;\n',
			'src/good.ts': 'export const fine = 1;\n'
		});
		const report = inventory(directory, 'src');
		assert.equal(report.unparsed.length, 1);
		assert.equal(report.unparsed[0].path, 'src/bad.ts');
		assert.ok(report.unparsed[0].reason.length > 0);
		nameEntry(fileEntry(report, 'src/good.ts'), 'fine', 'variable');
		assert.ok(!report.files.some((file) => file.path === 'src/bad.ts'));
	});

	test('truncates names per file and reports the omitted count', () => {
		const directory = makeRepository({
			'src/many.ts': 'const a1 = 1;\nconst a2 = 2;\nconst a3 = 3;\nconst a4 = 4;\nconst a5 = 5;\n'
		});
		const file = fileEntry(inventory(directory, 'src', '--max-names', '2'), 'src/many.ts');
		assert.deepEqual(
			file.names.map((entry) => entry.name),
			['a1', 'a2']
		);
		assert.equal(file.omitted, 3);
		assert.match(run(directory, 'src', '--max-names', '2').stdout, /3 more names omitted/);
	});

	test('exits nonzero for invalid arguments and an unreadable path', () => {
		const directory = makeRepository({ 'src/a.ts': 'export const a = 1;\n' });
		const invalid = [
			[],
			['src', '--format', 'xml'],
			['src', '--unknown'],
			['src', '--max-names', 'abc'],
			['src', '--max-names', '0'],
			['--diff'],
			['src', '--diff', 'HEAD'],
			['--diff', 'no-such-ref'],
			['missing/path']
		];
		for (const args of invalid) {
			const result = run(directory, ...args);
			assert.notEqual(result.status, 0, `expected failure for ${args.join(' ')}`);
			assert.notEqual(result.stderr, '', `expected a message for ${args.join(' ')}`);
		}
	});

	test('exits 0 when it has findings and does not write to the repository', () => {
		const directory = makeRepository({ 'src/a.ts': 'export const a = 1;\n' });
		const result = run(directory, 'src');
		assert.equal(result.status, 0, result.stderr);
		assert.equal(git(directory, 'status', '--porcelain'), '');
	});
});

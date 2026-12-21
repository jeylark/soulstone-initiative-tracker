import assert from 'node:assert/strict';
import test from 'node:test';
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

test('selectTestSpecs matches kebab-case specs for PascalCase Svelte components', () => {
	const paths = [
		'src/routes/challenges/[challengeId]/roll/RollPanel.svelte',
		'src/routes/challenges/[challengeId]/run/RunPanel.svelte',
		'src/routes/challenges/[challengeId]/setup/SetupPanel.svelte'
	];
	const existingSpecs = new Set([
		'src/routes/challenges/[challengeId]/roll/roll-panel.spec.ts',
		'src/routes/challenges/[challengeId]/run/run-panel.spec.ts',
		'src/routes/challenges/[challengeId]/setup/setup-panel.spec.ts'
	]);

	assert.deepEqual(
		selectTestSpecs(paths, (path) => existingSpecs.has(path)),
		{
			specs: [...existingSpecs].sort(),
			missing: []
		}
	);
});

test('selectTestSpecs preserves exact names for SvelteKit route components', () => {
	const result = selectTestSpecs(
		['src/routes/challenges/[challengeId]/+page.svelte'],
		(path) => path === 'src/routes/challenges/[challengeId]/+page.spec.ts'
	);

	assert.deepEqual(result, {
		specs: ['src/routes/challenges/[challengeId]/+page.spec.ts'],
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
		['docs/DEVELOPMENT.md', 'src/lib/challenge/model.spec.ts', 'src/lib/challenge/index.ts'],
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

test('selectTestSpecs selects Node specs for changed MJS modules', () => {
	const result = selectTestSpecs(['scripts/tool.mjs'], (path) => path === 'scripts/tool.spec.mjs');

	assert.deepEqual(result, {
		specs: ['scripts/tool.spec.mjs'],
		missing: []
	});
});

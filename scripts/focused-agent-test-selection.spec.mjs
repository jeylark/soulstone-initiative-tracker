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

test('selectTestSpecs selects Node specs for changed MJS modules', () => {
	const result = selectTestSpecs(['scripts/tool.mjs'], (path) => path === 'scripts/tool.spec.mjs');

	assert.deepEqual(result, {
		specs: ['scripts/tool.spec.mjs'],
		missing: []
	});
});

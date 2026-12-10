import assert from 'node:assert/strict';
import test from 'node:test';
import { findVersionProblems, satisfiesRange } from './check-versions.mjs';

const agreeing = {
	nvmrc: '26.13.0\n',
	dockerfile: [
		'FROM node:26.13.0-bookworm-slim AS build',
		'RUN npm install --global "$(node -p \'process.env.NPM\')"',
		'FROM node:26.13.0-bookworm-slim AS runtime',
		''
	].join('\n'),
	packageJson: {
		packageManager: 'npm@12.0.1',
		engines: { node: '>=26 <27', npm: '>=12 <13' },
		devDependencies: { '@types/node': '^26' }
	}
};

/** Returns the agreeing inputs with the given top-level or nested overrides applied. */
function withChanges({ nvmrc, dockerfile, packageJson } = {}) {
	return {
		nvmrc: nvmrc ?? agreeing.nvmrc,
		dockerfile: dockerfile ?? agreeing.dockerfile,
		packageJson: { ...agreeing.packageJson, ...packageJson }
	};
}

test('findVersionProblems accepts inputs that agree', () => {
	assert.deepEqual(findVersionProblems(agreeing), []);
});

test('findVersionProblems reports an .nvmrc that differs from the Dockerfile tags', () => {
	const problems = findVersionProblems(withChanges({ nvmrc: '26.12.0\n' }));
	assert.equal(problems.length, 2);
	assert.match(problems[0], /\.nvmrc.*26\.12\.0.*Dockerfile.*26\.13\.0/s);
});

test('findVersionProblems reports Dockerfile stages that use different Node tags', () => {
	const dockerfile = agreeing.dockerfile.replace(
		'FROM node:26.13.0-bookworm-slim AS runtime',
		'FROM node:26.12.0-bookworm-slim AS runtime'
	);
	const problems = findVersionProblems(withChanges({ dockerfile }));
	assert.ok(problems.some((problem) => /Dockerfile/.test(problem) && /26\.12\.0/.test(problem)));
});

test('findVersionProblems rejects a Dockerfile Node tag that is not an exact version', () => {
	const dockerfile = agreeing.dockerfile.replaceAll('26.13.0-bookworm-slim', '26-bookworm-slim');
	const problems = findVersionProblems(withChanges({ dockerfile }));
	assert.ok(problems.some((problem) => /exact/.test(problem) && /26-bookworm-slim/.test(problem)));
});

test('findVersionProblems reports a Dockerfile without a Node FROM line', () => {
	const problems = findVersionProblems(withChanges({ dockerfile: 'FROM alpine\n' }));
	assert.ok(problems.some((problem) => /no node/i.test(problem)));
});

test('findVersionProblems reports a Node version outside the engines range', () => {
	const problems = findVersionProblems(
		withChanges({ packageJson: { engines: { node: '>=27 <28', npm: '>=12 <13' } } })
	);
	assert.ok(problems.some((problem) => /engines\.node/.test(problem) && /26\.13\.0/.test(problem)));
});

test('findVersionProblems reports an npm version outside the engines range', () => {
	const problems = findVersionProblems(
		withChanges({ packageJson: { packageManager: 'npm@13.0.0' } })
	);
	assert.ok(problems.some((problem) => /engines\.npm/.test(problem) && /13\.0\.0/.test(problem)));
});

test('findVersionProblems reports an @types/node major that differs from Node', () => {
	const problems = findVersionProblems(
		withChanges({ packageJson: { devDependencies: { '@types/node': '^25.1.0' } } })
	);
	assert.ok(problems.some((problem) => /@types\/node/.test(problem) && /25/.test(problem)));
});

test('findVersionProblems reports a missing @types/node dependency', () => {
	const problems = findVersionProblems(withChanges({ packageJson: { devDependencies: {} } }));
	assert.ok(problems.some((problem) => /@types\/node/.test(problem)));
});

test('findVersionProblems reports a missing or malformed packageManager', () => {
	for (const packageManager of [undefined, 'pnpm@9.0.0', 'npm@12', 'npm']) {
		const problems = findVersionProblems(withChanges({ packageJson: { packageManager } }));
		assert.ok(
			problems.some((problem) => /packageManager/.test(problem)),
			`expected a packageManager problem for ${packageManager}`
		);
	}
});

test('findVersionProblems reports a hard-coded npm version in the Dockerfile', () => {
	const dockerfile = `${agreeing.dockerfile}RUN npm install --global npm@12\n`;
	const problems = findVersionProblems(withChanges({ dockerfile }));
	assert.ok(problems.some((problem) => /npm@12/.test(problem) && /packageManager/.test(problem)));
});

test('findVersionProblems reports a malformed .nvmrc', () => {
	for (const nvmrc of ['', 'lts/*', 'v26', '26']) {
		const problems = findVersionProblems(withChanges({ nvmrc }));
		assert.ok(
			problems.some((problem) => /\.nvmrc/.test(problem)),
			`expected an .nvmrc problem for "${nvmrc}"`
		);
	}
});

test('findVersionProblems accepts a leading v in .nvmrc', () => {
	assert.deepEqual(findVersionProblems(withChanges({ nvmrc: 'v26.13.0\n' })), []);
});

test('findVersionProblems reports missing engines', () => {
	const problems = findVersionProblems(withChanges({ packageJson: { engines: undefined } }));
	assert.ok(problems.some((problem) => /engines\.node/.test(problem)));
	assert.ok(problems.some((problem) => /engines\.npm/.test(problem)));
});

test('satisfiesRange evaluates comparator sets', () => {
	assert.equal(satisfiesRange('26.13.0', '>=26 <27'), true);
	assert.equal(satisfiesRange('27.0.0', '>=26 <27'), false);
	assert.equal(satisfiesRange('25.9.9', '>=26 <27'), false);
	assert.equal(satisfiesRange('26.13.0', '>=26.13.0'), true);
	assert.equal(satisfiesRange('26.12.9', '>=26.13.0'), false);
	assert.equal(satisfiesRange('26.13.0', '>26.13.0'), false);
	assert.equal(satisfiesRange('26.13.0', '<=26.13.0'), true);
});

test('satisfiesRange throws for range syntax it does not support', () => {
	assert.throws(() => satisfiesRange('26.13.0', '^26'), /unsupported/i);
	assert.throws(() => satisfiesRange('26.13.0', '>=26 || >=28'), /unsupported/i);
});

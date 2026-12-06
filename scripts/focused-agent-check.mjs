import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join, relative, resolve } from 'node:path';

const [subcommand, ...explicitPaths] = process.argv.slice(2);

if (subcommand === '--help' || subcommand === '-h' || !subcommand) {
	console.log(`Usage:
  node scripts/focused-agent-check.mjs format [paths...]
  node scripts/focused-agent-check.mjs lint [paths...]
  node scripts/focused-agent-check.mjs test [paths...]`);
	process.exit(0);
}

if (!['format', 'lint', 'test'].includes(subcommand)) {
	console.error(`Unknown subcommand: ${subcommand}`);
	process.exit(1);
}

const ignoredPrefixes = ['build/', 'node_modules/', '.git/', '.svelte-kit/'];

function runGit(args) {
	const result = spawnSync('git', args, { encoding: 'utf8' });
	if (result.status !== 0) return '';
	return result.stdout ?? '';
}

function changedFiles() {
	const tracked = runGit(['diff', '--name-only', '--diff-filter=ACMR', 'HEAD']);
	const untracked = runGit(['ls-files', '--others', '--exclude-standard']);
	return [...tracked.split(/\r?\n/), ...untracked.split(/\r?\n/)]
		.map((path) => path.trim().replaceAll('\\', '/'))
		.filter(Boolean);
}

function isInIgnoredDirectory(path) {
	return ignoredPrefixes.some((prefix) => path.startsWith(prefix));
}

const files = explicitPaths.length
	? explicitPaths.map((path) => relative(resolve(), resolve(path)).replaceAll('\\', '/'))
	: changedFiles();

const relevantFiles = [...new Set(files)]
	.filter((path) => !isInIgnoredDirectory(path))
	.filter((path) => existsSync(resolve(path)));

if (subcommand === 'format') {
	if (!relevantFiles.length) {
		console.log('No changed files to format.');
		process.exit(0);
	}
	runNpx(['prettier', '--write', ...relevantFiles]);
}

if (subcommand === 'lint') {
	if (!relevantFiles.length) {
		console.log('No changed files to lint.');
		process.exit(0);
	}
	const lintable = relevantFiles.filter((path) =>
		['.js', '.mjs', '.ts', '.svelte'].includes(extname(path))
	);
	if (!lintable.length) {
		console.log('No changed lintable files.');
		process.exit(0);
	}
	runNpx(['eslint', ...lintable]);
}

if (subcommand === 'test') {
	const specs = new Set();
	for (const path of relevantFiles) {
		if (/\.spec\.(js|ts)$/.test(path)) {
			specs.add(path);
			continue;
		}
		if (!['.js', '.mjs', '.ts', '.svelte'].includes(extname(path))) continue;

		const directory = dirname(path);
		let basename;
		if (path.endsWith('.svelte.ts')) {
			basename = path.slice(0, -'.svelte.ts'.length);
		} else if (path.endsWith('.svelte.js')) {
			basename = path.slice(0, -'.svelte.js'.length);
		} else if (extname(path) === '.svelte') {
			basename = path.slice(0, -'.svelte'.length);
		} else {
			basename = path.slice(0, -extname(path).length);
		}

		const candidates = [
			`${basename}.spec.ts`,
			`${basename}.spec.js`,
			join(directory, 'index.spec.ts'),
			join(directory, 'index.spec.js')
		].map((candidate) => candidate.replaceAll('\\', '/'));

		for (const candidate of candidates) {
			if (existsSync(resolve(candidate))) specs.add(candidate);
		}
	}

	if (!specs.size) {
		console.log('No colocated spec found for the changed files.');
		process.exit(0);
	}

	runNpx(['vitest', 'run', ...[...specs].sort()]);
}

function runNpx(args) {
	const executable = process.platform === 'win32' ? 'npx.cmd' : 'npx';
	const result = spawnSync(executable, args, {
		stdio: 'inherit',
		shell: process.platform === 'win32'
	});
	process.exit(result.status ?? 1);
}

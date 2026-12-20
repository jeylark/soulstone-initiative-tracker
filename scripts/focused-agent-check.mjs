import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectTestSpecs } from './focused-agent-test-selection.mjs';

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
	const markdown = relevantFiles.filter((path) => path.toLowerCase().endsWith('.md'));
	if (markdown.length) {
		const script = fileURLToPath(new URL('./check-markdown-filenames.mjs', import.meta.url));
		const result = spawnSync(process.execPath, [script, ...markdown], { stdio: 'inherit' });
		if (result.error)
			console.error(`Could not start Markdown filename check: ${result.error.message}`);
		if (result.status !== 0) process.exit(result.status ?? 1);
	}
	const lintable = relevantFiles.filter((path) =>
		['.js', '.mjs', '.ts', '.svelte'].includes(extname(path))
	);
	if (!lintable.length) {
		console.log('No changed code files to lint.');
		process.exit(0);
	}
	runNpx(['eslint', ...lintable]);
}

if (subcommand === 'test') {
	const { specs, missing } = selectTestSpecs(relevantFiles);

	if (missing.length) {
		console.error(`Missing colocated spec for required production files:\n${missing.join('\n')}`);
		process.exit(1);
	}

	if (!specs.length) {
		console.log('No tests selected for the changed files.');
		process.exit(0);
	}

	const nodeSpecs = specs.filter((path) => path.endsWith('.spec.mjs'));
	const vitestSpecs = specs.filter((path) => !path.endsWith('.spec.mjs'));
	if (nodeSpecs.length) runFocusedTests('node', nodeSpecs);
	if (vitestSpecs.length) runFocusedTests('vitest', vitestSpecs);
}

function runFocusedTests(runner, specs) {
	const script = fileURLToPath(new URL('./focused-test.mjs', import.meta.url));
	const result = spawnSync(process.execPath, [script, runner, ...specs], { stdio: 'inherit' });
	if (result.error)
		console.error(`Could not start focused ${runner} tests: ${result.error.message}`);
	if (result.status !== 0) process.exit(result.status ?? 1);
}

function runNpx(args) {
	const executable = process.platform === 'win32' ? 'npx.cmd' : 'npx';
	const result = spawnSync(executable, args, {
		stdio: 'inherit',
		shell: process.platform === 'win32'
	});
	process.exit(result.status ?? 1);
}

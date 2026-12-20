import { execFileSync } from 'node:child_process';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function isUppercaseMarkdownFilename(path) {
	const filename = basename(path);
	if (!filename.toLowerCase().endsWith('.md') || !filename.endsWith('.md')) return false;

	const name = filename.slice(0, -'.md'.length);
	return /^(?:[A-Z0-9]+(?:_[A-Z0-9]+)*|\d+(?:\.\d+)?_[A-Z0-9]+(?:_[A-Z0-9]+)*)$/u.test(name);
}

export function findInvalidMarkdownFilenames(paths) {
	return paths
		.filter((path) => path.toLowerCase().endsWith('.md'))
		.filter((path) => !isUppercaseMarkdownFilename(path))
		.sort();
}

function markdownPathsFromGit() {
	return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
		encoding: 'utf8'
	})
		.split(/\r?\n/u)
		.filter(Boolean);
}

function main() {
	const paths = process.argv.slice(2);
	const markdownPaths = paths.length ? paths : markdownPathsFromGit();
	const invalid = findInvalidMarkdownFilenames(markdownPaths);

	if (invalid.length) {
		console.error(
			invalid
				.map(
					(path) =>
						`${path}: Markdown filename must use ALL_UPPER_CASE with underscores between words.`
				)
				.join('\n')
		);
		process.exitCode = 1;
		return;
	}

	console.log(
		`Markdown filename casing valid across ${markdownPaths.filter((path) => path.toLowerCase().endsWith('.md')).length} files.`
	);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
	main();
}

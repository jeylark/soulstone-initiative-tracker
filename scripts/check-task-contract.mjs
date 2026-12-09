import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const requiredTemplateHeadings = ['## Ownership', '## Implementation anchor', '## Commit scope'];
const requiredManifestHeadings = [
	'## Requirement',
	'## Ownership',
	'## Implementation anchor',
	'## Expected behavior',
	'## Test-first validation',
	'## Implementation boundaries',
	'## Commit scope',
	'## Completion checks',
	'## Change summary',
	'## Retrospective'
];
/** Markdown files in `docs/tasks/` that guide agents or readers and are not task manifests. */
const nonManifestNames = new Set(['README.md', 'AGENTS.md']);
const taskManifestPattern = /^(\d+(?:\.\d+)?)-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

/**
 * Reports whether a file starts with a UTF-8 byte order mark. Windows PowerShell 5.1 adds one when
 * `Set-Content -Encoding UTF8` rewrites a file, which shows up as a changed first line in diffs.
 *
 * @param {string} filePath Path to the file to inspect.
 * @returns {Promise<boolean>} `true` when the first three bytes are EF BB BF.
 */
export async function hasByteOrderMark(filePath) {
	const content = await readFile(filePath);
	return content[0] === 0xef && content[1] === 0xbb && content[2] === 0xbf;
}

export async function findMissingRelativeLinks(markdownPath) {
	const content = await readFile(markdownPath, 'utf8');
	const missing = new Set();
	const linkPattern = /\]\(([^)]+)\)/g;

	for (const match of content.matchAll(linkPattern)) {
		const target = match[1].trim();
		if (!target || target.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(target)) {
			continue;
		}

		const [pathOnly] = target.split('#', 1);
		if (!pathOnly) continue;

		const decodedPath = decodeURIComponent(pathOnly);
		const resolvedTarget = resolve(dirname(resolve(markdownPath)), decodedPath);
		if (!existsSync(resolvedTarget)) {
			missing.add(pathOnly);
		}
	}

	return [...missing].sort();
}

export async function validateTaskTemplate(templatePath) {
	const content = await readFile(templatePath, 'utf8');
	return requiredTemplateHeadings
		.filter((heading) => !content.includes(heading))
		.map((heading) => `Missing ${heading}`);
}

/**
 * Reports template sections that a task manifest does not contain as a heading.
 * Headings inside fenced code blocks do not count.
 *
 * @param {string} manifestPath Path to the task manifest Markdown file.
 * @returns {Promise<string[]>} One `Missing <heading>` message per absent section.
 */
export async function validateTaskManifestSections(manifestPath) {
	const content = await readFile(manifestPath, 'utf8');
	const headings = new Set();
	let isInFence = false;

	for (const line of content.split(/\r?\n/)) {
		if (/^\s*(```|~~~)/.test(line)) {
			isInFence = !isInFence;
		} else if (!isInFence) {
			headings.add(line.trimEnd());
		}
	}

	return requiredManifestHeadings
		.filter((heading) => !headings.has(heading))
		.map((heading) => `Missing ${heading}`);
}

export async function validateTaskManifestIndex(todoPath, tasksDirectory) {
	const repositoryRoot = dirname(resolve(todoPath));
	const entries = await readdir(tasksDirectory, { withFileTypes: true });
	const manifestPaths = entries
		.filter(
			(entry) => entry.isFile() && entry.name.endsWith('.md') && !nonManifestNames.has(entry.name)
		)
		.map((entry) => resolve(tasksDirectory, entry.name));
	const issues = [];
	const taskIds = new Map();
	const slugs = new Map();

	for (const manifestPath of manifestPaths) {
		const manifestName = basename(manifestPath);
		const match = taskManifestPattern.exec(manifestName);
		const relativeManifestPath = relative(repositoryRoot, manifestPath).replaceAll('\\', '/');
		if (!match) {
			issues.push(`${relativeManifestPath}: invalid task manifest filename`);
			continue;
		}

		const [, taskId, slug] = match;
		if (taskIds.has(taskId)) {
			issues.push(
				`${relativeManifestPath}: duplicate task ID ${taskId} (also ${taskIds.get(taskId)})`
			);
		} else {
			taskIds.set(taskId, relativeManifestPath);
		}
		if (slugs.has(slug)) {
			issues.push(`${relativeManifestPath}: duplicate task slug ${slug} (also ${slugs.get(slug)})`);
		} else {
			slugs.set(slug, relativeManifestPath);
		}
	}

	const todoContent = await readFile(todoPath, 'utf8');
	for (const line of todoContent.split(/\r?\n/)) {
		if (/^\s*- \[x\]/i.test(line)) {
			issues.push(`TODO.md: completed item must be removed with its manifest: ${line.trim()}`);
		} else if (/^#+\s+Completed\s*$/i.test(line)) {
			issues.push('TODO.md: remove the Completed section; delete finished tasks instead');
		}
	}
	const linkedManifests = new Set();
	const linkPattern = /\[([^\]]+)\]\(([^)]+)\)/g;
	for (const match of todoContent.matchAll(linkPattern)) {
		const [, label, target] = match;
		const [pathOnly] = target.trim().split('#', 1);
		if (!pathOnly.startsWith('docs/tasks/') || nonManifestNames.has(basename(pathOnly))) continue;

		const linkedPath = resolve(repositoryRoot, pathOnly);
		const relativeLinkedPath = relative(repositoryRoot, linkedPath).replaceAll('\\', '/');
		if (!existsSync(linkedPath)) {
			issues.push(`TODO.md: missing task manifest ${relativeLinkedPath}`);
			continue;
		}
		linkedManifests.add(linkedPath);

		const manifestMatch = taskManifestPattern.exec(basename(linkedPath));
		const labelId = /^(\d+(?:\.\d+)?):/.exec(label.trim())?.[1];
		if (!labelId) {
			issues.push(`TODO.md: task link ${relativeLinkedPath} must begin with a numeric task ID`);
		} else if (manifestMatch && labelId !== manifestMatch[1]) {
			issues.push(
				`TODO.md: task ID ${labelId} does not match ${manifestMatch[1]} in ${relativeLinkedPath}`
			);
		}
	}

	for (const manifestPath of manifestPaths) {
		if (!linkedManifests.has(manifestPath)) {
			const relativeManifestPath = relative(repositoryRoot, manifestPath).replaceAll('\\', '/');
			issues.push(`${relativeManifestPath}: missing link from TODO.md`);
		}
	}

	return issues.sort();
}

/** A task keyword followed by one or more task IDs, such as `task 7.8`, `after 7.8`, or `tasks 7.6 through 7.10`. */
const taskKeywordPattern =
	/\b(?:tasks?|after)\s+(\d+\.\d+(?:\s*(?:,|and|or|through|to|-|\u2013)\s*\d+\.\d+)*)/gi;
const taskIdPattern = /(?<![\d.])\d+\.\d+(?!\.?\d)/g;
const accessibilityCriterionPattern = /\b(?:WCAG|SC)\s+\d+(?:\.\d+)+/g;

function extractTaskIds(text) {
	return [...text.replace(accessibilityCriterionPattern, '').matchAll(taskIdPattern)].map(
		(match) => match[0]
	);
}

/** Collects the text of every `Related tasks:` bullet, including its unindented and indented continuation lines. */
function relatedTaskText(content) {
	const lines = content.split(/\r?\n/);
	const collected = [];
	for (let index = 0; index < lines.length; index += 1) {
		if (!/^\s*- Related tasks:/.test(lines[index])) continue;
		collected.push(lines[index]);
		while (
			index + 1 < lines.length &&
			lines[index + 1].trim() &&
			!/^(\s*- |#)/.test(lines[index + 1])
		) {
			index += 1;
			collected.push(lines[index]);
		}
	}
	return collected.join('\n');
}

/**
 * Reports task IDs that `TODO.md` or a task manifest mentions in a `Related tasks:` bullet or after
 * `task`, `tasks`, or `after`, but that have neither a manifest nor a `TODO.md` item. Finished tasks
 * are deleted, so a leftover reference points at work that no longer exists. WCAG and SC criteria
 * such as `WCAG 2.2` are not task IDs.
 *
 * @param {string} todoPath Path to `TODO.md`.
 * @param {string} tasksDirectory Path to `docs/tasks/`.
 * @returns {Promise<string[]>} Sorted `<file>: references missing task <id>` messages.
 */
export async function validateTaskReferences(todoPath, tasksDirectory) {
	const repositoryRoot = dirname(resolve(todoPath));
	const entries = await readdir(tasksDirectory, { withFileTypes: true });
	const manifestNames = entries
		.filter(
			(entry) => entry.isFile() && entry.name.endsWith('.md') && !nonManifestNames.has(entry.name)
		)
		.map((entry) => entry.name);
	const knownIds = new Set(
		manifestNames.map((name) => taskManifestPattern.exec(name)?.[1]).filter(Boolean)
	);
	const files = [
		{ path: resolve(todoPath), label: 'TODO.md' },
		...manifestNames.map((name) => ({
			path: resolve(tasksDirectory, name),
			label: relative(repositoryRoot, resolve(tasksDirectory, name)).replaceAll('\\', '/')
		}))
	];
	const issues = [];

	for (const { path, label } of files) {
		const content = await readFile(path, 'utf8');
		const mentioned = new Set(extractTaskIds(relatedTaskText(content)));
		for (const match of content
			.replace(accessibilityCriterionPattern, '')
			.matchAll(taskKeywordPattern)) {
			for (const id of extractTaskIds(match[1])) mentioned.add(id);
		}
		for (const id of mentioned) {
			if (!knownIds.has(id)) issues.push(`${label}: references missing task ${id}`);
		}
	}

	return issues.sort();
}
async function findMarkdownFiles(directory) {
	const entries = await readdir(directory, { withFileTypes: true });
	const files = [];

	for (const entry of entries) {
		if (entry.isDirectory()) {
			if (!['node_modules', '.git', 'build', 'data', 'release'].includes(entry.name)) {
				files.push(...(await findMarkdownFiles(join(directory, entry.name))));
			}
		} else if (entry.name.endsWith('.md')) {
			files.push(join(directory, entry.name));
		}
	}

	return files;
}

async function main() {
	const repositoryRoot = resolve('.');
	const markdownFiles = await findMarkdownFiles(repositoryRoot);
	const issues = [];

	for (const markdownPath of markdownFiles) {
		if (await hasByteOrderMark(markdownPath)) {
			issues.push(
				`${relative(repositoryRoot, markdownPath).replaceAll('\\', '/')}: remove the byte order mark; write files as UTF-8 without a BOM`
			);
		}
		for (const missingTarget of await findMissingRelativeLinks(markdownPath)) {
			issues.push(
				`${relative(repositoryRoot, markdownPath).replaceAll('\\', '/')}: missing ${missingTarget}`
			);
		}
	}

	const templatePath = join(repositoryRoot, 'docs', 'task-template.md');
	for (const issue of await validateTaskTemplate(templatePath)) {
		issues.push(`docs/task-template.md: ${issue}`);
	}

	for (const issue of await validateTaskManifestIndex(
		join(repositoryRoot, 'TODO.md'),
		join(repositoryRoot, 'docs', 'tasks')
	)) {
		issues.push(issue);
	}

	for (const issue of await validateTaskReferences(
		join(repositoryRoot, 'TODO.md'),
		join(repositoryRoot, 'docs', 'tasks')
	)) {
		issues.push(issue);
	}

	const tasksDirectory = join(repositoryRoot, 'docs', 'tasks');
	const manifestNames = (await readdir(tasksDirectory))
		.filter((name) => name.endsWith('.md') && !nonManifestNames.has(name))
		.sort();
	for (const manifestName of manifestNames) {
		for (const issue of await validateTaskManifestSections(join(tasksDirectory, manifestName))) {
			issues.push(`docs/tasks/${manifestName}: ${issue}`);
		}
	}

	if (issues.length) {
		console.error(issues.join('\n'));
		process.exit(1);
	}

	console.log(`Task contract valid across ${markdownFiles.length} Markdown files.`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
	await main();
}

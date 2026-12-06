import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const requiredTemplateHeadings = ['## Ownership', '## Implementation anchor', '## Commit scope'];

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

	if (issues.length) {
		console.error(issues.join('\n'));
		process.exit(1);
	}

	console.log(`Task contract valid across ${markdownFiles.length} Markdown files.`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
	await main();
}

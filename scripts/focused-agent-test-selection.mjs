import { existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

function isRequiredProductionFile(path) {
	if (!path.startsWith('src/')) return false;
	if (!['.js', '.mjs', '.ts', '.svelte'].includes(extname(path))) return false;
	if (/\.spec\.(m?js|ts)$/.test(path)) return false;

	const filename = path.slice(path.lastIndexOf('/') + 1);
	return !/^index(?:\.svelte)?\.(js|mjs|ts)$/.test(filename);
}

/**
 * Selects colocated specs and reports source files that require a spec but have none.
 * @param {readonly string[]} paths Changed repository-relative paths.
 * @param {(path: string) => boolean} fileExists Checks whether a candidate spec exists.
 * @returns {{ specs: string[], missing: string[] }} Selected specs and source paths missing specs.
 */
export function selectTestSpecs(paths, fileExists = (path) => existsSync(resolve(path))) {
	const specs = new Set();
	const missing = [];

	for (const path of paths) {
		if (/\.spec\.(m?js|ts)$/.test(path)) {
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

		const basenames = [basename];
		const nameStart = basename.lastIndexOf('/') + 1;
		const name = basename.slice(nameStart);
		if (extname(path) === '.svelte' && /^[A-Z]/u.test(name)) {
			const kebabName = name
				.replace(/([A-Z]+)([A-Z][a-z])/gu, '$1-$2')
				.replace(/([a-z0-9])([A-Z])/gu, '$1-$2')
				.toLowerCase();
			basenames.push(`${basename.slice(0, nameStart)}${kebabName}`);
		}
		const colocatedCandidates = basenames.flatMap((candidate) =>
			['mjs', 'ts', 'js'].map((extension) => `${candidate}.spec.${extension}`)
		);
		const integrationCandidates = [
			join(directory, 'index.spec.mjs'),
			join(directory, 'index.spec.ts'),
			join(directory, 'index.spec.js')
		].map((candidate) => candidate.replaceAll('\\', '/'));
		const hasColocatedSpec = colocatedCandidates.some(fileExists);

		for (const candidate of [...colocatedCandidates, ...integrationCandidates]) {
			if (fileExists(candidate)) specs.add(candidate);
		}

		if (!hasColocatedSpec && isRequiredProductionFile(path)) missing.push(path);
	}

	return { specs: [...specs].sort(), missing: missing.sort() };
}

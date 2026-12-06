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

		const colocatedCandidates = [
			`${basename}.spec.mjs`,
			`${basename}.spec.ts`,
			`${basename}.spec.js`
		];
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

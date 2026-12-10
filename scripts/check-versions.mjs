import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const exactVersionPattern = /^\d+\.\d+\.\d+$/;
const comparatorPattern = /^(>=|<=|>|<|=)?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/;

/**
 * Parses a `major.minor.patch` string into numbers.
 *
 * @param {string} version An exact version.
 * @returns {number[]} The three numeric parts.
 */
function parseExact(version) {
	return version.split('.').map(Number);
}

/**
 * Compares two numeric version triples.
 *
 * @param {number[]} left First version.
 * @param {number[]} right Second version.
 * @returns {number} A negative, zero, or positive number.
 */
function compareVersions(left, right) {
	for (let index = 0; index < 3; index += 1) {
		if (left[index] !== right[index]) return left[index] - right[index];
	}
	return 0;
}

/**
 * Tests an exact version against a space-separated set of comparators such as `>=26 <27`.
 * Only `>=`, `>`, `<=`, `<`, and `=` are supported, because `engines` uses nothing else.
 *
 * @param {string} version An exact `major.minor.patch` version.
 * @param {string} range A comparator set.
 * @returns {boolean} Whether every comparator holds.
 * @throws {Error} When the range uses syntax this function does not support.
 */
export function satisfiesRange(version, range) {
	const target = parseExact(version);
	const comparators = range.trim().split(/\s+/);

	return comparators.every((comparator) => {
		const match = comparatorPattern.exec(comparator);
		if (!match) throw new Error(`Unsupported version range syntax: "${comparator}" in "${range}".`);

		const [, operator = '=', major, minor = '0', patch = '0'] = match;
		const difference = compareVersions(target, [Number(major), Number(minor), Number(patch)]);
		switch (operator) {
			case '>=':
				return difference >= 0;
			case '>':
				return difference > 0;
			case '<=':
				return difference <= 0;
			case '<':
				return difference < 0;
			default:
				return difference === 0;
		}
	});
}

/**
 * Checks one `engines` range and returns a problem text when it rejects the version.
 *
 * @param {string} field Name used in messages, for example `engines.node`.
 * @param {string | undefined} range The range from `package.json`.
 * @param {string} version The exact version to test.
 * @returns {string[]} Zero or one problem.
 */
function checkEngine(field, range, version) {
	if (typeof range !== 'string' || range.trim() === '') {
		return [`package.json has no ${field} range.`];
	}
	try {
		return satisfiesRange(version, range)
			? []
			: [`${version} does not satisfy ${field} "${range}".`];
	} catch (error) {
		return [`${field}: ${error.message}`];
	}
}

/**
 * Compares the Node and npm versions that `.nvmrc`, the Dockerfile, and `package.json` pin.
 *
 * @param {{ nvmrc: string, dockerfile: string, packageJson: object }} inputs File contents.
 * @returns {string[]} One text per disagreement; empty when everything agrees.
 */
export function findVersionProblems({ nvmrc, dockerfile, packageJson }) {
	const problems = [];

	const nvmrcVersion = nvmrc.trim().replace(/^v/, '');
	const hasNodeVersion = exactVersionPattern.test(nvmrcVersion);
	if (!hasNodeVersion) {
		problems.push(
			`.nvmrc must hold an exact Node version such as 26.13.0, found "${nvmrc.trim()}".`
		);
	}

	const fromLines = dockerfile
		.split(/\r?\n/)
		.map((text, index) => ({ text, line: index + 1 }))
		.map(({ text, line }) => ({ match: /^FROM\s+node:(\S+)/i.exec(text), line }))
		.filter(({ match }) => match);
	if (fromLines.length === 0) {
		problems.push('Dockerfile has no node FROM line.');
	}
	for (const { match, line } of fromLines) {
		const tagVersion = match[1].split('-')[0];
		if (!exactVersionPattern.test(tagVersion)) {
			problems.push(
				`Dockerfile line ${line} must use an exact Node version, found tag "${match[1]}".`
			);
		} else if (hasNodeVersion && tagVersion !== nvmrcVersion) {
			problems.push(`.nvmrc is ${nvmrcVersion} but Dockerfile line ${line} uses ${tagVersion}.`);
		}
	}

	if (hasNodeVersion) {
		problems.push(...checkEngine('engines.node', packageJson.engines?.node, nvmrcVersion));
	}

	const packageManager = /^npm@(\d+\.\d+\.\d+)$/.exec(packageJson.packageManager ?? '');
	if (packageManager) {
		problems.push(...checkEngine('engines.npm', packageJson.engines?.npm, packageManager[1]));
	} else {
		problems.push(
			`packageManager must be "npm@<major.minor.patch>", found "${packageJson.packageManager}".`
		);
	}
	for (const [index, text] of dockerfile.split(/\r?\n/).entries()) {
		const hardCoded = /npm@\d\S*/.exec(text);
		if (hardCoded) {
			problems.push(
				`Dockerfile line ${index + 1} hard-codes ${hardCoded[0]}; read packageManager from package.json instead.`
			);
		}
	}

	const typesNode =
		packageJson.devDependencies?.['@types/node'] ?? packageJson.dependencies?.['@types/node'];
	const typesMajor = /(\d+)/.exec(typesNode ?? '')?.[1];
	if (!typesMajor) {
		problems.push('package.json has no @types/node dependency.');
	} else if (hasNodeVersion && typesMajor !== nvmrcVersion.split('.')[0]) {
		problems.push(`@types/node major is ${typesMajor} but the Node version is ${nvmrcVersion}.`);
	}

	return problems;
}

/** Reads the real files and reports every disagreement. */
async function main() {
	const [nvmrc, dockerfile, packageContents] = await Promise.all([
		readFile(new URL('../.nvmrc', import.meta.url), 'utf8'),
		readFile(new URL('../Dockerfile', import.meta.url), 'utf8'),
		readFile(new URL('../package.json', import.meta.url), 'utf8')
	]);

	const problems = findVersionProblems({
		nvmrc,
		dockerfile,
		packageJson: JSON.parse(packageContents)
	});
	if (problems.length > 0) {
		for (const problem of problems) console.error(problem);
		process.exitCode = 1;
		return;
	}
	console.log(`Toolchain versions are consistent: Node ${nvmrc.trim()}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main();
}

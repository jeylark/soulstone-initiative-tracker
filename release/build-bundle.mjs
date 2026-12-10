/**
 * Assembles the registry-free release bundle: a gzip-compressed tar archive that holds the Docker
 * image, the release Compose file, `deploy.sh`, a checksum list, and a metadata file.
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const bundlePrefix = 'soulstone-initiative-tracker';
const defaultPlatform = 'linux/amd64';
const defaultOutputDirectory = 'release-output';
const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const commitPattern = /^[0-9a-f]{40}$/;
const imageIdPattern = /^sha256:[0-9a-f]{64}$/;
const platformPattern = /^[a-z0-9]+\/[a-z0-9]+(?:\/[a-z0-9]+)?$/;

/** Maps each command-line option to the property it fills and whether it is required. */
const options = new Map([
	['--image', { key: 'imagePath', required: true }],
	['--image-id', { key: 'imageId', required: true }],
	['--commit', { key: 'commit', required: true }],
	['--platform', { key: 'platform', required: false }],
	['--output', { key: 'outputDirectory', required: false }]
]);

/**
 * Parses the command-line options of the bundle builder.
 *
 * @param {string[]} argv The arguments after the script name.
 * @returns {{ imagePath: string, imageId: string, commit: string, platform: string, outputDirectory: string }}
 * @throws {Error} For an unknown option, a missing value, or a missing required option.
 */
export function parseArguments(argv) {
	/** @type {Record<string, string>} */
	const values = { platform: defaultPlatform, outputDirectory: defaultOutputDirectory };

	for (let index = 0; index < argv.length; index += 2) {
		const option = options.get(argv[index]);
		if (!option) throw new Error(`Unknown option: ${argv[index]}`);

		const value = argv[index + 1];
		if (value === undefined || value.startsWith('--')) {
			throw new Error(`Option ${argv[index]} needs a value.`);
		}
		values[option.key] = value;
	}

	for (const [name, { key, required }] of options) {
		if (required && values[key] === undefined) throw new Error(`Option ${name} is required.`);
	}

	return /** @type {ReturnType<typeof parseArguments>} */ (values);
}

/**
 * Reads a required input file and names the file in the error when it is missing.
 *
 * @param {string} path Absolute path.
 * @param {string} label How to name the file in an error.
 * @returns {Promise<string>} The file contents.
 */
async function readInput(path, label) {
	try {
		return await readFile(path, 'utf8');
	} catch (error) {
		throw new Error(`Cannot read ${label}: ${error instanceof Error ? error.message : error}`, {
			cause: error
		});
	}
}

/**
 * Returns the SHA-256 hex digest of a file.
 *
 * @param {string} path Absolute path.
 * @returns {Promise<string>} The digest.
 */
async function hashFile(path) {
	return createHash('sha256')
		.update(await readFile(path))
		.digest('hex');
}

/**
 * Builds the release bundle.
 *
 * @param {object} input
 * @param {string} input.rootDirectory Repository root that holds `package.json`,
 *   `docker-compose.release.yml`, and `deploy.sh`.
 * @param {string} input.imagePath The `docker save` archive of the release image.
 * @param {string} input.imageId The image ID, `sha256:` plus 64 hex digits.
 * @param {string} input.commit The 40-digit source commit.
 * @param {string} input.platform The image platform, such as `linux/amd64`.
 * @param {string} input.outputDirectory Where to write the bundle.
 * @returns {Promise<{ name: string, path: string, version: string }>} The written bundle.
 * @throws {Error} When an input is missing, malformed, or inconsistent with the others.
 */
export async function buildBundle({
	rootDirectory,
	imagePath,
	imageId,
	commit,
	platform,
	outputDirectory
}) {
	if (!commitPattern.test(commit)) {
		throw new Error(`The commit must be 40 lowercase hex digits, not "${commit}".`);
	}
	if (!imageIdPattern.test(imageId)) {
		throw new Error(`The image ID must be "sha256:" plus 64 hex digits, not "${imageId}".`);
	}
	if (!platformPattern.test(platform)) {
		throw new Error(`The platform must look like "linux/amd64", not "${platform}".`);
	}

	let packageData;
	try {
		packageData = JSON.parse(await readInput(join(rootDirectory, 'package.json'), 'package.json'));
	} catch (error) {
		if (error instanceof SyntaxError)
			throw new Error('package.json is not valid JSON.', { cause: error });
		throw error;
	}
	const version = packageData?.version;
	if (typeof version !== 'string' || !versionPattern.test(version)) {
		throw new Error(`package.json needs a version such as 1.2.3 or 1.2.3-0, not "${version}".`);
	}

	const compose = await readInput(
		join(rootDirectory, 'docker-compose.release.yml'),
		'docker-compose.release.yml'
	);
	const composeImage = /^\s*image:\s*[^:\s]+:(\S+)\s*$/m.exec(compose);
	if (!composeImage) {
		throw new Error('docker-compose.release.yml does not contain an image tag.');
	}
	if (composeImage[1] !== version) {
		throw new Error(
			`Version mismatch: package.json is ${version}, docker-compose.release.yml is ${composeImage[1]}.`
		);
	}

	const deployPath = join(rootDirectory, 'deploy.sh');
	await readInput(deployPath, 'deploy.sh');

	let imageSize;
	try {
		imageSize = (await stat(imagePath)).size;
	} catch (error) {
		throw new Error(`Cannot read the image archive ${imagePath}.`, { cause: error });
	}
	if (imageSize === 0) throw new Error(`The image archive ${imagePath} is empty.`);

	const name = `${bundlePrefix}-${version}`;
	const stagingRoot = await mkdtemp(join(tmpdir(), 'release-bundle-'));
	try {
		const folder = join(stagingRoot, name);
		await mkdir(folder);
		await copyFile(imagePath, join(folder, 'image.tar'));
		await copyFile(
			join(rootDirectory, 'docker-compose.release.yml'),
			join(folder, 'docker-compose.release.yml')
		);
		await copyFile(deployPath, join(folder, 'deploy.sh'));
		await chmod(join(folder, 'deploy.sh'), 0o755);
		await writeFile(
			join(folder, 'metadata.json'),
			`${JSON.stringify({ version, commit, imageId, platform }, null, '\t')}\n`
		);

		const checksummed = ['deploy.sh', 'docker-compose.release.yml', 'image.tar', 'metadata.json'];
		const lines = [];
		for (const file of checksummed) lines.push(`${await hashFile(join(folder, file))}  ${file}`);
		await writeFile(join(folder, 'SHA256SUMS'), `${lines.join('\n')}\n`);

		await mkdir(outputDirectory, { recursive: true });
		const archiveName = `${name}.tar.gz`;
		const archivePath = join(resolve(outputDirectory), archiveName);
		await execFileAsync('tar', ['-czf', archivePath, '-C', stagingRoot, name]);
		return { name: archiveName, path: archivePath, version };
	} finally {
		await rm(stagingRoot, { recursive: true, force: true });
	}
}

/** Builds the bundle from the command-line options and prints its path. */
async function main() {
	const inputs = parseArguments(process.argv.slice(2));
	const bundle = await buildBundle({
		...inputs,
		rootDirectory: fileURLToPath(new URL('..', import.meta.url))
	});
	console.log(`Wrote ${bundle.path}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	try {
		await main();
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	}
}

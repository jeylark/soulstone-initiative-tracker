import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { buildBundle, parseArguments } from './build-bundle.mjs';

const execFileAsync = promisify(execFile);

const version = '1.2.3-4';
const commit = 'a'.repeat(40);
const imageId = `sha256:${'b'.repeat(64)}`;
const bundleName = `soulstone-initiative-tracker-${version}`;

/**
 * Creates a fixture repository root and an image archive, runs the callback, and removes both.
 *
 * @param {(context: { rootDirectory: string, imagePath: string, outputDirectory: string }) => Promise<void>} callback
 * @param {{ packageJson?: string, compose?: string, deploy?: string | null, image?: string | null }} [overrides]
 */
async function withFixture(callback, overrides = {}) {
	const directory = await mkdtemp(join(tmpdir(), 'build-bundle-'));
	try {
		const rootDirectory = join(directory, 'root');
		const outputDirectory = join(directory, 'output');
		const imagePath = join(directory, 'image.tar');
		await mkdir(rootDirectory);

		await writeFile(
			join(rootDirectory, 'package.json'),
			overrides.packageJson ?? JSON.stringify({ name: 'example', version })
		);
		await writeFile(
			join(rootDirectory, 'docker-compose.release.yml'),
			overrides.compose ??
				`services:\n  app:\n    image: soulstone-initiative-tracker-app:${version}\n`
		);
		if (overrides.deploy !== null) {
			await writeFile(
				join(rootDirectory, 'deploy.sh'),
				overrides.deploy ?? '#!/usr/bin/env bash\n',
				{
					mode: 0o755
				}
			);
		}
		if (overrides.image !== null) {
			await writeFile(imagePath, overrides.image ?? 'image bytes');
		}

		await callback({ rootDirectory, imagePath, outputDirectory });
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

/**
 * Builds a bundle with valid defaults and optional input overrides.
 *
 * @param {{ rootDirectory: string, imagePath: string, outputDirectory: string }} context
 * @param {Record<string, string>} [inputs]
 */
function build({ rootDirectory, imagePath, outputDirectory }, inputs = {}) {
	return buildBundle({
		rootDirectory,
		imagePath,
		outputDirectory,
		imageId,
		commit,
		platform: 'linux/amd64',
		...inputs
	});
}

test('buildBundle writes a complete bundle with matching checksums and metadata', async () => {
	await withFixture(async (context) => {
		const result = await build(context);
		assert.equal(result.name, `${bundleName}.tar.gz`);
		assert.equal(result.path, join(context.outputDirectory, `${bundleName}.tar.gz`));

		const extractDirectory = join(context.outputDirectory, 'extract');
		await mkdir(extractDirectory);
		await execFileAsync('tar', ['-xzf', result.path, '-C', extractDirectory]);
		const folder = join(extractDirectory, bundleName);

		const metadata = JSON.parse(await readFile(join(folder, 'metadata.json'), 'utf8'));
		assert.deepEqual(metadata, {
			version,
			commit,
			imageId,
			platform: 'linux/amd64'
		});

		const lines = (await readFile(join(folder, 'SHA256SUMS'), 'utf8')).trim().split('\n');
		const names = lines.map((line) => line.split('  ')[1]).sort();
		assert.deepEqual(names, [
			'deploy.sh',
			'docker-compose.release.yml',
			'image.tar',
			'metadata.json'
		]);
		for (const line of lines) {
			const [hash, name] = line.split('  ');
			const actual = createHash('sha256')
				.update(await readFile(join(folder, name)))
				.digest('hex');
			assert.equal(hash, actual, `checksum of ${name}`);
		}

		assert.equal(await readFile(join(folder, 'image.tar'), 'utf8'), 'image bytes');
		if (process.platform !== 'win32') {
			assert.ok(((await stat(join(folder, 'deploy.sh'))).mode & 0o111) !== 0, 'deploy.sh runs');
		}
	});
});

test('buildBundle accepts a stable version without a suffix', async () => {
	await withFixture(
		async (context) => {
			const result = await build(context);
			assert.equal(result.name, 'soulstone-initiative-tracker-2.0.0.tar.gz');
		},
		{
			packageJson: JSON.stringify({ version: '2.0.0' }),
			compose: 'services:\n  app:\n    image: soulstone-initiative-tracker-app:2.0.0\n'
		}
	);
});

test('buildBundle rejects a missing image archive', async () => {
	await withFixture(
		async (context) => {
			await assert.rejects(build(context), /image archive/i);
		},
		{ image: null }
	);
});

test('buildBundle rejects an empty image archive', async () => {
	await withFixture(
		async (context) => {
			await assert.rejects(build(context), /image archive.*empty/i);
		},
		{ image: '' }
	);
});

test('buildBundle rejects a missing release Compose file', async () => {
	await withFixture(async (context) => {
		await rm(join(context.rootDirectory, 'docker-compose.release.yml'));
		await assert.rejects(build(context), /docker-compose\.release\.yml/);
	});
});

test('buildBundle rejects a missing deploy script', async () => {
	await withFixture(
		async (context) => {
			await assert.rejects(build(context), /deploy\.sh/);
		},
		{ deploy: null }
	);
});

test('buildBundle rejects a Compose image tag that differs from the package version', async () => {
	await withFixture(
		async (context) => {
			await assert.rejects(build(context), /version mismatch.*1\.2\.3-4.*9\.9\.9/i);
		},
		{ compose: 'services:\n  app:\n    image: soulstone-initiative-tracker-app:9.9.9\n' }
	);
});

test('buildBundle rejects a Compose file without an image tag', async () => {
	await withFixture(
		async (context) => {
			await assert.rejects(build(context), /image tag/i);
		},
		{ compose: 'services:\n  app:\n    build: .\n' }
	);
});

test('buildBundle rejects malformed package.json', async () => {
	await withFixture(
		async (context) => {
			await assert.rejects(build(context), /package\.json/);
		},
		{ packageJson: '{ not json' }
	);
});

test('buildBundle rejects a package.json without a valid version', async () => {
	for (const packageJson of [JSON.stringify({}), JSON.stringify({ version: 'latest' })]) {
		await withFixture(
			async (context) => {
				await assert.rejects(build(context), /package\.json.*version/i);
			},
			{ packageJson }
		);
	}
});

test('buildBundle rejects a malformed commit, image ID, or platform', async () => {
	await withFixture(async (context) => {
		await assert.rejects(build(context, { commit: 'abc123' }), /commit/i);
		await assert.rejects(build(context, { imageId: 'sha256:short' }), /image ID/i);
		await assert.rejects(build(context, { imageId: 'b'.repeat(64) }), /image ID/i);
		await assert.rejects(build(context, { platform: 'amd64' }), /platform/i);
	});
});

test('parseArguments reads every option and defaults the platform', () => {
	assert.deepEqual(
		parseArguments(['--image', 'image.tar', '--image-id', imageId, '--commit', commit]),
		{
			imagePath: 'image.tar',
			imageId,
			commit,
			platform: 'linux/amd64',
			outputDirectory: 'release-output'
		}
	);
	assert.deepEqual(
		parseArguments([
			'--image',
			'image.tar',
			'--image-id',
			imageId,
			'--commit',
			commit,
			'--platform',
			'linux/arm64',
			'--output',
			'out'
		]),
		{ imagePath: 'image.tar', imageId, commit, platform: 'linux/arm64', outputDirectory: 'out' }
	);
});

test('parseArguments rejects unknown options and missing values', () => {
	assert.throws(() => parseArguments(['--bogus', 'x']), /unknown option/i);
	assert.throws(() => parseArguments(['--image']), /--image.*value/i);
	assert.throws(
		() => parseArguments(['--image', 'image.tar', '--commit', commit]),
		/--image-id.*required/i
	);
});

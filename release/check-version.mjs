import { readFile } from 'node:fs/promises';

const [packageContents, composeContents] = await Promise.all([
	readFile(new URL('../package.json', import.meta.url), 'utf8'),
	readFile(new URL('../docker-compose.release.yml', import.meta.url), 'utf8')
]);

const packageData = JSON.parse(packageContents);
const releaseImage = composeContents.match(/^\s*image:\s*[^:\s]+:(\S+)\s*$/m);

if (!releaseImage) {
	throw new Error('Release Compose file does not contain an image tag.');
}

const releaseVersion = releaseImage[1];
if (releaseVersion !== packageData.version) {
	throw new Error(
		`Version mismatch: package.json is ${packageData.version}, release Compose is ${releaseVersion}.`
	);
}

console.log(`Release version is consistent: ${releaseVersion}`);

import ChallengeJsonFileError from './challenge-json-file-error';

export default async function downloadJsonFile(fileName: string, json: string): Promise<void> {
	if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
		throw new ChallengeJsonFileError(
			'browser-unavailable',
			'Downloading JSON files is only available in a modern browser.'
		);
	}

	const blobUrl = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
	const link = document.createElement('a');
	link.href = blobUrl;
	link.download = fileName;
	link.hidden = true;
	document.body.append(link);

	try {
		link.click();
	} catch (cause) {
		throw new ChallengeJsonFileError(
			'download-failed',
			'Unable to download the challenge JSON file.',
			[],
			cause
		);
	} finally {
		link.remove();
		URL.revokeObjectURL(blobUrl);
	}
}

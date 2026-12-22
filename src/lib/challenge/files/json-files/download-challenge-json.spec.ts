import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import downloadChallengeJson from './download-challenge-json';
import jsonFilesTestSupport from './json-files-test-support';

const { firstChallengeId, library, stubObjectUrl } = jsonFilesTestSupport;

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('downloadChallengeJson', () => {
	it('downloads a challenge as a plain JSON file', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:challenge');
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(createObjectUrl, revokeObjectUrl);
		const downloadedFileNames: string[] = [];
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			const anchor = document.querySelector<HTMLAnchorElement>('a[download]');
			if (anchor) downloadedFileNames.push(anchor.download);
		});

		await downloadChallengeJson(library, firstChallengeId);

		expect(createObjectUrl).toHaveBeenCalledOnce();
		expect(click).toHaveBeenCalledOnce();
		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:challenge');
		const blob = createObjectUrl.mock.calls[0]?.[0];
		expect(blob).toBeInstanceOf(Blob);
		if (!(blob instanceof Blob)) throw new Error('Expected the downloaded value to be a Blob.');
		expect(blob.type).toBe('application/json');
		expect(JSON.parse(await blob.text()).challenges[0].id).toBe(firstChallengeId);
		expect(downloadedFileNames).toEqual(['the-old-keep.json']);
	});

	it('does not download a missing challenge', async () => {
		await expect(downloadChallengeJson(library, createUuid())).rejects.toMatchObject({
			code: 'challenge-not-found'
		});
	});
});

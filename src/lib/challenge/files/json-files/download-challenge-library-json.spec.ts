import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import { ChallengeJsonFileError } from '#lib/challenge';
import downloadChallengeLibraryJson from './download-challenge-library-json';
import jsonFilesTestSupport from './json-files-test-support';

const { library, stubObjectUrl } = jsonFilesTestSupport;

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('downloadChallengeLibraryJson', () => {
	it('downloads a complete library backup as a plain JSON file', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:library');
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(createObjectUrl, revokeObjectUrl);
		const downloadedFileNames: string[] = [];
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			const anchor = document.querySelector<HTMLAnchorElement>('a[download]');
			if (anchor) downloadedFileNames.push(anchor.download);
		});

		await downloadChallengeLibraryJson(library);

		expect(createObjectUrl).toHaveBeenCalledOnce();
		expect(click).toHaveBeenCalledOnce();
		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:library');
		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		expect(blob.type).toBe('application/json');
		expect(JSON.parse(await blob.text()).challenges).toHaveLength(library.challenges.length);
		expect(downloadedFileNames).toEqual(['soulstone-challenge-library.json']);
	});

	it('downloads JSON without gzip compression', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:json');
		stubObjectUrl(createObjectUrl, vi.fn());
		const downloadedFileNames: string[] = [];
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			const anchor = document.querySelector<HTMLAnchorElement>('a[download]');
			if (anchor) downloadedFileNames.push(anchor.download);
		});

		await downloadChallengeLibraryJson(library);

		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		const bytes = new Uint8Array(await blob.arrayBuffer());
		expect([bytes[0], bytes[1]]).not.toEqual([0x1f, 0x8b]);
		expect(blob.type).toBe('application/json');
		expect(downloadedFileNames[0]).toBe('soulstone-challenge-library.json');
	});

	it('does not start a download for an invalid library', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:unused');
		stubObjectUrl(createObjectUrl, vi.fn());
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

		await expect(
			downloadChallengeLibraryJson({ ...library, formatVersion: 2 })
		).rejects.toBeInstanceOf(ChallengeJsonFileError);

		expect(createObjectUrl).not.toHaveBeenCalled();
		expect(click).not.toHaveBeenCalled();
	});

	it('reports a failed download and still cleans up the link and object URL', async () => {
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(() => 'blob:failing', revokeObjectUrl);
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			throw new Error('Blocked');
		});

		await expect(downloadChallengeLibraryJson(library)).rejects.toMatchObject({
			code: 'download-failed'
		});

		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:failing');
		expect(document.querySelector('a[download]')).toBeNull();
	});

	it('reports an unavailable browser download API', async () => {
		const urlConstructor = class extends URL {};
		Reflect.set(urlConstructor, 'createObjectURL', undefined);
		vi.stubGlobal('URL', urlConstructor);

		await expect(downloadChallengeLibraryJson(library)).rejects.toMatchObject({
			code: 'browser-unavailable'
		});
	});
});

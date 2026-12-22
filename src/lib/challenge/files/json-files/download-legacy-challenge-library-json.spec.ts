import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import downloadLegacyChallengeLibraryJson from './download-legacy-challenge-library-json';
import jsonFilesTestSupport from './json-files-test-support';

const { stubObjectUrl } = jsonFilesTestSupport;

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('downloadLegacyChallengeLibraryJson', () => {
	it('backs up the original version and unreadable records before migration', async () => {
		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:legacy');
		stubObjectUrl(createObjectUrl, vi.fn());
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const source = {
			formatVersion: 1,
			challenges: [{ name: 'Unreadable', creatures: null }]
		};
		await downloadLegacyChallengeLibraryJson(source);
		const blob = createObjectUrl.mock.calls[0]?.[0];
		assert(blob instanceof Blob);
		expect(JSON.parse(await blob.text())).toEqual(source);
	});

	it('refuses to create a lossy version 1 backup', async () => {
		await expect(
			downloadLegacyChallengeLibraryJson({ formatVersion: 1, challenges: [{ value: NaN }] })
		).rejects.toMatchObject({ code: 'invalid-library' });
	});

	it('refuses to back up unsupported values without discarding them', async () => {
		const cases = [
			{ value: undefined },
			{ value: Infinity },
			{ value: new Map([['key', 'value']]) },
			{ value: new Date('2026-01-01T00:00:00.000Z') },
			{ createdAt: '2026-01-01T00:00:00.000Z' }
		];
		for (const record of cases) {
			await expect(
				downloadLegacyChallengeLibraryJson({ formatVersion: 1, challenges: [record] })
			).rejects.toMatchObject({ code: 'invalid-library' });
		}
	});
});

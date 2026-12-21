import { afterEach, describe, expect, it, vi } from 'vitest';
import saveChallengeToJsonFile from './save-challenge-to-json-file';
import challengeFilesTestSupport from './challenge-files-test-support';

const { challengeId, library, stubObjectUrl } = challengeFilesTestSupport;

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('saveChallengeToJsonFile', () => {
	it('saves a running challenge snapshot with its initiative state', async () => {
		const createObjectUrl = vi.fn(() => 'blob:challenge');
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(createObjectUrl, revokeObjectUrl);
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

		await saveChallengeToJsonFile(library, challengeId);

		expect(createObjectUrl).toHaveBeenCalledOnce();
		expect(click).toHaveBeenCalledOnce();
	});
});

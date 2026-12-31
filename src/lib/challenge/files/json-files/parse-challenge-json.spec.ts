import { describe, expect, it } from 'vitest';
import { ChallengeJsonFileError } from '#lib/challenge';
import parseChallengeJson from './parse-challenge-json';
import jsonFilesTestSupport from './json-files-test-support';

const { library } = jsonFilesTestSupport;

describe('parseChallengeJson', () => {
	it('rejects challenge files containing more than one challenge', () => {
		expect(() => parseChallengeJson(JSON.stringify(library))).toThrow(ChallengeJsonFileError);
	});
});

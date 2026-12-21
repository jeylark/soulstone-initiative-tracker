import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import resolveLogFilePath from './resolve-log-file-path';

describe('resolveLogFilePath', () => {
	it('places the active log file in the configured log directory', () => {
		expect(resolveLogFilePath('/app/logs')).toBe(join('/app/logs', 'diagnostics.jsonl'));
		expect(resolveLogFilePath('/tmp/soulstone-logs')).toBe(
			join('/tmp/soulstone-logs', 'diagnostics.jsonl')
		);
	});
});

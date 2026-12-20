import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import keepDisplayAwake from './keep-display-awake';

describe('screen wake-lock lifecycle', () => {
	beforeEach(() => {
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('requests a wake lock while active and releases it on cleanup', async () => {
		const release = vi.fn().mockResolvedValue(undefined);
		const request = vi.fn().mockResolvedValue({ release });
		vi.stubGlobal('navigator', { wakeLock: { request } });

		const stop = keepDisplayAwake();

		expect(request).toHaveBeenCalledWith('screen');
		await Promise.resolve();
		stop();
		expect(release).toHaveBeenCalledTimes(1);
	});

	it('re-requests after the page becomes visible', async () => {
		let visibilityState: DocumentVisibilityState = 'hidden';
		vi.restoreAllMocks();
		vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibilityState);
		const request = vi.fn().mockResolvedValue({ release: vi.fn().mockResolvedValue(undefined) });
		vi.stubGlobal('navigator', { wakeLock: { request } });

		const stop = keepDisplayAwake();
		expect(request).not.toHaveBeenCalled();

		visibilityState = 'visible';
		document.dispatchEvent(new Event('visibilitychange'));
		await Promise.resolve();
		expect(request).toHaveBeenCalledWith('screen');

		stop();
	});

	it('continues silently for unsupported and rejected wake locks', () => {
		vi.stubGlobal('navigator', {});
		const addEventListener = vi.spyOn(document, 'addEventListener');
		const stop = keepDisplayAwake();
		expect(addEventListener).not.toHaveBeenCalledWith('visibilitychange', expect.anything());
		expect(() => stop()).not.toThrow();

		const request = vi.fn().mockRejectedValue(new Error('blocked'));
		vi.stubGlobal('navigator', { wakeLock: { request } });
		expect(() => keepDisplayAwake()).not.toThrow();
	});
});

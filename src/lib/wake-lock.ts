interface ScreenWakeLockSentinel {
	release(): Promise<void>;
}

interface ScreenWakeLock {
	request(type: 'screen'): Promise<ScreenWakeLockSentinel>;
}

interface WakeLockNavigator extends Navigator {
	wakeLock?: ScreenWakeLock;
}

/**
 * Keeps the screen awake while the returned stop function remains active.
 * Unsupported, insecure, and rejected wake-lock requests fail silently.
 */
export function keepDisplayAwake(): () => void {
	if (
		typeof document === 'undefined' ||
		typeof navigator === 'undefined' ||
		typeof window === 'undefined' ||
		window.isSecureContext === false
	) {
		return () => undefined;
	}

	const wakeLock = (navigator as WakeLockNavigator).wakeLock;
	if (!wakeLock) return () => undefined;

	let sentinel: ScreenWakeLockSentinel | undefined;
	let isStopped = false;

	const release = () => {
		if (!sentinel) return;
		const currentSentinel = sentinel;
		sentinel = undefined;
		void currentSentinel.release().catch(() => undefined);
	};

	const request = () => {
		if (isStopped || sentinel || document.visibilityState !== 'visible') return;
		void wakeLock.request('screen').then(
			(requestedSentinel) => {
				if (isStopped) {
					void requestedSentinel.release().catch(() => undefined);
					return;
				}
				sentinel = requestedSentinel;
			},
			() => undefined
		);
	};

	const onVisibilityChange = () => {
		if (document.visibilityState === 'visible') {
			request();
		} else {
			release();
		}
	};

	document.addEventListener('visibilitychange', onVisibilityChange);
	request();

	return () => {
		if (isStopped) return;
		isStopped = true;
		document.removeEventListener('visibilitychange', onVisibilityChange);
		release();
	};
}

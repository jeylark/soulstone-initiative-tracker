/** Local-storage key used to persist the app-wide light or dark theme choice. */
export const THEME_STORAGE_KEY = 'soulstone-theme';

/** Media query that matches when the operating system prefers a dark color scheme. */
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

type ThemeStorage = Readonly<Pick<Storage, 'getItem' | 'setItem'>>;

/** Change notification from the system color scheme query. */
export type ColorSchemeChange = Pick<MediaQueryListEvent, 'matches'>;

/** The parts of a `MediaQueryList` the theme reads to follow the system color scheme. */
export type ColorSchemeQuery = Pick<MediaQueryList, 'matches'> & {
	addEventListener(type: 'change', listener: (event: ColorSchemeChange) => void): void;
};

/** Current app theme state and its user-facing control. */
interface ThemeState {
	/** Whether dark mode is currently active. */
	readonly isDarkMode: boolean;
	/** Toggles the shown theme and persists that explicit choice when storage is available.
	 * @throws {DOMException} If writing the new theme preference to storage fails.
	 */
	toggle(): void;
}

/**
 * Reads the stored theme choice.
 * @param storage Storage adapter, or `undefined` when storage is unavailable.
 * @returns `'light'` or `'dark'`, or `undefined` when nothing valid is stored or storage is blocked.
 */
function readStoredChoice(storage: ThemeStorage | undefined): 'light' | 'dark' | undefined {
	try {
		const stored = storage?.getItem(THEME_STORAGE_KEY);
		return stored === 'light' || stored === 'dark' ? stored : undefined;
	} catch {
		return undefined;
	}
}

/**
 * Returns the browser's `localStorage`.
 * @returns The storage, or `undefined` outside a browser or when access is blocked.
 */
function readBrowserStorage(): ThemeStorage | undefined {
	try {
		return typeof localStorage === 'undefined' ? undefined : localStorage;
	} catch {
		return undefined;
	}
}

/**
 * Creates theme state that follows the system color scheme until the user chooses a theme.
 * @param storage Storage adapter used to read and persist the theme; omit it when storage is unavailable.
 * @param isInitiallyDarkMode Theme applied before app startup; when omitted, a stored choice wins, then the system setting.
 * @param colorSchemeQuery System dark-scheme query; omit it when `matchMedia` is unavailable, which means light.
 * @returns Theme state with a read-only current mode and a toggle operation.
 */
export function createThemeState(
	storage: ThemeStorage | undefined,
	isInitiallyDarkMode?: boolean,
	colorSchemeQuery?: ColorSchemeQuery
): ThemeState {
	let isDarkMode = $state(
		isInitiallyDarkMode ??
			(readStoredChoice(storage) ?? (colorSchemeQuery?.matches ? 'dark' : 'light')) === 'dark'
	);
	let hasToggled = false;

	function applyToDocument() {
		if (typeof document !== 'undefined') {
			document.documentElement.classList.toggle('theme-dark', isDarkMode);
		}
	}

	colorSchemeQuery?.addEventListener('change', (event) => {
		if (hasToggled || readStoredChoice(storage)) return;
		isDarkMode = event.matches;
		applyToDocument();
	});

	return {
		get isDarkMode() {
			return isDarkMode;
		},
		toggle() {
			hasToggled = true;
			isDarkMode = !isDarkMode;
			applyToDocument();
			storage?.setItem(THEME_STORAGE_KEY, isDarkMode ? 'dark' : 'light');
		}
	};
}

/** Shared app-wide theme state, initialized from the early document theme on the client. */
export const theme: ThemeState = createThemeState(
	readBrowserStorage(),
	typeof document !== 'undefined' && document.documentElement.classList.contains('theme-dark'),
	typeof window !== 'undefined' && typeof window.matchMedia === 'function'
		? window.matchMedia(DARK_SCHEME_QUERY)
		: undefined
);

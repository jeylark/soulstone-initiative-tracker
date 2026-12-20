import THEME_STORAGE_KEY from './theme-storage-key';
import type ThemeState from './theme-state';

type ThemeStorage = Readonly<Pick<Storage, 'getItem' | 'setItem'>>;

/** Change notification from the system color scheme query. */
type ColorSchemeChange = Pick<MediaQueryListEvent, 'matches'>;

/** The parts of a `MediaQueryList` the theme reads to follow the system color scheme. */
type ColorSchemeQuery = Pick<MediaQueryList, 'matches'> & {
	addEventListener(type: 'change', listener: (event: ColorSchemeChange) => void): void;
};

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
 * Creates theme state that follows the system color scheme until the user chooses a theme.
 * @param storage Storage adapter used to read and persist the theme; omit it when storage is unavailable.
 * @param isInitiallyDarkMode Theme applied before app startup; when omitted, a stored choice wins, then the system setting.
 * @param colorSchemeQuery System dark-scheme query; omit it when `matchMedia` is unavailable, which means light.
 * @returns Theme state with a read-only current mode and a toggle operation.
 */
function createThemeState(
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

export default createThemeState;

import { afterEach, describe, expect, it } from 'vitest';
import createThemeState from './create-theme-state.svelte';
import THEME_STORAGE_KEY from './theme-storage-key';
type ColorSchemeChange = Pick<MediaQueryListEvent, 'matches'>;
type ColorSchemeQuery = Pick<MediaQueryList, 'matches'> & {
	addEventListener(type: 'change', listener: (event: ColorSchemeChange) => void): void;
};

function createMemoryStorage(initial: Readonly<Record<string, string>> = {}) {
	const values = new Map(Object.entries(initial));
	return {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => {
			values.set(key, value);
		}
	};
}

function createThrowingStorage() {
	return {
		getItem: (): string | null => {
			throw new DOMException('blocked', 'SecurityError');
		},
		setItem: () => {
			throw new DOMException('blocked', 'SecurityError');
		}
	};
}

/** `MediaQueryList` keys such as `matches` break the boolean naming rule, so they are set through a record. */
function createColorSchemeQuery(isDark: boolean) {
	const listeners = new Set<(event: ColorSchemeChange) => void>();
	const query: Record<string, unknown> = {
		addEventListener: (type: string, listener: (event: ColorSchemeChange) => void) =>
			listeners.add(listener),
		removeEventListener: (type: string, listener: (event: ColorSchemeChange) => void) =>
			listeners.delete(listener)
	};
	query['matches'] = isDark;
	return Object.assign(query as unknown as ColorSchemeQuery, {
		change(isNextDark: boolean) {
			query['matches'] = isNextDark;
			const event: Record<string, unknown> = {};
			event['matches'] = isNextDark;
			for (const listener of listeners) listener(event as unknown as ColorSchemeChange);
		}
	});
}

afterEach(() => {
	document.documentElement.classList.remove('theme-dark');
});

describe('theme state', () => {
	it('follows a light system setting when nothing is stored', () => {
		const query = createColorSchemeQuery(false);

		expect(createThemeState(createMemoryStorage(), undefined, query).isDarkMode).toBe(false);
	});

	it('follows a dark system setting when nothing is stored', () => {
		const query = createColorSchemeQuery(true);

		expect(createThemeState(createMemoryStorage(), undefined, query).isDarkMode).toBe(true);
	});

	it('uses light mode when the system setting is unavailable', () => {
		expect(createThemeState(createMemoryStorage()).isDarkMode).toBe(false);
	});

	it('restores a stored dark preference', () => {
		const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'dark' });

		expect(createThemeState(storage).isDarkMode).toBe(true);
	});

	it('prefers a stored light choice over a dark system setting', () => {
		const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'light' });

		expect(createThemeState(storage, undefined, createColorSchemeQuery(true)).isDarkMode).toBe(
			false
		);
	});

	it('prefers a stored dark choice over a light system setting', () => {
		const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'dark' });

		expect(createThemeState(storage, undefined, createColorSchemeQuery(false)).isDarkMode).toBe(
			true
		);
	});

	it('initializes from a theme already applied to the document', () => {
		expect(createThemeState(undefined, true).isDarkMode).toBe(true);
	});

	it('falls back to the system setting for unrecognized stored values', () => {
		const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'blue' });

		expect(createThemeState(storage, undefined, createColorSchemeQuery(true)).isDarkMode).toBe(
			true
		);
		expect(createThemeState(storage, undefined, createColorSchemeQuery(false)).isDarkMode).toBe(
			false
		);
	});

	it('falls back to the system setting when storage cannot be read', () => {
		expect(
			createThemeState(createThrowingStorage(), undefined, createColorSchemeQuery(true)).isDarkMode
		).toBe(true);
	});

	it('updates live from the system setting while nothing is stored', () => {
		const query = createColorSchemeQuery(false);
		const theme = createThemeState(createMemoryStorage(), undefined, query);

		query.change(true);

		expect(theme.isDarkMode).toBe(true);
		expect(document.documentElement.classList.contains('theme-dark')).toBe(true);

		query.change(false);

		expect(theme.isDarkMode).toBe(false);
		expect(document.documentElement.classList.contains('theme-dark')).toBe(false);
	});

	it('ignores system changes after the user toggled the theme', () => {
		const query = createColorSchemeQuery(false);
		const storage = createMemoryStorage();
		const theme = createThemeState(storage, undefined, query);

		theme.toggle();
		query.change(false);

		expect(theme.isDarkMode).toBe(true);
		expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
	});

	it('ignores system changes while a stored choice exists', () => {
		const query = createColorSchemeQuery(false);
		const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'light' });
		const theme = createThemeState(storage, undefined, query);

		query.change(true);

		expect(theme.isDarkMode).toBe(false);
	});

	it('toggles from the theme currently shown and stores that explicit choice', () => {
		const storage = createMemoryStorage();
		const theme = createThemeState(storage, undefined, createColorSchemeQuery(true));

		theme.toggle();

		expect(theme.isDarkMode).toBe(false);
		expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');

		theme.toggle();

		expect(theme.isDarkMode).toBe(true);
		expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
	});

	it('stores the preference when toggled', () => {
		const storage = createMemoryStorage();
		const theme = createThemeState(storage);

		theme.toggle();

		expect(theme.isDarkMode).toBe(true);
		expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');

		theme.toggle();

		expect(theme.isDarkMode).toBe(false);
		expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
	});

	it('shares one preference between consumers of the same state', () => {
		const theme = createThemeState(createMemoryStorage());
		const otherConsumer = theme;

		theme.toggle();

		expect(otherConsumer.isDarkMode).toBe(true);
	});

	it('works without storage', () => {
		const theme = createThemeState(undefined);

		theme.toggle();

		expect(theme.isDarkMode).toBe(true);
	});
});

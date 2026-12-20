import createThemeState from './create-theme-state.svelte';
import type ThemeState from './theme-state';

/** Media query that matches when the operating system prefers a dark color scheme. */
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/** Returns the browser's `localStorage`, or `undefined` when access is blocked. */
function readBrowserStorage(): Readonly<Pick<Storage, 'getItem' | 'setItem'>> | undefined {
	try {
		return typeof localStorage === 'undefined' ? undefined : localStorage;
	} catch {
		return undefined;
	}
}

/** Shared app-wide theme state, initialized from the early document theme on the client. */
const theme: ThemeState = createThemeState(
	readBrowserStorage(),
	typeof document !== 'undefined' && document.documentElement.classList.contains('theme-dark'),
	typeof window !== 'undefined' && typeof window.matchMedia === 'function'
		? window.matchMedia(DARK_SCHEME_QUERY)
		: undefined
);

export default theme;

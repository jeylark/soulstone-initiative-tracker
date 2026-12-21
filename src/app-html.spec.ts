import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('early theme script in app.html', () => {
	const html = readFileSync('src/app.html', 'utf8');
	const script = html.match(/<script>([\s\S]*?)<\/script>/i)?.[1] ?? '';

	type ScriptStorage = Pick<Storage, 'getItem'>;

	function createMemoryStorage(initial: Readonly<Record<string, string>> = {}): ScriptStorage {
		const values = new Map(Object.entries(initial));
		return { getItem: (key) => values.get(key) ?? null };
	}

	function createThrowingStorage(): ScriptStorage {
		return {
			getItem: () => {
				throw new DOMException('blocked', 'SecurityError');
			}
		};
	}

	function runScript(
		storage: ScriptStorage | 'blocked-property',
		isSystemDark: boolean | undefined
	) {
		const classes = new Set<string>();
		const fakeDocument = {
			documentElement: {
				classList: {
					toggle: (name: string, isForced?: boolean) => {
						if (isForced ?? !classes.has(name)) classes.add(name);
						else classes.delete(name);
					}
				}
			}
		};
		const fakeWindow = {
			get localStorage() {
				if (storage === 'blocked-property') throw new DOMException('blocked', 'SecurityError');
				return storage;
			},
			matchMedia:
				isSystemDark === undefined
					? undefined
					: (query: string) => ({ ['matches']: query.includes('dark') && isSystemDark })
		};
		new Function('window', 'document', script)(fakeWindow, fakeDocument);
		return classes.has('theme-dark');
	}

	const cases: readonly (readonly [
		description: string,
		stored: string | undefined,
		isSystemDark: boolean | undefined,
		isExpectedDark: boolean
	])[] = [
		['nothing stored, light system', undefined, false, false],
		['nothing stored, dark system', undefined, true, true],
		['nothing stored, no matchMedia', undefined, undefined, false],
		['stored dark, light system', 'dark', false, true],
		['stored light, dark system', 'light', true, false],
		['unrecognized value, dark system', 'blue', true, true],
		['unrecognized value, light system', 'blue', false, false]
	];

	it('exists', () => {
		expect(script).not.toBe('');
	});

	it.each(cases)('sets the theme for %s', (description, stored, isSystemDark, isExpectedDark) => {
		const storage = createMemoryStorage(stored ? { ['soulstone-theme']: stored } : {});

		expect(runScript(storage, isSystemDark)).toBe(isExpectedDark);
	});

	it.each([true, false])(
		'falls back to the system setting when storage throws (system dark: %s)',
		(isSystemDark) => {
			expect(runScript(createThrowingStorage(), isSystemDark)).toBe(isSystemDark);
		}
	);

	it('does not throw when reading localStorage itself is blocked', () => {
		expect(runScript('blocked-property', true)).toBe(true);
	});
});

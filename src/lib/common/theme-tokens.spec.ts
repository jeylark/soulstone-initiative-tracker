import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTION_COLORS } from '#lib/challenge';

const MIN_TEXT_CONTRAST = 4.5;
const MIN_GRAPHIC_CONTRAST = 3;

type Tokens = Readonly<Record<string, string>>;

function toLinear(channel: number): number {
	const value = channel / 255;
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function getLuminance(hex: string): number {
	const [red, green, blue] = [1, 3, 5].map((index) =>
		toLinear(parseInt(hex.slice(index, index + 2), 16))
	);
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrast(first: string, second: string): number {
	const [light, dark] = [getLuminance(first), getLuminance(second)].sort((a, b) => b - a);
	return (light + 0.05) / (dark + 0.05);
}

/** Reads the custom properties declared in the first rule that starts with the selector. */
function readTokens(css: string, selector: string): Tokens {
	const start = css.indexOf(`\n${selector} {`);
	const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
	return Object.fromEntries(
		[...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()])
	);
}

function readHex(tokens: Tokens, name: string): string {
	const hex = tokens[name]?.match(/#[0-9a-f]{6}\b/i)?.[0];
	if (!hex) throw new Error(`Token ${name} has no hex color: ${tokens[name]}`);
	return hex.toLowerCase();
}

const css = `\n${readFileSync('src/app.css', 'utf8')}`;
const rootTokens = readTokens(css, ':root');
const themes = [
	['light', rootTokens, { background: '#f3f6fa', surface: '#ffffff', foreground: '#14213a' }],
	[
		'dark',
		{ ...rootTokens, ...readTokens(css, '.theme-dark') },
		{ background: '#0c1222', surface: '#151d33', foreground: '#e8eef8' }
	]
] as const;

describe.each(themes)('%s theme tokens', (themeName, tokens, expected) => {
	const background = readHex(tokens, '--color-background');
	const surface = readHex(tokens, '--color-surface');

	it('uses the specified base palette', () => {
		expect(background).toBe(expected.background);
		expect(surface).toBe(expected.surface);
		expect(readHex(tokens, '--color-foreground')).toBe(expected.foreground);
	});

	it('keeps text readable on the background and the surface', () => {
		const foreground = readHex(tokens, '--color-foreground');
		expect(getContrast(foreground, background)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
		expect(getContrast(foreground, surface)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
	});

	it.each(['--color-accent', '--color-warning', '--color-danger'])(
		'keeps %s readable as text on the surface',
		(name) => {
			expect(getContrast(readHex(tokens, name), surface)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
		}
	);

	it('keeps danger text readable on the danger surface', () => {
		expect(
			getContrast(readHex(tokens, '--color-danger'), readHex(tokens, '--color-danger-surface'))
		).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
	});

	it('draws a two-tone focus ring with a light inner and a dark outer ring', () => {
		const outer = readHex(tokens, '--focus-ring');
		const inner = readHex(tokens, '--focus-ring-inner');
		expect(getLuminance(inner)).toBeGreaterThan(getLuminance(outer));
		for (const base of [background, surface]) {
			expect(
				Math.max(getContrast(inner, base), getContrast(outer, base)),
				`${themeName} ring on ${base}`
			).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
		}
	});

	it('keeps faction colors visible on the surface', () => {
		const key = themeName === 'light' ? 'lightHex' : 'darkHex';
		for (const color of FACTION_COLORS) {
			expect(getContrast(color[key], surface), color.value).toBeGreaterThanOrEqual(
				MIN_GRAPHIC_CONTRAST
			);
		}
	});
});

describe('theme structure', () => {
	const dark = themes[1][1];

	it('separates the light theme with visible borders', () => {
		const surface = readHex(rootTokens, '--color-surface');
		expect(getContrast(readHex(rootTokens, '--color-border'), surface)).toBeGreaterThan(1.2);
	});

	it('separates the dark theme with surface steps instead of borders', () => {
		expect(dark['--color-border']).toBe('transparent');
		expect(dark['--color-border-subtle']).toBe('transparent');
		const steps = ['--color-background', '--color-surface', '--color-surface-subtle'].map((name) =>
			getLuminance(readHex(dark, name))
		);
		expect(steps[0]).toBeLessThan(steps[1]);
		expect(steps[1]).toBeLessThan(steps[2]);
	});

	it('declares no shadows in the theme tokens', () => {
		expect(css).not.toMatch(/--[\w-]*shadow[\w-]*:/);
	});
});

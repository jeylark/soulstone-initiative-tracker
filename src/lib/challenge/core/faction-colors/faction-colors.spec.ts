import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import getNextFactionColor from './get-next-faction-color';
import isFactionColor from './is-faction-color';
import FACTION_COLORS from './faction-colors';

const MIN_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const MIN_DISTANCE = 30;
const MIN_SIMULATED_DISTANCE = 24;

type Tokens = Readonly<Record<string, string>>;
type ColorVisionSimulation = readonly [
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	number
];

function toLinear(channel: number): number {
	const value = channel / 255;
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function toRgb(hex: string): [number, number, number] {
	return [1, 3, 5].map((index) => toLinear(parseInt(hex.slice(index, index + 2), 16))) as [
		number,
		number,
		number
	];
}

function fromLinear(channel: number): number {
	const clamped = Math.max(0, Math.min(1, channel));
	return Math.round(
		255 * (clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055)
	);
}

function toHex(rgb: readonly number[]): string {
	return `#${rgb.map((channel) => fromLinear(channel).toString(16).padStart(2, '0')).join('')}`;
}

function simulateColorVision(hex: string, simulation: ColorVisionSimulation): string {
	const [red, green, blue] = toRgb(hex);
	return toHex([
		simulation[0] * red + simulation[1] * green + simulation[2] * blue,
		simulation[3] * red + simulation[4] * green + simulation[5] * blue,
		simulation[6] * red + simulation[7] * green + simulation[8] * blue
	]);
}

const COLOR_VISION_SIMULATIONS: readonly (readonly [string, ColorVisionSimulation])[] = [
	[
		'protanopia',
		[0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998]
	],
	[
		'deuteranopia',
		[0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881]
	],
	[
		'tritanopia',
		[1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039]
	]
];

function readTokens(css: string, selector: string): Tokens {
	const body = new RegExp(`${selector.replaceAll('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
	if (!body) throw new Error(`Could not read theme tokens for ${selector}`);
	return Object.fromEntries(
		[...body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((match) => [
			match[1],
			match[2].toLowerCase()
		])
	);
}

function readHex(tokens: Tokens, name: string): string {
	const hex = tokens[name];
	if (!hex) throw new Error(`Theme token ${name} is missing`);
	return hex;
}

const css = readFileSync('src/app.css', 'utf8');
const lightTokens = readTokens(css, ':root');
const darkTokens = { ...lightTokens, ...readTokens(css, '.theme-dark') };
const themes = [
	{
		name: 'light',
		activeKey: 'lightHex',
		dimmedKey: 'lightDimmedHex',
		surface: readHex(lightTokens, '--color-surface'),
		foreground: readHex(lightTokens, '--color-foreground'),
		extraSurfaces: [] as const
	},
	{
		name: 'dark',
		activeKey: 'darkHex',
		dimmedKey: 'darkDimmedHex',
		surface: readHex(darkTokens, '--color-surface'),
		foreground: readHex(darkTokens, '--color-foreground'),
		extraSurfaces: ['#172439'] as const
	}
] as const;

function getLuminance(hex: string): number {
	const [red, green, blue] = toRgb(hex);
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrast(first: string, second: string): number {
	const [light, dark] = [getLuminance(first), getLuminance(second)].sort((a, b) => b - a);
	return (light + 0.05) / (dark + 0.05);
}

function toLabFromLinear([red, green, blue]: readonly number[]): [number, number, number] {
	const x = (0.4124 * red + 0.3576 * green + 0.1805 * blue) / 0.95047;
	const y = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	const z = (0.0193 * red + 0.1192 * green + 0.9505 * blue) / 1.08883;
	const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
	return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function toLab(hex: string): [number, number, number] {
	return toLabFromLinear(toRgb(hex));
}

function getDistance(first: string, second: string): number {
	const firstLab = toLab(first);
	const secondLab = toLab(second);
	return Math.hypot(...firstLab.map((value, index) => value - secondLab[index]));
}

describe('faction color palette legibility', () => {
	describe.each(themes)(
		'$name theme',
		({ activeKey, dimmedKey, surface, foreground, extraSurfaces }) => {
			it.each(FACTION_COLORS)('$value active color is legible', (color) => {
				const active = color[activeKey];
				const surfaces = [surface, ...extraSurfaces];
				const labelContrast = Math.max(
					getContrast('#000000', active),
					getContrast('#ffffff', active)
				);
				const activeText = activeKey === 'lightHex' ? color.lightTextHex : color.darkTextHex;

				expect(labelContrast, `${color.value} active label`).toBeGreaterThanOrEqual(
					MIN_TEXT_CONTRAST
				);
				expect(
					getContrast(activeText, active),
					`${color.value} rendered active label`
				).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
				for (const themeSurface of surfaces) {
					expect(
						getContrast(active, themeSurface),
						`${color.value} active edge on ${themeSurface}`
					).toBeGreaterThanOrEqual(MIN_CONTRAST);
				}

				expect(
					getContrast(foreground, color[dimmedKey]),
					`${color.value} dimmed text`
				).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
			});

			it('keeps every pair of colors distinguishable', () => {
				for (const [index, first] of FACTION_COLORS.entries()) {
					for (const second of FACTION_COLORS.slice(index + 1)) {
						expect(
							getDistance(first[activeKey], second[activeKey]),
							`${first.value}/${second.value} in ${surface}`
						).toBeGreaterThanOrEqual(MIN_DISTANCE);
					}
				}
			});

			it('keeps every pair distinct under color-vision simulations', () => {
				for (const [index, first] of FACTION_COLORS.entries()) {
					for (const second of FACTION_COLORS.slice(index + 1)) {
						for (const [simulationName, simulation] of COLOR_VISION_SIMULATIONS) {
							expect(
								getDistance(
									simulateColorVision(first[activeKey], simulation),
									simulateColorVision(second[activeKey], simulation)
								),
								`${first.value}/${second.value} under ${simulationName} in ${surface}`
							).toBeGreaterThanOrEqual(MIN_SIMULATED_DISTANCE);
						}
					}
				}
			});
		}
	);

	it('keeps active and dimmed colors theme-aware', () => {
		for (const color of FACTION_COLORS) {
			expect(color.hex).toBe(`light-dark(${color.lightHex}, ${color.darkHex})`);
			expect(color.dimmedHex).toBe(`light-dark(${color.lightDimmedHex}, ${color.darkDimmedHex})`);
		}
	});
});

describe('faction colors', () => {
	it('assigns each color its fixed, distinct marker', () => {
		expect(FACTION_COLORS.map(({ value, marker }) => [value, marker])).toEqual([
			['sapphire', 'gemstone'],
			['vermilion', 'flame'],
			['slate', 'layeredRock'],
			['amber', 'droplet'],
			['violet', 'flower'],
			['teal', 'feather'],
			['magenta', 'paintbrush'],
			['gold', 'sun']
		]);
		expect(new Set(FACTION_COLORS.map(({ marker }) => marker)).size).toBe(FACTION_COLORS.length);
	});

	it('has exactly eight colors', () => {
		expect(FACTION_COLORS).toHaveLength(8);
	});

	it('uses the eight current model identifiers', () => {
		expect(FACTION_COLORS.map(({ value }) => value)).toEqual([
			'sapphire',
			'vermilion',
			'slate',
			'amber',
			'violet',
			'teal',
			'magenta',
			'gold'
		]);
	});

	it('keeps the active palette fields and exposes dimmed values', () => {
		for (const color of FACTION_COLORS) {
			expect(color).toEqual(
				expect.objectContaining({
					value: expect.any(String),
					label: expect.any(String),
					lightHex: expect.stringMatching(/^#[0-9a-f]{6}$/i),
					darkHex: expect.stringMatching(/^#[0-9a-f]{6}$/i),
					hex: expect.any(String),
					lightDimmedHex: expect.stringMatching(/^#[0-9a-f]{6}$/i),
					darkDimmedHex: expect.stringMatching(/^#[0-9a-f]{6}$/i),
					dimmedHex: expect.any(String)
				})
			);
		}
	});

	it.each(FACTION_COLORS.map(({ value }) => value))('accepts supported color %s', (value) => {
		expect(isFactionColor(value)).toBe(true);
	});

	it.each(['blue', 'green', 'red', 'pink', 'olive', 'ultraviolet', '', null, undefined, 1])(
		'rejects unsupported color %s',
		(value) => {
			expect(isFactionColor(value)).toBe(false);
		}
	);

	it('chooses the first palette color when no factions exist', () => {
		expect(getNextFactionColor([])).toBe('sapphire');
	});

	it('chooses the first unused color in palette order', () => {
		expect(getNextFactionColor([{ color: 'sapphire' }])).toBe('vermilion');
	});

	it('reuses the first palette color when all colors are used', () => {
		const factions = FACTION_COLORS.map(({ value }) => ({ color: value }));

		expect(getNextFactionColor(factions)).toBe('sapphire');
	});
});

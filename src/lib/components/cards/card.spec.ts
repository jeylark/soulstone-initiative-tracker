import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { FACTION_COLORS } from '#lib/challenge';
import Card from './Card.svelte';
import CardDepthFixture from './CardDepthFixture.spec.svelte';

afterEach(() => {
	cleanup();
});

const children = createRawSnippet(() => ({ render: () => '<p>Card content</p>' }));
const MIN_CIELAB_DISTANCE = 2;
const MIN_TEXT_CONTRAST = 4.5;

function getCardDepthMix(depth: number): number {
	if (depth === 0) return 0;
	const cycle = Math.floor((depth - 1) / 2);
	return depth % 2 === 1 ? 5 + cycle * 2 : 10 + cycle * 2;
}

function hexToRgb(hex: string): [number, number, number] {
	return [
		parseInt(hex.slice(1, 3), 16),
		parseInt(hex.slice(3, 5), 16),
		parseInt(hex.slice(5, 7), 16)
	];
}

function sRgbToLinear(value: number): number {
	const channel = value / 255;
	return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function rgbToOklab(rgb: [number, number, number]): [number, number, number] {
	const [red, green, blue] = rgb.map(sRgbToLinear);
	const long = 0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue;
	const medium = 0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue;
	const short = 0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue;
	const cubeRoot = (value: number) => Math.cbrt(value);
	const lRoot = cubeRoot(long);
	const mRoot = cubeRoot(medium);
	const sRoot = cubeRoot(short);
	return [
		0.2104542553 * lRoot + 0.793617785 * mRoot - 0.0040720468 * sRoot,
		1.9779984951 * lRoot - 2.428592205 * mRoot + 0.4505937099 * sRoot,
		0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.808675766 * sRoot
	];
}

function linearToSrgb(value: number): number {
	const channel = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
	return Math.round(Math.max(0, Math.min(1, channel)) * 255);
}

function oklabMix(surface: string, foreground: string, amount: number): string {
	const surfaceLab = rgbToOklab(hexToRgb(surface));
	const foregroundLab = rgbToOklab(hexToRgb(foreground));
	const mixed = surfaceLab.map((channel, index) => {
		return channel * (1 - amount / 100) + foregroundLab[index] * (amount / 100);
	}) as [number, number, number];
	const [lightness, a, b] = mixed;
	const lRoot = lightness + 0.3963377774 * a + 0.2158037573 * b;
	const mRoot = lightness - 0.1055613458 * a - 0.0638541728 * b;
	const sRoot = lightness - 0.0894841775 * a - 1.291485548 * b;
	const long = lRoot ** 3;
	const medium = mRoot ** 3;
	const short = sRoot ** 3;
	const red = 4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short;
	const green = -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short;
	const blue = -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short;
	return `#${[red, green, blue]
		.map((channel) => linearToSrgb(channel).toString(16).padStart(2, '0'))
		.join('')}`;
}

function rgbToCielab(rgb: [number, number, number]): [number, number, number] {
	const [red, green, blue] = rgb.map(sRgbToLinear);
	const x = red * 0.4124564 + green * 0.3575761 + blue * 0.1804375;
	const y = red * 0.2126729 + green * 0.7151522 + blue * 0.072175;
	const z = red * 0.0193339 + green * 0.119192 + blue * 0.9503041;
	const transform = (value: number) =>
		value > 216 / 24389 ? value ** (1 / 3) : ((24389 / 27) * value + 16) / 116;
	const xScaled = transform(x / 0.95047);
	const yScaled = transform(y);
	const zScaled = transform(z / 1.08883);
	return [116 * yScaled - 16, 500 * (xScaled - yScaled), 200 * (yScaled - zScaled)];
}

function getCielab(hex: string): [number, number, number] {
	return rgbToCielab(hexToRgb(hex));
}

function getCielabDistance(first: string, second: string): number {
	const firstLab = getCielab(first);
	const secondLab = getCielab(second);
	return Math.hypot(
		firstLab[0] - secondLab[0],
		firstLab[1] - secondLab[1],
		firstLab[2] - secondLab[2]
	);
}

function getRelativeLuminance(hex: string): number {
	const [red, green, blue] = hexToRgb(hex).map(sRgbToLinear);
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrast(first: string, second: string): number {
	const lighter = Math.max(getRelativeLuminance(first), getRelativeLuminance(second));
	const darker = Math.min(getRelativeLuminance(first), getRelativeLuminance(second));
	return (lighter + 0.05) / (darker + 0.05);
}

function mixSrgb(foreground: string, background: string, foregroundAmount: number): string {
	const first = hexToRgb(foreground);
	const second = hexToRgb(background);
	return `#${first
		.map((channel, index) =>
			Math.round(channel * (foregroundAmount / 100) + second[index] * (1 - foregroundAmount / 100))
				.toString(16)
				.padStart(2, '0')
		)
		.join('')}`;
}

describe('Card', () => {
	it.each([
		{ insets: {}, expectedTop: '0px', expectedBottom: '0px' },
		{ insets: { scrollbarInsetTop: 32 }, expectedTop: '32px', expectedBottom: '0px' },
		{ insets: { scrollbarInsetBottom: 24 }, expectedTop: '0px', expectedBottom: '24px' },
		{
			insets: { scrollbarInsetTop: 32, scrollbarInsetBottom: 24 },
			expectedTop: '32px',
			expectedBottom: '24px'
		},
		{
			insets: { scrollbarInsetTop: -10, scrollbarInsetBottom: -20 },
			expectedTop: '0px',
			expectedBottom: '0px'
		}
	])(
		'sets independent scrollbar insets to $expectedTop and $expectedBottom',
		({ insets, expectedTop, expectedBottom }) => {
			render(Card, { title: 'Card title', children, ...insets });
			const body = screen.getByRole('region', { name: 'Card title' });
			expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe(expectedTop);
			expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe(expectedBottom);
		}
	);

	it('updates the body clearance when its props change', async () => {
		const { rerender } = render(Card, {
			title: 'Card title',
			children,
			scrollbarInsetTop: 32,
			scrollbarInsetBottom: 0
		});
		const body = screen.getByRole('region', { name: 'Card title' });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('32px');
		await rerender({ scrollbarInsetTop: 0, scrollbarInsetBottom: 16 });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('0px');
		expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe('16px');
	});

	it('reserves clearance with the body margin rather than inside its content', () => {
		render(Card, { title: 'Card title', children });
		expect(screen.getByRole('region', { name: 'Card title' }).classList.contains('card-body')).toBe(
			true
		);
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(
			/\.card-body\s*\{[^}]*margin-block-start:\s*calc\(-12px\s*\+\s*var\(--card-scrollbar-inset-top\)\)/s
		);
		expect(source).toMatch(
			/\.card-body\s*\{[^}]*margin-block-end:\s*calc\(-4px\s*\+\s*var\(--card-scrollbar-inset-bottom\)\)/s
		);
	});

	it('removes the title gap and the top body padding that the scrollbar inset already replaces', () => {
		render(Card, { title: 'Card title', hasOverlayAction: true, children });
		expect(
			screen.getByRole('heading', { name: 'Card title' }).closest('.card--overlay-action')
		).not.toBeNull();
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(
			/\.card--overlay-action\s*>\s*\.card-header\s*\{[^}]*margin-block-end:\s*0/s
		);
		expect(source).toMatch(
			/\.card-body\s*\{[^}]*padding-block-start:\s*calc\(8px\s*-\s*min\(8px,\s*var\(--card-scrollbar-inset-top\)\)\)/s
		);
	});

	it('keeps its title outside a named, non-focusable body', () => {
		render(Card, { title: 'Card title', children });

		const heading = screen.getByRole('heading', { name: 'Card title' });
		const body = screen.getByRole('region', { name: 'Card title' });
		expect(body.classList.contains('card-body')).toBe(true);
		expect(body.hasAttribute('tabindex')).toBe(false);
		expect(body.getAttribute('aria-labelledby')).toBe(heading.id);
		expect(body.contains(screen.getByText('Card content'))).toBe(true);
		expect(body.contains(heading)).toBe(false);
		expect(body.parentElement).toBe(heading.parentElement);
		expect(heading.parentElement?.classList.contains('card--full-height')).toBe(false);
	});

	it('extends the card border around its title using the card surface', () => {
		const { container } = render(Card, {
			title: 'Card title',
			children,
			isAccented: true
		});

		expect(container.querySelector('.card-header')?.textContent).toBe('Card title');
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(/\.card-header\s*\{[^}]*align-self:\s*start/s.test(source)).toBe(true);
		expect(
			/\.card-header::before\s*\{[^}]*position:\s*absolute;[^}]*border-block-start:\s*1px solid var\(--color-border\);[^}]*border-inline:\s*1px solid var\(--color-border\);[^}]*background:\s*var\(--card-surface\)/s.test(
				source
			)
		).toBe(true);
		expect(/\.card\s*\{[^}]*--card-surface:\s*var\(--card-background\)/s.test(source)).toBe(true);
		expect(/\.card--accented\s*\{[^}]*--card-surface:/s.test(source)).toBe(true);
		expect(/\.card--muted\s*\{[^}]*--card-surface:/s.test(source)).toBe(true);
	});

	it('grows with its content, without a height cap, scrolling body, or focus stop', () => {
		render(Card, { title: 'Card title', children });
		const card = screen.getByRole('heading', { name: 'Card title' }).parentElement;
		expect(card?.classList.contains('card')).toBe(true);
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/\.card\s*\{[^}]*box-sizing:\s*border-box/s);
		expect(source).toMatch(/\.card\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/s);
		expect(source).not.toMatch(/max-block-size/);
		expect(source).not.toMatch(/--card-viewport-height/);
		expect(source).not.toMatch(/overflow:\s*(?:auto|scroll)/);
		expect(source).not.toMatch(/\.card-body:focus-visible/);
		expect(source).not.toMatch(/unscrollable/i);
		expect(source).not.toMatch(/isScrollable/);
	});

	it('defines the mobile card padding token and applies it only to compact cards on mobile', () => {
		const appStyles = readFileSync('src/app.css', 'utf8');
		expect(appStyles).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*:root\s*\{[^}]*--mobile-card-padding:\s*8px\s*;/s
		);

		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/\.card--compact\s*\{\s*--card-padding:\s*12px\s*;\s*\}/s);
		expect(source).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*\.card--compact\s*\{\s*--card-padding:\s*var\(--mobile-card-padding,\s*8px\)\s*;\s*\}\s*\}/s
		);
		expect(source.indexOf('@media (max-width: 759px)')).toBeGreaterThan(
			source.indexOf('.card--compact {')
		);
		expect(source.match(/--mobile-card-padding/g)).toHaveLength(1);
		expect(source).toMatch(/\.card\s*\{\s*--card-padding:\s*16px\s*;/s);
	});

	it('reduces large, medium, and small header sizes on mobile and keeps desktop and compact sizes', () => {
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/\.card-header\s*\{[^}]*font-size:\s*var\(--card-header-size\)/s);
		expect(source).toMatch(/\.card--header-large\s*\{\s*--card-header-size:\s*20px\s*;/s);
		expect(source).toMatch(/\.card--header-medium\s*\{\s*--card-header-size:\s*17px\s*;/s);
		expect(source).toMatch(/\.card--header-small\s*\{\s*--card-header-size:\s*15px\s*;/s);
		expect(source).toMatch(/\.card--header-compact\s*\{\s*--card-header-size:\s*14px\s*;\s*\}/s);

		const mobileBlock = source.match(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*\.card--header-large\s*\{[^@]*?\r?\n\t\}\r?\n/s
		)?.[0];
		expect(mobileBlock).toBeDefined();
		expect(mobileBlock).toMatch(/\.card--header-large\s*\{\s*--card-header-size:\s*18px\s*;\s*\}/s);
		expect(mobileBlock).toMatch(
			/\.card--header-medium\s*\{\s*--card-header-size:\s*15px\s*;\s*\}/s
		);
		expect(mobileBlock).toMatch(/\.card--header-small\s*\{\s*--card-header-size:\s*13px\s*;\s*\}/s);
		expect(mobileBlock).not.toMatch(/\.card--header-compact/);
		expect(source.indexOf(mobileBlock ?? '')).toBeGreaterThan(
			source.indexOf('.card--header-compact {')
		);
	});

	it('leaves 8px between the item above and the title that overhangs the top border', () => {
		const { container } = render(Card, { title: 'Card title', headerSize: 'small', children });
		const card = container.querySelector('.card');
		expect(card?.classList.contains('card--titled')).toBe(true);
		expect(card?.classList.contains('card--header-small')).toBe(true);
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(
			/\.card--titled\s*\{\s*margin-block-start:\s*calc\(var\(--card-header-size\)\s*\*\s*0\.6\s*\+\s*6px\)/s
		);
	});
	it('reserves the title overhang space on an untitled card only when asked', () => {
		const { container } = render(Card, {
			hasReservedTitleSpace: true,
			headerSize: 'small',
			children
		});
		const card = container.querySelector('.card');
		expect(card?.classList.contains('card--titled')).toBe(true);
		expect(card?.classList.contains('card--header-small')).toBe(true);
		expect(container.querySelector('.card-header')).toBeNull();
		cleanup();
		const plain = render(Card, { children }).container.querySelector('.card');
		expect(plain?.classList.contains('card--titled')).toBe(false);
	});

	it('keeps shared h2 heading sizes consistent on desktop and mobile', () => {
		const cardSource = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		const sectionSource = readFileSync('src/lib/components/layout/Section.svelte', 'utf8');
		expect(sectionSource).toMatch(
			/\.section-heading\s*\{[^}]*font-size:\s*var\(--section-heading-size,\s*20px\)/s
		);
		expect(cardSource).toMatch(/\.card--header-large\s*\{[^}]*--card-header-size:\s*20px\s*;/s);
		expect(sectionSource).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{[^}]*\.section-heading\s*\{[^}]*font-size:\s*18px/s
		);
		expect(cardSource).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{[^}]*\.card--header-large\s*\{[^}]*--card-header-size:\s*18px/s
		);
	});

	it('gives cards with identical titles distinct accessible heading references', () => {
		render(Card, { title: 'Card title', children });
		render(Card, { title: 'Card title', children });
		const headings = screen.getAllByRole('heading', { name: 'Card title' });
		const bodies = screen.getAllByRole('region', { name: 'Card title' });
		expect(headings[0].id).not.toBe(headings[1].id);
		expect(bodies.map((body) => body.getAttribute('aria-labelledby'))).toEqual(
			headings.map((heading) => heading.id)
		);
	});

	it('renders its title and children with the requested heading level', () => {
		render(Card, { title: 'Card title', headingLevel: 'h3', children });

		expect(screen.getByRole('heading', { level: 3, name: 'Card title' })).toBeTruthy();
		expect(screen.getByText('Card content')).toBeTruthy();
	});

	it('defaults to depth zero and increments through cards nested through non-card wrappers', () => {
		render(CardDepthFixture);

		for (const [title, depth] of [
			['Depth 0', 0],
			['Depth 1', 1],
			['Depth 2', 2],
			['Depth 3', 3]
		] as const) {
			const card = screen.getByRole('heading', { name: title }).closest<HTMLElement>('.card');
			expect(card?.style.getPropertyValue('--card-depth-mix')).toBe(`${getCardDepthMix(depth)}%`);
		}

		const depthOne = screen.getByRole('heading', { name: 'Depth 1' }).closest('.card');
		const depthTwo = screen.getByRole('heading', { name: 'Depth 2' }).closest('.card');
		expect(depthOne?.contains(depthTwo)).toBe(true);
		expect(depthTwo?.closest('section')).not.toBeNull();
	});

	it('keeps deeply nested cards within the readable bands and distinguishes neighbours', () => {
		const mixes = [12, 13, 14, 99, 100].map((depth) => {
			const { container, unmount } = render(Card, {
				props: { title: `Depth ${depth}`, children },
				context: new Map([['card-depth', depth]])
			});
			const card = container.querySelector<HTMLElement>('.card');
			const mix = Number.parseFloat(card?.style.getPropertyValue('--card-depth-mix') ?? '');
			unmount();
			return mix;
		});
		for (const mix of mixes) {
			expect(mix).toBeGreaterThanOrEqual(0);
			expect(mix).toBeLessThanOrEqual(20);
		}
		expect(Math.abs(mixes[1] - mixes[2])).toBeGreaterThanOrEqual(3);
		expect(Math.abs(mixes[3] - mixes[4])).toBeGreaterThanOrEqual(3);
	});

	it('derives distinguishable, readable backgrounds for both themes through depth 12', () => {
		const themes = [
			{ name: 'light', surface: '#ffffff', foreground: '#14213a' },
			{ name: 'dark', surface: '#151d33', foreground: '#e8eef8' }
		] as const;
		const depthMixes = Array.from({ length: 13 }, (unusedValue, depth) => {
			const { container, unmount } = render(Card, {
				props: { children },
				context: new Map([['card-depth', depth]])
			});
			const card = container.querySelector<HTMLElement>('.card');
			const mix = Number.parseFloat(card?.style.getPropertyValue('--card-depth-mix') ?? '');
			unmount();
			return mix;
		});

		for (const theme of themes) {
			const backgrounds = depthMixes.map((mix) => oklabMix(theme.surface, theme.foreground, mix));

			for (let depth = 1; depth < backgrounds.length; depth++) {
				expect(
					getCielabDistance(backgrounds[depth - 1], backgrounds[depth]),
					`${theme.name} depths ${depth - 1}-${depth}`
				).toBeGreaterThanOrEqual(MIN_CIELAB_DISTANCE);
			}

			for (const background of backgrounds) {
				expect(getContrast(theme.foreground, background), theme.name).toBeGreaterThanOrEqual(
					MIN_TEXT_CONTRAST
				);

				for (const factionColor of FACTION_COLORS) {
					const factionHex = theme.name === 'light' ? factionColor.lightHex : factionColor.darkHex;
					const accented = mixSrgb(factionHex, background, 22);
					const muted = mixSrgb('#808080', background, 18);
					expect(
						getContrast(theme.foreground, accented),
						`${theme.name} accented text`
					).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
					expect(
						getContrast(theme.foreground, muted),
						`${theme.name} muted text`
					).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
				}
			}
		}
	});

	it('uses depth context and oklab depth backgrounds without variant styles', () => {
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/getContext<[^>]+>\(/);
		expect(source).toMatch(/setContext<[^>]+>?\(/);
		expect(source).toMatch(
			/color-mix\(\s*in oklab,\s*var\(--color-surface\)\s*,\s*var\(--color-foreground\)\s+var\(--card-depth-mix\)\s*\)/s
		);
		expect(source).not.toMatch(/variant\?/);
		expect(source).not.toMatch(/card--surface|card--subtle|card--inset/);
		expect(source).toMatch(/\.card\s*\{[^}]*border:\s*1px solid var\(--color-border\)/s);
	});

	it.each([{ spacing: 'standard' }, { spacing: 'compact' }] as const)(
		'applies the $spacing spacing class',
		({ spacing }) => {
			render(Card, { title: 'Card title', spacing, children });

			const heading = screen.getByRole('heading', { name: 'Card title' });
			expect(heading.parentElement?.classList.contains(`card--${spacing}`)).toBe(true);
		}
	);

	it.each(['large', 'medium', 'small', 'compact'] as const)(
		'applies the %s header size class',
		(headerSize) => {
			render(Card, { title: 'Card title', headerSize, children });

			const heading = screen.getByRole('heading', { name: 'Card title' });
			expect(heading.classList.contains(`card-header--${headerSize}`)).toBe(true);
		}
	);

	it('passes a caller class to the card container', () => {
		render(Card, { title: 'Card title', class: 'custom-card', children });

		const heading = screen.getByRole('heading', { name: 'Card title' });
		expect(heading.parentElement?.classList.contains('custom-card')).toBe(true);
	});

	describe('collapsing', () => {
		const storageKey = 'soulstone-collapsed-cards';
		const removeAction = createRawSnippet(() => ({
			render: () => '<button type="button" aria-label="Remove card">x</button>'
		}));

		afterEach(() => {
			sessionStorage.clear();
		});

		it('has no toggle unless it is collapsible', () => {
			render(Card, { title: 'Card title', children });

			expect(screen.queryByRole('button')).toBeNull();
			expect(document.querySelector('.card-actions')).toBeNull();
		});

		it('starts expanded with an icon-only toggle that names and controls the body', () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });

			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			const body = screen.getByRole('region', { name: 'Card title' });
			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(toggle.getAttribute('aria-controls')).toBe(body.id);
			expect(body.id).not.toBe('');
			expect(toggle.getAttribute('title')).toBe('Collapse');
			expect(toggle.textContent?.trim()).toBe('');
			expect(toggle.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
			expect(toggle.classList.contains('action-control--small')).toBe(true);
			expect(toggle.closest('.card-actions')).not.toBeNull();
			expect(body.hasAttribute('hidden')).toBe(false);
		});

		it('names the toggle without a title', () => {
			render(Card, { isCollapsible: true, children });

			expect(screen.getByRole('button', { name: 'Collapse' })).toBeTruthy();
		});

		it('hides the body but keeps its content mounted while collapsed', async () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const text = screen.getByText('Card content');
			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			toggle.focus();

			await fireEvent.click(toggle);

			expect(screen.getByRole('button', { name: 'Expand Card title' })).toBe(toggle);
			expect(toggle.getAttribute('aria-expanded')).toBe('false');
			expect(toggle.getAttribute('title')).toBe('Expand');
			expect(document.activeElement).toBe(toggle);
			expect(screen.queryByRole('region', { name: 'Card title' })).toBeNull();
			expect(screen.getByText('Card content', { selector: 'p' })).toBe(text);
			expect(text.closest('.card-body')?.getAttribute('aria-hidden')).toBe('true');
			expect(text.closest<HTMLElement>('.card-body')?.inert).toBe(true);
			expect(screen.getByRole('heading', { name: 'Card title' })).toBeTruthy();
			expect(toggle.closest('.card')?.classList.contains('card--collapsed')).toBe(true);

			await fireEvent.click(toggle);

			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(text.closest('.card-body')?.getAttribute('aria-hidden')).toBe('false');
			expect(text.closest<HTMLElement>('.card-body')?.inert).toBe(false);
			expect(toggle.closest('.card')?.classList.contains('card--collapsed')).toBe(false);
		});

		it('animates the body height and disables motion for reduced-motion preferences', () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const body = screen.getByRole('region', { name: 'Card title' });
			expect(body.closest('.card-body-motion')).not.toBeNull();
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
			expect(source).toMatch(/transition:\s*grid-template-rows\s+200ms[^}]*ease/s);
			expect(source).toMatch(
				/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transition-duration:\s*0ms/
			);
		});

		it('describes validation errors on the toggle only while collapsed', async () => {
			const { rerender } = render(Card, {
				title: 'Card title',
				isCollapsible: true,
				validationCount: 2,
				children
			});
			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			expect(toggle.hasAttribute('aria-describedby')).toBe(false);
			await fireEvent.click(toggle);
			const descriptionId = toggle.getAttribute('aria-describedby');
			expect(descriptionId).toBeTruthy();
			expect(document.getElementById(descriptionId!)?.textContent?.trim()).toBe(
				'2 validation errors'
			);
			await rerender({ validationCount: 1 });
			expect(document.getElementById(descriptionId!)?.textContent?.trim()).toBe(
				'1 validation error'
			);
			await fireEvent.click(toggle);
			expect(toggle.hasAttribute('aria-describedby')).toBe(false);
			await rerender({ validationCount: 0 });
			expect(toggle.hasAttribute('aria-describedby')).toBe(false);
		});

		it('keeps entered form values while collapsed', async () => {
			const input = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));
			render(Card, { title: 'Card title', isCollapsible: true, children: input });
			const field = screen.getByLabelText<HTMLInputElement>('Name');
			await fireEvent.input(field, { target: { value: 'Aria' } });

			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			await fireEvent.click(toggle);
			await fireEvent.click(toggle);

			expect(screen.getByLabelText<HTMLInputElement>('Name')).toBe(field);
			expect(field.value).toBe('Aria');
		});

		it('shrinks to its header while collapsed', () => {
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');

			expect(source).toMatch(/\.card--collapsed\s*\{[^}]*min-block-size:\s*26px/s);
			expect(source).toMatch(
				/\.card--collapsed\s*>\s*\.card-header\s*\{[^}]*margin-block-end:\s*0/s
			);
		});

		it('adds a caller action to the same group, after the toggle', async () => {
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				actions: removeAction,
				children
			});

			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			const remove = screen.getByRole('button', { name: 'Remove card' });
			expect(toggle.closest('.card-actions')).toBe(remove.closest('.card-actions'));
			expect(screen.getAllByRole('button')).toEqual([toggle, remove]);
			await fireEvent.click(toggle);
			expect(screen.getByRole('button', { name: 'Remove card' })).toBe(remove);
		});

		it('shows an action group for a caller action on a card that is not collapsible', () => {
			render(Card, { title: 'Card title', actions: removeAction, children });

			expect(screen.getAllByRole('button')).toHaveLength(1);
			const card = screen.getByRole('button', { name: 'Remove card' }).closest('.card');
			expect(card?.classList.contains('card--overlay-action')).toBe(true);
			expect(card?.classList.contains('card--actions-double')).toBe(false);
		});

		it('positions the group over the top corner and reserves header room per button', () => {
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				actions: removeAction,
				children
			});
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');

			const card = screen.getByRole('heading', { name: 'Card title' }).closest('.card');
			expect(card?.classList.contains('card--overlay-action')).toBe(true);
			expect(card?.classList.contains('card--actions-double')).toBe(true);
			expect(source).toMatch(
				/\.card-actions\s*\{[^}]*margin-block-start:\s*calc\(0px - var\(--card-padding\)\)[^}]*margin-inline-end:\s*calc\(0px - var\(--card-padding\)\)[^}]*display:\s*flex[^}]*gap:\s*4px/s
			);
			expect(source).toMatch(
				/\.card--overlay-action\s*>\s*\.card-header\s*\{[^}]*max-width:\s*calc\(100%\s*-\s*48px\)/s
			);
			expect(source).toMatch(
				/\.card--actions-double\s*>\s*\.card-header\s*\{[^}]*max-width:\s*calc\(100%\s*-\s*72px\)/s
			);
		});

		it('keeps the action group in the layout so the body starts below it', () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
			const ruleOf = (selector: RegExp) =>
				new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`, 's').exec(source)?.[1] ?? '';

			const card = screen.getByRole('heading', { name: 'Card title' }).closest('.card');
			expect(card?.classList.contains('card--has-actions')).toBe(true);
			expect(ruleOf(/\.card--has-actions/)).toMatch(
				/display:\s*grid;[^]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto;/
			);
			expect(ruleOf(/\.card--has-actions\s*>\s*\.card-header/)).toMatch(
				/grid-area:\s*1\s*\/\s*1\s*\/\s*2\s*\/\s*3;/
			);
			expect(ruleOf(/\.card--has-actions\s*>\s*\.card-actions/)).toMatch(
				/grid-area:\s*1\s*\/\s*2;/
			);
			expect(ruleOf(/\.card--has-actions\s*>\s*\.card-body/)).toMatch(
				/grid-area:\s*2\s*\/\s*1\s*\/\s*3\s*\/\s*3;/
			);
			// The body's -4px content offset is cancelled, so content starts at the buttons' bottom.
			expect(ruleOf(/(?:^|\n)\s*\.card-actions/)).toMatch(/margin-block-end:\s*4px;/);
			expect(source).not.toMatch(/\.card-actions\s*\{[^}]*position:\s*absolute/s);
		});

		it('can place the body beside its action group with space reserved for the toggle', () => {
			render(Card, {
				isCollapsible: true,
				isBodyBesideActionGroup: true,
				bodyAriaLabel: 'Tie 1 resolution',
				children
			});
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
			const ruleOf = (selector: RegExp) =>
				new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`, 's').exec(source)?.[1] ?? '';

			const card = screen.getByRole('button', { name: 'Collapse' }).closest('.card');
			const body = screen.getByRole('region', { name: 'Tie 1 resolution' });
			expect(card?.classList).toContain('card--body-beside-actions');
			expect(screen.getByRole('button', { name: 'Collapse' }).getAttribute('aria-controls')).toBe(
				body.id
			);
			expect(
				ruleOf(/\.card--body-beside-actions\.card--has-actions\s*>\s*\.card-body-motion/)
			).toMatch(/grid-area:\s*1\s*\/\s*1\s*\/\s*2\s*\/\s*2;/);
			expect(ruleOf(/\.card--body-beside-actions\.card--has-actions\s*>\s*\.card-actions/)).toMatch(
				/z-index:\s*1;/
			);
			expect(
				ruleOf(
					/\.card--body-beside-actions\.card--has-actions:not\(\.card--collapsed\)\s*>\s*\.card-body-motion\s*>\s*\.card-body/
				)
			).toMatch(/padding-block-start:\s*4px;[^]*padding-inline-end:\s*16px;/);
		});

		it('keeps a collapsed card with actions at its 26px minimum height', () => {
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');

			expect(source).toMatch(
				/\.card--collapsed\s*>\s*\.card-actions\s*\{[^}]*margin-block-end:\s*calc\(0px - min\(var\(--card-padding\),\s*8px\)\)/s
			);
		});

		it('marks only cards that render an action group', () => {
			const { unmount } = render(Card, { title: 'Plain', hasOverlayAction: true, children });
			expect(
				screen.getByRole('heading', { name: 'Plain' }).closest('.card')?.classList
			).not.toContain('card--has-actions');
			unmount();

			render(Card, { title: 'With action', actions: removeAction, children });
			expect(
				screen.getByRole('heading', { name: 'With action' }).closest('.card')?.classList
			).toContain('card--has-actions');
		});

		it('starts collapsed when the stored key matches and stores later changes', async () => {
			sessionStorage.setItem(storageKey, JSON.stringify(['card-1']));
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				persistenceKey: 'card-1',
				children
			});
			await tick();
			const toggle = screen.getByRole('button', { name: 'Expand Card title' });
			expect(toggle.getAttribute('aria-expanded')).toBe('false');

			await fireEvent.click(toggle);
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual([]);
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Card title' }));
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['card-1']);
		});

		it('ignores corrupt stored state', async () => {
			sessionStorage.setItem(storageKey, '{not json');
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				persistenceKey: 'card-1',
				children
			});
			await tick();
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Card title' }));
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['card-1']);
		});

		it('does not store anything without a persistence key', async () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Card title' }));
			expect(sessionStorage.getItem(storageKey)).toBeNull();
		});

		it('ignores a stored key when the card is not collapsible', async () => {
			sessionStorage.setItem(storageKey, JSON.stringify(['card-1']));
			render(Card, { title: 'Card title', persistenceKey: 'card-1', children });
			await tick();
			expect(screen.getByRole('region', { name: 'Card title' })).toBeTruthy();
		});

		it('keeps the body out of the tab order when collapsed and expanded', async () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			const card = toggle.closest('.card');
			await fireEvent.click(toggle);
			expect(card?.classList.contains('card--collapsed')).toBe(true);
			await fireEvent.click(toggle);
			expect(screen.getByRole('region', { name: 'Card title' }).hasAttribute('tabindex')).toBe(
				false
			);
		});
	});

	it('owns layout and accent presentation on the card container', () => {
		render(Card, {
			title: 'Card title',
			isFullHeight: true,
			hasOverlayAction: true,
			isAccented: true,
			accentColor: '#1f5fbf',
			isMuted: true,
			isContentSized: true,
			isStripItem: true,
			children
		});

		const card = screen.getByRole('heading', { name: 'Card title' }).parentElement;
		expect(card?.classList.contains('card--full-height')).toBe(true);
		expect(card?.classList.contains('card--overlay-action')).toBe(true);
		expect(card?.classList.contains('card--accented')).toBe(true);
		expect(card?.classList.contains('card--muted')).toBe(true);
		expect(card?.classList.contains('card--content-sized')).toBe(true);
		expect(card?.classList.contains('card--strip-item')).toBe(true);
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe('#1f5fbf');
	});
});

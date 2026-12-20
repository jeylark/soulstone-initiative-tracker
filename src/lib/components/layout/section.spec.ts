import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Section from './Section.svelte';

const storageKey = 'soulstone-collapsed-cards';

const children = createRawSnippet(() => ({
	render: () => '<div><p>Section content</p><input aria-label="Mounted value" value="Kept" /></div>'
}));

function luminance(channels: number[]): number {
	return channels.reduce((sum, channel, index) => {
		const normalized = channel / 255;
		const linear =
			normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
		return sum + linear * [0.2126, 0.7152, 0.0722][index]!;
	}, 0);
}

function colorChannels(color: string): number[] {
	return [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16));
}

afterEach(() => cleanup());

beforeEach(() => sessionStorage.clear());

describe('Section', () => {
	it('renders a named region with an accessible collapse toggle', () => {
		render(Section, { title: 'Challenge settings', headingLevel: 'h2', children });

		expect(screen.getByRole('heading', { name: 'Challenge settings', level: 2 })).toBeTruthy();
		const region = screen.getByRole('region', { name: 'Challenge settings' });
		const toggle = screen.getByRole('button', { name: 'Collapse Challenge settings' });
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		expect(toggle.getAttribute('aria-controls')).toBe(document.querySelector('.section-body')?.id);
		expect(region.hasAttribute('hidden')).toBe(false);
	});

	it('places a chevron toggle next to the heading text and reverses it when collapsed', async () => {
		render(Section, { title: 'Challenge settings', children });
		const heading = screen.getByRole('heading', { name: 'Challenge settings' });
		const toggle = screen.getByRole('button', { name: 'Collapse Challenge settings' });
		expect(toggle.parentElement).toBe(heading);
		expect(toggle.previousElementSibling?.textContent).toBe('Challenge settings');
		expect(toggle.querySelector('path')?.getAttribute('d')).toBe('M6 15l6-6 6 6');

		await fireEvent.click(toggle);

		expect(toggle.querySelector('path')?.getAttribute('d')).toBe('M6 9l6 6 6-6');
	});

	it('keeps focus outlines clear and leaves space above the end divider even when collapsed', async () => {
		render(Section, { title: 'Challenge settings', children });
		const body = screen.getByLabelText('Mounted value').closest('.section-body');
		expect(body?.querySelector('.section-content')).toBeTruthy();
		const source = readFileSync('src/lib/components/layout/Section.svelte', 'utf8');
		const section = screen.getByRole('region', { name: 'Challenge settings' });
		await fireEvent.click(screen.getByRole('button', { name: 'Collapse Challenge settings' }));
		expect(section.classList.contains('section--collapsed')).toBe(true);
		expect(source).toMatch(/\.section\s*\{[^}]*padding-block-end:\s*8px/s);
		expect(source).toMatch(/\.section-content\s*\{[^}]*padding:\s*6px/s);
	});

	it.each([':root', '.theme-dark'])(
		'keeps the end divider distinguishable from the %s background',
		(theme) => {
			render(Section, { title: 'Challenge settings', children });
			expect(screen.getByRole('region', { name: 'Challenge settings' }).classList).toContain(
				'section'
			);
			const sectionSource = readFileSync('src/lib/components/layout/Section.svelte', 'utf8');
			const mix =
				/border-block-end:\s*1px solid color-mix\(\s*in srgb,\s*var\(--color-foreground\)\s+(\d+)%,\s*transparent\s*\)/s.exec(
					sectionSource
				);
			expect(mix).not.toBeNull();
			const opacity = Number(mix![1]) / 100;
			const themeSource = readFileSync('src/app.css', 'utf8');
			const block = themeSource.split(`${theme} {`)[1]?.split('}')[0] ?? '';
			const background = /--color-background:\s*(#[\da-f]{6})/i.exec(block)?.[1];
			const foreground = /--color-foreground:\s*(#[\da-f]{6})/i.exec(block)?.[1];
			expect(background).toBeDefined();
			expect(foreground).toBeDefined();
			const backgroundChannels = colorChannels(background!);
			const dividerChannels = colorChannels(foreground!).map(
				(channel, index) => channel * opacity + backgroundChannels[index]! * (1 - opacity)
			);
			const levels = [luminance(backgroundChannels), luminance(dividerChannels)].sort(
				(a, b) => a - b
			);
			expect((levels[1]! + 0.05) / (levels[0]! + 0.05)).toBeGreaterThanOrEqual(3);
		}
	);

	it('hides the body while keeping entered values mounted', async () => {
		render(Section, { title: 'Challenge settings', children });
		const field = screen.getByLabelText<HTMLInputElement>('Mounted value');
		await fireEvent.input(field, { target: { value: 'Changed' } });
		const toggle = screen.getByRole('button', { name: 'Collapse Challenge settings' });

		await fireEvent.click(toggle);

		expect(screen.getByRole('button', { name: 'Expand Challenge settings' })).toBe(toggle);
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		expect(screen.getByRole('region', { name: 'Challenge settings' })).toBeTruthy();
		expect(screen.getByLabelText<HTMLInputElement>('Mounted value')).toBe(field);
		expect(field.value).toBe('Changed');
		const body = field.closest<HTMLElement>('.section-body');
		expect(body?.getAttribute('aria-hidden')).toBe('true');
		expect(body?.inert).toBe(true);
		expect(screen.queryByRole('textbox', { name: 'Mounted value' })).toBeNull();
		await fireEvent.click(toggle);
		expect(body?.inert).toBe(false);
		expect(screen.getByRole('textbox', { name: 'Mounted value' })).toBe(field);
	});

	it('shows and describes the validation count only while collapsed', async () => {
		const { rerender } = render(Section, {
			title: 'Challenge settings',
			validationCount: 2,
			children
		});
		const toggle = screen.getByRole('button', { name: 'Collapse Challenge settings' });
		expect(toggle.hasAttribute('aria-describedby')).toBe(false);
		await fireEvent.click(toggle);
		const descriptionId = toggle.getAttribute('aria-describedby');
		expect(descriptionId).toBeTruthy();
		expect(document.getElementById(descriptionId!)?.textContent?.trim()).toBe(
			'2 validation errors'
		);
		await rerender({ validationCount: 1 });
		expect(document.getElementById(descriptionId!)?.textContent?.trim()).toBe('1 validation error');
		await fireEvent.click(toggle);
		expect(toggle.hasAttribute('aria-describedby')).toBe(false);
	});

	it('persists and restores collapsed state by a stable key', async () => {
		const first = render(Section, {
			title: 'Challenge settings',
			persistenceKey: 'setup-challenge-settings',
			children
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Collapse Challenge settings' }));

		expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual([
			'setup-challenge-settings'
		]);
		first.unmount();

		render(Section, {
			title: 'Challenge settings',
			persistenceKey: 'setup-challenge-settings',
			children
		});

		expect(screen.getByRole('button', { name: 'Expand Challenge settings' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Challenge settings' })).toBeTruthy();
	});

	it('falls back to expanded state for malformed storage', () => {
		sessionStorage.setItem(storageKey, '{not json');

		render(Section, {
			title: 'Challenge settings',
			persistenceKey: 'setup-challenge-settings',
			children
		});

		expect(screen.getByRole('button', { name: 'Collapse Challenge settings' })).toBeTruthy();
	});

	it('contains reduced-motion and height-animation rules in the component CSS', () => {
		// The stylesheet source is intentionally asserted so JSDOM cannot imply it supports motion.
		const source = readFileSync('src/lib/components/layout/Section.svelte', 'utf8');

		expect(source).toMatch(/transition:\s*grid-template-rows\s+200ms[^}]*ease/s);
		expect(source).toMatch(
			/@media\s*\(prefers-reduced-motion:\s*reduce\)[^}]*transition-duration:\s*0ms/s
		);
	});
});

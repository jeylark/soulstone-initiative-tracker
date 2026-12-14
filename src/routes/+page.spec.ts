import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import LandingPage from './+page.svelte';

afterEach(() => {
	cleanup();
});

describe('landing page', () => {
	it('shows the heading and a named list of available actions', () => {
		render(LandingPage);

		expect(screen.getByRole('heading', { level: 1, name: 'Initiative Tracker' })).toBeTruthy();
		const actions = screen.getByRole('list', { name: 'Available actions' });
		expect(within(actions).getAllByRole('listitem')).toHaveLength(2);
	});

	it('sets the page title and description', () => {
		render(LandingPage);

		expect(document.title).toBe('Soulstone Initiative Tracker');
		expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
			'Manage your own challenge or watch a running challenge.'
		);
	});

	it('links the available actions to their views', () => {
		render(LandingPage);

		const links = [
			{ name: 'Host Manage your own challenge', href: '/challenges' },
			{ name: 'Join Watch a running challenge', href: '/view' }
		];
		for (const { name, href } of links) {
			expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(href);
		}
	});

	it('shows a decorative logo with fixed dimensions that keeps its aspect ratio', () => {
		const { container } = render(LandingPage);

		const logo = container.querySelector('img');
		expect(logo?.getAttribute('src')).toBe('/soulstone-logo.png');
		expect(logo?.getAttribute('alt')).toBe('');
		expect(logo?.getAttribute('width')).toBe('512');
		expect(logo?.getAttribute('height')).toBe('512');
		expect(logo?.classList.contains('landing-logo')).toBe(true);
		expect(screen.queryByRole('img')).toBeNull();
		const source = readFileSync('src/routes/+page.svelte', 'utf8');
		const rule = /\.landing-logo\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
		expect(rule).toMatch(/max-width:\s*100%/);
		expect(rule).toMatch(/height:\s*auto/);
	});

	it('shows the logo large beside the actions from 760px and small above them on mobile', () => {
		const source = readFileSync('src/routes/+page.svelte', 'utf8');
		const wide = /@media\s*\(min-width:\s*760px\)\s*\{[\s\S]*?\.landing-logo\s*\{([^}]*)\}/.exec(
			source
		)?.[1];

		expect(wide).toMatch(/width:\s*clamp\(/);
		expect(source).toMatch(/\.landing-logo\s*\{[^}]*width:\s*clamp\(/);
		expect(source).not.toMatch(/h1\s*\{[^}]*white-space:\s*nowrap/s);
	});

	it('sizes the title padding with the stable svh unit', () => {
		const source = readFileSync('src/routes/+page.svelte', 'utf8');

		expect(source).toMatch(/padding-top:\s*clamp\(\s*64px\s*,\s*12svh\s*,\s*112px\s*\)/);
		expect(source).not.toMatch(/\d(?<![a-z])vh\b/);
	});
});

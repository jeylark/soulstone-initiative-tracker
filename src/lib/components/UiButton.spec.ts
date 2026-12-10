import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UiButton from './UiButton.svelte';

afterEach(() => {
	cleanup();
});

const label = createRawSnippet(() => ({ render: () => '<span>Save</span>' }));

describe('UiButton', () => {
	it('renders its children as a non-submitting button by default', () => {
		render(UiButton, { children: label });

		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.getAttribute('type')).toBe('button');
		expect(button.classList.contains('ui-button--primary')).toBe(true);
	});

	it('applies the requested variant and extra classes', () => {
		render(UiButton, { variant: 'danger', class: 'extra', children: label });

		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.classList.contains('ui-button--danger')).toBe(true);
		expect(button.classList.contains('extra')).toBe(true);
	});

	it('applies its overlay-action presentation to the button element', () => {
		render(UiButton, { isOverlayAction: true, children: label });

		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('ui-button--overlay-action')
		).toBe(true);
	});

	it('uses the medium size by default and applies the small size on request', () => {
		render(UiButton, { children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('ui-button--small')
		).toBe(false);
		cleanup();
		render(UiButton, { size: 'small', children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('ui-button--small')
		).toBe(true);
	});

	it('calls onclick when clicked', async () => {
		const onclick = vi.fn();
		render(UiButton, { onclick, children: label });

		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(onclick).toHaveBeenCalledOnce();
	});

	it('can be disabled', () => {
		// eslint-disable-next-line @typescript-eslint/naming-convention -- native attribute name
		render(UiButton, { disabled: true, children: label });

		expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
	});

	it('passes through aria attributes', () => {
		/* eslint-disable @typescript-eslint/naming-convention -- native attribute names */
		render(UiButton, { 'aria-label': 'Remove thing', 'aria-pressed': true, children: label });
		/* eslint-enable @typescript-eslint/naming-convention */

		const button = screen.getByRole('button', { name: 'Remove thing' });
		expect(button.getAttribute('aria-pressed')).toBe('true');
	});

	it('shows warning and invalid messages accessibly', () => {
		render(UiButton, {
			children: label,
			['aria-describedby']: 'help',
			hasWarning: true,
			warningMessage: 'Careful.',
			isInvalid: true,
			invalidMessage: 'Not allowed.'
		});

		const control = screen.getByRole('button', { name: 'Save' });
		const warning = screen.getByRole('status');
		const invalid = screen.getByRole('alert');
		expect(warning.textContent).toBe('Careful.');
		expect(invalid.textContent).toBe('Not allowed.');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${invalid.id} ${warning.id}`);
	});

	it('renders no messages by default', () => {
		render(UiButton, { children: label });

		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
	});
});

const goLabel = createRawSnippet(() => ({ render: () => '<span>Go</span>' }));

describe('UiButton as a link', () => {
	it('renders a link styled like a button when an href is given', () => {
		render(UiButton, { href: '/next', children: goLabel });

		const link = screen.getByRole('link', { name: 'Go' });
		expect(link.tagName).toBe('A');
		expect(link.getAttribute('href')).toBe('/next');
		expect(link.hasAttribute('type')).toBe(false);
		expect(link.classList.contains('ui-button')).toBe(true);
		expect(link.classList.contains('ui-button--primary')).toBe(true);
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('applies variant, size, overlay and extra classes', () => {
		render(UiButton, {
			href: '/x',
			variant: 'ghost',
			size: 'small',
			isOverlayAction: true,
			class: 'extra',
			children: goLabel
		});

		const link = screen.getByRole('link', { name: 'Go' });
		for (const name of [
			'ui-button--ghost',
			'ui-button--small',
			'ui-button--overlay-action',
			'extra'
		]) {
			expect(link.classList.contains(name)).toBe(true);
		}
	});

	it('calls onclick when clicked', async () => {
		const onclick = vi.fn((event: Readonly<Event>) => event.preventDefault());
		render(UiButton, { href: '/x', onclick, children: goLabel });

		await fireEvent.click(screen.getByRole('link', { name: 'Go' }));

		expect(onclick).toHaveBeenCalledOnce();
	});

	it('is not navigable or clickable when disabled', async () => {
		const onclick = vi.fn();
		// eslint-disable-next-line @typescript-eslint/naming-convention -- native attribute name
		render(UiButton, { href: '/x', disabled: true, onclick, children: goLabel });

		const link = screen.getByRole('link', { name: 'Go' });
		expect(link.getAttribute('aria-disabled')).toBe('true');
		expect(link.hasAttribute('href')).toBe(false);
		expect(link.getAttribute('tabindex')).toBe('-1');

		await fireEvent.click(link);
		expect(onclick).not.toHaveBeenCalled();
	});

	it('shows warning and invalid messages accessibly', () => {
		render(UiButton, {
			href: '/x',
			children: goLabel,
			['aria-describedby']: 'help',
			hasWarning: true,
			warningMessage: 'Careful.',
			isInvalid: true,
			invalidMessage: 'Not allowed.'
		});

		const control = screen.getByRole('link', { name: 'Go' });
		const warning = screen.getByRole('status');
		const invalid = screen.getByRole('alert');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${invalid.id} ${warning.id}`);
	});
});

describe('UiButton styles', () => {
	const withoutMediaQueries = (css: string) =>
		css.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, '');

	it('declares the medium 32px height and 4px 12px padding outside any media query', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/UiButton.svelte', 'utf8'));
		expect(css).toMatch(/\.ui-button\s*\{[^}]*min-height:\s*32px/s);
		expect(css).toMatch(/\.ui-button\s*\{[^}]*padding:\s*4px 12px/s);
	});

	it('removes the underline from every variant so link-rendered buttons have none', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/UiButton.svelte', 'utf8'));
		expect(css).toMatch(/\.ui-button\s*\{[^}]*text-decoration:\s*none\s*;/s);
		render(UiButton, { href: '/x', children: goLabel });
		expect(screen.getByRole('link', { name: 'Go' }).classList.contains('ui-button')).toBe(true);
	});

	it('declares the small 24px height outside any media query', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/UiButton.svelte', 'utf8'));
		expect(css).toMatch(/\.ui-button--small\s*\{[^}]*min-height:\s*24px/s);
		expect(css).toMatch(/\.ui-button--small\s*\{[^}]*min-width:\s*24px/s);
	});

	it('insets the overlay action button equally from the top and end edges of its card', () => {
		const source = readFileSync('src/lib/components/UiButton.svelte', 'utf8');
		expect(source).toMatch(
			/\.ui-button--overlay-action\s*\{[^}]*inset-block-start:\s*4px;[^}]*inset-inline-end:\s*4px/s
		);
	});

	it('does not set a size on the overlay action button', () => {
		const source = readFileSync('src/lib/components/UiButton.svelte', 'utf8');
		expect(source).toMatch(/\.ui-button--overlay-action\s*\{/);
		expect(source).not.toMatch(/\.ui-button--overlay-action\s*\{[^}]*min-(height|width)/s);
	});
	it.each(['ghost', 'tab'] as const)('applies the %s variant class', (variant) => {
		render(UiButton, { variant, children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains(`ui-button--${variant}`)
		).toBe(true);
	});

	it('styles the ghost variant as a borderless, padding-free transparent button', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/UiButton.svelte', 'utf8'));
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*padding:\s*0\s*;/s);
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*border:\s*0\s*;/s);
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*background:\s*transparent/s);
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*text-decoration:\s*none/s);
	});

	it('styles the tab variant with a selected indicator and an unavailable state', () => {
		const css = readFileSync('src/lib/components/UiButton.svelte', 'utf8');
		expect(css).toMatch(/\.ui-button--tab\s*\{[^}]*border-bottom:\s*3px solid transparent/s);
		expect(css).toMatch(
			/\.ui-button--tab\[aria-selected=['"]true['"]\]\s*\{[^}]*border-bottom-color:\s*var\(--color-accent\)/s
		);
		const disabled =
			/\.ui-button--tab\[aria-disabled=['"]true['"]\]\s*\{[^}]*\}/s.exec(css)?.[0] ?? '';
		expect(disabled).toMatch(/color:\s*color-mix\(/);
		expect(disabled).toMatch(/cursor:\s*not-allowed\s*;/);
		expect(disabled).toMatch(/opacity:\s*1\s*;/);
	});
});

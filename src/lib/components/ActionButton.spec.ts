import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ActionButton from './ActionButton.svelte';

afterEach(() => {
	cleanup();
});

const label = createRawSnippet(() => ({ render: () => '<span>Save</span>' }));

describe('ActionButton', () => {
	it('renders its children as a non-submitting button by default', () => {
		render(ActionButton, { children: label });

		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.getAttribute('type')).toBe('button');
		expect(button.classList.contains('ui-button--primary')).toBe(true);
	});

	it('applies the requested variant and extra classes', () => {
		render(ActionButton, { variant: 'danger', class: 'extra', children: label });

		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.classList.contains('ui-button--danger')).toBe(true);
		expect(button.classList.contains('extra')).toBe(true);
	});

	it('applies its overlay-action presentation to the button element', () => {
		render(ActionButton, { isOverlayAction: true, children: label });

		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('ui-button--overlay-action')
		).toBe(true);
	});

	it('uses the medium size by default and applies the small size on request', () => {
		render(ActionButton, { children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('ui-button--small')
		).toBe(false);
		cleanup();
		render(ActionButton, { size: 'small', children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('ui-button--small')
		).toBe(true);
	});

	it('calls onclick when clicked', async () => {
		const onclick = vi.fn();
		render(ActionButton, { onclick, children: label });

		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(onclick).toHaveBeenCalledOnce();
	});

	it('can be disabled', () => {
		// eslint-disable-next-line @typescript-eslint/naming-convention -- native attribute name
		render(ActionButton, { disabled: true, children: label });

		expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
	});

	it('passes through aria attributes', () => {
		/* eslint-disable @typescript-eslint/naming-convention -- native attribute names */
		render(ActionButton, { 'aria-label': 'Remove thing', 'aria-pressed': true, children: label });
		/* eslint-enable @typescript-eslint/naming-convention */

		const button = screen.getByRole('button', { name: 'Remove thing' });
		expect(button.getAttribute('aria-pressed')).toBe('true');
	});

	it('shows warning and invalid messages accessibly', () => {
		render(ActionButton, {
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
		render(ActionButton, { children: label });

		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
	});
});

describe('ActionButton styles', () => {
	const withoutMediaQueries = (css: string) =>
		css.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, '');

	it('declares the medium 32px height and 4px 12px padding outside any media query', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/ui-button.css', 'utf8'));
		expect(css).toMatch(/\.ui-button\s*\{[^}]*min-height:\s*32px/s);
		expect(css).toMatch(/\.ui-button\s*\{[^}]*padding:\s*4px 12px/s);
	});

	it('declares the small 24px height outside any media query', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/ui-button.css', 'utf8'));
		expect(css).toMatch(/\.ui-button--small\s*\{[^}]*min-height:\s*24px/s);
		expect(css).toMatch(/\.ui-button--small\s*\{[^}]*min-width:\s*24px/s);
	});

	it('does not set a size on the overlay action button', () => {
		const source = readFileSync('src/lib/components/ActionButton.svelte', 'utf8');
		expect(source).toMatch(/\.ui-button--overlay-action\s*\{/);
		expect(source).not.toMatch(/\.ui-button--overlay-action\s*\{[^}]*min-(height|width)/s);
	});
	it.each(['ghost', 'tab'] as const)('applies the %s variant class', (variant) => {
		render(ActionButton, { variant, children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains(`ui-button--${variant}`)
		).toBe(true);
	});

	it('styles the ghost variant as a borderless, padding-free transparent button', () => {
		const css = withoutMediaQueries(readFileSync('src/lib/components/ui-button.css', 'utf8'));
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*padding:\s*0\s*;/s);
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*border:\s*0\s*;/s);
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*background:\s*transparent/s);
		expect(css).toMatch(/\.ui-button--ghost\s*\{[^}]*text-decoration:\s*none/s);
	});

	it('styles the tab variant with a selected indicator and an unavailable state', () => {
		const css = readFileSync('src/lib/components/ui-button.css', 'utf8');
		expect(css).toMatch(/\.ui-button--tab\s*\{[^}]*border-bottom:\s*3px solid transparent/s);
		expect(css).toMatch(
			/\.ui-button--tab\[aria-selected=['"]true['"]\]\s*\{[^}]*border-bottom-color:\s*var\(--color-accent\)/s
		);
		const disabled =
			/\.ui-button--tab\[aria-disabled=['"]true['"]\]\s*\{[^}]*\}/s.exec(css)?.[0] ?? '';
		expect(disabled).toMatch(/color:\s*color-mix\(/);
		expect(disabled).toMatch(/cursor:\s*not-allowed\s*;/);
		expect(disabled).toMatch(/opacity:\s*1\s*;/);
		expect(css).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{[^@]*\.ui-button--tab\[aria-selected=['"]false['"]\]\s+\.ui-button__tab-label\s*\{[^}]*display:\s*none\s*;/s
		);
	});
});

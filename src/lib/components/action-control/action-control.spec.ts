import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ActionControl from './ActionControl.svelte';

afterEach(() => {
	cleanup();
});

const label = createRawSnippet(() => ({ render: () => '<span>Save</span>' }));

describe('ActionControl', () => {
	it('renders its children as a non-submitting button by default', () => {
		render(ActionControl, { children: label });

		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.getAttribute('type')).toBe('button');
		expect(button.classList.contains('action-control--primary')).toBe(true);
	});

	it('applies the requested variant and extra classes', () => {
		render(ActionControl, { variant: 'danger', class: 'extra', children: label });

		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.classList.contains('action-control--danger')).toBe(true);
		expect(button.classList.contains('extra')).toBe(true);
	});

	it('uses the medium size by default and applies the small size on request', () => {
		render(ActionControl, { children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('action-control--small')
		).toBe(false);
		cleanup();
		render(ActionControl, { size: 'small', children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains('action-control--small')
		).toBe(true);
	});

	it('calls onclick when clicked', async () => {
		const onclick = vi.fn();
		render(ActionControl, { onclick, children: label });

		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(onclick).toHaveBeenCalledOnce();
	});

	it('can be disabled', () => {
		// eslint-disable-next-line @typescript-eslint/naming-convention -- native attribute name
		render(ActionControl, { disabled: true, children: label });

		expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
	});

	it('passes through aria attributes', () => {
		/* eslint-disable @typescript-eslint/naming-convention -- native attribute names */
		render(ActionControl, { 'aria-label': 'Remove thing', 'aria-pressed': true, children: label });
		/* eslint-enable @typescript-eslint/naming-convention */

		const button = screen.getByRole('button', { name: 'Remove thing' });
		expect(button.getAttribute('aria-pressed')).toBe('true');
	});

	it('updates the description without empty ID references', async () => {
		const { rerender } = render(ActionControl, { children: label });
		const control = screen.getByRole('button', { name: 'Save' });
		expect(control.hasAttribute('aria-describedby')).toBe(false);

		await rerender({ ['aria-describedby']: 'help' });
		expect(control.getAttribute('aria-describedby')).toBe('help');

		await rerender({
			['aria-describedby']: undefined,
			message: { kind: 'invalid', message: 'Not allowed.' }
		});
		expect(control.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);

		await rerender({ message: undefined });
		expect(control.hasAttribute('aria-describedby')).toBe(false);
	});

	it('shows invalid messages accessibly', () => {
		render(ActionControl, {
			children: label,
			['aria-describedby']: 'help',
			message: { kind: 'invalid', message: 'Not allowed.' }
		});

		const control = screen.getByRole('button', { name: 'Save' });
		const invalid = screen.getByRole('alert');
		expect(invalid.textContent).toBe('Not allowed.');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${invalid.id}`);
	});

	it('shows warning messages accessibly', () => {
		render(ActionControl, {
			children: label,
			['aria-describedby']: 'help',
			message: { kind: 'warning', message: 'Careful.' }
		});

		const control = screen.getByRole('button', { name: 'Save' });
		const warning = screen.getByRole('status');
		expect(warning.textContent).toBe('Careful.');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${warning.id}`);
	});

	it('renders no messages by default', () => {
		render(ActionControl, { children: label });

		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
	});
});

const goLabel = createRawSnippet(() => ({ render: () => '<span>Go</span>' }));

describe('ActionControl as a link', () => {
	it('renders a link styled like a button when an href is given', () => {
		render(ActionControl, { href: '/next', children: goLabel });

		const link = screen.getByRole('link', { name: 'Go' });
		expect(link.tagName).toBe('A');
		expect(link.getAttribute('href')).toBe('/next');
		expect(link.hasAttribute('aria-describedby')).toBe(false);
		expect(link.hasAttribute('type')).toBe(false);
		expect(link.classList.contains('action-control')).toBe(true);
		expect(link.classList.contains('action-control--primary')).toBe(true);
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('applies variant, size and extra classes', () => {
		render(ActionControl, {
			href: '/x',
			variant: 'ghost',
			size: 'small',
			class: 'extra',
			children: goLabel
		});

		const link = screen.getByRole('link', { name: 'Go' });
		for (const name of ['action-control--ghost', 'action-control--small', 'extra']) {
			expect(link.classList.contains(name)).toBe(true);
		}
	});

	it('calls onclick when clicked', async () => {
		const onclick = vi.fn((event: Readonly<Event>) => event.preventDefault());
		render(ActionControl, { href: '/x', onclick, children: goLabel });

		await fireEvent.click(screen.getByRole('link', { name: 'Go' }));

		expect(onclick).toHaveBeenCalledOnce();
	});

	it('is not navigable or clickable when disabled', async () => {
		const onclick = vi.fn();
		// eslint-disable-next-line @typescript-eslint/naming-convention -- native attribute name
		render(ActionControl, { href: '/x', disabled: true, onclick, children: goLabel });

		const link = screen.getByRole('link', { name: 'Go' });
		expect(link.getAttribute('aria-disabled')).toBe('true');
		expect(link.hasAttribute('href')).toBe(false);
		expect(link.hasAttribute('disabled')).toBe(false);
		expect(link.getAttribute('tabindex')).toBe('-1');

		await fireEvent.click(link);
		expect(onclick).not.toHaveBeenCalled();
	});

	it('shows invalid messages accessibly', () => {
		render(ActionControl, {
			href: '/x',
			children: goLabel,
			['aria-describedby']: 'help',
			message: { kind: 'invalid', message: 'Not allowed.' }
		});

		const control = screen.getByRole('link', { name: 'Go' });
		const invalid = screen.getByRole('alert');
		expect(invalid.textContent).toBe('Not allowed.');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${invalid.id}`);
	});

	it('shows warning messages accessibly', () => {
		render(ActionControl, {
			href: '/x',
			children: goLabel,
			['aria-describedby']: 'help',
			message: { kind: 'warning', message: 'Careful.' }
		});

		const control = screen.getByRole('link', { name: 'Go' });
		const warning = screen.getByRole('status');
		expect(warning.textContent).toBe('Careful.');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${warning.id}`);
	});
});

describe('ActionControl styles', () => {
	const withoutMediaQueries = (css: string) =>
		css.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, '');

	it('declares the medium 32px height and 4px 12px padding outside any media query', () => {
		const css = withoutMediaQueries(
			readFileSync('src/lib/components/action-control/ActionControl.svelte', 'utf8')
		);
		expect(css).toMatch(/\.action-control\s*\{[^}]*min-height:\s*32px/s);
		expect(css).toMatch(/\.action-control\s*\{[^}]*padding:\s*4px 12px/s);
	});

	it('removes the underline from every variant so link-rendered buttons have none', () => {
		const css = withoutMediaQueries(
			readFileSync('src/lib/components/action-control/ActionControl.svelte', 'utf8')
		);
		expect(css).toMatch(/\.action-control\s*\{[^}]*text-decoration:\s*none\s*;/s);
		render(ActionControl, { href: '/x', children: goLabel });
		expect(screen.getByRole('link', { name: 'Go' }).classList.contains('action-control')).toBe(
			true
		);
	});

	it('declares the small 24px height outside any media query', () => {
		const css = withoutMediaQueries(
			readFileSync('src/lib/components/action-control/ActionControl.svelte', 'utf8')
		);
		expect(css).toMatch(/\.action-control--small\s*\{[^}]*min-height:\s*24px/s);
		expect(css).toMatch(/\.action-control--small\s*\{[^}]*min-width:\s*24px/s);
	});

	it.each(['ghost', 'tab'] as const)('applies the %s variant class', (variant) => {
		render(ActionControl, { variant, children: label });
		expect(
			screen.getByRole('button', { name: 'Save' }).classList.contains(`action-control--${variant}`)
		).toBe(true);
	});

	it('styles the ghost variant as a borderless, padding-free transparent button', () => {
		const css = withoutMediaQueries(
			readFileSync('src/lib/components/action-control/ActionControl.svelte', 'utf8')
		);
		expect(css).toMatch(/\.action-control--ghost\s*\{[^}]*padding:\s*0\s*;/s);
		expect(css).toMatch(/\.action-control--ghost\s*\{[^}]*border:\s*0\s*;/s);
		expect(css).toMatch(/\.action-control--ghost\s*\{[^}]*background:\s*transparent/s);
		expect(css).toMatch(/\.action-control--ghost\s*\{[^}]*text-decoration:\s*none/s);
	});

	it('styles the tab variant with a selected indicator and an unavailable state', () => {
		const css = readFileSync('src/lib/components/action-control/ActionControl.svelte', 'utf8');
		expect(css).toMatch(/\.action-control--tab\s*\{[^}]*border-bottom:\s*3px solid transparent/s);
		expect(css).toMatch(
			/\.action-control--tab\[aria-selected=['"]true['"]\]\s*\{[^}]*border-bottom-color:\s*var\(--color-accent\)/s
		);
		const disabled =
			/\.action-control--tab\[aria-disabled=['"]true['"]\]\s*\{[^}]*\}/s.exec(css)?.[0] ?? '';
		expect(disabled).toMatch(/color:\s*color-mix\(/);
		expect(disabled).toMatch(/cursor:\s*not-allowed\s*;/);
		expect(disabled).toMatch(/opacity:\s*1\s*;/);
	});
});

import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, expect, it } from 'vitest';
import FactionTone from './FactionTone.svelte';

afterEach(cleanup);

it('provides the faction colors and current state to its card', () => {
	const children = createRawSnippet(() => ({ render: () => '<div class="faction-card"></div>' }));
	const { container } = render(FactionTone, {
		children,
		activeColor: '#123456',
		dimmedColor: '#eeeeee',
		activeTextColor: '#ffffff',
		isCurrent: true
	});

	const tone = container.querySelector<HTMLElement>('.faction-tone');
	expect(tone?.classList.contains('is-current')).toBe(true);
	expect(tone?.style.getPropertyValue('--faction-active')).toBe('#123456');
	expect(tone?.style.getPropertyValue('--faction-dimmed')).toBe('#eeeeee');
	expect(tone?.style.getPropertyValue('--faction-active-text')).toBe('#ffffff');
});

it('uses the exact active and dimmed fills while leaving muted cards to Card', () => {
	const css = readFileSync('src/lib/components/faction-tone.css', 'utf8');
	expect(css).toMatch(
		/\.faction-tone\s*>\s*\.faction-card\.faction-card:not\(\.card--muted\)\s*\{[^}]*--card-surface:\s*var\(--faction-dimmed\);[^}]*border-inline-start:\s*4px solid var\(--faction-active\);[^}]*background:\s*var\(--card-surface\)/s
	);
	expect(css).toMatch(
		/\.faction-tone\.is-current\s*>\s*\.faction-card\.faction-card:not\(\.card--muted\)\s*\{[^}]*--card-surface:\s*var\(--faction-active\);[^}]*color:\s*var\(--faction-active-text\);[^}]*background:\s*var\(--card-surface\)/s
	);
	expect(css).toMatch(
		/\.faction-tone\.is-current\s*>\s*\.faction-card:not\(\.card--muted\)\s*>\s*\.card-header\s*\{[^}]*color:\s*var\(--faction-active-text\)/s
	);
	expect(css).not.toMatch(
		/\.faction-tone\.is-current\s*>\s*\.faction-card:not\(\.card--muted\)\s*>\s*\.card-header\s*\{[^}]*background:/s
	);
});

it('uses neutral theme colors when a faction is absent', () => {
	const children = createRawSnippet(() => ({ render: () => '<div class="faction-card"></div>' }));
	const { container } = render(FactionTone, { children, isCurrent: true });
	const tone = container.querySelector<HTMLElement>('.faction-tone');
	expect(tone?.style.getPropertyValue('--faction-active')).toBe('var(--color-surface-inset)');
	expect(tone?.style.getPropertyValue('--faction-dimmed')).toBe('var(--color-surface-subtle)');
	expect(tone?.style.getPropertyValue('--faction-active-text')).toBe('var(--color-foreground)');
});

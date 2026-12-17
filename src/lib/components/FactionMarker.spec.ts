import { cleanup, render } from '@testing-library/svelte';
import { afterEach, expect, it } from 'vitest';
import { FACTION_COLORS } from '#lib/challenge';
import FactionMarker from './FactionMarker.svelte';

afterEach(cleanup);

it('renders each fixed marker as a distinct decorative silhouette', () => {
	const paths = new Set<string>();
	for (const { marker } of FACTION_COLORS) {
		const { container, unmount } = render(FactionMarker, { marker });
		const icon = container.querySelector('svg');
		expect(icon?.getAttribute('data-faction-marker')).toBe(marker);
		expect(icon?.getAttribute('aria-hidden')).toBe('true');
		const path = icon?.querySelector('path')?.getAttribute('d');
		expect(path).toBeTruthy();
		if (path) paths.add(path);
		unmount();
	}
	expect(paths.size).toBe(FACTION_COLORS.length);
});

it('distinguishes the simple flower blossom with a hollow center', () => {
	const { container, unmount } = render(FactionMarker, { marker: 'flower' });
	expect(container.querySelectorAll('svg path')).toHaveLength(1);
	expect(container.querySelector('svg path')?.getAttribute('fill-rule')).toBe('evenodd');
	unmount();

	const sun = render(FactionMarker, { marker: 'sun' });
	expect(sun.container.querySelectorAll('svg path')).toHaveLength(1);
	expect(sun.container.querySelector('svg path')?.hasAttribute('fill-rule')).toBe(false);
});

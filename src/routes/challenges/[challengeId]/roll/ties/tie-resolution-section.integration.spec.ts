import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { StableId } from '#lib/data';
import type { TurnDisplay } from '#lib/challenge';
import TieResolutionSection from './TieResolutionSection.svelte';

afterEach(() => {
	cleanup();
	sessionStorage.clear();
});

const first = '00000000-0000-4000-8000-000000000001' as StableId;
const second = '00000000-0000-4000-8000-000000000002' as StableId;
const third = '00000000-0000-4000-8000-000000000003' as StableId;
const fourth = '00000000-0000-4000-8000-000000000004' as StableId;
const turnDisplayLookup = new Map([
	[first, { label: 'Aria', faction: { color: 'amber' } }],
	[second, { label: 'Rook', faction: { color: 'amber' } }],
	[third, { label: 'Mara', faction: { color: 'amber' } }],
	[fourth, { label: 'Kestrel', faction: { color: 'amber' } }]
]) as unknown as ReadonlyMap<StableId, TurnDisplay>;

describe('TieResolutionSection', () => {
	it('renders nothing without ties', () => {
		render(TieResolutionSection, {
			groups: [],
			decisions: [],
			turnDisplayLookup,
			onDecide: () => {}
		});

		expect(screen.queryByRole('region', { name: 'Initiative ties' })).toBeNull();
	});

	it('renders one tie card per group inside a single named section', () => {
		render(TieResolutionSection, {
			groups: [
				[first, second],
				[third, fourth]
			],
			decisions: [],
			turnDisplayLookup,
			onDecide: () => {}
		});

		expect(screen.getAllByRole('region', { name: 'Initiative ties' })).toHaveLength(1);
		expect(screen.getByRole('region', { name: 'Tie 1 resolution' })).toBeTruthy();
		expect(screen.getByRole('region', { name: 'Tie 2 resolution' })).toBeTruthy();
	});

	it('collapses the section and stores its state under the existing key', async () => {
		render(TieResolutionSection, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup,
			onDecide: () => {}
		});

		const section = screen.getByRole('region', { name: 'Initiative ties' });
		const group = screen.getByRole('group', { name: 'Tie 1' });
		const toggle = screen.getByRole('button', { name: 'Collapse Initiative ties' });
		await fireEvent.click(toggle);

		expect(screen.queryByRole('group', { name: 'Tie 1' })).toBeNull();
		expect(group.isConnected).toBe(true);
		expect(sessionStorage.getItem('soulstone-collapsed-cards')).toContain('roll-ties');
		await fireEvent.click(toggle);
		expect(screen.getByRole('group', { name: 'Tie 1' })).toBe(group);
		expect(section.classList).toContain('section');
	});

	it('restores the section from its existing storage key', () => {
		sessionStorage.setItem('soulstone-collapsed-cards', JSON.stringify(['roll-ties']));
		render(TieResolutionSection, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup,
			onDecide: () => {}
		});

		expect(screen.getByRole('button', { name: 'Expand Initiative ties' })).toBeTruthy();
		expect(screen.queryByRole('group', { name: 'Tie 1' })).toBeNull();
	});
});

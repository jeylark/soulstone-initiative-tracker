import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TieResolution from './TieResolution.svelte';
import type { StableId, TurnDisplay } from '#lib/challenge';

afterEach(() => {
	cleanup();
	sessionStorage.clear();
});

const first = '00000000-0000-4000-8000-000000000001' as StableId;
const second = '00000000-0000-4000-8000-000000000002' as StableId;
const lookup = new Map([
	[first, { label: 'Aria' }],
	[second, { label: 'Rook' }]
]) as unknown as ReadonlyMap<StableId, TurnDisplay>;

describe('TieResolution', () => {
	it('renders nothing without ties', () => {
		render(TieResolution, {
			groups: [],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: vi.fn()
		});

		expect(screen.queryByRole('region', { name: 'Initiative ties' })).toBeNull();
	});

	it('collapses to its title and stores the state under a fixed key', async () => {
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: vi.fn()
		});

		const section = screen.getByRole('region', { name: 'Initiative ties' });
		expect(section.classList).toContain('section');
		const group = screen.getByRole('group', { name: 'Tie 1' });
		const toggle = screen.getByRole('button', { name: 'Collapse Initiative ties' });
		await fireEvent.click(toggle);

		expect(screen.queryByRole('group', { name: 'Tie 1' })).toBeNull();
		expect(group.isConnected).toBe(true);
		expect(sessionStorage.getItem('soulstone-collapsed-cards')).toContain('roll-ties');
		await fireEvent.click(toggle);
		expect(screen.getByRole('group', { name: 'Tie 1' })).toBe(group);
	});

	it('restores the ties section from its existing storage key', () => {
		sessionStorage.setItem('soulstone-collapsed-cards', JSON.stringify(['roll-ties']));
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: vi.fn()
		});

		expect(screen.getByRole('button', { name: 'Expand Initiative ties' })).toBeTruthy();
		expect(screen.queryByRole('group', { name: 'Tie 1' })).toBeNull();
	});

	it('exposes the ties as a single named region', () => {
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: vi.fn()
		});

		expect(screen.getAllByRole('region', { name: 'Initiative ties' })).toHaveLength(1);
	});

	it('shows an unresolved group and confirms its current order', async () => {
		const onDecide = vi.fn();
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide
		});

		expect(screen.getByText('Needs ordering')).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'Confirm default order for tie 1' }));

		expect(onDecide).toHaveBeenCalledWith([first, second]);
	});

	it('reorders a turn and shows saved decisions as ordered', async () => {
		const onDecide = vi.fn();
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [[first, second]],
			turnDisplayLookup: lookup,
			onDecide
		});

		expect(screen.getByText('Ordered')).toBeTruthy();
		const group = screen
			.getByRole('button', { name: 'Move Rook earlier' })
			.closest('.button-group');
		expect(group).not.toBeNull();
		expect(screen.getByRole('button', { name: 'Move Rook later' }).closest('.button-group')).toBe(
			group
		);
		expect(
			(screen.getByRole('button', { name: /Confirm default order/ }) as HTMLButtonElement).disabled
		).toBe(true);
		await fireEvent.click(screen.getByRole('button', { name: 'Move Rook earlier' }));

		expect(onDecide).toHaveBeenCalledWith([second, first]);
		expect(
			(screen.getByRole('button', { name: 'Move Aria earlier' }) as HTMLButtonElement).disabled
		).toBe(true);
	});

	it('keeps keyboard focus on the moved turn after a reorder', async () => {
		const { rerender } = render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: (order: readonly StableId[]) => void rerender({ decisions: [order] })
		});
		const moveAriaLater = screen.getByRole('button', { name: 'Move Aria later' });
		moveAriaLater.focus();

		await fireEvent.click(moveAriaLater);

		// Aria is now last, so "later" is disabled and focus moves to the other control of the same turn.
		await waitFor(() =>
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Aria earlier' }))
		);
	});

	it('keeps focus in the tie group after confirming the default order disables the button', async () => {
		const { rerender } = render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: (order: readonly StableId[]) => void rerender({ decisions: [order] })
		});
		const confirm = screen.getByRole('button', { name: 'Confirm default order for tie 1' });
		confirm.focus();

		await fireEvent.click(confirm);

		await waitFor(() =>
			expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Tie 1' }))
		);
	});
});

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TieResolution from './TieResolution.svelte';
import type { StableId, TurnDisplay } from '#lib/challenge';

afterEach(() => {
	cleanup();
	sessionStorage.clear();
	vi.restoreAllMocks();
});

const first = '00000000-0000-4000-8000-000000000001' as StableId;
const second = '00000000-0000-4000-8000-000000000002' as StableId;
const lookup = new Map([
	[first, { label: 'Aria', faction: { color: 'amber' } }],
	[second, { label: 'Rook', faction: { color: 'amber' } }]
]) as unknown as ReadonlyMap<StableId, TurnDisplay>;

function mockTieGroupWidth(clientWidth: number): void {
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
		this: HTMLElement
	) {
		return this.classList.contains('tie-group') ? clientWidth : 0;
	});
	vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
		this: HTMLElement
	) {
		if (!this.classList.contains('tie-group')) return 0;
		if (this.hasAttribute('data-confirm-icon-only')) return 90;
		if (this.hasAttribute('data-confirm-short')) return 130;
		if (this.hasAttribute('data-move-labels-hidden')) return 160;
		return 200;
	});
}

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

	it('uses default button styling with decorative icons for tie actions', () => {
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: vi.fn()
		});

		for (const name of [
			'Move Aria earlier',
			'Move Aria later',
			'Confirm default order for tie 1'
		]) {
			const button = screen.getByRole('button', { name });
			expect(button.classList).toContain('ui-button--primary');
			expect(button.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
		}
		expect(screen.getByRole('button', { name: 'Move Aria earlier' }).classList).toContain(
			'ui-button--small'
		);
		expect(screen.getByRole('button', { name: 'Move Aria later' }).classList).toContain(
			'ui-button--small'
		);
		expect(
			screen.getByRole('button', { name: 'Confirm default order for tie 1' }).classList
		).not.toContain('ui-button--small');
	});

	it.each([
		{ width: 180, attributes: ['data-move-labels-hidden'] },
		{ width: 150, attributes: ['data-move-labels-hidden', 'data-confirm-short'] },
		{
			width: 100,
			attributes: ['data-move-labels-hidden', 'data-confirm-short', 'data-confirm-icon-only']
		}
	])(
		'shrinks all controls together when the tie card overflows at $width px',
		({ width, attributes }) => {
			mockTieGroupWidth(width);
			render(TieResolution, {
				groups: [[first, second]],
				decisions: [],
				turnDisplayLookup: lookup,
				onDecide: vi.fn()
			});

			const group = screen.getByRole('group', { name: 'Tie 1' });
			for (const attribute of [
				'data-move-labels-hidden',
				'data-confirm-short',
				'data-confirm-icon-only'
			]) {
				expect(group.hasAttribute(attribute)).toBe(attributes.includes(attribute));
			}
			expect(screen.getByRole('button', { name: 'Move Aria earlier' })).toBeTruthy();
			expect(screen.getByRole('button', { name: 'Confirm default order for tie 1' })).toBeTruthy();
		}
	);

	it('wraps each tie in an untitled collapsible card accented for its faction', async () => {
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide: vi.fn()
		});

		const toggle = screen.getByRole('button', { name: 'Collapse' });
		const card = toggle.closest('.faction-card');
		expect(card).not.toBeNull();
		expect(card?.classList).toContain('card--accented');
		expect(card?.querySelector('.card-header')).toBeNull();
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe(
			'light-dark(#c7810e, #e3a16a)'
		);
		expect(card?.parentElement?.style.getPropertyValue('--faction-dimmed')).toBe(
			'light-dark(#f6ebd8, #4b3f41)'
		);

		await fireEvent.click(toggle);

		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		expect(screen.queryByRole('group', { name: 'Tie 1' })).toBeNull();
	});

	it('shows an unresolved group and confirms its current order', async () => {
		const onDecide = vi.fn();
		render(TieResolution, {
			groups: [[first, second]],
			decisions: [],
			turnDisplayLookup: lookup,
			onDecide
		});

		expect(screen.queryByText('Needs ordering')).toBeNull();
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

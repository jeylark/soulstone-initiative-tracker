import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StableId } from '#lib/data';
import type { TurnDisplay } from '#lib/challenge';
import TieResolutionCard from './TieResolutionCard.svelte';

afterEach(() => {
	cleanup();
	sessionStorage.clear();
	vi.restoreAllMocks();
});

const first = '00000000-0000-4000-8000-000000000001' as StableId;
const second = '00000000-0000-4000-8000-000000000002' as StableId;
const turnDisplayLookup = new Map([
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

describe('TieResolutionCard', () => {
	it('keeps the tie order list close to the accented card edge', () => {
		render(TieResolutionCard, {
			group: [first, second],
			groupNumber: 1,
			turnDisplayLookup,
			onDecide: vi.fn()
		});

		const list = screen.getByRole('list', { name: 'Tie 1 order' });
		expect(list.closest('.tie-group')).not.toBeNull();
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/ties/tie-resolution-card/TieResolutionCard.svelte',
			'utf8'
		);
		expect(source).toMatch(/\.tie-group ol\s*\{[^}]*padding-inline-start:\s*8px;/s);
		expect(source).toMatch(/\.tie-group\s*\{[^}]*--action-control-group-gap:\s*4px;/s);
	});

	it('renders an untitled, faction-accented collapsible card for the tie', async () => {
		render(TieResolutionCard, {
			group: [first, second],
			groupNumber: 1,
			turnDisplayLookup,
			onDecide: vi.fn()
		});

		const toggle = screen.getByRole('button', { name: 'Collapse' });
		const card = toggle.closest<HTMLElement>('.faction-card');
		expect(card).not.toBeNull();
		expect(card?.classList).toContain('card--accented');
		expect(card?.querySelector('.card-header')).toBeNull();
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe(
			'light-dark(#c7810e, #e3a16a)'
		);
		expect(card?.parentElement?.style.getPropertyValue('--faction-dimmed')).toBe(
			'light-dark(#f6ebd8, #4b3f41)'
		);
		const body = screen.getByRole('region', { name: 'Tie 1 resolution' });
		expect(toggle.getAttribute('aria-controls')).toBe(body.id);

		await fireEvent.click(toggle);

		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		expect(screen.queryByRole('group', { name: 'Tie 1' })).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: 'Expand' }));
		expect(screen.getByRole('group', { name: 'Tie 1' })).toBeTruthy();
	});

	it('uses default button styling with decorative icons for tie actions', () => {
		render(TieResolutionCard, {
			group: [first, second],
			groupNumber: 1,
			turnDisplayLookup,
			onDecide: vi.fn()
		});

		for (const name of [
			'Move Aria earlier',
			'Move Aria later',
			'Confirm default order for tie 1'
		]) {
			const button = screen.getByRole('button', { name });
			expect(button.classList).toContain('action-control--primary');
			expect(button.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
		}
		expect(screen.getByRole('button', { name: 'Move Aria earlier' }).classList).toContain(
			'action-control--small'
		);
		expect(screen.getByRole('button', { name: 'Move Aria later' }).classList).toContain(
			'action-control--small'
		);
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
			render(TieResolutionCard, {
				group: [first, second],
				groupNumber: 1,
				turnDisplayLookup,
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

	it('shows saved order and emits the changed order when a turn moves', async () => {
		const onDecide = vi.fn();
		render(TieResolutionCard, {
			group: [first, second],
			groupNumber: 1,
			decision: [first, second],
			turnDisplayLookup,
			onDecide
		});

		expect(screen.getByText('Ordered')).toBeTruthy();
		expect(
			(screen.getByRole('button', { name: 'Confirm default order for tie 1' }) as HTMLButtonElement)
				.disabled
		).toBe(true);
		await fireEvent.click(screen.getByRole('button', { name: 'Move Rook earlier' }));

		expect(onDecide).toHaveBeenCalledWith([second, first]);
	});

	it('keeps focus on the moved turn after reordering', async () => {
		const { rerender } = render(TieResolutionCard, {
			group: [first, second],
			groupNumber: 1,
			turnDisplayLookup,
			onDecide: (order: readonly StableId[]) =>
				void rerender({
					group: [first, second],
					groupNumber: 1,
					decision: order,
					turnDisplayLookup,
					onDecide: () => {}
				})
		});
		const moveAriaLater = screen.getByRole('button', { name: 'Move Aria later' });
		moveAriaLater.focus();

		await fireEvent.click(moveAriaLater);

		await waitFor(() =>
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Aria earlier' }))
		);
	});

	it('returns focus to the tie group after confirming the order', async () => {
		const { rerender } = render(TieResolutionCard, {
			group: [first, second],
			groupNumber: 1,
			turnDisplayLookup,
			onDecide: (order: readonly StableId[]) =>
				void rerender({
					group: [first, second],
					groupNumber: 1,
					decision: order,
					turnDisplayLookup,
					onDecide: () => {}
				})
		});
		const confirm = screen.getByRole('button', { name: 'Confirm default order for tie 1' });
		confirm.focus();

		await fireEvent.click(confirm);

		await waitFor(() =>
			expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Tie 1' }))
		);
	});
});

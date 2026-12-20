import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { createUuid } from '#lib/common';
import { type TurnOrderDisplayItem } from '#lib/challenge';
import TurnOrderList from './TurnOrderList.svelte';

afterEach(cleanup);

function createTurnItem(label: string): TurnOrderDisplayItem {
	const turnId = createUuid();
	const creatureId = createUuid();
	return {
		kind: 'turn',
		turnId,
		position: 1,
		display: {
			creature: {
				id: creatureId,
				kind: 'character',
				name: label,
				factionId: createUuid(),
				isHidden: false,
				turns: [{ id: turnId, initiative: { kind: 'roll', mode: 'app' } }]
			},
			faction: undefined,
			creatureName: label,
			label,
			initiative: { kind: 'roll', mode: 'app' },
			isHidden: false
		},
		initiative: 6
	};
}

describe('TurnOrderList', () => {
	it('renders items in order and marks only the first item as current', () => {
		render(TurnOrderList, {
			props: {
				items: [createTurnItem('Aria'), { kind: 'spawn', position: 2 }, createTurnItem('Rook')]
			}
		});

		const list = screen.getByRole('list', { name: 'Generated turn order' });
		const items = within(list).getAllByRole('listitem');
		expect(items).toHaveLength(3);
		expect(items.map((item) => item.querySelector('h2')?.textContent)).toEqual([
			'Unknown faction',
			undefined,
			'Unknown faction'
		]);
		expect(items[0]?.getAttribute('aria-current')).toBe('step');
		expect(items[0]?.getAttribute('aria-label')).toBe('Current turn: Aria');
		expect(items[1]?.hasAttribute('aria-current')).toBe(false);
		expect(items[2]?.hasAttribute('aria-current')).toBe(false);
		expect(within(items[0]).getByText('Now')).toBeTruthy();
		expect(within(items[0]).getByText(/current turn/i)).toBeTruthy();
		expect(within(items[1]).queryByText('Now')).toBeNull();
		expect(within(items[2]).queryByText('Now')).toBeNull();
	});

	it('updates the current indication when the order rotates to Spawn', async () => {
		const turn = createTurnItem('Aria');
		const spawn = { kind: 'spawn', position: 2 } as const;
		const { rerender } = render(TurnOrderList, { props: { items: [turn, spawn] } });

		await rerender({ items: [spawn, turn] });

		const items = within(screen.getByRole('list', { name: 'Generated turn order' })).getAllByRole(
			'listitem'
		);
		expect(items[0].getAttribute('aria-current')).toBe('step');
		expect(items[0].getAttribute('aria-label')).toBe('Current turn: Spawn');
		expect(within(items[0]).getByText('Now')).toBeTruthy();
		expect(within(items[1]).queryByText('Now')).toBeNull();
	});

	it('keeps every keyed entry exactly once when the order rotates', async () => {
		const aria = createTurnItem('Aria');
		const rook = createTurnItem('Rook');
		const spawn = { kind: 'spawn', position: 3 } as const;
		const { rerender } = render(TurnOrderList, {
			props: { items: [aria, rook, spawn] }
		});

		await rerender({ items: [rook, spawn, aria] });

		const list = screen.getByRole('list', { name: 'Generated turn order' });
		const items = within(list).getAllByRole('listitem');
		expect(items).toHaveLength(3);
		expect(items.map((item) => item.querySelector('h2')?.textContent)).toEqual([
			'Unknown faction',
			undefined,
			'Unknown faction'
		]);
		expect(items.filter((item) => item.getAttribute('aria-current') === 'step')).toHaveLength(1);
		expect(items[0]?.getAttribute('aria-current')).toBe('step');
		expect(items[0]?.getAttribute('aria-label')).toBe('Current turn: Rook');
		expect(items[2]?.getAttribute('aria-label')).toBeNull();
	});

	it('animates keyed list items with a 250 ms reduced-motion-aware flip', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderList.svelte', 'utf8');

		expect(source).toMatch(/import\s+\{\s*flip\s*\}\s+from\s+'svelte\/animate'/);
		expect(source).toMatch(/animate:flip=\{getTurnMotionParameters\(\)\}/);
	});

	it('keeps entries within the list width when names are long', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderList.svelte', 'utf8');

		expect(source).toMatch(
			/\.turn-order-list\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/s
		);
	});

	it('uses a tighter gap and top margin', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderList.svelte', 'utf8');

		expect(source).toMatch(/\.turn-order-list\s*\{[^}]*gap:\s*8px\s*;/s);
		expect(source).toMatch(/\.turn-order-list\s*\{[^}]*margin-block:\s*16px\s+24px\s*;/s);
	});

	it('uses the full list width for later entries on mobile and 75% on desktop', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderList.svelte', 'utf8');

		expect(source).toMatch(
			/\.turn-order-list\s*>\s*:not\(:first-child\)\s*\{[^}]*justify-self:\s*center\s*;[^}]*\}/s
		);
		const baseRule = source.match(/\.turn-order-list\s*>\s*:not\(:first-child\)\s*\{[^}]*\}/s);
		expect(baseRule?.[0]).not.toContain('75%');
		expect(source).toMatch(
			/@media\s*\(min-width:\s*760px\)\s*\{\s*\.turn-order-list\s*>\s*:not\(:first-child\)\s*\{[^}]*width:\s*75%\s*;/s
		);
	});
});

import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import { type ChallengeCreature } from '#lib/data';
import { type TurnOrderTurnDisplayItem, type ViewerTurnOrderDisplayItem } from '#lib/challenge';
import TurnOrderItem from './TurnOrderItem.svelte';

afterEach(cleanup);

function createTurnItem(
	initiative: number | undefined,
	isHidden = false,
	hasFaction = false
): TurnOrderTurnDisplayItem {
	const turnId = createUuid();
	const faction = hasFaction
		? { id: createUuid(), name: 'Players', color: 'sapphire' as const }
		: undefined;
	const creature: ChallengeCreature = {
		id: createUuid(),
		kind: 'character',
		name: 'Aria',
		factionId: faction?.id ?? createUuid(),
		isHidden,
		turns: [{ id: turnId, initiative: { kind: 'roll', mode: 'app' } }]
	};

	return {
		kind: 'turn',
		turnId,
		position: 1,
		display: {
			creature,
			faction,
			creatureName: 'Aria',
			label: 'Aria',
			initiative: { kind: 'roll', mode: 'app' },
			isHidden
		},
		initiative
	};
}

/** Matches the initiative element, whose label and value are separate child elements. */
function matchesInitiativeText(value: number) {
	return (content: string, element: Element | null) =>
		element?.classList.contains('turn-order-initiative') === true &&
		element.textContent === `Initiative: ${value}`;
}

describe('TurnOrderItem', () => {
	it('supports a larger readable turn scale without changing the default', () => {
		const { container, rerender } = render(TurnOrderItem, {
			props: { item: createTurnItem(12, false, true), isCurrent: true }
		});
		expect(container.querySelector('.card--header-medium')).toBeTruthy();
		expect(container.querySelector('.turn-order-card-content--large')).toBeNull();

		return rerender({
			item: createTurnItem(12, false, true),
			isCurrent: true,
			isLargeText: true
		}).then(() => {
			expect(container.querySelector('.card--header-large')).toBeTruthy();
			expect(container.querySelector('.turn-order-card-content--large')).toBeTruthy();
			expect(container.querySelector('.turn-order-creature-name--large')).toBeTruthy();
			expect(container.querySelector('.turn-order-initiative--large')).toBeTruthy();
		});
	});

	it('gives the larger scale room to wrap and enlarges initiative values', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderItem.svelte', 'utf8');
		expect(source).toMatch(
			/\.turn-order-creature-name--large\s*\{[^}]*overflow-wrap:\s*anywhere\s*;[^}]*overflow:\s*visible\s*;/s
		);
		expect(source).toMatch(/createFontSizeFitter\('1\.5rem',\s*'6vw',\s*'2\.5rem'\)/);
		expect(source).toMatch(
			/\.turn-order-initiative--large \.turn-order-initiative-value\s*\{[^}]*font-size:\s*1\.25rem\s*;/s
		);
		expect(source).toMatch(
			/\.turn-order-initiative--large \.turn-order-initiative-value\.is-current\s*\{[^}]*font-size:\s*1\.75rem\s*;/s
		);
	});

	it('renders a current faction with its marker and the Now signal', () => {
		const { container } = render(TurnOrderItem, {
			props: { item: createTurnItem(6, false, true), isCurrent: true }
		});

		expect(screen.getByText('Now')).toBeTruthy();
		expect(screen.getByText(/current turn/i)).toBeTruthy();
		expect(container.querySelector('[data-faction-marker="gemstone"]')).toBeTruthy();
		expect(container.querySelector('.turn-order-card-tone')?.classList.contains('is-current')).toBe(
			true
		);
	});

	it('keeps hidden current turns muted and non-current turns dimmed', () => {
		const { container, rerender } = render(TurnOrderItem, {
			props: { item: createTurnItem(6, true, true), isCurrent: true }
		});
		expect(container.querySelector('.card--muted')).toBeTruthy();

		return rerender({ item: createTurnItem(6, false, true), isCurrent: false }).then(() => {
			expect(screen.queryByText('Now')).toBeNull();
			expect(
				container.querySelector('.turn-order-card-tone')?.classList.contains('is-current')
			).toBe(false);
			expect(container.querySelector('[data-faction-marker="gemstone"]')).toBeTruthy();
		});
	});

	it('shows a saved initiative value of zero and omits a missing value', () => {
		const { unmount } = render(TurnOrderItem, {
			props: { item: createTurnItem(0) }
		});

		expect(screen.getByText(matchesInitiativeText(0))).toBeTruthy();
		unmount();

		render(TurnOrderItem, { props: { item: createTurnItem(undefined) } });
		expect(screen.queryByText(/^Initiative:/)).toBeNull();
	});

	it('renders the faction, creature label, and faction color', () => {
		const { container } = render(TurnOrderItem, {
			props: { item: createTurnItem(6, false, true) }
		});
		const card = container.querySelector<HTMLElement>('.card');

		expect(screen.getByRole('heading', { name: 'Players' })).toBeTruthy();
		expect(screen.getByText('Aria', { selector: '.turn-order-creature-name' })).toBeTruthy();
		expect(card?.classList.contains('card--accented')).toBe(true);
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe(
			'light-dark(#1d34f2, #cee6ff)'
		);
		expect(card?.classList.contains('card--muted')).toBe(false);
	});

	it('has no collapse toggle on a turn card and keeps its body visible', () => {
		render(TurnOrderItem, {
			props: { item: createTurnItem(6, false, true), onVisibilityChange: vi.fn() }
		});

		expect(screen.queryByRole('button', { name: /^(Collapse|Expand)\b/ })).toBeNull();
		expect(screen.getByRole('region', { name: 'Players' })).toBeTruthy();
		expect(screen.getByText('Aria', { selector: '.turn-order-creature-name' })).toBeTruthy();
		expect(screen.getByText(matchesInitiativeText(6))).toBeTruthy();
		expect(screen.getByRole('checkbox', { name: 'Hidden from viewers: Aria' })).toBeTruthy();
	});

	it('has no collapse toggle on the spawn card', () => {
		const { container } = render(TurnOrderItem, {
			props: { item: { kind: 'spawn', position: 2 } }
		});

		expect(screen.queryByRole('button', { name: /^(Collapse|Expand)\b/ })).toBeNull();
		expect(container.querySelector('.card')?.classList.contains('card--collapsed')).toBe(false);
		expect(screen.getByText('Spawn', { selector: '.turn-order-creature-name' })).toBeTruthy();
	});

	it('uses a fallback title when the faction is missing', () => {
		render(TurnOrderItem, { props: { item: createTurnItem(6) } });

		expect(screen.getByRole('heading', { name: 'Unknown faction' })).toBeTruthy();
	});

	it('shows the provided turn label without exposing its order position', () => {
		const item = createTurnItem(6);
		const itemWithTurnLabel = {
			...item,
			display: { ...item.display, label: 'Aria - Turn 2' }
		};
		const { container } = render(TurnOrderItem, { props: { item: itemWithTurnLabel } });

		expect(
			screen.getByText('Aria - Turn 2', { selector: '.turn-order-creature-name' })
		).toBeTruthy();
		expect(container.querySelector('.card')?.classList.contains('card--muted')).toBe(false);
		expect(container.querySelector('.turn-order-position')).toBeNull();
	});

	it('shows the visibility control only when a callback is provided', async () => {
		const item = createTurnItem(undefined, true);
		const onVisibilityChange = vi.fn();
		const { unmount } = render(TurnOrderItem, {
			props: { item, onVisibilityChange }
		});
		expect(document.querySelector('.card')?.classList.contains('card--muted')).toBe(true);

		const checkbox = screen.getByRole('checkbox', {
			name: 'Hidden from viewers: Aria'
		}) as HTMLInputElement;
		expect(checkbox.checked).toBe(true);
		expect(checkbox.closest('label')?.textContent?.trim()).toBe('Hidden');
		expect(screen.queryByText('Hidden', { selector: 'p' })).toBeNull();
		await fireEvent.click(checkbox);
		expect(onVisibilityChange).toHaveBeenCalledWith(item.display.creature.id, false);

		unmount();
		render(TurnOrderItem, { props: { item } });
		expect(screen.queryByRole('checkbox')).toBeNull();
	});

	it('renders Spawn without turn-only content', () => {
		render(TurnOrderItem, { props: { item: { kind: 'spawn', position: 1 } } });

		expect(screen.getByText('Spawn', { selector: '.turn-order-creature-name' })).toBeTruthy();
		expect(screen.queryByText(/^Initiative:/)).toBeNull();
		expect(screen.queryByRole('checkbox')).toBeNull();
		expect(screen.queryByText('1')).toBeNull();
	});

	it('renders minimal viewer data without exposing a visibility control', () => {
		const item: ViewerTurnOrderDisplayItem = {
			kind: 'turn',
			turnId: createUuid(),
			display: {
				faction: { name: 'Players', color: 'sapphire' },
				label: 'Aria',
				isHidden: false
			},
			initiative: 6
		};
		render(TurnOrderItem, { props: { item, onVisibilityChange: vi.fn() } });

		expect(screen.getByRole('heading', { name: 'Players' })).toBeTruthy();
		expect(screen.getByText('Aria', { selector: '.turn-order-creature-name' })).toBeTruthy();
		expect(screen.getByText(matchesInitiativeText(6))).toBeTruthy();
		expect(screen.queryByRole('checkbox')).toBeNull();
	});

	it('gives the spawn card the same top-margin treatment as titled turn cards', () => {
		const { container: turnContainer, unmount } = render(TurnOrderItem, {
			props: { item: createTurnItem(6, false, true) }
		});
		const turnClasses = [...(turnContainer.querySelector('.card')?.classList ?? [])];
		unmount();

		const { container: spawnContainer } = render(TurnOrderItem, {
			props: { item: { kind: 'spawn', position: 2 } }
		});
		const spawnClasses = [...(spawnContainer.querySelector('.card')?.classList ?? [])];

		expect(turnClasses).toContain('card--titled');
		expect(turnClasses).toContain('card--header-medium');
		expect(spawnClasses).toContain('card--titled');
		expect(spawnClasses).toContain('card--header-medium');
		expect(screen.queryByRole('heading')).toBeNull();
	});

	it('styles only the current initiative value larger and heavier than body text', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderItem.svelte', 'utf8');
		const ruleOf = (selector: string) =>
			new RegExp(`${selector.replaceAll('.', '\\.')}\\s*\\{([^}]*)\\}`, 's').exec(source)?.[1] ??
			'';
		const remOf = (rule: string) => Number(/font-size:\s*([\d.]+)rem\s*;/.exec(rule)?.[1]);
		const valueRule = ruleOf('.turn-order-initiative-value.is-current');
		const dimmedRule = ruleOf('.turn-order-initiative-value');

		expect(remOf(valueRule)).toBeGreaterThan(1);
		expect(Number(/font-weight:\s*(\d+)\s*;/.exec(valueRule)?.[1])).toBeGreaterThanOrEqual(700);
		expect(remOf(dimmedRule)).toBe(1);
		expect(remOf(ruleOf('.turn-order-initiative-label'))).toBeLessThan(1);

		render(TurnOrderItem, { props: { item: createTurnItem(12), isCurrent: true } });
		const initiative = screen.getByText(matchesInitiativeText(12));
		expect(initiative.querySelector('.turn-order-initiative-label')?.textContent).toBe(
			'Initiative:'
		);
		expect(initiative.querySelector('.turn-order-initiative-value')?.textContent).toBe('12');
		expect(initiative.querySelector('.turn-order-initiative-value.is-current')).toBeTruthy();
	});

	it('reserves the width of the body-text initiative so the name keeps its space', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderItem.svelte', 'utf8');
		const reserveRule = /\.turn-order-initiative::before\s*\{([^}]*)\}/s.exec(source)?.[1] ?? '';

		expect(reserveRule).toMatch(/content:\s*attr\(data-reserved-text\)/);
		expect(reserveRule).toMatch(/visibility:\s*hidden\s*;/);
		expect(reserveRule).toMatch(/font-size:\s*1rem\s*;/);
		expect(reserveRule).toMatch(/font-weight:\s*400\s*;/);
		expect(reserveRule).toMatch(/line-height:\s*1\.375rem\s*;/);

		render(TurnOrderItem, { props: { item: createTurnItem(12) } });
		expect(screen.getByText(matchesInitiativeText(12)).dataset.reservedText).toBe('Initiative: 12');
	});

	it('sizes the creature name with a clamp and matching fitter bounds', () => {
		const source = readFileSync('src/lib/components/turn-order/TurnOrderItem.svelte', 'utf8');

		expect(source).toMatch(
			/\.turn-order-creature-name\s*\{[^}]*font-size:\s*clamp\(1\.25rem,\s*5vw,\s*2rem\)\s*;/s
		);
		expect(source).toContain("createFontSizeFitter('1.25rem', '5vw', '2rem')");
		expect(source).not.toContain('8vw');
	});
});

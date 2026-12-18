import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import InitiativeTurnCard from './InitiativeTurnCard.svelte';

afterEach(cleanup);

function cardProps() {
	return {
		title: 'Sentinel B - Turn 1',
		mode: 'app' as const,
		factionColor: undefined,
		result: undefined,
		inputValue: '',
		isInvalid: false,
		isResultRequired: false,
		canRoll: true,
		isInputLocked: false,
		isRollLocked: false,
		onInput: vi.fn(),
		onRoll: vi.fn()
	};
}

describe('InitiativeTurnCard', () => {
	it('shows the faction marker on a dimmed roll card', () => {
		const { container } = render(InitiativeTurnCard, {
			...cardProps(),
			factionColor: 'light-dark(#1d34f2, #cee6ff)',
			factionDimmedColor: 'light-dark(#dbdffd, #455168)',
			factionMarker: 'gemstone'
		});

		expect(container.querySelector('[data-faction-marker="gemstone"]')).toBeTruthy();
		expect(container.querySelector('.faction-tone')?.getAttribute('style')).toContain(
			'--faction-dimmed'
		);
	});

	it('counts overlapping invalid and missing results only once when collapsed', async () => {
		const props = {
			...cardProps(),
			mode: 'manual' as const,
			isInvalid: true,
			isResultRequired: true
		};
		const { rerender } = render(InitiativeTurnCard, props);
		const toggle = screen.getByRole('button', { name: `Collapse ${props.title}` });
		await fireEvent.click(toggle);
		expect(
			document.getElementById(toggle.getAttribute('aria-describedby')!)?.textContent?.trim()
		).toBe('1 validation error');
		await rerender({ isInvalid: false, isResultRequired: false });
		expect(toggle.hasAttribute('aria-describedby')).toBe(false);
	});

	it('keeps keyboard focus on the same button when a roll produces a result', async () => {
		const props = cardProps();
		const { rerender } = render(InitiativeTurnCard, props);
		const rollButton = screen.getByRole('button', { name: `Roll initiative for ${props.title}` });
		rollButton.focus();

		await rerender({ result: 7 });

		const rerollButton = screen.getByRole('button', {
			name: `Reroll initiative for ${props.title}`
		});
		expect(rerollButton).toBe(rollButton);
		expect(document.activeElement).toBe(rerollButton);
		expect(screen.getByText('Initiative result: 7')).toBeTruthy();
	});

	it('uses a shared compact basis so sibling cards can fit in one row', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/InitiativeTurnCard.svelte',
			'utf8'
		);
		expect(source).not.toMatch(/@media[^{]*759px/);
		expect(source).toMatch(/\.initiative-card-tone\s*\{[^}]*flex:\s*1\s+1\s+8rem\s*;/s);
		expect(source).not.toMatch(/\.initiative-card-tone--app\s*\{[^}]*max-width:\s*28rem\s*;/s);
		expect(source).not.toMatch(/\.initiative-card-tone--app\s*\{[^}]*flex-basis:\s*auto\s*;/s);

		for (const mode of ['manual', 'app'] as const) {
			const { container, unmount } = render(InitiativeTurnCard, { ...cardProps(), mode });
			const card = container.querySelector('.initiative-card-tone');

			expect(card).toBeTruthy();
			unmount();
		}
	});

	it('gives every faction turn card a compact minimum width when space allows', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/InitiativeTurnCard.svelte',
			'utf8'
		);
		expect(source).toMatch(/\.initiative-card-tone\s*\{[^}]*min-width:\s*min\(8rem,\s*100%\)\s*;/s);

		for (const mode of ['manual', 'app'] as const) {
			const { container, unmount } = render(InitiativeTurnCard, {
				...cardProps(),
				title: 'Player 1',
				mode
			});
			const card = container.querySelector('.initiative-card-tone');

			expect(card).toBeTruthy();
			expect(screen.getByRole('heading', { name: 'Player 1' })).toBeTruthy();
			unmount();
		}
	});

	it('uses shared sizing and wrapping rules for both initiative modes', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/InitiativeTurnCard.svelte',
			'utf8'
		);
		expect(source).toMatch(
			/\.initiative-card-tone\s*\{[^}]*flex:\s*1\s+1\s+8rem\s*;[^}]*min-width:\s*min\(8rem,\s*100%\)\s*;[^}]*overflow-wrap:\s*anywhere\s*;/s
		);
		expect(source).not.toMatch(/\.initiative-card-tone--app/);

		for (const mode of ['manual', 'app'] as const) {
			const { container, unmount } = render(InitiativeTurnCard, { ...cardProps(), mode });

			expect(
				container
					.querySelector('.initiative-card-tone')
					?.classList.contains('initiative-card-tone--app')
			).toBe(false);
			unmount();
		}
	});

	it('stacks app controls when a faction card is compact', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/InitiativeTurnCard.svelte',
			'utf8'
		);
		expect(source).toMatch(/\.initiative-card-tone\s*\{[^}]*container-type:\s*inline-size\s*;/s);
		expect(source).toMatch(
			/@container\s*\(max-width:\s*16rem\)\s*\{[^}]*\.app-initiative-turn\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/s
		);
	});

	it('shows missing results on the corresponding manual or app control', async () => {
		const props = { ...cardProps(), mode: 'manual' as const, isResultRequired: true };
		const { rerender } = render(InitiativeTurnCard, props);
		const input = screen.getByRole('spinbutton', {
			name: `Initiative for ${props.title}`
		}) as HTMLInputElement;
		const inputError = screen.getByRole('alert');

		expect(inputError.textContent).toBe('Initiative result is required.');
		expect(input.getAttribute('aria-describedby')).toBe(inputError.id);
		expect(input.getAttribute('aria-invalid')).toBe('true');

		await rerender({ isInvalid: true, inputValue: '1.5' });
		expect(screen.getByRole('alert').textContent).toBe('Enter a non-negative whole number.');

		await rerender({ mode: 'app', isInvalid: false, inputValue: '', isResultRequired: true });
		const rollButton = screen.getByRole('button', {
			name: `Roll initiative for ${props.title}`
		});
		const appError = screen.getByRole('alert');

		expect(appError.textContent).toBe('Initiative result is required.');
		expect(rollButton.getAttribute('aria-describedby')).toBe(appError.id);
	});

	it('keeps app sizing through rolling, rerolling, and invalid-stat feedback', async () => {
		const props = cardProps();
		const { container, rerender } = render(InitiativeTurnCard, props);
		const card = container.querySelector('.initiative-card-tone');
		const cardSurface = container.querySelector('.card');

		expect(cardSurface?.classList.contains('card--accented')).toBe(true);
		expect(cardSurface?.classList.contains('card--content-sized')).toBe(true);
		expect(screen.queryByRole('status')).toBeNull();
		await fireEvent.click(
			screen.getByRole('button', { name: `Roll initiative for ${props.title}` })
		);
		expect(props.onRoll).toHaveBeenCalledOnce();

		for (const result of [0, 9, 18]) {
			await rerender({ result });
			expect(container.querySelector('.initiative-card-tone')).toBe(card);
			expect(screen.getByText(`Initiative result: ${result}`)).toBeTruthy();
			await fireEvent.click(
				screen.getByRole('button', { name: `Reroll initiative for ${props.title}` })
			);
		}
		expect(props.onRoll).toHaveBeenCalledTimes(4);

		await rerender({ canRoll: false });
		expect(
			screen
				.getByText('Cannot roll because the initiative stat is missing or invalid.')
				.getAttribute('role')
		).toBe('status');
		const reroll = screen.getByRole('button', {
			name: `Reroll initiative for ${props.title}`
		}) as HTMLButtonElement;
		expect(reroll.disabled).toBe(true);

		await rerender({ canRoll: true, result: undefined });
		expect(screen.queryByRole('status')).toBeNull();
		expect(screen.getByRole('button', { name: `Roll initiative for ${props.title}` })).toBeTruthy();
	});

	it('collapses to its title and stores the state under the key from its caller', async () => {
		sessionStorage.clear();
		render(InitiativeTurnCard, { ...cardProps(), persistenceKey: 'roll-turn-1' });

		await fireEvent.click(screen.getByRole('button', { name: 'Collapse Sentinel B - Turn 1' }));

		expect(screen.queryByRole('region', { name: 'Sentinel B - Turn 1' })).toBeNull();
		expect(sessionStorage.getItem('soulstone-collapsed-cards')).toContain('roll-turn-1');
		sessionStorage.clear();
	});

	it('uses the shared card shell for manual input', () => {
		const { container } = render(InitiativeTurnCard, { ...cardProps(), mode: 'manual' });

		expect(container.querySelector('.card')?.classList.contains('card--content-sized')).toBe(true);
		expect(
			screen.getByRole('spinbutton', { name: 'Initiative for Sentinel B - Turn 1' })
		).toBeTruthy();
	});
});

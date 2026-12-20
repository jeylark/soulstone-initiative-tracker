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

	it('counts overlapping invalid and missing results once while always expanded', async () => {
		const props = {
			...cardProps(),
			mode: 'manual' as const,
			isInvalid: true,
			isResultRequired: true
		};
		const { rerender } = render(InitiativeTurnCard, props);
		expect(screen.queryByRole('button', { name: `Collapse ${props.title}` })).toBeNull();
		expect(screen.queryByRole('button', { name: `Expand ${props.title}` })).toBeNull();
		expect(screen.getByRole('spinbutton', { name: `Initiative for ${props.title}` })).toBeTruthy();
		await rerender({ isInvalid: false, isResultRequired: false });
		expect(screen.queryByRole('alert')).toBeNull();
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
		expect(screen.getByText('Initiative: 7')).toBeTruthy();
	});

	it('keeps the roll button size and position when its label changes', async () => {
		const props = cardProps();
		const { container, rerender } = render(InitiativeTurnCard, props);
		const rollButton = screen.getByRole('button', { name: `Roll initiative for ${props.title}` });
		const buttonSlot = rollButton.closest('.initiative-roll-button-slot');
		const icon = rollButton.querySelector('svg');
		const labelReservation = rollButton.querySelector('.initiative-roll-label-reservation');
		const result = container.querySelector('.initiative-result');
		const resultValue = result?.querySelector('.initiative-result-value');
		const resultReservation = result?.querySelector('.initiative-result-reservation');

		expect(buttonSlot).toBeTruthy();
		expect(icon?.getAttribute('aria-hidden')).toBe('true');
		expect(icon?.querySelector('rect')).toBeTruthy();
		expect(icon?.querySelector('path')).toBeNull();
		expect(labelReservation?.textContent).toBe('Reroll');
		expect(labelReservation?.getAttribute('aria-hidden')).toBe('true');
		expect(resultValue?.textContent?.trim()).toBe('Initiative:');
		expect(resultReservation?.textContent?.trim()).toBe('Initiative: 00');
		expect(resultReservation?.getAttribute('aria-hidden')).toBe('true');
		expect(result?.getAttribute('aria-hidden')).toBeNull();
		expect(screen.getByText('Initiative:')).toBe(resultValue);

		await rerender({ result: 7 });

		const rerollButton = screen.getByRole('button', {
			name: `Reroll initiative for ${props.title}`
		});
		expect(rerollButton).toBe(rollButton);
		expect(rerollButton.querySelector('svg')).toBe(icon);
		expect(icon?.querySelector('rect')).toBeNull();
		expect(icon?.querySelector('path')).toBeTruthy();
		expect(rerollButton.closest('.initiative-roll-button-slot')).toBe(buttonSlot);
		expect(rerollButton.querySelector('.initiative-roll-label-reservation')?.textContent).toBe(
			'Reroll'
		);
		expect(screen.getByText('Initiative: 7')).toBe(resultValue);
	});

	it('uses the same card wrapper for both initiative modes', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/factions/initiative-turn-card/InitiativeTurnCard.svelte',
			'utf8'
		);
		expect(source).toMatch(/\.initiative-card-tone\s*\{[^}]*overflow-wrap:\s*anywhere\s*;/s);
		expect(source).toMatch(
			/\.initiative-card-tone\s*\{[^}]*flex:\s*1\s+1\s+8rem\s*;[^}]*min-width:\s*min\(8rem,\s*100%\)\s*;/s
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

	it('wraps app controls only when the available width requires it', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/factions/initiative-turn-card/InitiativeTurnCard.svelte',
			'utf8'
		);
		expect(source).toMatch(
			/\.initiative-roll-controls\s*\{[^}]*display:\s*flex\s*;[^}]*flex-wrap:\s*wrap\s*;/s
		);
		expect(source).toMatch(
			/\.initiative-roll-button-slot\s*\{[^}]*flex:\s*0\s+0\s+auto\s*;[^}]*margin-inline-start:\s*auto\s*;/s
		);
		expect(source).not.toMatch(/@container/);
		const { container } = render(InitiativeTurnCard, cardProps());
		const controls = container.querySelector('.initiative-roll-controls');
		expect(controls?.querySelector('.initiative-result')).toBeTruthy();
		expect(controls?.querySelector('.initiative-roll-button-slot')).toBeTruthy();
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

		expect(screen.getByText('Initiative:')).toBeTruthy();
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
		expect(
			screen.queryByText('Cannot roll because the initiative stat is missing or invalid.')
		).toBeNull();
		await fireEvent.click(
			screen.getByRole('button', { name: `Roll initiative for ${props.title}` })
		);
		expect(props.onRoll).toHaveBeenCalledOnce();

		for (const result of [0, 9, 18]) {
			await rerender({ result });
			expect(container.querySelector('.initiative-card-tone')).toBe(card);
			expect(screen.getByText(`Initiative: ${result}`)).toBeTruthy();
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
		expect(
			screen.queryByText('Cannot roll because the initiative stat is missing or invalid.')
		).toBeNull();
		expect(screen.getByRole('button', { name: `Roll initiative for ${props.title}` })).toBeTruthy();
	});

	it('shows no collapse or expand control and ignores a stale collapsed key', () => {
		sessionStorage.clear();
		sessionStorage.setItem('soulstone-collapsed-cards', JSON.stringify(['roll-turn-stale']));
		render(InitiativeTurnCard, { ...cardProps(), mode: 'manual' });

		expect(screen.queryByRole('button', { name: 'Collapse Sentinel B - Turn 1' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Expand Sentinel B - Turn 1' })).toBeNull();
		expect(screen.getByRole('region', { name: 'Sentinel B - Turn 1' })).toBeTruthy();
		expect(
			screen.getByRole('spinbutton', { name: 'Initiative for Sentinel B - Turn 1' })
		).toBeTruthy();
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

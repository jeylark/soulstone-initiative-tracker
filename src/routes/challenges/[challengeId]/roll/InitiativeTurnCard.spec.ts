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
		isMissingResult: false,
		canRoll: true,
		isInputLocked: false,
		isRollLocked: false,
		onInput: vi.fn(),
		onRoll: vi.fn()
	};
}

describe('InitiativeTurnCard', () => {
	it('keeps app-roll cards at a stable 20rem on desktop and lets them fill the column on mobile', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/roll/InitiativeTurnCard.svelte',
			'utf8'
		);
		const mobileStart = source.search(/@media\s*\(max-width:\s*759px\)/);
		expect(mobileStart).toBeGreaterThan(-1);
		const desktopCss = source.slice(0, mobileStart);
		const mobileCss = source.slice(mobileStart);
		expect(desktopCss).toMatch(
			/\.initiative-card-tone--app\s*\{[^}]*flex-basis:\s*20rem\s*;[^}]*width:\s*20rem\s*;/s
		);
		expect(mobileCss).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{[^@]*\.initiative-card-tone--app\s*\{[^}]*flex-grow:\s*1\s*;[^}]*flex-basis:\s*auto\s*;[^}]*width:\s*auto\s*;/s
		);
	});

	it('shows missing results on the corresponding manual or app control', async () => {
		const props = { ...cardProps(), mode: 'manual' as const, isMissingResult: true };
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

		await rerender({ mode: 'app', isInvalid: false, inputValue: '', isMissingResult: true });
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

		expect(card?.classList.contains('initiative-card-tone--app')).toBe(true);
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
			expect(card?.classList.contains('initiative-card-tone--app')).toBe(true);
			expect(screen.getByText(`Initiative result: ${result}`)).toBeTruthy();
			await fireEvent.click(
				screen.getByRole('button', { name: `Reroll initiative for ${props.title}` })
			);
		}
		expect(props.onRoll).toHaveBeenCalledTimes(4);

		await rerender({ canRoll: false });
		expect(card?.classList.contains('initiative-card-tone--app')).toBe(true);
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
		expect(card?.classList.contains('initiative-card-tone--app')).toBe(true);
		expect(screen.queryByRole('status')).toBeNull();
		expect(screen.getByRole('button', { name: `Roll initiative for ${props.title}` })).toBeTruthy();
	});

	it('leaves manual-entry cards outside the app sizing rule', () => {
		const { container } = render(InitiativeTurnCard, { ...cardProps(), mode: 'manual' });

		expect(container.querySelector('.initiative-card-tone--app')).toBeNull();
		expect(container.querySelector('.card')?.classList.contains('card--content-sized')).toBe(true);
		expect(
			screen.getByRole('spinbutton', { name: 'Initiative for Sentinel B - Turn 1' })
		).toBeTruthy();
	});
});

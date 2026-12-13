import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FAIRNESS_WEIGHT } from '#lib/challenge';
import ChallengeSettings from './ChallengeSettings.svelte';

afterEach(() => cleanup());

function renderSettings(fairnessWeight: number) {
	render(ChallengeSettings, {
		name: 'Challenge',
		fairnessWeight,
		isDisabled: false,
		setupIssues: [],
		onNameChange: vi.fn(),
		onFairnessWeightChange: vi.fn()
	});
}

describe('ChallengeSettings', () => {
	it('hides the fairness weight for the default and reveals it with the advanced button', async () => {
		renderSettings(DEFAULT_FAIRNESS_WEIGHT);

		expect(screen.queryByRole('spinbutton', { name: 'Fairness weight value' })).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: 'Set Fairness Weight (advanced)' }));
		expect(screen.getByRole('spinbutton', { name: 'Fairness weight value' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Set Fairness Weight (advanced)' })).toBeNull();
	});

	it('places the default-styled button in the input row of the form group without stretching it', () => {
		renderSettings(DEFAULT_FAIRNESS_WEIGHT);

		const button = screen.getByRole('button', { name: 'Set Fairness Weight (advanced)' });
		const action = button.closest('.fairness-action');
		expect(action?.parentElement?.classList.contains('settings-fields')).toBe(true);
		expect(button.classList.contains('ui-button--neutral')).toBe(false);
		expect(button.closest('.fairness-action-button')?.parentElement).toBe(action);

		const source = readFileSync(
			'src/routes/challenges/[challengeId]/setup/ChallengeSettings.svelte',
			'utf8'
		);
		expect(source).toMatch(
			/\.fairness-action\s*\{[^}]*grid-row:\s*span 3[^}]*grid-template-rows:\s*subgrid/s
		);
		expect(source).toMatch(
			/\.fairness-action-button\s*\{[^}]*grid-row:\s*2[^}]*align-self:\s*center[^}]*justify-self:\s*start/s
		);
	});

	it('shows the fairness weight without the button when it differs from the default', () => {
		renderSettings(DEFAULT_FAIRNESS_WEIGHT + 1);

		expect(screen.getByRole('spinbutton', { name: 'Fairness weight value' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Set Fairness Weight (advanced)' })).toBeNull();
	});

	it('uses a responsive shared form group for the name and fairness controls', () => {
		renderSettings(DEFAULT_FAIRNESS_WEIGHT + 1);

		const name = screen.getByRole('textbox', { name: 'Challenge name' });
		const slider = screen.getByRole('slider', { name: 'Fairness weight slider' });
		const number = screen.getByRole('spinbutton', { name: 'Fairness weight value' });
		const group = name.closest('.form-group');
		expect(group?.classList.contains('settings-fields')).toBe(true);
		expect(group?.closest('fieldset')?.classList.contains('settings')).toBe(true);
		expect(name.closest('.form-field-messages')?.parentElement).toBe(group);
		expect(slider.closest('.form-field-messages')?.parentElement).toBe(group);
		expect(number.closest('.form-field-messages')?.parentElement).toBe(group);

		const source = readFileSync(
			'src/routes/challenges/[challengeId]/setup/ChallengeSettings.svelte',
			'utf8'
		);
		expect(source).toMatch(/\.settings\s*\{[^}]*--form-group-min-column-width:\s*256px/s);
		expect(source).toMatch(/\.settings\s*\{[^}]*--form-group-column-gap:\s*24px/s);
		expect(source).not.toMatch(/--form-group-row-gap/);
		expect(source).not.toMatch(/\.settings-fields\s*\{[^}]*grid-template-columns:/s);
	});
});

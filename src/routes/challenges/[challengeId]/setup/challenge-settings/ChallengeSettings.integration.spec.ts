import { IDBFactory } from 'fake-indexeddb';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadChallengeLibrary, saveChallengeToLibrary } from '#lib/challenge';
import {
	createSetupChallenge,
	createSpawnEditChallenge,
	renderSetup
} from '../../../../view-test-support';

const { mockedPage, mockedGoto } = vi.hoisted(() => ({
	mockedPage: { params: {} as Record<string, string> },
	mockedGoto: vi.fn()
}));

vi.mock('$app/state', () => ({ page: mockedPage }));
vi.mock('$app/navigation', () => ({ goto: mockedGoto }));

afterEach(() => {
	cleanup();
	sessionStorage.clear();
	vi.restoreAllMocks();
	vi.clearAllMocks();
});

beforeEach(async () => {
	vi.stubGlobal('indexedDB', new IDBFactory());
	const challenge = createSetupChallenge();
	await saveChallengeToLibrary(challenge);
	mockedPage.params = { challengeId: challenge.id };
});

async function showFairnessWeight(): Promise<void> {
	await fireEvent.click(screen.getByRole('button', { name: 'Set Fairness Weight (advanced)' }));
}

describe('new challenge setup', () => {
	it('indicates an invalid challenge name when settings are collapsed', async () => {
		await renderSetup();
		await fireEvent.input(screen.getByRole('textbox', { name: 'Challenge name' }), {
			target: { value: '' }
		});
		const toggle = screen.getByRole('button', { name: 'Collapse Challenge settings' });
		await fireEvent.click(toggle);
		expect(
			document.getElementById(toggle.getAttribute('aria-describedby')!)?.textContent?.trim()
		).toBe('1 validation error');
		await fireEvent.click(toggle);
		await fireEvent.input(screen.getByRole('textbox', { name: 'Challenge name' }), {
			target: { value: 'Valid challenge' }
		});
		await fireEvent.click(toggle);
		expect(toggle.hasAttribute('aria-describedby')).toBe(false);
	});

	it('keeps the advanced controls mounted across section collapse and expansion', async () => {
		await renderSetup();
		await showFairnessWeight();
		const input = screen.getByRole<HTMLInputElement>('spinbutton', {
			name: 'Fairness weight value'
		});
		const toggle = screen.getByRole('button', { name: 'Collapse Challenge settings' });
		await fireEvent.click(toggle);

		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		expect(screen.queryByRole('spinbutton', { name: 'Fairness weight value' })).toBeNull();
		expect(input.isConnected).toBe(true);

		await fireEvent.click(toggle);
		expect(screen.getByRole('spinbutton', { name: 'Fairness weight value' })).toBe(input);
	});

	it('hides the fairness weight behind an advanced button for the default weight', async () => {
		await renderSetup();

		expect(screen.queryByRole('spinbutton', { name: 'Fairness weight value' })).toBeNull();
		expect(screen.queryByRole('slider', { name: 'Fairness weight slider' })).toBeNull();
		await showFairnessWeight();
		expect(screen.getByRole('spinbutton', { name: 'Fairness weight value' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Set Fairness Weight (advanced)' })).toBeNull();
	});

	it('shows the fairness weight after load when it differs from the default', async () => {
		const challenge = createSetupChallenge();
		challenge.fairnessWeight = 5;
		await saveChallengeToLibrary(challenge);
		await renderSetup();

		expect(
			(screen.getByRole('spinbutton', { name: 'Fairness weight value' }) as HTMLInputElement).value
		).toBe('5');
		expect(screen.queryByRole('button', { name: 'Set Fairness Weight (advanced)' })).toBeNull();
	});

	it('groups the name and fairness controls while retaining the fairness description', async () => {
		await renderSetup();
		await showFairnessWeight();
		const name = screen.getByRole('textbox', { name: 'Challenge name' });
		const fairness = screen.getByRole('spinbutton', { name: 'Fairness weight value' });
		const group = name.closest('.form-group');
		expect(group?.classList.contains('settings-fields')).toBe(true);
		expect(fairness.closest('.form-group')).toBe(group);
		expect(
			group?.contains(screen.getByText('Initiative and faction balance have similar influence.'))
		).toBe(true);
	});

	it('keeps challenge settings disabled and guarded during Spawn editing', async () => {
		await saveChallengeToLibrary(createSpawnEditChallenge());
		await renderSetup();

		const nameInput = screen.getByRole('textbox', { name: 'Challenge name' }) as HTMLInputElement;
		const fairnessButton = screen.getByRole('button', { name: 'Set Fairness Weight (advanced)' });
		expect(nameInput.matches(':disabled')).toBe(true);
		expect(fairnessButton.matches(':disabled')).toBe(true);

		await fireEvent.input(nameInput, { target: { value: 'Changed while editing' } });
		expect(screen.queryByRole('spinbutton', { name: 'Fairness weight value' })).toBeNull();
		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0]!;
			expect(saved.name).toBe('Spawn edit');
			expect(saved.fairnessWeight).toBe(3);
		});
	});

	it('updates the visible fairness value as the slider moves', async () => {
		await renderSetup();
		await showFairnessWeight();

		await fireEvent.input(screen.getByRole('slider', { name: 'Fairness weight slider' }), {
			target: { value: '4.25' }
		});
		expect(
			(screen.getByRole('spinbutton', { name: 'Fairness weight value' }) as HTMLInputElement).value
		).toBe('4.25');
	});

	it('accepts a fairness weight above the slider range and keeps the slider at its maximum', async () => {
		await renderSetup();
		await showFairnessWeight();

		const numericInput = screen.getByRole('spinbutton', {
			name: 'Fairness weight value'
		}) as HTMLInputElement;
		const slider = screen.getByRole('slider', {
			name: 'Fairness weight slider'
		}) as HTMLInputElement;
		expect(numericInput.getAttribute('min')).toBe('0');
		expect(numericInput.getAttribute('max')).toBeNull();

		await fireEvent.input(numericInput, { target: { value: '12.75' } });
		expect(numericInput.value).toBe('12.75');
		expect(slider.value).toBe('10');

		await fireEvent.input(slider, { target: { value: '8.5' } });
		expect(numericInput.value).toBe('8.5');
	});

	it.each([
		['0', 'Pure initiative ordering.'],
		['3', 'Initiative and faction balance have similar influence.'],
		['5', 'Faction balance has a stronger influence than initiative.'],
		['10', 'Turn order approaches a proportional round-robin across factions.']
	])('describes fairness weight %s', async (value, description) => {
		await renderSetup();
		await showFairnessWeight();

		await fireEvent.input(screen.getByRole('slider', { name: 'Fairness weight slider' }), {
			target: { value }
		});
		expect(screen.getByText(description)).toBeTruthy();
	});
});

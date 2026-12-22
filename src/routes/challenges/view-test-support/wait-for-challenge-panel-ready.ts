import { screen } from '@testing-library/svelte';

/** Waits for a challenge panel to finish loading and expose its ready control or region. */
export default async function waitForChallengePanelReady(
	panel: 'setup' | 'roll' | 'run'
): Promise<void> {
	if (panel === 'setup') {
		await screen.findByRole('textbox', { name: 'Challenge name' });
		return;
	}
	if (panel === 'roll') {
		await screen.findByRole('button', { name: 'Roll all remaining' });
		return;
	}
	await screen.findByRole('region', { name: 'Challenge controls and status' });
}

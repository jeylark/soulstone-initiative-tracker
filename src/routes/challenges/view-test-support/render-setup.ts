import { render, screen } from '@testing-library/svelte';
import { SetupPanel as setupChallengePage } from '#routes/challenges';

export default async function renderSetup() {
	render(setupChallengePage);
	await screen.findByRole('textbox', { name: 'Challenge name' });
}

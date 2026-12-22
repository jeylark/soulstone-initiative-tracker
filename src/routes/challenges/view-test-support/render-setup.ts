import { render } from '@testing-library/svelte';
import { SetupPanel as setupChallengePage } from '#routes/challenges';
import waitForChallengePanelReady from './wait-for-challenge-panel-ready';

export default async function renderSetup() {
	render(setupChallengePage);
	await waitForChallengePanelReady('setup');
}

import { fireEvent, screen } from '@testing-library/svelte';

export default async function showFairnessWeight(): Promise<void> {
	await fireEvent.click(screen.getByRole('button', { name: 'Set Fairness Weight (advanced)' }));
}

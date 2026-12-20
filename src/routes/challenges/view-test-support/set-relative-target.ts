import { fireEvent, screen, within } from '@testing-library/svelte';

export default async function setRelativeTarget(
	creatureName: string,
	turnName: string,
	relation: 'before' | 'after',
	targetName: string
) {
	const turn = within(screen.getByRole('group', { name: creatureName })).getByRole('group', {
		name: turnName
	});
	await fireEvent.change(within(turn).getByRole('combobox', { name: 'Turn initiative' }), {
		target: { value: `relative-${relation}` }
	});
	const targetSelector = within(turn).getByRole('combobox', { name: 'Target turn' });
	const targetOption = within(targetSelector).getByRole('option', { name: targetName });
	await fireEvent.change(targetSelector, { target: { value: targetOption.getAttribute('value') } });
}

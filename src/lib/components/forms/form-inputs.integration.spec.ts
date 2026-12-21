import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ColorPickerInput from './inputs/ColorPickerInput.svelte';
import NumberInput from './inputs/NumberInput.svelte';
import RangeInput from './inputs/RangeInput.svelte';
import SelectInput from './inputs/SelectInput.svelte';
import TextInput from './inputs/TextInput.svelte';

afterEach(() => {
	cleanup();
});

describe('form input integration', () => {
	it('uses the shared label markup across custom form inputs', () => {
		render(TextInput, { label: 'Text' });
		render(NumberInput, { label: 'Number' });
		render(SelectInput, { label: 'Select', children: (() => {}) as never });
		render(RangeInput, { label: 'Range', value: 1, min: 0, max: 2, step: 1 });
		render(ColorPickerInput, {
			label: 'Color',
			name: 'c',
			options: [{ value: 'blue', label: 'Blue', hex: '#5687c8' }],
			value: 'blue',
			onchange: () => {}
		});

		for (const text of ['Text', 'Number', 'Select', 'Range', 'Color']) {
			expect(screen.getByText(text).classList.contains('form-control-label')).toBe(true);
		}
		const css = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		expect(css).not.toContain('form-color-picker__legend');
	});

	it('renders shared validation messages in TextInput', () => {
		render(TextInput, {
			label: 'Name',
			isInvalid: true,
			invalidMessage: 'Name is required.',
			hasWarning: true,
			warningMessage: 'Name is short.'
		});

		expect(screen.getByRole('alert').classList.contains('validation-message--invalid')).toBe(true);
		expect(screen.getByRole('status').classList.contains('validation-message--warning')).toBe(true);
	});
});

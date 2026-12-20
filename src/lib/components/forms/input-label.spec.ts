import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ColorPickerInput from './inputs/ColorPickerInput.svelte';
import InputLabel from './InputLabel.svelte';
import NumberInput from './inputs/NumberInput.svelte';
import RangeInput from './inputs/RangeInput.svelte';
import SelectInput from './inputs/SelectInput.svelte';
import TextInput from './inputs/TextInput.svelte';

afterEach(() => {
	cleanup();
});

describe('InputLabel', () => {
	it('renders the shared label class, text, and id', () => {
		render(InputLabel, { label: 'Name', id: 'name-label' });

		const label = screen.getByText('Name');
		expect(label.classList.contains('form-control-label')).toBe(true);
		expect(label.id).toBe('name-label');
	});

	it('appends a caller class and can hide the label visually', () => {
		render(InputLabel, { label: 'Name', class: 'custom', isVisuallyHidden: true });

		const label = screen.getByText('Name');
		expect(label.classList.contains('custom')).toBe(true);
		expect(label.classList.contains('visually-hidden')).toBe(true);
	});

	it('is the only label markup used by the custom form inputs', () => {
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
});

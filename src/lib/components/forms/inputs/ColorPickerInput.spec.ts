import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACTION_COLORS } from '#lib/challenge';
import ColorPickerInput from './ColorPickerInput.svelte';

afterEach(() => {
	cleanup();
});

describe('ColorPickerInput', () => {
	it('renders a distinct decorative marker for every named faction swatch', () => {
		render(ColorPickerInput, {
			label: 'Faction color',
			name: 'faction-color',
			options: FACTION_COLORS,
			value: 'sapphire',
			onchange: vi.fn()
		});

		for (const { label, marker } of FACTION_COLORS) {
			const radio = screen.getByRole('radio', { name: label });
			const icon = radio.closest('label')?.querySelector(`[data-faction-marker="${marker}"]`);
			expect(icon?.getAttribute('aria-hidden')).toBe('true');
		}
	});

	it('exposes the palette label and options as separate shared rows', () => {
		render(ColorPickerInput, {
			label: 'Faction color',
			name: 'color',
			options: [{ value: 'blue', label: 'Blue', hex: '#5687c8' }],
			value: 'blue',
			onchange: vi.fn()
		});
		const group = screen.getByRole('group', { name: 'Faction color' });
		const field = group.closest('.form-field-messages');
		expect(field?.querySelector('.form-control-label')?.textContent).toBe('Faction color');
		expect(group.parentElement).toBe(field);
	});

	it('renders an accessible configurable palette and reports the selected color', async () => {
		const onchange = vi.fn();
		render(ColorPickerInput, {
			label: 'Faction color for Players',
			name: 'players-color',
			options: [
				{ value: 'blue', label: 'Blue', hex: '#5687c8' },
				{ value: 'red', label: 'Red', hex: '#c76a6e' }
			],
			value: 'blue',
			onchange
		});

		const group = screen.getByRole('group', { name: 'Faction color for Players' });
		const blue = within(group).getByRole('radio', { name: 'Blue' }) as HTMLInputElement;
		const red = within(group).getByRole('radio', { name: 'Red' }) as HTMLInputElement;
		expect(blue.checked).toBe(true);
		expect(red.checked).toBe(false);
		expect(blue.name).toBe('players-color');

		await fireEvent.click(red);
		expect(onchange).toHaveBeenCalledWith('red');
	});

	it('disables every color option when disabled', () => {
		render(ColorPickerInput, {
			label: 'Faction color',
			name: 'c',
			options: [
				{ value: 'blue', label: 'Blue', hex: '#5687c8' },
				{ value: 'red', label: 'Red', hex: '#c76a6e' }
			],
			value: 'blue',
			isDisabled: true,
			onchange: vi.fn()
		});

		for (const radio of screen.getAllByRole('radio')) {
			expect((radio as HTMLInputElement).matches(':disabled')).toBe(true);
		}
	});

	it('shows warning and invalid messages on the group', () => {
		render(ColorPickerInput, {
			label: 'Faction color',
			name: 'color',
			options: [{ value: 'blue', label: 'Blue', hex: '#5687c8' }],
			value: 'blue',
			hasWarning: true,
			warningMessage: 'Similar to another faction.',
			isInvalid: true,
			invalidMessage: 'Choose a color.',
			onchange: vi.fn()
		});

		const group = screen.getByRole('group', { name: 'Faction color' });
		const warning = screen.getByRole('status');
		const invalid = screen.getByRole('alert');
		const messageArea = group
			.closest('.form-field-messages')
			?.querySelector('.form-control-message-area');
		expect(warning.textContent).toBe('Similar to another faction.');
		expect(invalid.textContent).toBe('Choose a color.');
		expect(messageArea?.querySelectorAll('[role="alert"], [role="status"]')).toHaveLength(2);
		expect(group.getAttribute('aria-describedby')).toBe(`${invalid.id} ${warning.id}`);
	});
});

describe('ColorPickerInput styles', () => {
	it('declares the 32px option height and 4px 8px padding', () => {
		const css = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		expect(css).toMatch(/\.form-color-picker__option\s*\{[^}]*min-height:\s*32px/s);
		expect(css).toMatch(/\.form-color-picker__option\s*\{[^}]*padding:\s*4px 8px/s);
	});

	it('keeps the two-tone radio focus ring visible across browser engines', () => {
		const css = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		expect(css).toMatch(
			/\.form-color-picker__option input:focus\s*\{[^}]*outline:\s*var\(--focus-ring\);[^}]*outline-offset:\s*var\(--focus-ring-offset\);[^}]*box-shadow:\s*0 0 0 var\(--focus-ring-offset\) var\(--focus-ring-inner\)/s
		);
	});
});

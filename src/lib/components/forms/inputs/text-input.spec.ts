import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TextInput from './TextInput.svelte';

afterEach(() => {
	cleanup();
});

describe('TextInput', () => {
	it('exposes its label to the shared control rows', () => {
		render(TextInput, { label: 'Long field label' });
		const control = screen.getByRole('textbox', { name: 'Long field label' });
		expect(control.closest('.form-field')?.querySelector('.form-control-label')?.textContent).toBe(
			'Long field label'
		);
	});

	it('uses shared wrapped-label row alignment', () => {
		const { container } = render(TextInput, { label: 'Challenge name' });

		expect(container.querySelector('.form-field-messages--align-labels')).toBeTruthy();
	});

	it('applies a caller-owned class to the label', () => {
		render(TextInput, { label: 'NPC type name', labelClass: 'npc-type-field-label' });

		expect(screen.getByText('NPC type name').classList.contains('npc-type-field-label')).toBe(true);
	});

	it('renders a labeled text input and forwards input events and native attributes', async () => {
		const oninput = vi.fn();
		render(TextInput, {
			label: 'Challenge name',
			value: 'Encounter',
			autocomplete: 'off',
			class: 'wide-control',
			title: 'Encounter name',
			oninput
		});

		const input = screen.getByRole('textbox', { name: 'Challenge name' }) as HTMLInputElement;
		expect(input.type).toBe('text');
		expect(input.value).toBe('Encounter');
		expect(input.autocomplete).toBe('off');
		expect(input.title).toBe('Encounter name');
		expect(input.classList.contains('form-control')).toBe(true);
		expect(input.classList.contains('wide-control')).toBe(true);
		expect(input.closest('label')?.textContent).toContain('Challenge name');

		await fireEvent.input(input, { target: { value: 'New encounter' } });
		expect(oninput).toHaveBeenCalledOnce();
	});

	it('shows warning and invalid messages accessibly', () => {
		render(TextInput, {
			label: 'Name',
			['aria-describedby']: 'help',
			hasWarning: true,
			warningMessage: 'Careful.',
			isInvalid: true,
			invalidMessage: 'Not allowed.'
		});

		const control = screen.getByRole('textbox', { name: 'Name' });
		const warning = screen.getByRole('status');
		const invalid = screen.getByRole('alert');
		const messageArea = control
			.closest('.form-field-messages')
			?.querySelector('.form-control-message-area');
		expect(warning.textContent).toBe('Careful.');
		expect(invalid.textContent).toBe('Not allowed.');
		expect(messageArea?.querySelectorAll('[role="alert"], [role="status"]')).toHaveLength(2);
		expect(control.classList.contains('form-control--warning')).toBe(true);
		expect(control.classList.contains('form-control--invalid')).toBe(true);
		expect(control.getAttribute('aria-invalid')).toBe('true');
		expect(control.getAttribute('aria-describedby')).toBe(`help ${invalid.id} ${warning.id}`);
	});

	it('uses a 16px font so iOS Safari does not zoom on focus', () => {
		render(TextInput, { label: 'Field' });

		const control = screen.getByRole('textbox', { name: 'Field' });
		const styles = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		expect(control.classList.contains('form-control')).toBe(true);
		expect(styles).not.toMatch(/@media/);
		expect(styles).toMatch(/\.form-control\s*\{[^}]*font-size:\s*16px\s*;/s);
	});
});

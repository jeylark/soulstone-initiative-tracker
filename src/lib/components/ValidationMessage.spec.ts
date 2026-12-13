import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import TextInput from './forms/inputs/TextInput.svelte';
import ValidationMessage from './ValidationMessage.svelte';

afterEach(() => {
	cleanup();
});

describe('ValidationMessage', () => {
	it('renders an invalid message as an alert with the shared classes', () => {
		render(ValidationMessage, { id: 'field-invalid', kind: 'invalid', message: 'Required.' });

		const message = screen.getByRole('alert');
		expect(message.id).toBe('field-invalid');
		expect(message.textContent).toBe('Required.');
		expect(message.classList.contains('validation-message')).toBe(true);
		expect(message.classList.contains('validation-message--invalid')).toBe(true);
	});

	it('renders a warning message as a status with the shared classes', () => {
		render(ValidationMessage, { id: 'field-warning', kind: 'warning', message: 'Check this.' });

		const message = screen.getByRole('status');
		expect(message.id).toBe('field-warning');
		expect(message.textContent).toBe('Check this.');
		expect(message.classList.contains('validation-message--warning')).toBe(true);
	});

	it('owns the message styles instead of the shared form stylesheet', () => {
		const css = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		expect(css).not.toMatch(/\.validation-message(--(warning|invalid))?\s*\{/);
		expect(css).not.toMatch(/form-control-message(?!-area)/);
		const source = readFileSync('src/lib/components/ValidationMessage.svelte', 'utf8');
		expect(source).toMatch(/<style>/);
	});

	it('is the message markup used by the custom form inputs', () => {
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

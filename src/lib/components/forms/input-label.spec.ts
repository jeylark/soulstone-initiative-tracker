import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import InputLabel from './InputLabel.svelte';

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
});

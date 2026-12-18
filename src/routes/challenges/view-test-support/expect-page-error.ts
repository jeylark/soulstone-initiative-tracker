import { expect } from 'vitest';
import { screen } from '@testing-library/svelte';

export default function expectPageError(message: string): void {
	const alert = screen.getByRole('alert');
	expect(alert.textContent).toBe(message);
	expect(alert.closest('.error-display')).toBeTruthy();
}

import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ValidationCount from './ValidationCount.svelte';

afterEach(() => cleanup());

describe('ValidationCount', () => {
	it('shows a decorative count and a description for assistive technology', () => {
		render(ValidationCount, { count: 2, descriptionId: 'validation-description' });

		expect(screen.getByText('2').getAttribute('aria-hidden')).toBe('true');
		expect(document.getElementById('validation-description')?.textContent?.trim()).toBe(
			'2 validation errors'
		);
	});

	it('uses singular wording for one error', () => {
		render(ValidationCount, { count: 1, descriptionId: 'validation-description' });

		expect(document.getElementById('validation-description')?.textContent?.trim()).toBe(
			'1 validation error'
		);
	});
});

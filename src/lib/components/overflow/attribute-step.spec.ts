import { describe, expect, it } from 'vitest';
import attributeStep from './attribute-step';

describe('attributeStep', () => {
	it('sets the attribute with an empty value on apply and removes it on revert', () => {
		const element = document.createElement('div');
		const step = attributeStep('data-name-hidden');

		step.apply(element);
		expect(element.getAttribute('data-name-hidden')).toBe('');

		step.revert?.(element);
		expect(element.hasAttribute('data-name-hidden')).toBe(false);
	});

	it('sets the given value', () => {
		const element = document.createElement('div');

		attributeStep('data-size', 'small').apply(element);

		expect(element.getAttribute('data-size')).toBe('small');
	});
});

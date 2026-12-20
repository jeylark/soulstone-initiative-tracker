import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ActionControlGoupItem from './ActionControlGroupItem.svelte';

afterEach(() => {
	cleanup();
});

const children = createRawSnippet(() => ({
	render: () => '<button type="button">Save</button>'
}));

describe('ButtonGroupItem', () => {
	it('wraps its control and exposes alternate labels for measurement', () => {
		render(ActionControlGoupItem, { children, sizingLabels: ['Saving...', 'Save changes'] });

		const item = screen.getByRole('button', { name: 'Save' }).closest('.action-control-group-item');
		expect(item?.getAttribute('data-sizing-labels')).toBe('["Saving...","Save changes"]');
	});

	it('applies the shared dimensions to grouped button elements', () => {
		render(ActionControlGoupItem, {
			children: createRawSnippet(() => ({
				render: () => '<button class="action-control" type="button">Save</button>'
			}))
		});
		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.parentElement?.classList.contains('action-control-group-item')).toBe(true);
		expect(button.classList.contains('action-control')).toBe(true);
		const styles = readFileSync(
			'src/lib/components/action-control/action-control-group/action-control-group-item/ActionControlGroupItem.svelte',
			'utf8'
		);
		expect(styles).toMatch(/\.action-control-group-item\s*\{[^}]*--action-control-width:\s*100%/s);
		expect(styles).toMatch(
			/\.action-control-group-item\s*\{[^}]*--action-control-height:\s*var\(--action-control-group-button-height/s
		);
		expect(styles).toMatch(
			/\.action-control-group-item\s*\{[^}]*--action-control-overflow-wrap:\s*anywhere/s
		);
		const buttonStyles = readFileSync(
			'src/lib/components/action-control/ActionControl.svelte',
			'utf8'
		);
		expect(buttonStyles).toMatch(/\.action-control\s*\{[^}]*width:\s*var\(--action-control-width/s);
		expect(buttonStyles).toMatch(
			/\.action-control\s*\{[^}]*height:\s*var\(--action-control-height/s
		);
		expect(buttonStyles).toMatch(
			/\.action-control\s*\{[^}]*overflow-wrap:\s*var\(--action-control-overflow-wrap/s
		);
	});
});

import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import type { HTMLFieldsetAttributes } from 'svelte/elements';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EntityListItem from './EntityListItem.svelte';

afterEach(() => {
	cleanup();
});

const content = createRawSnippet(() => ({ render: () => '<p>Entity content</p>' }));

describe('EntityListItem', () => {
	it('passes its validation count to the collapsed card', async () => {
		render(EntityListItem, {
			legend: 'Player 1',
			isCollapsible: true,
			validationCount: 1,
			children: content
		});
		const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
		await fireEvent.click(toggle);
		expect(
			document.getElementById(toggle.getAttribute('aria-describedby')!)?.textContent?.trim()
		).toBe('1 validation error');
	});

	it.each([false, true])(
		'leaves the remove button clearance to the card, with disabled state %s',
		(isRemoveDisabled) => {
			render(EntityListItem, {
				legend: 'Player 1',
				removeAriaLabel: 'Remove Player 1',
				onRemove: vi.fn(),
				isRemoveDisabled,
				children: content
			});
			const body = screen.getByRole('region', { name: 'Player 1' });
			expect(body.closest('.card')?.classList.contains('card--has-actions')).toBe(true);
			expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('0px');
			expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe('0px');
			expect(
				(screen.getByRole('button', { name: 'Remove Player 1' }) as HTMLButtonElement).disabled
			).toBe(isRemoveDisabled);
		}
	);

	it('collapses on request with the toggle directly left of the remove button', async () => {
		render(EntityListItem, {
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			isCollapsible: true,
			children: content
		});

		const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
		const remove = screen.getByRole('button', { name: 'Remove Player 1' });
		expect(toggle.nextElementSibling).toBe(remove);
		await fireEvent.click(toggle);
		expect(screen.getByRole('button', { name: 'Expand Player 1' })).toBeTruthy();
		expect(screen.queryByRole('region', { name: 'Player 1' })).toBeNull();
	});

	it.each([
		{ removeAriaLabel: 'Remove Player 1', onRemove: undefined },
		{ removeAriaLabel: undefined, onRemove: vi.fn() },
		{ removeAriaLabel: '', onRemove: vi.fn() }
	])('omits scrollbar clearance when the remove action is not rendered: %j', (action) => {
		render(EntityListItem, { legend: 'Player 1', children: content, ...action });
		expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
		const body = screen.getByRole('region', { name: 'Player 1' });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('0px');
		expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe('0px');
	});

	it('updates the action layout when the remove action is removed and restored', async () => {
		const onRemove = vi.fn();
		const { rerender } = render(EntityListItem, {
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove,
			children: content
		});
		const card = () => screen.getByRole('region', { name: 'Player 1' }).closest('.card');
		expect(card()?.classList.contains('card--has-actions')).toBe(true);
		await rerender({ onRemove: undefined });
		expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
		expect(card()?.classList.contains('card--has-actions')).toBe(false);
		await rerender({ onRemove });
		expect(screen.getByRole('button', { name: 'Remove Player 1' })).toBeTruthy();
		expect(card()?.classList.contains('card--has-actions')).toBe(true);
	});

	it('renders the remove button in the small size', () => {
		render(EntityListItem, {
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});
		const button = screen.getByRole('button', { name: 'Remove Player 1' });
		expect(button.classList.contains('action-control--small')).toBe(true);
		expect(button.closest('.card-actions')).not.toBeNull();
	});

	it('is not collapsible', () => {
		render(EntityListItem, {
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		expect(screen.queryByRole('button', { name: /^(Collapse|Expand)/ })).toBeNull();
		expect(screen.getAllByRole('button')).toHaveLength(1);
		expect(screen.getByRole('region', { name: 'Player 1' }).hasAttribute('hidden')).toBe(false);
	});

	it('disables the remove button together with a disabled fieldset', () => {
		const fieldsetAttributes: HTMLFieldsetAttributes = {};
		fieldsetAttributes.disabled = true;
		render(EntityListItem, {
			...fieldsetAttributes,
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		expect(
			(screen.getByRole('button', { name: 'Remove Player 1' }) as HTMLButtonElement).disabled
		).toBe(true);
	});

	it('renders a card that grows with its content instead of scrolling', () => {
		render(EntityListItem, { legend: 'Player 1', children: content });

		const body = screen.getByRole('region', { name: 'Player 1' });
		expect(body.hasAttribute('tabindex')).toBe(false);
	});

	it('keeps an item without a title aligned with titled items', () => {
		const { container } = render(EntityListItem, { legend: '', children: content });
		const card = container.querySelector('.card');
		expect(card?.classList.contains('card--titled')).toBe(true);
		expect(container.querySelector('.card-header')).toBeNull();
	});

	it('uses a single card with the legend as its visible title and group name', () => {
		const { container } = render(EntityListItem, {
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		const heading = screen.getByRole('heading', { level: 2, name: 'Player 1' });
		const card = heading.parentElement;
		expect(container.querySelectorAll('.card')).toHaveLength(1);
		expect(card?.classList.contains('card--standard')).toBe(true);
		expect(heading.classList.contains('card-header--large')).toBe(true);
		const body = screen.getByRole('region', { name: 'Player 1' });
		expect(screen.getByRole('group', { name: 'Player 1' }).parentElement).toBe(body);
		expect(body.parentElement).toBe(card);
	});

	it('keeps the fieldset legend accessible without displaying it a second time', () => {
		render(EntityListItem, { legend: 'Player 1', children: content });

		const group = screen.getByRole('group', { name: 'Player 1' });
		const legend = group.querySelector('legend');
		expect(legend?.textContent).toBe('Player 1');
		expect(legend?.classList.contains('entity-list-item-legend')).toBe(true);
	});

	it('forwards heading and layout options to the card rather than the fieldset', () => {
		render(EntityListItem, {
			legend: 'Turn 1',
			headingLevel: 'h5',
			headerSize: 'compact',
			spacing: 'compact',
			removeAriaLabel: 'Remove Turn 1',
			onRemove: vi.fn(),
			children: content
		});

		const heading = screen.getByRole('heading', { level: 5, name: 'Turn 1' });
		expect(heading.classList.contains('card-header--compact')).toBe(true);
		expect(heading.parentElement?.classList.contains('card--compact')).toBe(true);
		const group = screen.getByRole('group', { name: 'Turn 1' });
		for (const attribute of ['headingLevel', 'headerSize', 'spacing']) {
			expect(group.hasAttribute(attribute)).toBe(false);
		}
	});

	it('keeps caller attributes and disabled state on the fieldset', () => {
		const fieldsetAttributes: HTMLFieldsetAttributes = {
			id: 'player-settings',
			class: 'player-fields'
		};
		fieldsetAttributes.disabled = true;
		fieldsetAttributes['aria-describedby'] = 'player-help';
		render(EntityListItem, {
			...fieldsetAttributes,
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		const group = screen.getByRole('group', { name: 'Player 1' }) as HTMLFieldSetElement;
		expect(group.id).toBe('player-settings');
		expect(group.classList.contains('player-fields')).toBe(true);
		expect(group.disabled).toBe(true);
		expect(group.getAttribute('aria-describedby')).toBe('player-help');
		expect(group.parentElement?.classList.contains('player-fields')).toBe(false);
	});

	it('renders a named group with the content and a remove button in the card actions', () => {
		render(EntityListItem, {
			legend: 'Player 1',
			removeAriaLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		const group = screen.getByRole('group', { name: 'Player 1' });
		const remove = screen.getByRole('button', { name: 'Remove Player 1' });
		expect(group.textContent).toContain('Entity content');
		expect(group.contains(remove)).toBe(false);
		expect(remove.closest('.card')).toBe(group.closest('.card'));
	});

	it('omits the remove button when no removal callback is provided', () => {
		render(EntityListItem, {
			legend: 'Read-only entity',
			children: content
		});

		expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
	});

	it('shows a remove icon with default and custom tooltip text', () => {
		const { unmount } = render(EntityListItem, {
			legend: 'A',
			removeAriaLabel: 'Remove A',
			onRemove: vi.fn(),
			children: content
		});
		const defaultButton = screen.getByRole('button', { name: 'Remove A' });
		expect(defaultButton.textContent?.trim()).toBe('');
		expect(defaultButton.getAttribute('title')).toBe('Remove');
		expect(defaultButton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		unmount();

		render(EntityListItem, {
			legend: 'B',
			removeAriaLabel: 'Remove B',
			removeTitle: 'Remove creature',
			onRemove: vi.fn(),
			children: content
		});
		expect(screen.getByRole('button', { name: 'Remove B' }).getAttribute('title')).toBe(
			'Remove creature'
		);
	});

	it('places the remove button in the card action group before the content and calls onRemove', async () => {
		const onRemove = vi.fn();
		render(EntityListItem, {
			legend: 'A',
			removeAriaLabel: 'Remove A',
			onRemove,
			children: content
		});

		const button = screen.getByRole('button', { name: 'Remove A' });
		expect(button.parentElement?.classList.contains('card-actions')).toBe(true);
		expect(
			button.compareDocumentPosition(screen.getByText('Entity content')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		await fireEvent.click(button);
		expect(onRemove).toHaveBeenCalledOnce();
	});

	it('disables only the remove button with isRemoveDisabled', () => {
		const onRemove = vi.fn();
		render(EntityListItem, {
			legend: 'A',
			removeAriaLabel: 'Remove A',
			isRemoveDisabled: true,
			onRemove,
			children: content
		});

		const button = screen.getByRole('button', { name: 'Remove A' }) as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect((screen.getByRole('group', { name: 'A' }) as HTMLFieldSetElement).disabled).toBe(false);
	});
});

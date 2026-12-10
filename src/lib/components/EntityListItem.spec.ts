import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import type { HTMLFieldsetAttributes } from 'svelte/elements';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EntityListItem from './EntityListItem.svelte';

afterEach(() => {
	cleanup();
});

const content = createRawSnippet(() => ({ render: () => '<p>Entity content</p>' }));

describe('EntityListItem', () => {
	it.each([false, true])(
		'reserves top scrollbar clearance for a remove button with disabled state %s',
		(isRemoveDisabled) => {
			render(EntityListItem, {
				legend: 'Player 1',
				removeLabel: 'Remove Player 1',
				onRemove: vi.fn(),
				isRemoveDisabled,
				children: content
			});
			const body = screen.getByRole('region', { name: 'Player 1' });
			expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('28px');
			expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe('0px');
			expect(
				(screen.getByRole('button', { name: 'Remove Player 1' }) as HTMLButtonElement).disabled
			).toBe(isRemoveDisabled);
		}
	);

	it.each([
		{ removeLabel: 'Remove Player 1', onRemove: undefined },
		{ removeLabel: undefined, onRemove: vi.fn() },
		{ removeLabel: '', onRemove: vi.fn() }
	])('omits scrollbar clearance when the remove action is not rendered: %j', (action) => {
		render(EntityListItem, { legend: 'Player 1', children: content, ...action });
		expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
		const body = screen.getByRole('region', { name: 'Player 1' });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('0px');
		expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe('0px');
	});

	it('updates scrollbar clearance when the remove action is removed and restored', async () => {
		const onRemove = vi.fn();
		const { rerender } = render(EntityListItem, {
			legend: 'Player 1',
			removeLabel: 'Remove Player 1',
			onRemove,
			children: content
		});
		const body = screen.getByRole('region', { name: 'Player 1' });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('28px');
		await rerender({ onRemove: undefined });
		expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('0px');
		await rerender({ onRemove });
		expect(screen.getByRole('button', { name: 'Remove Player 1' })).toBeTruthy();
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('28px');
	});

	it('renders the remove button in the small size', () => {
		render(EntityListItem, {
			legend: 'Player 1',
			removeLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});
		const button = screen.getByRole('button', { name: 'Remove Player 1' });
		expect(button.classList.contains('ui-button--small')).toBe(true);
		expect(button.classList.contains('ui-button--overlay-action')).toBe(true);
	});

	it('renders a card that grows with its content instead of scrolling', () => {
		render(EntityListItem, { legend: 'Player 1', children: content });

		const body = screen.getByRole('region', { name: 'Player 1' });
		expect(body.closest('.card')?.classList.contains('card--unscrollable')).toBe(true);
		expect(body.classList.contains('card-body--unscrollable')).toBe(true);
	});

	it('keeps an item without a title aligned with titled items', () => {
		const { container } = render(EntityListItem, { legend: '', children: content });
		const card = container.querySelector('.card');
		expect(card?.classList.contains('card--titled')).toBe(true);
		expect(container.querySelector('.card-header')).toBeNull();
	});

	it('keeps the remove action wrapper out of the content layout', () => {
		const componentStyles = readFileSync('src/lib/components/EntityListItem.svelte', 'utf8');

		expect(componentStyles).toMatch(/\.entity-remove-action\s*\{\s*display:\s*contents/s);
		expect(componentStyles).not.toMatch(/\.entity-remove-action\s*\{[^}]*min-height/s);
	});

	it('uses a single card with the legend as its visible title and group name', () => {
		const { container } = render(EntityListItem, {
			legend: 'Player 1',
			removeLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		const heading = screen.getByRole('heading', { level: 2, name: 'Player 1' });
		const card = heading.parentElement;
		expect(container.querySelectorAll('.card')).toHaveLength(1);
		expect(card?.classList.contains('card--surface')).toBe(true);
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
			variant: 'inset',
			spacing: 'compact',
			removeLabel: 'Remove Turn 1',
			onRemove: vi.fn(),
			children: content
		});

		const heading = screen.getByRole('heading', { level: 5, name: 'Turn 1' });
		expect(heading.classList.contains('card-header--compact')).toBe(true);
		expect(heading.parentElement?.classList.contains('card--inset')).toBe(true);
		expect(heading.parentElement?.classList.contains('card--compact')).toBe(true);
		const group = screen.getByRole('group', { name: 'Turn 1' });
		for (const attribute of ['headingLevel', 'headerSize', 'variant', 'spacing']) {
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
			removeLabel: 'Remove Player 1',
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

	it('renders a named group containing the content and a remove button', () => {
		render(EntityListItem, {
			legend: 'Player 1',
			removeLabel: 'Remove Player 1',
			onRemove: vi.fn(),
			children: content
		});

		const group = screen.getByRole('group', { name: 'Player 1' });
		expect(group.textContent).toContain('Entity content');
		expect(group.contains(screen.getByRole('button', { name: 'Remove Player 1' }))).toBe(true);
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
			removeLabel: 'Remove A',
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
			removeLabel: 'Remove B',
			removeText: 'Remove creature',
			onRemove: vi.fn(),
			children: content
		});
		expect(screen.getByRole('button', { name: 'Remove B' }).getAttribute('title')).toBe(
			'Remove creature'
		);
	});

	it('places the remove button before the content and calls onRemove', async () => {
		const onRemove = vi.fn();
		render(EntityListItem, {
			legend: 'A',
			removeLabel: 'Remove A',
			onRemove,
			children: content
		});

		const button = screen.getByRole('button', { name: 'Remove A' });
		const actionRow = button.parentElement;
		expect(actionRow?.classList.contains('entity-remove-action')).toBe(true);
		expect(actionRow?.nextElementSibling?.textContent).toContain('Entity content');
		expect(
			button.compareDocumentPosition(screen.getByText('Entity content')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		await fireEvent.click(button);
		expect(onRemove).toHaveBeenCalledOnce();
	});

	describe('collapsing', () => {
		const storageKey = 'soulstone-collapsed-entities';

		afterEach(() => {
			sessionStorage.clear();
		});

		it('starts expanded with a toggle immediately before the remove button', () => {
			render(EntityListItem, {
				legend: 'Player 1',
				removeLabel: 'Remove Player 1',
				onRemove: vi.fn(),
				children: content
			});

			const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
			const remove = screen.getByRole('button', { name: 'Remove Player 1' });
			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(toggle.getAttribute('title')).toBe('Collapse');
			expect(toggle.textContent?.trim()).toBe('');
			expect(toggle.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
			expect(toggle.classList.contains('ui-button--small')).toBe(true);
			expect(toggle.classList.contains('ui-button--overlay-action')).toBe(true);
			expect(
				toggle.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
			expect(screen.getAllByRole('button')).toEqual([toggle, remove]);
		});

		it('points aria-controls at the content region', () => {
			render(EntityListItem, { legend: 'Player 1', children: content });

			const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
			const controlled = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
			expect(controlled?.contains(screen.getByText('Entity content'))).toBe(true);
			expect(controlled?.contains(toggle)).toBe(false);
		});

		it('hides the content but keeps it mounted while collapsed', async () => {
			render(EntityListItem, {
				legend: 'Player 1',
				removeLabel: 'Remove Player 1',
				onRemove: vi.fn(),
				children: content
			});
			const text = screen.getByText('Entity content');
			const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
			toggle.focus();

			await fireEvent.click(toggle);

			expect(screen.getByRole('button', { name: 'Expand Player 1' })).toBe(toggle);
			expect(toggle.getAttribute('aria-expanded')).toBe('false');
			expect(toggle.getAttribute('title')).toBe('Expand');
			expect(document.activeElement).toBe(toggle);
			expect(screen.getByText('Entity content', { selector: 'p' })).toBe(text);
			expect(text.closest('[hidden]')).not.toBeNull();
			expect(screen.getByRole('heading', { name: 'Player 1' })).toBeTruthy();
			expect(screen.getByRole('button', { name: 'Remove Player 1' })).toBeTruthy();

			await fireEvent.click(toggle);

			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(text.closest('[hidden]')).toBeNull();
		});

		it('keeps entered form values while collapsed', async () => {
			const input = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));
			render(EntityListItem, { legend: 'Player 1', children: input });
			const field = screen.getByLabelText<HTMLInputElement>('Name');
			await fireEvent.input(field, { target: { value: 'Aria' } });

			const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
			await fireEvent.click(toggle);
			await fireEvent.click(toggle);

			expect(screen.getByLabelText<HTMLInputElement>('Name')).toBe(field);
			expect(field.value).toBe('Aria');
		});

		it('keeps the body out of the tab order while expanded and collapsed', async () => {
			render(EntityListItem, { legend: 'Player 1', children: content });
			expect(screen.getByRole('region', { name: 'Player 1' }).hasAttribute('tabindex')).toBe(false);

			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Player 1' }));

			expect(screen.getByRole('region', { name: 'Player 1' }).hasAttribute('tabindex')).toBe(false);
		});

		it('shows the toggle without remove props and keeps it enabled when removal is disabled', () => {
			const { unmount } = render(EntityListItem, { legend: 'Player 1', children: content });
			expect(screen.getAllByRole('button')).toHaveLength(1);
			expect(screen.getByRole('button', { name: 'Collapse Player 1' })).toBeTruthy();
			unmount();

			render(EntityListItem, {
				legend: 'Player 1',
				removeLabel: 'Remove Player 1',
				onRemove: vi.fn(),
				isRemoveDisabled: true,
				children: content
			});
			const toggle = screen.getByRole('button', { name: 'Collapse Player 1' });
			expect((toggle as HTMLButtonElement).disabled).toBe(false);
		});

		it('offsets the toggle from the remove button and reserves room for both', () => {
			const source = readFileSync('src/lib/components/EntityListItem.svelte', 'utf8');
			const cardSource = readFileSync('src/lib/components/Card.svelte', 'utf8');
			const { unmount } = render(EntityListItem, {
				legend: 'Player 1',
				removeLabel: 'Remove Player 1',
				onRemove: vi.fn(),
				children: content
			});
			expect(screen.getByRole('button', { name: 'Collapse Player 1' }).style.insetInlineEnd).toBe(
				'34px'
			);
			unmount();

			render(EntityListItem, { legend: 'Player 1', children: content });
			expect(screen.getByRole('button', { name: 'Collapse Player 1' }).style.insetInlineEnd).toBe(
				'0px'
			);
			expect(source).toMatch(/\.entity-content\s*\{\s*display:\s*contents/s);
			expect(cardSource).toMatch(
				/\.card--overlay-action\s*>\s*\.card-header\s*\{[^}]*max-width:\s*calc\(100%\s*-\s*72px\)/s
			);
		});

		it('starts collapsed again when the stored key matches and stores later changes', async () => {
			sessionStorage.setItem(storageKey, JSON.stringify(['player-1']));
			const { unmount } = render(EntityListItem, {
				legend: 'Player 1',
				persistenceKey: 'player-1',
				children: content
			});
			await tick();
			const toggle = screen.getByRole('button', { name: 'Expand Player 1' });
			expect(toggle.getAttribute('aria-expanded')).toBe('false');

			await fireEvent.click(toggle);
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual([]);
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Player 1' }));
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['player-1']);
			unmount();
		});

		it('ignores corrupt stored state and items without a key', async () => {
			sessionStorage.setItem(storageKey, '{not json');
			render(EntityListItem, {
				legend: 'Player 1',
				persistenceKey: 'player-1',
				children: content
			});
			await tick();
			expect(screen.getByRole('button', { name: 'Collapse Player 1' })).toBeTruthy();
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Player 1' }));
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['player-1']);
		});

		it('does not store anything without a persistence key', async () => {
			render(EntityListItem, { legend: 'Player 1', children: content });
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Player 1' }));
			expect(sessionStorage.getItem(storageKey)).toBeNull();
		});
	});

	it('disables only the remove button with isRemoveDisabled', () => {
		const onRemove = vi.fn();
		render(EntityListItem, {
			legend: 'A',
			removeLabel: 'Remove A',
			isRemoveDisabled: true,
			onRemove,
			children: content
		});

		const button = screen.getByRole('button', { name: 'Remove A' }) as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect((screen.getByRole('group', { name: 'A' }) as HTMLFieldSetElement).disabled).toBe(false);
	});
});

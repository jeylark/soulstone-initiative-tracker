import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import EntityList from './EntityList.svelte';

class MockResizeObserver {
	observe(): void {}
	unobserve(): void {}
	disconnect(): void {}
	takeRecords(): ResizeObserverEntry[] {
		return [];
	}
}

function compactCss(source: string): string {
	return source.replace(/\s+/g, ' ').trim();
}

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', MockResizeObserver);
	vi.stubGlobal(
		'requestAnimationFrame',
		vi.fn(() => 1)
	);
	vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const entities = [
	{ id: createUuid(), name: 'Alpha' },
	{ id: createUuid(), name: 'Beta' }
];
type TestEntity = { readonly id: (typeof entities)[number]['id']; readonly name: string };
const entityEditor = createRawSnippet<[TestEntity, number]>((getEntity, getIndex) => ({
	render: () => `<p>${getEntity().name}:${getIndex()}</p>`
}));
const afterEntityItems = [
	createRawSnippet(() => ({ render: () => '<p>Recovery section</p>' })),
	createRawSnippet(() => ({ render: () => '<p>Unassigned section</p>' }))
];

describe('EntityList', () => {
	it('passes each entity validation count to its collapsible card', async () => {
		sessionStorage.clear();
		render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			itemOptionsSelector: (entity) => ({
				isCollapsible: true,
				validationCount: entity.name === 'Alpha' ? 2 : 0
			})
		});
		const toggle = screen.getByRole('button', { name: 'Collapse Alpha' });
		await fireEvent.click(toggle);
		expect(
			document.getElementById(toggle.getAttribute('aria-describedby')!)?.textContent?.trim()
		).toBe('2 validation errors');
		sessionStorage.clear();
	});

	it('renders each entity through the editor snippet', () => {
		render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		expect(screen.getByRole('group', { name: 'Alpha' }).querySelector('p')?.textContent).toBe(
			'Alpha:0'
		);
		expect(screen.getByRole('group', { name: 'Beta' }).querySelector('p')?.textContent).toBe(
			'Beta:1'
		);
	});

	it('moves keyboard focus to the next remove button after the focused entity is removed', async () => {
		const items = [...entities, { id: createUuid(), name: 'Gamma' }];
		const { rerender } = render(EntityList<TestEntity>, {
			entities: items,
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: (entity: TestEntity) =>
				void rerender({ entities: items.filter((item) => item.id !== entity.id) })
		});
		const remove = screen.getByRole('button', { name: 'Remove Beta' });
		remove.focus();

		await fireEvent.click(remove);

		expect(screen.queryByRole('button', { name: 'Remove Beta' })).toBeNull();
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Gamma' }));
	});

	it('moves focus to the previous remove button after removing the last entity', async () => {
		const { rerender } = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: () => void rerender({ entities: [entities[0]] })
		});
		const remove = screen.getByRole('button', { name: 'Remove Beta' });
		remove.focus();

		await fireEvent.click(remove);

		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Alpha' }));
	});

	it('moves focus to the first available add action after removing the only entity', async () => {
		const onAdd = vi.fn();
		const { rerender } = render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			addActions: [{ label: 'Add item', onAdd }],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: () => void rerender({ entities: [] })
		});
		const remove = screen.getByRole('button', { name: 'Remove Alpha' });
		remove.focus();

		await fireEvent.click(remove);

		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add item' }));
	});

	it('keeps focus on the remove button when the removal is declined', async () => {
		render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});
		const remove = screen.getByRole('button', { name: 'Remove Alpha' });
		remove.focus();

		await fireEvent.click(remove);

		expect(document.activeElement).toBe(remove);
	});

	it('makes items collapsible on request and remembers each by its entity id', async () => {
		sessionStorage.clear();
		const props = {
			entities,
			entityEditor,
			addActions: [],
			legendSelector: (entity: TestEntity) => entity.name,
			removeAriaLabelSelector: (entity: TestEntity) => `Remove ${entity.name}`,
			itemOptionsSelector: () => ({ isCollapsible: true }),
			onRemove: vi.fn()
		};
		render(EntityList<TestEntity>, props);

		await fireEvent.click(screen.getByRole('button', { name: 'Collapse Alpha' }));
		expect(screen.getByRole('button', { name: 'Expand Alpha' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Collapse Beta' })).toBeTruthy();
		expect(sessionStorage.getItem('soulstone-collapsed-cards')).toBe(
			JSON.stringify([entities[0].id])
		);
		cleanup();
		render(EntityList<TestEntity>, props);
		expect(await screen.findByRole('button', { name: 'Expand Alpha' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Collapse Beta' })).toBeTruthy();
		sessionStorage.clear();
	});

	it('does not make items collapsible by default', () => {
		render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		expect(screen.queryByRole('button', { name: /^(Collapse|Expand)/ })).toBeNull();
	});

	it('applies per-entity item presentation and fieldset attributes', () => {
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn(),
			itemOptionsSelector: (entity) => ({
				headingLevel: 'h3',
				headerSize: 'small',
				spacing: 'compact',
				fieldsetAttributes: { class: 'entity-fields', ['data-entity-id']: entity.id }
			})
		});

		const heading = screen.getByRole('heading', { level: 3, name: 'Alpha' });
		expect(heading.classList.contains('card-header--small')).toBe(true);
		expect(heading.parentElement?.classList.contains('card--compact')).toBe(true);
		expect(screen.getByRole('group', { name: 'Alpha' }).getAttribute('data-entity-id')).toBe(
			entities[0].id
		);
	});

	it('applies the caller-owned class to the list root', () => {
		const { container } = render(EntityList<TestEntity>, {
			class: 'caller-list',
			entities: [],
			entityEditor,
			addActions: []
		});

		expect(container.firstElementChild?.classList.contains('caller-list')).toBe(true);
	});

	it('calls onRemove with the selected entity', async () => {
		const onRemove = vi.fn();
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove
		});

		await fireEvent.click(screen.getByRole('button', { name: 'Remove Alpha' }));
		expect(onRemove).toHaveBeenCalledExactlyOnceWith(entities[0]);
	});

	it('omits the remove button when onRemove is not provided', () => {
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			addActions: [],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`
		});

		expect(screen.queryByRole('button', { name: 'Remove Alpha' })).toBeNull();
	});

	it('renders add actions after the items and honors accessible names and disabled state', async () => {
		const onAdd = vi.fn();
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			addActions: [
				{ label: 'Add thing', onAdd },
				{
					label: 'Add NPC',
					ariaLabel: 'Add a non-player creature',
					isDisabled: true,
					onAdd: vi.fn()
				}
			],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		const addButton = screen.getByRole('button', { name: 'Add thing' });
		const content = screen.getByRole('group', { name: 'Alpha' });
		expect(
			content.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		await fireEvent.click(addButton);
		expect(onAdd).toHaveBeenCalledOnce();
		expect(
			(screen.getByRole('button', { name: 'Add a non-player creature' }) as HTMLButtonElement)
				.disabled
		).toBe(true);
	});

	it('applies the layout modifier class to the items container', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			layout: 'strip',
			afterEntityItems,
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		expect(document.querySelector('.entity-list-items')?.className).toContain(
			'entity-list-items--strip'
		);
		expect(container.querySelectorAll('.card--strip-item')).toHaveLength(2);
		expect(container.querySelectorAll('.entity-list-strip-item')).toHaveLength(2);
	});

	it('uses FlexContainer to arrange strip items with their existing minimum width and gap', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			layout: 'strip'
		});

		expect(container.querySelector('.flex-container.entity-list-items--strip')).toBeTruthy();
		expect(container.querySelector('.entity-list-items--strip')?.getAttribute('style')).toContain(
			'gap: 12px'
		);
		expect(readFileSync('src/lib/components/cards/EntityList.svelte', 'utf8')).toMatch(
			/<FlexContainer[\s\S]*?minItemWidth="280px"[\s\S]*?gap="12px"/
		);
	});

	it('keeps strip items at their own height so a collapsed card does not stretch', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			layout: 'strip'
		});

		const strip = container.querySelector('.entity-list-items--strip');
		expect(strip).toBeTruthy();
		expect((strip as HTMLElement).style.alignItems).toBe('start');
	});

	it('fills grid rows by default and can preserve stable item widths', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			layout: 'grid'
		});

		const styles = readFileSync('src/lib/components/cards/EntityList.svelte', 'utf8');
		const grid = container.querySelector('.entity-list-items--grid');
		expect(grid).toBeTruthy();
		expect(grid?.classList.contains('entity-list-items--grid-stable')).toBe(false);
		expect(styles).toMatch(
			/\.entity-list-items--grid\s*\{[^}]*grid-template-columns:\s*repeat\(\s*auto-fit,\s*minmax\(min\(100%,\s*260px\),\s*1fr\)\s*\)/s
		);

		const stable = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			addActions: [],
			layout: 'grid',
			isGridItemWidthStable: true
		});
		const stableGrid = stable.container.querySelector('.entity-list-items--grid');
		expect(stableGrid?.classList.contains('entity-list-items--grid-stable')).toBe(true);
		expect(styles).toMatch(
			/\.entity-list-items--grid-stable\s*\{[^}]*grid-template-columns:\s*repeat\(\s*auto-fill,\s*minmax\(min\(100%,\s*260px\),\s*1fr\)\s*\)/s
		);
	});

	it('renders a plus icon, an entity icon and a hideable label on icon add actions', () => {
		render(EntityList<TestEntity>, {
			entities: [],
			entityEditor,
			addActions: [{ label: 'Add NPC', icon: 'npc', onAdd: vi.fn() }]
		});

		const button = screen.getByRole('button', { name: 'Add NPC' });
		const icons = [...button.querySelectorAll('svg')];
		expect(icons).toHaveLength(2);
		for (const icon of icons) {
			expect(icon.getAttribute('aria-hidden')).toBe('true');
			expect(icon.getAttribute('focusable')).toBe('false');
		}
		expect(icons[0].getAttribute('data-icon')).toBe('plus');
		expect(icons[1].getAttribute('data-icon')).toBe('npc');
		const label = button.querySelector('span');
		expect(label?.textContent).toBe('Add NPC');
		expect(label?.classList.contains('entity-list-add-label')).toBe(true);
	});

	it('uses a different entity icon for each icon kind', () => {
		const kinds = ['faction', 'player', 'npc', 'npcType', 'turn'] as const;
		render(EntityList<TestEntity>, {
			entities: [],
			entityEditor,
			addActions: kinds.map((icon) => ({ label: `Add ${icon}`, icon, onAdd: vi.fn() }))
		});

		const shapes = kinds.map((kind) => {
			const entityIcon = screen
				.getByRole('button', { name: `Add ${kind}` })
				.querySelectorAll('svg')[1];
			expect(entityIcon.getAttribute('data-icon')).toBe(kind);
			return entityIcon.innerHTML;
		});
		expect(new Set(shapes).size).toBe(kinds.length);
	});

	it('keeps a descriptive accessible name that contains the short visible label', () => {
		render(EntityList<TestEntity>, {
			entities: [],
			entityEditor,
			addActions: [
				{ label: 'Add Player', ariaLabel: 'Add Player to Heroes', icon: 'player', onAdd: vi.fn() }
			]
		});

		const button = screen.getByRole('button', { name: 'Add Player to Heroes' });
		expect(button.querySelector('.entity-list-add-label')?.textContent).toBe('Add Player');
	});

	it('names an icon add action by its label when no ariaLabel is given', () => {
		render(EntityList<TestEntity>, {
			entities: [],
			entityEditor,
			addActions: [{ label: 'Add Faction', icon: 'faction', onAdd: vi.fn() }]
		});

		expect(screen.getByRole('button', { name: 'Add Faction' }).getAttribute('aria-label')).toBe(
			'Add Faction'
		);
	});

	it('renders only the text label when icon is absent', () => {
		render(EntityList<TestEntity>, {
			entities: [],
			entityEditor,
			addActions: [
				{ label: 'Add one', onAdd: vi.fn() },
				{ label: 'Add two', icon: undefined, onAdd: vi.fn() }
			]
		});

		for (const name of ['Add one', 'Add two']) {
			const button = screen.getByRole('button', { name });
			expect(button.textContent?.trim()).toBe(name);
			expect(button.querySelector('svg')).toBeNull();
			expect(button.querySelector('.entity-list-add-label')).toBeNull();
		}
	});

	it('hides the add labels only while the actions overflow, never hides the icons and keeps the button height', () => {
		const source = readFileSync('src/lib/components/cards/EntityList.svelte', 'utf8');
		expect(source).toMatch(
			/\.entity-list-actions\[data-labels-hidden\]\s+\.entity-list-add-label\s*\{[^}]*display:\s*none\s*;/s
		);
		expect(source).not.toMatch(/@media[^{]*\{[^@]*\.entity-list-add-label/s);
		expect(source).not.toMatch(/(svg|add-icon)[^{}]*\{[^}]*display:\s*none/s);
		expect(source).not.toMatch(/--action-control-height|36px/);
	});

	it('collapses the add labels of the whole action group when the group overflows', () => {
		const scrollWidth = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get');
		vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
		scrollWidth.mockReturnValue(100);
		const props = {
			entities: [],
			entityEditor,
			addActions: [
				{ label: 'Add Player', icon: 'player' as const, onAdd: vi.fn() },
				{ label: 'Add NPC', icon: 'npc' as const, onAdd: vi.fn() }
			]
		};

		const fitting = render(EntityList<TestEntity>, props);
		expect(fitting.container.querySelector('.entity-list-actions[data-labels-hidden]')).toBeNull();
		fitting.unmount();

		scrollWidth.mockReturnValue(160);
		const overflowing = render(EntityList<TestEntity>, props);
		const actions = overflowing.container.querySelector('.entity-list-actions');
		expect(actions?.hasAttribute('data-labels-hidden')).toBe(true);
		expect(actions?.querySelectorAll('.entity-list-add-label')).toHaveLength(2);
	});

	it('tightens entity list gaps at all widths', () => {
		const source = readFileSync('src/lib/components/cards/EntityList.svelte', 'utf8');
		const mobileBlocks: string[] = [];
		let searchFrom = 0;
		while (searchFrom < source.length) {
			const mediaIndex = source.indexOf('@media', searchFrom);
			if (mediaIndex === -1) break;

			const firstBrace = source.indexOf('{', mediaIndex);
			if (firstBrace === -1) break;

			const header = source.slice(mediaIndex, firstBrace);
			if (!header.includes('759px')) {
				searchFrom = mediaIndex + 6;
				continue;
			}

			let depth = 1;
			let index = firstBrace + 1;
			while (index < source.length && depth > 0) {
				const character = source[index];
				if (character === '{') depth += 1;
				if (character === '}') depth -= 1;
				index += 1;
			}

			if (depth === 0) {
				mobileBlocks.push(source.slice(mediaIndex, index));
				searchFrom = index;
			} else {
				break;
			}
		}
		expect(mobileBlocks.join('')).not.toMatch(/\bgap\s*:/);
		expect(source).toMatch(/\.entity-list\s*\{[^}]*gap:\s*8px\s*;/s);
		expect(source).toMatch(/\.entity-list-items--stack\s*\{[^}]*gap:\s*12px\s*;/s);
		expect(source).toMatch(/\.entity-list-items--grid\s*\{[^}]*gap:\s*12px\s*;/s);
	});

	it('tightens form row gaps and reclaims empty message slots at all widths', () => {
		const source = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		expect(source).not.toMatch(/@media[^{]*759px/);
		expect(source).toMatch(
			/\.form-group\s*>\s*\.form-field-messages\s*>\s*\.form-control-message-area\s*\{[^}]*padding-block:\s*2px var\(--form-group-row-gap,\s*8px\)/s
		);
		expect(source).toMatch(/\.form-control-message-area\s*\{[^}]*min-height:\s*1\.3em\s*;/s);
		expect(source).toMatch(
			/\.form-control-message-area:not\(:has\(\.validation-message\)\)\s*\{[^}]*min-height:\s*0\s*;/s
		);
	});

	it('tightens Setup row gaps and faction creature spacing at all widths', () => {
		const npcTypeSource = readFileSync(
			'src/routes/challenges/[challengeId]/setup/npc-type-editor/NpcTypeEditor.svelte',
			'utf8'
		);
		const creatureSource = readFileSync(
			'src/routes/challenges/[challengeId]/setup/creature-setup/faction-editor/creature-editor/CreatureEditor.svelte',
			'utf8'
		);
		const factionSource = readFileSync(
			'src/routes/challenges/[challengeId]/setup/creature-setup/faction-editor/FactionEditor.svelte',
			'utf8'
		);
		const mobileBlocks: string[] = [];
		let searchFrom = 0;
		const source = `${npcTypeSource}\n${creatureSource}\n${factionSource}`;
		while (searchFrom < source.length) {
			const mediaIndex = source.indexOf('@media', searchFrom);
			if (mediaIndex === -1) break;

			const firstBrace = source.indexOf('{', mediaIndex);
			if (firstBrace === -1) break;

			const header = source.slice(mediaIndex, firstBrace);
			if (!header.includes('759px')) {
				searchFrom = mediaIndex + 6;
				continue;
			}

			let depth = 1;
			let index = firstBrace + 1;
			while (index < source.length && depth > 0) {
				const character = source[index];
				if (character === '{') depth += 1;
				if (character === '}') depth -= 1;
				index += 1;
			}

			if (depth === 0) {
				mobileBlocks.push(source.slice(mediaIndex, index));
				searchFrom = index;
			} else {
				break;
			}
		}
		expect(mobileBlocks.join('')).not.toMatch(/\bgap\s*:/);
		const compactSource = compactCss(source);
		expect(compactSource).toMatch(/--form-group-row-gap:\s*8px/);
		expect(compactSource).toMatch(
			/grid-template-columns:\s*repeat\(\s*2,\s*minmax\(\s*0,\s*1fr\s*\)\s*\)/
		);
		expect(compactSource).toMatch(/gap:\s*8px/);
		expect(compactSource).not.toMatch(/\.creature-in-faction\s*\{[^}]*padding/s);
		expect(compactSource).toMatch(
			/@media\s*\(max-width:\s*640px\)\s*\{[^@]*\.creature-fields\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s
		);
	});

	it('renders each supplemental item after the entities and before the add actions', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			afterEntityItems,
			layout: 'strip',
			addActions: [{ label: 'Add thing', onAdd: vi.fn() }],
			legendSelector: (entity) => entity.name,
			removeAriaLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		const entity = screen.getByRole('group', { name: 'Alpha' });
		const recovery = screen.getByText('Recovery section');
		const unassigned = screen.getByText('Unassigned section');
		const addButton = screen.getByRole('button', { name: 'Add thing' });
		expect(
			entity.compareDocumentPosition(recovery) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			recovery.compareDocumentPosition(unassigned) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			unassigned.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(container.querySelectorAll('.entity-list-strip-item')).toHaveLength(2);
	});
});

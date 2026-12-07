import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/challenge';
import EntityList from './EntityList.svelte';

afterEach(() => {
	cleanup();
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
	it('renders each entity through the editor snippet', () => {
		render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			adds: [],
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		expect(screen.getByRole('group', { name: 'Alpha' }).querySelector('p')?.textContent).toBe(
			'Alpha:0'
		);
		expect(screen.getByRole('group', { name: 'Beta' }).querySelector('p')?.textContent).toBe(
			'Beta:1'
		);
	});

	it('applies per-entity item presentation and fieldset attributes', () => {
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			adds: [],
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn(),
			itemOptionsSelector: (entity) => ({
				headingLevel: 'h3',
				headerSize: 'small',
				variant: 'subtle',
				spacing: 'compact',
				fieldsetAttributes: { class: 'entity-fields', ['data-entity-id']: entity.id }
			})
		});

		const heading = screen.getByRole('heading', { level: 3, name: 'Alpha' });
		expect(heading.classList.contains('card-header--small')).toBe(true);
		expect(heading.parentElement?.classList.contains('card--subtle')).toBe(true);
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
			adds: []
		});

		expect(container.firstElementChild?.classList.contains('caller-list')).toBe(true);
	});

	it('calls onRemove with the selected entity', async () => {
		const onRemove = vi.fn();
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			adds: [],
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove
		});

		await fireEvent.click(screen.getByRole('button', { name: 'Remove Alpha' }));
		expect(onRemove).toHaveBeenCalledExactlyOnceWith(entities[0]);
	});

	it('omits the remove button when onRemove is not provided', () => {
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			adds: [],
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`
		});

		expect(screen.queryByRole('button', { name: 'Remove Alpha' })).toBeNull();
	});

	it('renders add actions after the items and honors accessible names and disabled state', async () => {
		const onAdd = vi.fn();
		render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			adds: [
				{ label: 'Add thing', onAdd },
				{
					label: 'Add NPC',
					ariaLabel: 'Add a non-player creature',
					isDisabled: true,
					onAdd: vi.fn()
				}
			],
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`,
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
			adds: [],
			layout: 'strip',
			afterEntityItems,
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`,
			onRemove: vi.fn()
		});

		expect(document.querySelector('.entity-list-items')?.className).toContain(
			'entity-list-items--strip'
		);
		expect(container.querySelectorAll('.card--strip-item')).toHaveLength(2);
		expect(container.querySelectorAll('.entity-list-strip-item')).toHaveLength(2);
	});

	it('fills grid rows by default and can preserve stable item widths', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			adds: [],
			layout: 'grid'
		});

		const styles = readFileSync('src/lib/components/EntityList.svelte', 'utf8');
		const grid = container.querySelector('.entity-list-items--grid');
		expect(grid).toBeTruthy();
		expect(grid?.classList.contains('entity-list-items--grid-stable')).toBe(false);
		expect(styles).toMatch(
			/\.entity-list-items--grid\s*\{[^}]*grid-template-columns:\s*repeat\(\s*auto-fit,\s*minmax\(min\(100%,\s*260px\),\s*1fr\)\s*\)/s
		);

		const stable = render(EntityList<TestEntity>, {
			entities,
			entityEditor,
			adds: [],
			layout: 'grid',
			isGridItemWidthStable: true
		});
		const stableGrid = stable.container.querySelector('.entity-list-items--grid');
		expect(stableGrid?.classList.contains('entity-list-items--grid-stable')).toBe(true);
		expect(styles).toMatch(
			/\.entity-list-items--grid-stable\s*\{[^}]*grid-template-columns:\s*repeat\(\s*auto-fill,\s*minmax\(min\(100%,\s*260px\),\s*1fr\)\s*\)/s
		);
	});

	it('tightens entity list gaps on mobile only', () => {
		const source = readFileSync('src/lib/components/EntityList.svelte', 'utf8');
		const mobileStart = source.search(/@media\s*\(max-width:\s*759px\)/);
		expect(mobileStart).toBeGreaterThan(-1);
		const desktopCss = source.slice(0, mobileStart);
		const mobileCss = source.slice(mobileStart);

		expect(desktopCss).toMatch(/\.entity-list\s*\{[^}]*gap:\s*12px\s*;/s);
		expect(desktopCss).toMatch(/\.entity-list-items--stack\s*\{[^}]*gap:\s*12px\s*;/s);
		expect(desktopCss).toMatch(/\.entity-list-items--grid\s*\{[^}]*gap:\s*20px\s*;/s);
		expect(mobileCss).toMatch(/\.entity-list\s*\{[^}]*gap:\s*8px\s*;/s);
		expect(mobileCss).toMatch(/\.entity-list-items--stack\s*\{[^}]*gap:\s*8px\s*;/s);
		expect(mobileCss).toMatch(/\.entity-list-items--grid\s*\{[^}]*gap:\s*12px\s*;/s);
	});

	it('tightens form row gaps and reclaims empty message slots on mobile only', () => {
		const source = readFileSync('src/lib/components/forms/form-controls.css', 'utf8');
		const mobileStart = source.search(/@media\s*\(max-width:\s*759px\)/);
		expect(mobileStart).toBeGreaterThan(-1);
		expect(source.slice(0, mobileStart)).toMatch(
			/\.form-control-message-area\s*\{[^}]*padding-block:\s*2px var\(--form-group-row-gap,\s*12px\)/s
		);
		expect(source.slice(0, mobileStart)).toMatch(
			/\.form-control-message-area\s*\{[^}]*min-height:\s*1\.3em\s*;/s
		);
		const mobileCss = source.slice(mobileStart);
		expect(mobileCss).toMatch(
			/\.form-group\s*>\s*\.form-field-messages\s*>\s*\.form-control-message-area\s*\{[^}]*padding-block-end:\s*var\(--form-group-row-gap,\s*8px\)\s*;/s
		);
		expect(mobileCss).toMatch(
			/\.form-control-message-area:not\(:has\(\.form-control-message\)\)\s*\{[^}]*min-height:\s*0\s*;/s
		);
	});

	it('tightens Setup row gaps and faction creature spacing on mobile only', () => {
		const source = readFileSync(
			'src/routes/challenges/[challengeId]/setup/challenge-setup.css',
			'utf8'
		);
		const mobileMatch = /@media\s*\(max-width:\s*759px\)\s*\{[^@]*\}\s*\}/s.exec(
			source.slice(source.indexOf('.creature-in-faction {'))
		);
		expect(source).toMatch(/\.npc-type-fields\s*\{[^}]*--form-group-row-gap:\s*10px\s*;/s);
		expect(source).toMatch(/\.creature-fields\s*\{[^}]*--form-group-row-gap:\s*14px\s*;/s);
		expect(source).toMatch(
			/\.creature-in-faction\s*\{[^}]*gap:\s*12px\s*;[^}]*padding:\s*12px\s*;/s
		);
		expect(mobileMatch).toBeTruthy();
		const mobileCss = mobileMatch?.[0] ?? '';
		expect(mobileCss).toMatch(/\.npc-type-fields\s*\{[^}]*--form-group-row-gap:\s*8px\s*;/s);
		expect(mobileCss).toMatch(/\.creature-fields\s*\{[^}]*--form-group-row-gap:\s*8px\s*;/s);
		expect(mobileCss).toMatch(
			/\.creature-in-faction\s*\{[^}]*gap:\s*8px\s*;[^}]*padding:\s*8px\s*;/s
		);
	});

	it('renders each supplemental item after the entities and before the add actions', () => {
		const { container } = render(EntityList<TestEntity>, {
			entities: [entities[0]],
			entityEditor,
			afterEntityItems,
			layout: 'strip',
			adds: [{ label: 'Add thing', onAdd: vi.fn() }],
			legendSelector: (entity) => entity.name,
			removeLabelSelector: (entity) => `Remove ${entity.name}`,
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

import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/challenge';
import NpcTypeEditor from './NpcTypeEditor.svelte';

afterEach(() => {
	cleanup();
	sessionStorage.clear();
});

describe('NpcTypeEditor', () => {
	it('keeps the group legend accessible without duplicating the section heading', () => {
		render(NpcTypeEditor, {
			npcTypes: [],
			setupIssues: [],
			canManageNpcTypes: true,
			isNpcTypeConfigurable: vi.fn(() => true),
			onCreate: vi.fn(),
			onRename: vi.fn(),
			onInitiativeStatChange: vi.fn(),
			onRemove: vi.fn()
		});

		const group = screen.getByRole('group', { name: 'NPC types' });
		expect(group.querySelector(':scope > legend')?.classList.contains('visually-hidden')).toBe(
			true
		);
		expect(screen.getByRole('heading', { name: 'NPC types', level: 2 })).toBeTruthy();
		expect(screen.getByRole('region', { name: 'NPC types' }).classList).toContain('section');
	});

	it('collapses the section and keeps entity cards and their entered values mounted', async () => {
		render(NpcTypeEditor, {
			npcTypes: [{ id: createUuid(), name: 'Guard', initiativeStat: 2 }],
			setupIssues: [],
			canManageNpcTypes: true,
			isNpcTypeConfigurable: vi.fn(() => true),
			onCreate: vi.fn(),
			onRename: vi.fn(),
			onInitiativeStatChange: vi.fn(),
			onRemove: vi.fn()
		});

		const toggle = screen.getByRole('button', { name: 'Collapse NPC types' });
		const npc = screen.getByRole('group', { name: 'Guard' });
		const card = npc.closest<HTMLElement>('.card');
		expect(card?.style.getPropertyValue('--card-depth-mix')).toBe('0%');
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		await fireEvent.click(toggle);

		expect(
			screen.getByRole('button', { name: 'Expand NPC types' }).getAttribute('aria-expanded')
		).toBe('false');
		expect(screen.queryByRole('group', { name: 'Guard' })).toBeNull();
		const nameInput = document.querySelector<HTMLInputElement>('input[type="text"]');
		expect(nameInput?.value).toBe('Guard');
		expect(npc.isConnected).toBe(true);
		expect(sessionStorage.getItem('soulstone-collapsed-cards')).toContain('setup-npc-types');
		await fireEvent.click(toggle);
		expect(screen.getByRole('group', { name: 'Guard' })).toBe(npc);
	});

	it('uses the shared remove action and form label styles', () => {
		render(NpcTypeEditor, {
			npcTypes: [{ id: createUuid(), name: 'Guard', initiativeStat: 2 }],
			setupIssues: [],
			canManageNpcTypes: true,
			isNpcTypeConfigurable: vi.fn(() => true),
			onCreate: vi.fn(),
			onRename: vi.fn(),
			onInitiativeStatChange: vi.fn(),
			onRemove: vi.fn()
		});

		const npc = screen.getByRole('group', { name: 'Guard' });
		expect(
			npc.closest('.card')?.querySelector(':scope > .card-actions button[aria-label^="Remove"]')
		).toBeTruthy();
		expect(npc.querySelector('.npc-type-remove-action')).toBeNull();
		expect(npc.querySelectorAll('.form-field-messages--align-labels')).toHaveLength(2);
		const group = npc.querySelector('.npc-type-fields > .form-group');
		expect(group?.querySelectorAll(':scope > .form-field-messages')).toHaveLength(2);
	});
});

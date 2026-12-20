import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import NpcTypeEditorItem from './NpcTypeEditorItem.svelte';

afterEach(() => {
	cleanup();
});

describe('NpcTypeEditorItem', () => {
	it('shows one NPC type and reports changes for that type', async () => {
		const npcType = { id: createUuid(), name: 'Guard', initiativeStat: 2 };
		const onRename = vi.fn();
		const onInitiativeStatChange = vi.fn();

		render(NpcTypeEditorItem, {
			npcType,
			index: 0,
			setupIssues: [],
			isConfigurable: true,
			onRename,
			onInitiativeStatChange
		});

		const nameInput = screen.getByRole('textbox', {
			name: 'NPC type name: Guard'
		}) as HTMLInputElement;
		const initiativeInput = screen.getByRole('spinbutton', {
			name: 'Initiative stat for Guard'
		}) as HTMLInputElement;

		expect(nameInput.value).toBe('Guard');
		expect(initiativeInput.value).toBe('2');
		await fireEvent.input(nameInput, { target: { value: 'Warden' } });
		await fireEvent.input(initiativeInput, { target: { value: '4' } });

		expect(onRename).toHaveBeenCalledWith(npcType.id, 'Warden');
		expect(onInitiativeStatChange).toHaveBeenCalledWith(npcType.id, 4);
	});

	it('disables both fields when the NPC type is not configurable', () => {
		render(NpcTypeEditorItem, {
			npcType: { id: createUuid(), name: 'Guard', initiativeStat: 2 },
			index: 0,
			setupIssues: [],
			isConfigurable: false,
			onRename: vi.fn(),
			onInitiativeStatChange: vi.fn()
		});

		expect(
			(screen.getByRole('textbox', { name: 'NPC type name: Guard' }) as HTMLInputElement).disabled
		).toBe(true);
		expect(
			(screen.getByRole('spinbutton', { name: 'Initiative stat for Guard' }) as HTMLInputElement)
				.disabled
		).toBe(true);
	});
});

import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChallengeCreature, StableId } from '#lib/challenge';
import CreatureEditor from './CreatureEditor.svelte';

afterEach(cleanup);

const creature: ChallengeCreature = {
	id: '00000000-0000-4000-8000-000000000013' as StableId,
	kind: 'character',
	name: 'Aria',
	factionId: '00000000-0000-4000-8000-000000000002' as StableId,
	isHidden: false,
	turns: []
};

function renderEditor(options: { isChallengeRunning: boolean; isVisibilityConfigurable: boolean }) {
	const onVisibilityChange = vi.fn();
	render(CreatureEditor, {
		creature,
		name: 'Aria',
		characterName: 'Aria',
		setupIssues: [],
		issuePath: '$.creatures[0]',
		npcTypes: [],
		targetTurns: [],
		siblingCount: () => 0,
		canManageCreaturesAndTurns: false,
		isConfigurable: false,
		isInFaction: false,
		isTurnConfigurable: () => false,
		...options,
		onVisibilityChange,
		onNpcTypeChange: () => true,
		onCharacterNameChange: vi.fn(),
		onCharacterInitiativeStatChange: vi.fn(),
		onNpcIdentifierChange: vi.fn(),
		onTurnChange: vi.fn(),
		onAddTurn: vi.fn(),
		onRemoveTurn: vi.fn()
	});
	return onVisibilityChange;
}

describe('creature visibility checkbox', () => {
	it('is labeled "Start hidden" before the challenge is running', () => {
		renderEditor({ isChallengeRunning: false, isVisibilityConfigurable: true });

		expect(screen.getByRole('checkbox', { name: 'Start hidden Aria' })).toBeTruthy();
		expect(screen.queryByRole('checkbox', { name: 'Is hidden Aria' })).toBeNull();
	});

	it('is labeled "Is hidden" once the challenge is running', () => {
		renderEditor({ isChallengeRunning: true, isVisibilityConfigurable: true });

		expect(screen.getByRole('checkbox', { name: 'Is hidden Aria' })).toBeTruthy();
		expect(screen.queryByRole('checkbox', { name: 'Start hidden Aria' })).toBeNull();
	});

	it('stays editable while the rest of the creature is locked', async () => {
		const onVisibilityChange = renderEditor({
			isChallengeRunning: true,
			isVisibilityConfigurable: true
		});

		expect(
			(screen.getByRole('textbox', { name: 'Character name: Aria' }) as HTMLInputElement).disabled
		).toBe(true);
		const checkbox = screen.getByRole('checkbox', { name: 'Is hidden Aria' }) as HTMLInputElement;
		expect(checkbox.disabled).toBe(false);
		await fireEvent.click(checkbox);
		expect(onVisibilityChange).toHaveBeenCalledWith(creature.id, true);
	});

	it('is disabled when visibility is not configurable', () => {
		renderEditor({ isChallengeRunning: false, isVisibilityConfigurable: false });

		expect(
			(screen.getByRole('checkbox', { name: 'Start hidden Aria' }) as HTMLInputElement).disabled
		).toBe(true);
	});
});

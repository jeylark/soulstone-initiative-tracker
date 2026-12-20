import { IDBFactory } from 'fake-indexeddb';
import { cleanup, fireEvent, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import { saveChallengeToLibrary } from '#lib/data';
import {
	createSetupChallenge,
	createSpawnEditChallenge,
	renderSetup,
	setRelativeTarget
} from '#routes/challenges';

const { mockedPage, mockedGoto } = vi.hoisted(() => ({
	mockedPage: { params: {} as Record<string, string> },
	mockedGoto: vi.fn()
}));

vi.mock('$app/state', () => ({ page: mockedPage }));
vi.mock('$app/navigation', () => ({ goto: mockedGoto }));

afterEach(() => {
	cleanup();
	sessionStorage.clear();
	vi.restoreAllMocks();
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

beforeEach(async () => {
	vi.stubGlobal('indexedDB', new IDBFactory());
	vi.stubGlobal(
		'ResizeObserver',
		class implements ResizeObserver {
			observe(): void {}
			unobserve(): void {}
			disconnect(): void {}
		}
	);
	const challenge = createSetupChallenge();
	await saveChallengeToLibrary(challenge);
	mockedPage.params = { challengeId: challenge.id };
});

describe('new challenge setup', () => {
	it('groups faction properties with its creature list', async () => {
		await renderSetup();

		const faction = screen.getByRole('group', { name: 'Players' });
		const factionContent = faction.querySelector('.faction-editor-content');
		expect(factionContent).not.toBeNull();
		expect(
			within(factionContent as HTMLElement).getByRole('textbox', {
				name: 'Faction name: Players'
			})
		).toBeTruthy();
		expect(
			within(factionContent as HTMLElement).getByRole('button', { name: 'Add Player' })
		).toBeTruthy();
	});

	it('collapses a creature inside a faction without collapsing the faction', async () => {
		await renderSetup();
		const faction = screen.getByRole('group', { name: 'Players' });
		await fireEvent.click(within(faction).getByRole('button', { name: 'Add Player' }));
		await fireEvent.click(within(faction).getByRole('button', { name: 'Add Player' }));

		await fireEvent.click(within(faction).getByRole('button', { name: 'Collapse Player 1' }));

		expect(within(faction).getByRole('button', { name: 'Expand Player 1' })).toBeTruthy();
		expect(within(faction).queryByRole('textbox', { name: /Player 1/ })).toBeNull();
		expect(within(faction).getByRole('button', { name: 'Collapse Player 2' })).toBeTruthy();
		expect(within(faction).getByRole('textbox', { name: /Player 2/ })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Collapse Players' })).toBeTruthy();
	});

	it('lays out creatures in a wrapping container within each faction', async () => {
		await renderSetup();

		const faction = screen.getByRole('group', { name: 'Players' });
		await fireEvent.click(within(faction).getByRole('button', { name: 'Add Player' }));

		const player = within(faction).getByRole('group', { name: 'Player 1' });
		const creatureContainer = player.closest<HTMLElement>('.flex-container');
		const factionContainer = faction.closest<HTMLElement>('.flex-container');
		expect(creatureContainer).not.toBeNull();
		expect(factionContainer).not.toBeNull();
		expect(creatureContainer).not.toBe(factionContainer);
		expect(creatureContainer?.style.display).toBe('flex');
		expect(creatureContainer?.style.flexWrap).toBe('wrap');
	});

	it('locks faction configuration and removal while allowing creature additions', async () => {
		await saveChallengeToLibrary(createSpawnEditChallenge());
		await renderSetup();

		const players = screen.getByRole('group', { name: 'Players' });
		const heading = screen.getByRole('heading', { level: 3, name: 'Players' });
		const playersCard = players.closest('.card');
		expect(playersCard).not.toBeNull();
		expect(heading.closest('.card')).toBe(playersCard);
		expect(heading.classList.contains('card-header--medium')).toBe(true);
		expect(playersCard?.classList.contains('card--compact')).toBe(true);
		expect(
			(screen.getByRole('textbox', { name: 'Faction name: Players' }) as HTMLInputElement).matches(
				':disabled'
			)
		).toBe(true);
		expect(
			(
				within(players.closest('.card') as HTMLElement).getByRole('button', {
					name: 'Remove faction Players'
				}) as HTMLButtonElement
			).disabled
		).toBe(true);
		expect(
			(within(players).getByRole('button', { name: 'Add Player' }) as HTMLButtonElement).disabled
		).toBe(false);

		await fireEvent.click(within(players).getByRole('button', { name: 'Add Player' }));
		const player = within(players).getByRole('group', { name: 'Player 1' });
		expect(
			(
				within(player.closest('.card') as HTMLElement).getByRole('button', {
					name: 'Remove Player 1'
				}) as HTMLButtonElement
			).disabled
		).toBe(false);
	});

	it('renders the unassigned creature list without inventing a faction or faction actions', async () => {
		const challenge = createSetupChallenge();
		challenge.creatures = [
			{
				id: createUuid(),
				kind: 'character',
				name: 'Orphan',
				factionId: createUuid(),
				isHidden: false,
				turns: [{ id: createUuid(), initiative: { kind: 'roll', mode: 'manual' } }]
			}
		];
		await saveChallengeToLibrary(challenge);
		await renderSetup();
		const unassignedCreatures = screen.getByRole('region', { name: 'Unassigned creatures' });
		const group = within(unassignedCreatures);
		const orphan = group.getByRole('group', { name: 'Orphan' });
		expect(orphan).toBeTruthy();
		const creatureContainer = orphan.closest<HTMLElement>('.flex-container');
		expect(creatureContainer).not.toBeNull();
		expect(unassignedCreatures.contains(creatureContainer)).toBe(true);
		expect(group.queryByRole('button', { name: 'Add Player' })).toBeNull();
		expect(group.queryByRole('button', { name: /Remove faction/ })).toBeNull();
		expect(group.queryByRole('textbox', { name: /Faction name/ })).toBeNull();
	});

	it('prefers unused faction colors and marks reused colors invalid', async () => {
		await renderSetup();

		const playersColors = screen.getByRole('group', { name: 'Faction color for Players' });
		const enemiesColors = screen.getByRole('group', { name: 'Faction color for Enemies' });
		for (const name of [
			'Sapphire',
			'Vermilion',
			'Slate',
			'Amber',
			'Violet',
			'Teal',
			'Magenta',
			'Gold'
		]) {
			expect(within(playersColors).getByRole('radio', { name })).toBeTruthy();
		}
		expect(
			(within(playersColors).getByRole('radio', { name: 'Sapphire' }) as HTMLInputElement).checked
		).toBe(true);
		expect(
			(within(enemiesColors).getByRole('radio', { name: 'Vermilion' }) as HTMLInputElement).checked
		).toBe(true);

		await fireEvent.click(screen.getByRole('button', { name: 'Add Faction' }));
		const factionColors = screen.getByRole('group', {
			name: 'Faction color for Faction 1'
		});
		expect(
			(within(factionColors).getByRole('radio', { name: 'Slate' }) as HTMLInputElement).checked
		).toBe(true);

		await fireEvent.click(within(factionColors).getByRole('radio', { name: 'Sapphire' }));
		expect(
			(within(factionColors).getByRole('radio', { name: 'Sapphire' }) as HTMLInputElement).checked
		).toBe(true);
		expect(
			(within(playersColors).getByRole('radio', { name: 'Sapphire' }) as HTMLInputElement).checked
		).toBe(true);
		expect(within(enemiesColors).queryByRole('alert')).toBeNull();
		for (const colors of [playersColors, factionColors]) {
			const errorId = colors.getAttribute('aria-describedby');
			expect(errorId).toBeTruthy();
			expect(document.getElementById(errorId ?? '')?.textContent).toContain(
				'Faction colors must be unique.'
			);
		}
		expect(enemiesColors.getAttribute('aria-describedby')).toBeNull();

		for (let index = 0; index < 8; index += 1) {
			await fireEvent.click(screen.getByRole('button', { name: 'Add Faction' }));
		}
		const selectedColors = screen
			.getAllByRole('group', { name: /Faction color for/ })
			.map((group) => group.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value);
		expect(new Set(selectedColors).size).toBeLessThan(selectedColors.length);
	});

	it('confirms removing a faction and its creatures', async () => {
		await renderSetup();

		const factionPanel = screen.getByRole('group', { name: 'Players' });
		await fireEvent.click(within(factionPanel).getByRole('button', { name: 'Add Player' }));
		const player = within(factionPanel).getByRole('group', { name: 'Player 1' });
		const enemiesPanel = screen.getByRole('group', { name: 'Enemies' });
		await fireEvent.click(within(enemiesPanel).getByRole('button', { name: 'Add Player' }));
		const enemyPlayer = within(enemiesPanel).getByRole('group', { name: 'Player 2' });
		await setRelativeTarget('Player 2', 'Turn 1', 'before', 'Player 1 - Turn 1');
		expect(
			within(player.closest('.card') as HTMLElement)
				.getByRole('button', { name: 'Remove Player 1' })
				.classList.contains('action-control--danger')
		).toBe(true);

		const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(false);
		const removeFactionButton = within(factionPanel.closest('.card') as HTMLElement).getByRole(
			'button',
			{
				name: 'Remove faction Players'
			}
		);
		expect(removeFactionButton.classList.contains('action-control--danger')).toBe(true);
		expect(removeFactionButton.getAttribute('title')).toBe('Remove faction');
		await fireEvent.click(removeFactionButton);
		expect(confirmation).toHaveBeenCalledWith(expect.stringContaining('Remove faction "Players"'));
		expect(confirmation).toHaveBeenCalledWith(expect.stringContaining('1 creature'));
		expect(confirmation).toHaveBeenCalledWith(expect.stringContaining('1 dependent turn'));
		expect(player).toBeTruthy();
		expect(within(enemyPlayer).getByRole('group', { name: 'Turn 1' })).toBeTruthy();

		confirmation.mockReturnValue(true);
		await fireEvent.click(
			within(factionPanel.closest('.card') as HTMLElement).getByRole('button', {
				name: 'Remove faction Players'
			})
		);
		expect(screen.queryByRole('group', { name: 'Players' })).toBeNull();
		expect(screen.queryByRole('group', { name: 'Player 1' })).toBeNull();
		expect(within(enemyPlayer).queryByRole('group', { name: 'Turn 1' })).toBeNull();
	});
});

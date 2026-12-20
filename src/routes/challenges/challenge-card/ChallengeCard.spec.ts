import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Challenge, StableId } from '#lib/challenge';
import { createSetupChallenge } from '#routes/challenges';
import ChallengeCard from './ChallengeCard.svelte';

afterEach(() => {
	cleanup();
});

const factionId = '00000000-0000-4000-8000-000000000002' as StableId;
const goblinTypeId = '00000000-0000-4000-8000-000000000010' as StableId;

function createDetailedChallenge(): Challenge {
	return {
		...createSetupChallenge(),
		name: 'Ashen Company',
		updatedAt: new Date('2026-03-04T12:30:00.000Z'),
		npcTypes: [
			{ id: goblinTypeId, name: 'Goblin', initiativeStat: 2 },
			{ id: '00000000-0000-4000-8000-000000000011' as StableId, name: 'Ogre', initiativeStat: 1 }
		],
		creatures: [
			{
				id: '00000000-0000-4000-8000-000000000020' as StableId,
				kind: 'character',
				name: 'Mira',
				factionId,
				isHidden: false,
				turns: []
			},
			{
				id: '00000000-0000-4000-8000-000000000021' as StableId,
				kind: 'character',
				name: 'Tobin',
				factionId,
				isHidden: false,
				turns: []
			},
			{
				id: '00000000-0000-4000-8000-000000000022' as StableId,
				kind: 'npc',
				creatureTypeId: goblinTypeId,
				identifier: 'Goblin A',
				factionId,
				isHidden: false,
				turns: []
			}
		]
	};
}

/** Returns the roster shown on desktop widths. */
function getFullRoster(): HTMLElement {
	const roster = document.querySelector<HTMLElement>('.roster-full');
	if (!roster) throw new Error('Missing full roster');
	return roster;
}

/** Returns the disclosure shown on mobile widths. */
function getCompactRoster(): HTMLDetailsElement {
	const roster = document.querySelector<HTMLDetailsElement>('details.roster-compact');
	if (!roster) throw new Error('Missing compact roster');
	return roster;
}

/** Returns the summary of the mobile roster disclosure. */
function getCompactSummary(): HTMLElement {
	const summary = getCompactRoster().querySelector<HTMLElement>('summary');
	if (!summary) throw new Error('Missing compact summary');
	return summary;
}

describe('ChallengeCard', () => {
	it('fills the height of its layout cell', () => {
		render(ChallengeCard, {
			challenge: createSetupChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});

		const card = screen.getByRole('heading', { name: 'Untitled challenge' }).closest('.card');
		expect(card?.classList.contains('card--full-height')).toBe(true);
	});

	it('has no collapse toggle and keeps its body visible', () => {
		render(ChallengeCard, {
			challenge: createSetupChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});

		expect(screen.queryByRole('button', { name: /^(Collapse|Expand)\b/ })).toBeNull();
		expect(screen.getByRole('region', { name: 'Untitled challenge' })).toBeTruthy();
	});

	it('ignores a stale collapsed key left in sessionStorage', () => {
		const challenge = createSetupChallenge();
		sessionStorage.setItem(
			'soulstone-collapsed-cards',
			JSON.stringify([`challenge-${challenge.id}`])
		);
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		expect(screen.getByRole('region', { name: 'Untitled challenge' })).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Load Untitled challenge' })).toBeTruthy();
		sessionStorage.clear();
	});

	it('marks a challenge with a generated order as running and uses the accent color', () => {
		const challenge = createSetupChallenge();
		challenge.runState = { initiativeResults: {}, generatedTurnOrder: [{ kind: 'spawn' }] };
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		const status = screen.getByText('Running');
		const card = status.closest<HTMLElement>('.card');
		expect(card?.classList.contains('card--accented')).toBe(true);
		expect(card?.classList.contains('card--muted')).toBe(false);
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe('var(--color-accent)');
	});

	it('marks a challenge without a generated order as not running and uses the warning color', () => {
		const challenge = createSetupChallenge();
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		const status = screen.getByText('Not running');
		const card = status.closest<HTMLElement>('.card');
		expect(card?.classList.contains('card--accented')).toBe(true);
		expect(card?.classList.contains('card--muted')).toBe(false);
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe('var(--color-warning)');
	});

	it.each([false, true])(
		'marks a finished challenge as finished and muted with generated order: %s',
		(hasGeneratedOrder) => {
			const challenge = createSetupChallenge();
			challenge.isFinished = true;
			if (hasGeneratedOrder) {
				challenge.runState = { initiativeResults: {}, generatedTurnOrder: [{ kind: 'spawn' }] };
			}
			render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

			const card = screen.getByText('Finished').closest<HTMLElement>('.card');
			expect(card?.classList.contains('card--muted')).toBe(true);
			expect(card?.style.getPropertyValue('--card-accent-color')).toBe('#808080');
			expect(screen.queryByText('Running')).toBeNull();
			expect(screen.queryByText('Not running')).toBeNull();
			expect(screen.getByRole('link', { name: 'Load Untitled challenge' })).toBeTruthy();
			expect(
				screen.getByRole('button', { name: 'Copy Untitled challenge' }).hasAttribute('disabled')
			).toBe(false);
		}
	);

	it('does not count initiative results without a generated order as running', () => {
		const challenge = createSetupChallenge();
		challenge.runState = { initiativeResults: {} };
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		expect(screen.getByText('Not running')).toBeTruthy();
		expect(screen.queryByText('Running')).toBeNull();
	});

	it('shows the name, modified date, PCs, and NPCs in separate rows', () => {
		const challenge = createDetailedChallenge();
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		expect(screen.getByRole('heading', { level: 3, name: 'Ashen Company' })).toBeTruthy();
		const time = document.querySelector('time');
		expect(time?.getAttribute('datetime')).toBe('2026-03-04T12:30:00.000Z');
		expect(time?.textContent).toBe(challenge.updatedAt.toLocaleDateString());
		expect(screen.queryByText('Last modified')).toBeNull();
		expect(screen.getByRole('link', { name: 'Load Ashen Company' })).toBeTruthy();

		const full = within(getFullRoster());
		const characters = within(full.getByRole('list', { name: 'PCs' }));
		expect(characters.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
			'Mira',
			'Tobin'
		]);
		const npcTypes = within(full.getByRole('list', { name: 'NPCs' }));
		expect(npcTypes.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
			'Goblin',
			'Ogre'
		]);

		expect(
			time?.parentElement?.contains(screen.getByRole('link', { name: 'Load Ashen Company' }))
		).toBe(true);
		expect(time?.parentElement?.firstElementChild).toBe(time);
		expect(full.getByRole('list', { name: 'PCs' }).parentElement?.parentElement?.tagName).toBe(
			'DIV'
		);
		expect(full.getByRole('list', { name: 'NPCs' }).parentElement?.parentElement?.tagName).toBe(
			'DIV'
		);
	});

	it('falls back for an unnamed challenge without characters or NPC types', () => {
		render(ChallengeCard, {
			challenge: createSetupChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});

		expect(screen.getByRole('heading', { level: 3, name: 'Untitled challenge' })).toBeTruthy();
		expect(screen.queryByRole('list')).toBeNull();
		expect(within(getFullRoster()).getAllByText('None')).toHaveLength(2);
		expect(getCompactSummary().textContent?.trim()).toBe('0 PCs, 0 NPC types');
	});

	it('offers a Load link to the challenge', () => {
		const challenge = createDetailedChallenge();
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		const load = screen.getByRole('link', { name: 'Load Ashen Company' });
		expect(load.textContent?.trim()).toBe('Load');
		expect(load.getAttribute('href')).toBe(`/challenges/${challenge.id}`);
		const group = load.closest('.action-control-group');
		expect(group).not.toBeNull();
		expect(
			screen.getByRole('button', { name: 'Copy Ashen Company' }).closest('.action-control-group')
		).toBe(group);
	});

	it('offers a Copy button and calls the parent action', async () => {
		const onCopy = vi.fn();
		render(ChallengeCard, {
			challenge: createDetailedChallenge(),
			isCopyDisabled: false,
			onCopy
		});

		await fireEvent.click(screen.getByRole('button', { name: 'Copy Ashen Company' }));

		expect(onCopy).toHaveBeenCalledOnce();
	});

	it('disables Copy while another library action is active', () => {
		render(ChallengeCard, {
			challenge: createDetailedChallenge(),
			isCopyDisabled: true,
			onCopy: vi.fn()
		});

		expect(
			screen.getByRole('button', { name: 'Copy Ashen Company' }).hasAttribute('disabled')
		).toBe(true);
	});

	it('summarizes the PC and NPC type counts in a closed mobile disclosure', () => {
		render(ChallengeCard, {
			challenge: createDetailedChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});

		expect(getCompactSummary().textContent?.trim()).toBe('2 PCs, 2 NPC types');
		expect(getCompactRoster().open).toBe(false);
	});

	it('uses singular wording for a single PC and NPC type', () => {
		const challenge = createDetailedChallenge();
		challenge.npcTypes = challenge.npcTypes.slice(0, 1);
		challenge.creatures = challenge.creatures.slice(0, 1);
		render(ChallengeCard, { challenge, isCopyDisabled: false, onCopy: vi.fn() });

		expect(getCompactSummary().textContent?.trim()).toBe('1 PC, 1 NPC type');
	});

	it('lists every PC name and NPC type name inside the mobile disclosure', () => {
		render(ChallengeCard, {
			challenge: createDetailedChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});

		const compact = getCompactRoster();
		expect([...compact.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
			'Mira',
			'Tobin',
			'Goblin',
			'Ogre'
		]);
		const labels = [...compact.querySelectorAll('ul')].map(
			(list) => document.getElementById(list.getAttribute('aria-labelledby') ?? '')?.textContent
		);
		expect(labels).toEqual(['PCs', 'NPCs']);
	});

	it('puts mobile roster disclosures in the same native exclusive group', () => {
		const second = { ...createDetailedChallenge(), id: crypto.randomUUID() as StableId };
		render(ChallengeCard, {
			challenge: createDetailedChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});
		render(ChallengeCard, { challenge: second, isCopyDisabled: false, onCopy: vi.fn() });

		const [firstRoster, secondRoster] =
			document.querySelectorAll<HTMLDetailsElement>('details.roster-compact');
		expect(firstRoster.getAttribute('name')).toBe('challenge-roster');
		expect(secondRoster.getAttribute('name')).toBe(firstRoster.getAttribute('name'));
	});

	it('keeps Load and Copy outside the disclosure', () => {
		render(ChallengeCard, {
			challenge: createDetailedChallenge(),
			isCopyDisabled: false,
			onCopy: vi.fn()
		});

		const details = getCompactRoster();
		expect(details.contains(screen.getByRole('link', { name: 'Load Ashen Company' }))).toBe(false);
		expect(details.contains(screen.getByRole('button', { name: 'Copy Ashen Company' }))).toBe(
			false
		);
	});

	it('hides the compact roster at desktop widths and the full roster at mobile widths', () => {
		const css = readFileSync('src/routes/challenges/challenge-card/ChallengeCard.svelte', 'utf8');

		expect(css).toMatch(/@media \(max-width: 759px\)[\s\S]*\.roster-full[\s\S]*display: none/);
		expect(css).toMatch(/@media \(min-width: 760px\)[\s\S]*\.roster-compact[\s\S]*display: none/);
	});
});

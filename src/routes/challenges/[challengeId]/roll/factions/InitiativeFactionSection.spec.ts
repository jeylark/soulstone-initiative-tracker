import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { StableId } from '#lib/data';
import type { TurnDisplay } from '#lib/challenge';
import { createSetupChallenge } from '#routes/challenges';
import InitiativeFactionSection from './InitiativeFactionSection.svelte';

beforeEach(() => {
	vi.stubGlobal(
		'ResizeObserver',
		class implements ResizeObserver {
			observe(): void {}
			unobserve(): void {}
			disconnect(): void {}
			takeRecords(): ResizeObserverEntry[] {
				return [];
			}
		}
	);
	vi.stubGlobal('requestAnimationFrame', () => 1);
	vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

it('uses the generic FlexContainer for initiative turn items', () => {
	const source = readFileSync(
		'src/routes/challenges/[challengeId]/roll/factions/InitiativeFactionSection.svelte',
		'utf8'
	);
	expect(source).not.toMatch(/@media[^{]*759px/);
	expect(source).not.toMatch(/persistenceKey=\{`roll-turn-/);
	expect(source).toMatch(
		/<FlexContainer\s+minItemWidth="8rem"\s+minItemWidthProbeSelector="\.initiative-roll-controls, \.form-field"\s+gap="12px"\s*>[\s\S]*<\/FlexContainer>/
	);
	expect(source).not.toMatch(/variant\s*=/);
});

it('renders one named, non-scrolling region for the faction', () => {
	const challenge = createSetupChallenge();
	const faction = { ...challenge.factions[0], name: 'Enemies' };

	const { container } = render(InitiativeFactionSection, {
		faction,
		creatures: [
			{
				id: '00000000-0000-4000-8000-000000000011' as StableId,
				kind: 'character',
				name: 'Aria',
				factionId: faction.id,
				isHidden: false,
				turns: [
					{
						id: '00000000-0000-4000-8000-000000000006' as StableId,
						initiative: { kind: 'roll', mode: 'manual' }
					}
				]
			}
		],
		turnDisplayLookup: new Map<StableId, TurnDisplay>(),
		missingInitiativeTurnIds: new Set<StableId>(),
		initiativeResults: {},
		initiativeInputs: {},
		isInvalidInput: () => false,
		canRoll: () => false,
		isInputLocked: () => false,
		isRollLocked: () => false,
		onInput: vi.fn(),
		onRoll: vi.fn()
	});

	expect(screen.getByRole('region', { name: 'Enemies' }).hasAttribute('tabindex')).toBe(false);
	expect(screen.getByRole('heading', { level: 3, name: 'Enemies' })).toBeTruthy();
	expect(container.querySelector('.flex-container')).toBeTruthy();
});

it('collapses the faction section and stores the state under the faction ID', async () => {
	sessionStorage.clear();
	const challenge = createSetupChallenge();
	const faction = { ...challenge.factions[0], name: 'Enemies' };

	render(InitiativeFactionSection, {
		faction,
		creatures: [
			{
				id: '00000000-0000-4000-8000-000000000011' as StableId,
				kind: 'character',
				name: 'Aria',
				factionId: faction.id,
				isHidden: false,
				turns: [
					{
						id: '00000000-0000-4000-8000-000000000006' as StableId,
						initiative: { kind: 'roll', mode: 'manual' }
					}
				]
			}
		],
		turnDisplayLookup: new Map<StableId, TurnDisplay>(),
		missingInitiativeTurnIds: new Set<StableId>(),
		initiativeResults: {},
		initiativeInputs: {},
		isInvalidInput: () => false,
		canRoll: () => false,
		isInputLocked: () => false,
		isRollLocked: () => false,
		onInput: vi.fn(),
		onRoll: vi.fn()
	});

	await fireEvent.click(screen.getByRole('button', { name: 'Collapse Enemies' }));

	expect(screen.queryByRole('region', { name: 'Enemies' })).toBeNull();
	expect(sessionStorage.getItem('soulstone-collapsed-cards')).toContain(
		`roll-faction-${faction.id}`
	);
	sessionStorage.clear();
});

import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NewChallengeCard from './NewChallengeCard.svelte';

afterEach(() => {
	cleanup();
});

describe('NewChallengeCard', () => {
	it('shows a create button inside a titled card that calls onCreate', async () => {
		const onCreate = vi.fn();
		render(NewChallengeCard, { isDisabled: false, isCreating: false, onCreate });

		expect(screen.getByRole('heading', { level: 3, name: 'New challenge' })).toBeTruthy();
		expect(
			screen
				.getByRole('heading', { name: 'New challenge' })
				.parentElement?.classList.contains('card--full-height')
		).toBe(true);
		await fireEvent.click(screen.getByRole('button', { name: 'Create new challenge' }));
		expect(onCreate).toHaveBeenCalledOnce();
	});

	it('disables the button and shows progress while creating', () => {
		render(NewChallengeCard, { isDisabled: true, isCreating: true, onCreate: vi.fn() });

		const button = screen.getByRole('button', { name: 'Creating…' }) as HTMLButtonElement;
		expect(button.disabled).toBe(true);
	});

	it('has no collapse toggle and keeps its body visible', () => {
		render(NewChallengeCard, { isDisabled: false, isCreating: false, onCreate: vi.fn() });

		expect(screen.queryByRole('button', { name: /^(Collapse|Expand)\b/ })).toBeNull();
		expect(screen.getByRole('region', { name: 'New challenge' })).toBeTruthy();
	});

	it('ignores a stale collapsed key left in sessionStorage', () => {
		sessionStorage.setItem('soulstone-collapsed-cards', JSON.stringify(['challenges-new']));
		render(NewChallengeCard, { isDisabled: false, isCreating: false, onCreate: vi.fn() });

		expect(screen.getByRole('region', { name: 'New challenge' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Create new challenge' })).toBeTruthy();
		sessionStorage.clear();
	});
});

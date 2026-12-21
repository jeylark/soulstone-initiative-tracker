import { readFileSync } from 'node:fs';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ViewPage from './ViewPage.svelte';

afterEach(() => {
	cleanup();
});

const children = createRawSnippet(() => ({ render: () => '<p>View content</p>' }));
const actions = createRawSnippet(() => ({ render: () => '<button>Title action</button>' }));

describe('ViewPage', () => {
	it('uses no top padding and 16px of bottom padding', () => {
		const { container } = render(ViewPage, { title: 'Saved challenges', children });

		expect(container.querySelector('section')).not.toBeNull();
		const source = readFileSync('src/lib/components/layout/ViewPage.svelte', 'utf8');
		expect(source).toMatch(/section\s*\{[^}]*padding-block:\s*0\s+16px\s*;/s);
	});

	it('sizes the heading with clamp(18px, 3vw, 28px)', () => {
		const { container } = render(ViewPage, { title: 'Saved challenges', children });

		expect(container.querySelector('h1')).not.toBeNull();
		const source = readFileSync('src/lib/components/layout/ViewPage.svelte', 'utf8');
		expect(source).toMatch(
			/h1\s*\{[^}]*font-size:\s*clamp\(\s*18px\s*,\s*3vw\s*,\s*28px\s*\)\s*;/s
		);
		expect(source).not.toMatch(/clamp\(\s*28px\s*,\s*6vw\s*,\s*48px\s*\)/);
	});

	it('uses no top margin and a 10px bottom margin on the heading row', () => {
		const { container } = render(ViewPage, { title: 'Saved challenges', children });

		expect(container.querySelector('.view-page-heading')).not.toBeNull();
		const source = readFileSync('src/lib/components/layout/ViewPage.svelte', 'utf8');
		expect(source).toMatch(/\.view-page-heading\s*\{[^}]*margin-block:\s*0\s+10px\s*;/s);
	});

	it('keeps the heading visible in the document', () => {
		render(ViewPage, { title: 'Saved challenges', children });

		const heading = screen.getByRole('heading', { level: 1, name: 'Saved challenges' });
		expect(heading.hidden).toBe(false);
		expect(heading.getAttribute('aria-hidden')).toBeNull();
	});

	it('renders the title, children, and shared document title', () => {
		render(ViewPage, { title: 'Saved challenges', children });

		expect(screen.getByRole('heading', { level: 1, name: 'Saved challenges' })).toBeTruthy();
		expect(screen.getByText('View content')).toBeTruthy();
		expect(document.title).toBe('Saved challenges | Soulstone Initiative Tracker');
	});

	it('renders optional actions alongside the page title', () => {
		render(ViewPage, { title: 'Saved challenges', children, actions });

		const heading = screen.getByRole('heading', { level: 1, name: 'Saved challenges' });
		const action = screen.getByRole('button', { name: 'Title action' });
		expect(action.closest('.view-page-heading')).toBe(heading.closest('.view-page-heading'));
	});

	it('publishes the title and actions to the shared page header', async () => {
		const header = { setContent: vi.fn(), clearContent: vi.fn() };
		const { unmount } = render(ViewPage, {
			props: { title: 'Saved challenges', children, actions },
			context: new Map([['app-header-title', header]])
		});

		await waitFor(() =>
			expect(header.setContent).toHaveBeenCalledWith({ title: 'Saved challenges', actions })
		);
		expect(screen.queryByRole('heading', { level: 1, name: 'Saved challenges' })).toBeNull();
		const content = header.setContent.mock.calls[0]?.[0];
		unmount();
		expect(header.clearContent).toHaveBeenCalledWith(content);
	});
});

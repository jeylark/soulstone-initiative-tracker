import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import Card from './Card.svelte';

afterEach(() => {
	cleanup();
});

const children = createRawSnippet(() => ({ render: () => '<p>Card content</p>' }));

describe('Card', () => {
	it.each([
		{ insets: {}, expectedTop: '0px', expectedBottom: '0px' },
		{ insets: { scrollbarInsetTop: 32 }, expectedTop: '32px', expectedBottom: '0px' },
		{ insets: { scrollbarInsetBottom: 24 }, expectedTop: '0px', expectedBottom: '24px' },
		{
			insets: { scrollbarInsetTop: 32, scrollbarInsetBottom: 24 },
			expectedTop: '32px',
			expectedBottom: '24px'
		},
		{
			insets: { scrollbarInsetTop: -10, scrollbarInsetBottom: -20 },
			expectedTop: '0px',
			expectedBottom: '0px'
		}
	])(
		'sets independent scrollbar insets to $expectedTop and $expectedBottom',
		({ insets, expectedTop, expectedBottom }) => {
			render(Card, { title: 'Card title', children, ...insets });
			const body = screen.getByRole('region', { name: 'Card title' });
			expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe(expectedTop);
			expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe(expectedBottom);
		}
	);

	it('updates the body clearance when its props change', async () => {
		const { rerender } = render(Card, {
			title: 'Card title',
			children,
			scrollbarInsetTop: 32,
			scrollbarInsetBottom: 0
		});
		const body = screen.getByRole('region', { name: 'Card title' });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('32px');
		await rerender({ scrollbarInsetTop: 0, scrollbarInsetBottom: 16 });
		expect(body.style.getPropertyValue('--card-scrollbar-inset-top')).toBe('0px');
		expect(body.style.getPropertyValue('--card-scrollbar-inset-bottom')).toBe('16px');
	});

	it('reserves clearance with the body margin rather than inside its content', () => {
		render(Card, { title: 'Card title', children });
		expect(screen.getByRole('region', { name: 'Card title' }).classList.contains('card-body')).toBe(
			true
		);
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(
			/\.card-body\s*\{[^}]*margin-block-start:\s*calc\(-12px\s*\+\s*var\(--card-scrollbar-inset-top\)\)/s
		);
		expect(source).toMatch(
			/\.card-body\s*\{[^}]*margin-block-end:\s*calc\(-4px\s*\+\s*var\(--card-scrollbar-inset-bottom\)\)/s
		);
	});

	it('removes the title gap and the top body padding that the scrollbar inset already replaces', () => {
		render(Card, { title: 'Card title', hasOverlayAction: true, children });
		expect(
			screen.getByRole('heading', { name: 'Card title' }).closest('.card--overlay-action')
		).not.toBeNull();
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(
			/\.card--overlay-action\s*>\s*\.card-header\s*\{[^}]*margin-block-end:\s*0/s
		);
		expect(source).toMatch(
			/\.card-body\s*\{[^}]*padding-block-start:\s*calc\(8px\s*-\s*min\(8px,\s*var\(--card-scrollbar-inset-top\)\)\)/s
		);
	});

	it('keeps its title outside a named, non-focusable body', () => {
		render(Card, { title: 'Card title', children });

		const heading = screen.getByRole('heading', { name: 'Card title' });
		const body = screen.getByRole('region', { name: 'Card title' });
		expect(body.classList.contains('card-body')).toBe(true);
		expect(body.hasAttribute('tabindex')).toBe(false);
		expect(body.getAttribute('aria-labelledby')).toBe(heading.id);
		expect(body.contains(screen.getByText('Card content'))).toBe(true);
		expect(body.contains(heading)).toBe(false);
		expect(body.parentElement).toBe(heading.parentElement);
		expect(heading.parentElement?.classList.contains('card--full-height')).toBe(false);
	});

	it('grows with its content, without a height cap, scrolling body, or focus stop', () => {
		render(Card, { title: 'Card title', children });
		const card = screen.getByRole('heading', { name: 'Card title' }).parentElement;
		expect(card?.classList.contains('card')).toBe(true);
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/\.card\s*\{[^}]*box-sizing:\s*border-box/s);
		expect(source).toMatch(/\.card\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/s);
		expect(source).not.toMatch(/max-block-size/);
		expect(source).not.toMatch(/--card-viewport-height/);
		expect(source).not.toMatch(/overflow:\s*(?:auto|scroll)/);
		expect(source).not.toMatch(/\.card-body:focus-visible/);
		expect(source).not.toMatch(/unscrollable/i);
		expect(source).not.toMatch(/isScrollable/);
	});

	it('defines the mobile card padding token and applies it only to compact cards on mobile', () => {
		const appStyles = readFileSync('src/app.css', 'utf8');
		expect(appStyles).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*:root\s*\{[^}]*--mobile-card-padding:\s*8px\s*;/s
		);

		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/\.card--compact\s*\{\s*--card-padding:\s*12px\s*;\s*\}/s);
		expect(source).toMatch(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*\.card--compact\s*\{\s*--card-padding:\s*var\(--mobile-card-padding,\s*8px\)\s*;\s*\}\s*\}/s
		);
		expect(source.indexOf('@media (max-width: 759px)')).toBeGreaterThan(
			source.indexOf('.card--compact {')
		);
		expect(source.match(/--mobile-card-padding/g)).toHaveLength(1);
		expect(source).toMatch(/\.card\s*\{\s*--card-padding:\s*16px\s*;/s);
	});

	it('reduces large, medium, and small header sizes on mobile and keeps desktop and compact sizes', () => {
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(/\.card-header\s*\{[^}]*font-size:\s*var\(--card-header-size\)/s);
		expect(source).toMatch(/\.card--header-large\s*\{\s*--card-header-size:\s*20px\s*;/s);
		expect(source).toMatch(/\.card--header-medium\s*\{\s*--card-header-size:\s*17px\s*;/s);
		expect(source).toMatch(/\.card--header-small\s*\{\s*--card-header-size:\s*15px\s*;/s);
		expect(source).toMatch(/\.card--header-compact\s*\{\s*--card-header-size:\s*14px\s*;\s*\}/s);

		const mobileBlock = source.match(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*\.card--header-large\s*\{[^@]*?\r?\n\t\}\r?\n/s
		)?.[0];
		expect(mobileBlock).toBeDefined();
		expect(mobileBlock).toMatch(/\.card--header-large\s*\{\s*--card-header-size:\s*18px\s*;\s*\}/s);
		expect(mobileBlock).toMatch(
			/\.card--header-medium\s*\{\s*--card-header-size:\s*15px\s*;\s*\}/s
		);
		expect(mobileBlock).toMatch(/\.card--header-small\s*\{\s*--card-header-size:\s*13px\s*;\s*\}/s);
		expect(mobileBlock).not.toMatch(/\.card--header-compact/);
		expect(source.indexOf(mobileBlock ?? '')).toBeGreaterThan(
			source.indexOf('.card--header-compact {')
		);
	});

	it('leaves 8px between the item above and the title that overhangs the top border', () => {
		const { container } = render(Card, { title: 'Card title', headerSize: 'small', children });
		const card = container.querySelector('.card');
		expect(card?.classList.contains('card--titled')).toBe(true);
		expect(card?.classList.contains('card--header-small')).toBe(true);
		const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
		expect(source).toMatch(
			/\.card--titled\s*\{\s*margin-block-start:\s*calc\(var\(--card-header-size\)\s*\*\s*0\.6\s*\+\s*6px\)/s
		);
	});
	it('reserves the title overhang space on an untitled card only when asked', () => {
		const { container } = render(Card, {
			hasReservedTitleSpace: true,
			headerSize: 'small',
			children
		});
		const card = container.querySelector('.card');
		expect(card?.classList.contains('card--titled')).toBe(true);
		expect(card?.classList.contains('card--header-small')).toBe(true);
		expect(container.querySelector('.card-header')).toBeNull();
		cleanup();
		const plain = render(Card, { children }).container.querySelector('.card');
		expect(plain?.classList.contains('card--titled')).toBe(false);
	});

	it('reduces Setup h2 and h3 sizes on mobile and keeps desktop sizes', () => {
		const css = readFileSync(
			'src/routes/challenges/[challengeId]/setup/challenge-setup.css',
			'utf8'
		);
		expect(css).toMatch(/\.challenge-setup h2\s*\{[^}]*font-size:\s*20px\s*;/s);
		expect(css).toMatch(/\.challenge-setup h3\s*\{[^}]*font-size:\s*16px\s*;/s);
		const mobileBlock = css.match(
			/@media\s*\(max-width:\s*759px\)\s*\{\s*\.challenge-setup h2\s*\{[^@]*?\r?\n\}\r?\n/s
		)?.[0];
		expect(mobileBlock).toBeDefined();
		expect(mobileBlock).toMatch(/\.challenge-setup h2\s*\{\s*font-size:\s*18px\s*;\s*\}/s);
		expect(mobileBlock).toMatch(/\.challenge-setup h3\s*\{\s*font-size:\s*14px\s*;\s*\}/s);
	});

	it('gives cards with identical titles distinct accessible heading references', () => {
		render(Card, { title: 'Card title', children });
		render(Card, { title: 'Card title', children });
		const headings = screen.getAllByRole('heading', { name: 'Card title' });
		const bodies = screen.getAllByRole('region', { name: 'Card title' });
		expect(headings[0].id).not.toBe(headings[1].id);
		expect(bodies.map((body) => body.getAttribute('aria-labelledby'))).toEqual(
			headings.map((heading) => heading.id)
		);
	});

	it('renders its title and children with the requested heading level', () => {
		render(Card, { title: 'Card title', headingLevel: 'h3', children });

		expect(screen.getByRole('heading', { level: 3, name: 'Card title' })).toBeTruthy();
		expect(screen.getByText('Card content')).toBeTruthy();
	});

	it.each([
		{ variant: 'surface', spacing: 'standard' },
		{ variant: 'surface', spacing: 'compact' },
		{ variant: 'subtle', spacing: 'standard' },
		{ variant: 'subtle', spacing: 'compact' },
		{ variant: 'inset', spacing: 'standard' },
		{ variant: 'inset', spacing: 'compact' }
	] as const)(
		'applies the $variant variant and $spacing spacing classes',
		({ variant, spacing }) => {
			render(Card, { title: 'Card title', variant, spacing, children });

			const heading = screen.getByRole('heading', { name: 'Card title' });
			expect(heading.parentElement?.classList.contains(`card--${variant}`)).toBe(true);
			expect(heading.parentElement?.classList.contains(`card--${spacing}`)).toBe(true);
		}
	);

	it.each(['large', 'medium', 'small', 'compact'] as const)(
		'applies the %s header size class',
		(headerSize) => {
			render(Card, { title: 'Card title', headerSize, children });

			const heading = screen.getByRole('heading', { name: 'Card title' });
			expect(heading.classList.contains(`card-header--${headerSize}`)).toBe(true);
		}
	);

	it('passes a caller class to the card container', () => {
		render(Card, { title: 'Card title', class: 'custom-card', children });

		const heading = screen.getByRole('heading', { name: 'Card title' });
		expect(heading.parentElement?.classList.contains('custom-card')).toBe(true);
	});

	describe('collapsing', () => {
		const storageKey = 'soulstone-collapsed-cards';
		const removeAction = createRawSnippet(() => ({
			render: () => '<button type="button" aria-label="Remove card">x</button>'
		}));

		afterEach(() => {
			sessionStorage.clear();
		});

		it('has no toggle unless it is collapsible', () => {
			render(Card, { title: 'Card title', children });

			expect(screen.queryByRole('button')).toBeNull();
			expect(document.querySelector('.card-actions')).toBeNull();
		});

		it('starts expanded with an icon-only toggle that names and controls the body', () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });

			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			const body = screen.getByRole('region', { name: 'Card title' });
			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(toggle.getAttribute('aria-controls')).toBe(body.id);
			expect(body.id).not.toBe('');
			expect(toggle.getAttribute('title')).toBe('Collapse');
			expect(toggle.textContent?.trim()).toBe('');
			expect(toggle.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
			expect(toggle.classList.contains('ui-button--small')).toBe(true);
			expect(toggle.closest('.card-actions')).not.toBeNull();
			expect(body.hasAttribute('hidden')).toBe(false);
		});

		it('names the toggle without a title', () => {
			render(Card, { isCollapsible: true, children });

			expect(screen.getByRole('button', { name: 'Collapse' })).toBeTruthy();
		});

		it('hides the body but keeps its content mounted while collapsed', async () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const text = screen.getByText('Card content');
			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			toggle.focus();

			await fireEvent.click(toggle);

			expect(screen.getByRole('button', { name: 'Expand Card title' })).toBe(toggle);
			expect(toggle.getAttribute('aria-expanded')).toBe('false');
			expect(toggle.getAttribute('title')).toBe('Expand');
			expect(document.activeElement).toBe(toggle);
			expect(screen.queryByRole('region', { name: 'Card title' })).toBeNull();
			expect(screen.getByText('Card content', { selector: 'p' })).toBe(text);
			expect(text.closest('.card-body')?.hasAttribute('hidden')).toBe(true);
			expect(screen.getByRole('heading', { name: 'Card title' })).toBeTruthy();
			expect(toggle.closest('.card')?.classList.contains('card--collapsed')).toBe(true);

			await fireEvent.click(toggle);

			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(text.closest('.card-body')?.hasAttribute('hidden')).toBe(false);
			expect(toggle.closest('.card')?.classList.contains('card--collapsed')).toBe(false);
		});

		it('keeps entered form values while collapsed', async () => {
			const input = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));
			render(Card, { title: 'Card title', isCollapsible: true, children: input });
			const field = screen.getByLabelText<HTMLInputElement>('Name');
			await fireEvent.input(field, { target: { value: 'Aria' } });

			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			await fireEvent.click(toggle);
			await fireEvent.click(toggle);

			expect(screen.getByLabelText<HTMLInputElement>('Name')).toBe(field);
			expect(field.value).toBe('Aria');
		});

		it('shrinks to its header while collapsed', () => {
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');

			expect(source).toMatch(/\.card--collapsed\s*\{[^}]*min-block-size:\s*26px/s);
			expect(source).toMatch(
				/\.card--collapsed\s*>\s*\.card-header\s*\{[^}]*margin-block-end:\s*0/s
			);
		});

		it('adds a caller action to the same group, after the toggle', async () => {
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				actions: removeAction,
				children
			});

			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			const remove = screen.getByRole('button', { name: 'Remove card' });
			expect(toggle.closest('.card-actions')).toBe(remove.closest('.card-actions'));
			expect(screen.getAllByRole('button')).toEqual([toggle, remove]);
			await fireEvent.click(toggle);
			expect(screen.getByRole('button', { name: 'Remove card' })).toBe(remove);
		});

		it('shows an action group for a caller action on a card that is not collapsible', () => {
			render(Card, { title: 'Card title', actions: removeAction, children });

			expect(screen.getAllByRole('button')).toHaveLength(1);
			const card = screen.getByRole('button', { name: 'Remove card' }).closest('.card');
			expect(card?.classList.contains('card--overlay-action')).toBe(true);
			expect(card?.classList.contains('card--actions-double')).toBe(false);
		});

		it('positions the group over the top corner and reserves header room per button', () => {
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				actions: removeAction,
				children
			});
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');

			const card = screen.getByRole('heading', { name: 'Card title' }).closest('.card');
			expect(card?.classList.contains('card--overlay-action')).toBe(true);
			expect(card?.classList.contains('card--actions-double')).toBe(true);
			expect(source).toMatch(
				/\.card-actions\s*\{[^}]*margin-block-start:\s*calc\(0px - var\(--card-padding\)\)[^}]*margin-inline-end:\s*calc\(0px - var\(--card-padding\)\)[^}]*display:\s*flex[^}]*gap:\s*4px/s
			);
			expect(source).toMatch(
				/\.card--overlay-action\s*>\s*\.card-header\s*\{[^}]*max-width:\s*calc\(100%\s*-\s*48px\)/s
			);
			expect(source).toMatch(
				/\.card--actions-double\s*>\s*\.card-header\s*\{[^}]*max-width:\s*calc\(100%\s*-\s*72px\)/s
			);
		});

		it('keeps the action group in the layout so the body starts below it', () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');
			const ruleOf = (selector: RegExp) =>
				new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`, 's').exec(source)?.[1] ?? '';

			const card = screen.getByRole('heading', { name: 'Card title' }).closest('.card');
			expect(card?.classList.contains('card--has-actions')).toBe(true);
			expect(ruleOf(/\.card--has-actions/)).toMatch(
				/display:\s*grid;[^]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto;/
			);
			expect(ruleOf(/\.card--has-actions\s*>\s*\.card-header/)).toMatch(
				/grid-area:\s*1\s*\/\s*1\s*\/\s*2\s*\/\s*3;/
			);
			expect(ruleOf(/\.card--has-actions\s*>\s*\.card-actions/)).toMatch(
				/grid-area:\s*1\s*\/\s*2;/
			);
			expect(ruleOf(/\.card--has-actions\s*>\s*\.card-body/)).toMatch(
				/grid-area:\s*2\s*\/\s*1\s*\/\s*3\s*\/\s*3;/
			);
			// The body's -4px content offset is cancelled, so content starts at the buttons' bottom.
			expect(ruleOf(/(?:^|\n)\s*\.card-actions/)).toMatch(/margin-block-end:\s*4px;/);
			expect(source).not.toMatch(/\.card-actions\s*\{[^}]*position:\s*absolute/s);
		});

		it('keeps a collapsed card with actions at its 26px minimum height', () => {
			const source = readFileSync('src/lib/components/cards/Card.svelte', 'utf8');

			expect(source).toMatch(
				/\.card--collapsed\s*>\s*\.card-actions\s*\{[^}]*margin-block-end:\s*calc\(0px - min\(var\(--card-padding\),\s*8px\)\)/s
			);
		});

		it('marks only cards that render an action group', () => {
			const { unmount } = render(Card, { title: 'Plain', hasOverlayAction: true, children });
			expect(
				screen.getByRole('heading', { name: 'Plain' }).closest('.card')?.classList
			).not.toContain('card--has-actions');
			unmount();

			render(Card, { title: 'With action', actions: removeAction, children });
			expect(
				screen.getByRole('heading', { name: 'With action' }).closest('.card')?.classList
			).toContain('card--has-actions');
		});

		it('starts collapsed when the stored key matches and stores later changes', async () => {
			sessionStorage.setItem(storageKey, JSON.stringify(['card-1']));
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				persistenceKey: 'card-1',
				children
			});
			await tick();
			const toggle = screen.getByRole('button', { name: 'Expand Card title' });
			expect(toggle.getAttribute('aria-expanded')).toBe('false');

			await fireEvent.click(toggle);
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual([]);
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Card title' }));
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['card-1']);
		});

		it('ignores corrupt stored state', async () => {
			sessionStorage.setItem(storageKey, '{not json');
			render(Card, {
				title: 'Card title',
				isCollapsible: true,
				persistenceKey: 'card-1',
				children
			});
			await tick();
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Card title' }));
			expect(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')).toEqual(['card-1']);
		});

		it('does not store anything without a persistence key', async () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			await fireEvent.click(screen.getByRole('button', { name: 'Collapse Card title' }));
			expect(sessionStorage.getItem(storageKey)).toBeNull();
		});

		it('ignores a stored key when the card is not collapsible', async () => {
			sessionStorage.setItem(storageKey, JSON.stringify(['card-1']));
			render(Card, { title: 'Card title', persistenceKey: 'card-1', children });
			await tick();
			expect(screen.getByRole('region', { name: 'Card title' })).toBeTruthy();
		});

		it('keeps the body out of the tab order when collapsed and expanded', async () => {
			render(Card, { title: 'Card title', isCollapsible: true, children });
			const toggle = screen.getByRole('button', { name: 'Collapse Card title' });
			const card = toggle.closest('.card');
			await fireEvent.click(toggle);
			expect(card?.classList.contains('card--collapsed')).toBe(true);
			await fireEvent.click(toggle);
			expect(screen.getByRole('region', { name: 'Card title' }).hasAttribute('tabindex')).toBe(
				false
			);
		});
	});

	it('owns layout and accent presentation on the card container', () => {
		render(Card, {
			title: 'Card title',
			isFullHeight: true,
			hasOverlayAction: true,
			isAccented: true,
			accentColor: '#1f5fbf',
			isMuted: true,
			isContentSized: true,
			isStripItem: true,
			children
		});

		const card = screen.getByRole('heading', { name: 'Card title' }).parentElement;
		expect(card?.classList.contains('card--full-height')).toBe(true);
		expect(card?.classList.contains('card--overlay-action')).toBe(true);
		expect(card?.classList.contains('card--accented')).toBe(true);
		expect(card?.classList.contains('card--muted')).toBe(true);
		expect(card?.classList.contains('card--content-sized')).toBe(true);
		expect(card?.classList.contains('card--strip-item')).toBe(true);
		expect(card?.style.getPropertyValue('--card-accent-color')).toBe('#1f5fbf');
	});
});

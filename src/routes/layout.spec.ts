import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { IDBFactory } from 'fake-indexeddb';
import { createRawSnippet } from 'svelte';
import type { Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Layout from './+layout.svelte';
import LandingPage from './+page.svelte';
import {
	ChallengesPage as SavedChallengesPage,
	ChallengePage,
	createRunChallenge
} from './challenges';
import ViewerPage from './view/+page.svelte';
import LayoutWithChallenge from './LayoutTestSupport.svelte';
import { saveChallengeToLibrary } from '#lib/data';

const { mockedPage, mockedGoto } = vi.hoisted(() => ({
	mockedPage: {
		params: { challengeId: '00000000-0000-4000-8000-000000000001' },
		url: new URL('http://localhost/challenges/00000000-0000-4000-8000-000000000001')
	},
	mockedGoto: vi.fn()
}));

vi.mock('$app/state', () => ({ page: mockedPage }));
vi.mock('$app/navigation', () => ({ goto: mockedGoto }));

const resizeObservers: TestResizeObserver[] = [];

class TestResizeObserver {
	readonly targets = new Set<Element>();
	readonly callback: (entries: readonly { readonly target: Element }[]) => void;

	constructor(callback: TestResizeObserver['callback']) {
		this.callback = callback;
		resizeObservers.push(this);
	}

	observe(target: Element) {
		this.targets.add(target);
	}

	unobserve(target: Element) {
		this.targets.delete(target);
	}

	disconnect() {
		this.targets.clear();
	}

	notify(target: Element) {
		this.callback([{ target }]);
	}
}

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', TestResizeObserver);
	mockedPage.params = {
		challengeId: '00000000-0000-4000-8000-000000000001'
	};
	mockedPage.url = new URL('http://localhost/challenges/00000000-0000-4000-8000-000000000001');
	mockedGoto.mockImplementation((url: Readonly<{ readonly toString: () => string }>) => {
		mockedPage.url = new URL(url.toString(), 'http://localhost');
		return Promise.resolve();
	});
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const views: { name: string; page: Component }[] = [
	{ name: 'landing', page: LandingPage },
	{ name: 'challenge detail', page: ChallengePage },
	{ name: 'saved challenges', page: SavedChallengesPage },
	{ name: 'viewer entry', page: ViewerPage }
];

const renderLayout = () =>
	render(Layout, {
		params: {},
		data: {},
		children: createRawSnippet(() => ({ render: () => '<p>content</p>' }))
	});

describe('app layout', () => {
	it('provides responsive sticky-height fallbacks before a nonzero measurement', () => {
		const { container } = renderLayout();
		const shell = container.querySelector('.app-shell');
		expect(shell).not.toBeNull();
		expect(shell?.getAttribute('style') ?? '').not.toContain('0px');
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		expect(source).toMatch(/\.app-shell\s*\{[^}]*--app-header-min-height:\s*72px/s);
		expect(source).toMatch(/--app-sticky-header-height:\s*var\(--app-header-min-height\)/);
		expect(source).toMatch(/main\s*\{[^}]*padding-bottom:\s*var\(--app-sticky-footer-height\)/s);
		const appStyles = readFileSync('src/app.css', 'utf8');
		expect(appStyles).toMatch(/html\s*\{[^}]*--app-sticky-footer-height:\s*0px/s);
		expect(appStyles).toMatch(/scroll-padding-bottom:\s*var\(--app-sticky-footer-height\)\s*;/);
		expect(source).toMatch(
			/\.header-content\s*\{[^}]*min-height:\s*var\(--app-header-min-height\)/s
		);
		expect(source).toMatch(
			/@media\s*\(min-width:\s*760px\)\s*\{\s*\.app-shell\s*\{\s*--app-header-min-height:\s*48px/
		);
	});

	it('shrinks the header, home link and logo on mobile', () => {
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		const mobile = /@media\s*\(max-width:\s*759px\)\s*\{[^@]*/.exec(source)?.[0] ?? '';
		expect(mobile).toMatch(/\.app-shell\s*\{\s*--app-header-min-height:\s*40px\s*;/);
		expect(mobile).not.toMatch(/\.home-link/);
		expect(mobile).toMatch(/header\s+img\s*\{[^}]*width:\s*32px\s*;[^}]*height:\s*32px\s*;/);
	});

	it('publishes the measured header height, updates on resize and stops observing on teardown', async () => {
		let headerHeight = 96;
		vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
			return this.tagName === 'HEADER' ? headerHeight : 0;
		});
		const { container, unmount } = renderLayout();
		const header = container.querySelector('header');
		const shell = container.querySelector<HTMLElement>('.app-shell');
		if (!header || !shell) throw new Error('Expected the app shell and header');
		await waitFor(() =>
			expect(shell.style.getPropertyValue('--app-sticky-header-height')).toBe('96px')
		);
		const observer = resizeObservers.find((candidate) => candidate.targets.has(header));
		expect(observer).toBeDefined();
		if (!observer) throw new Error('Expected the header to be observed');
		headerHeight = 144;
		observer.notify(header);
		await waitFor(() =>
			expect(shell.style.getPropertyValue('--app-sticky-header-height')).toBe('144px')
		);
		unmount();
		expect(observer.targets.has(header)).toBe(false);
	});

	it('keeps the header sticky and its icon controls accessible on compact screens', () => {
		const { container } = renderLayout();
		const header = container.querySelector('header');
		expect(header).not.toBeNull();
		if (!header) return;

		expect(within(header).getByRole('link', { name: 'Soulstone home' })).toBeTruthy();
		expect(within(header).getByRole('button', { name: 'Dark mode' })).toBeTruthy();
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		expect(source).toMatch(/header\s*\{[^}]*position:\s*sticky\s*;[^}]*top:\s*0\s*;/);
		expect(source).toMatch(/header\s*\{[^}]*background:\s*var\(--color-background\)/);
		expect(source).toMatch(
			/\.header-content\[data-name-hidden\]\s+\.header-name\s*\{\s*display:\s*none\s*;/
		);
		expect(source).toMatch(
			/\.header-content\[data-labels-hidden\]\s+\.header-label\s*\{\s*display:\s*none\s*;/
		);
		expect(source).not.toMatch(/@media[^{]*\{[^@]*\.header-(label|name)/s);
		expect(header.querySelectorAll('.header-label')).toHaveLength(1);
		const appStyles = readFileSync('src/app.css', 'utf8');
		expect(appStyles).toMatch(/html\s*\{[^}]*scroll-padding-top:\s*84px\s*;/);
	});

	it('matches the app-name font size and indents page titles beneath it', () => {
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		const titleRule = /\.page-header-heading h1\s*\{([^}]*)\}/s.exec(source)?.[1] ?? '';
		const titleRowRule = /\.page-header-content\s*\{([^}]*)\}/s.exec(source)?.[1] ?? '';

		expect(titleRule).toMatch(/font-size:\s*14px\s*;/);
		expect(titleRule).toMatch(
			/margin-inline-start:\s*calc\(\s*40px\s*\+\s*8px\s*\+\s*8px\s*\)\s*;/
		);
		expect(titleRowRule).toMatch(/padding-bottom:\s*4px\s*;/);
		const mobile = /@media\s*\(max-width:\s*759px\)\s*\{([^@]*)/.exec(source)?.[1] ?? '';
		expect(mobile).toMatch(
			/\.page-header-heading h1\s*\{[^}]*flex:\s*0\s+1\s+max-content\s*;[^}]*margin-inline-start:\s*calc\(\s*32px\s*\+\s*8px\s*\+\s*8px\s*\)\s*;/s
		);
	});

	it('shows the app name next to the logo and drops it first, then all labels, when the header overflows', () => {
		const { container } = renderLayout();
		const header = container.querySelector('header');
		if (!header) throw new Error('Expected the header');

		const homeLink = within(header).getByRole('link', { name: 'Soulstone home' });
		const name = homeLink.querySelector('.header-name');
		expect(name?.textContent).toBe('Soulstone Initiative Tracker');
		expect(homeLink.querySelector('img')?.getAttribute('alt')).toBe('');
		const group = header.querySelector('.header-content');
		expect(group?.hasAttribute('data-name-hidden')).toBe(false);
		expect(group?.hasAttribute('data-labels-hidden')).toBe(false);
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		// The name goes first and the remaining labels last.
		expect(source).toMatch(
			/use:shrinkOnOverflow=\{\{\s*steps:\s*\[\s*attributeStep\('data-name-hidden'\)\s*,\s*attributeStep\('data-labels-hidden'\)\s*\]\s*\}\}/
		);
		// Wrapped text is not overflow, so the name must stay on one line to trigger the stages.
		expect(source).toMatch(/\.header-name,\s*\.header-label\s*\{[^}]*white-space:\s*nowrap\s*;/);
	});

	it('shows the footer version line without reduced opacity or italics', () => {
		const { container } = renderLayout();
		const version = container.querySelector('footer .version');
		expect(version?.textContent).toMatch(/^Version: /);
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		const rule = /footer\s+\.version\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
		expect(rule).not.toMatch(/opacity/);
		expect(rule).not.toMatch(/font-style/);
	});

	it('removes the browser default fieldset border, padding, and margin', () => {
		const appStyles = readFileSync('src/app.css', 'utf8');
		expect(appStyles).toMatch(
			/(?<![\w.#-])fieldset\s*\{[^}]*margin:\s*0\s*;[^}]*border:\s*0\s*;[^}]*padding:\s*0\s*;/s
		);
	});

	it('keeps the body minimum height stable when the mobile URL bar moves', () => {
		const appStyles = readFileSync('src/app.css', 'utf8');

		expect(appStyles).toMatch(
			/body\s*\{[^}]*min-height:\s*100vh\s*;\s*min-height:\s*100svh\s*;[^}]*\}/
		);
	});
	it('adds no top padding between the header and the routed content', () => {
		const { container } = renderLayout();
		expect(container.querySelector('main')).not.toBeNull();
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		expect(source).toMatch(/main\s*\{[^}]*padding-top:\s*0\s*;/s);
	});

	it('toggles between light and dark themes', async () => {
		const { container } = renderLayout();

		const darkModeButton = screen.getByRole('button', { name: 'Dark mode' });
		expect(darkModeButton.getAttribute('aria-pressed')).toBe('false');
		expect(darkModeButton.parentElement?.classList.contains('theme-toggle-action')).toBe(true);
		expect(darkModeButton.querySelector('.theme-toggle-icon')).not.toBeNull();

		await fireEvent.click(darkModeButton);

		const lightModeButton = screen.getByRole('button', { name: 'Light mode' });
		expect(lightModeButton.getAttribute('aria-pressed')).toBe('true');
		expect(container.querySelector('.app-shell')?.classList.contains('theme-dark')).toBe(true);
		expect(document.documentElement.classList.contains('theme-dark')).toBe(true);

		await fireEvent.click(lightModeButton);

		expect(screen.getByRole('button', { name: 'Dark mode' }).getAttribute('aria-pressed')).toBe(
			'false'
		);
		expect(container.querySelector('.app-shell')?.classList.contains('theme-dark')).toBe(false);
		expect(document.documentElement.classList.contains('theme-dark')).toBe(false);
	});

	it('shows the app header and renders page content', () => {
		const { container } = renderLayout();

		expect(container.querySelector('header')?.textContent).toContain('Soulstone');
		expect(screen.getByText('content')).toBeTruthy();
	});

	it('shows the challenge tabs in the header and removes them when the view is left', async () => {
		vi.stubGlobal('indexedDB', new IDBFactory());
		const challenge = createRunChallenge();
		challenge.name = 'Header tabs';
		await saveChallengeToLibrary(challenge);
		const { container } = render(LayoutWithChallenge);
		const header = container.querySelector('header');
		expect(header).not.toBeNull();
		if (!header) return;

		const tabs = await screen.findByRole('tablist', { name: 'Challenge workflow' });
		expect(header.contains(tabs)).toBe(true);
		expect(screen.getAllByRole('tablist', { name: 'Challenge workflow' })).toHaveLength(1);
		const pageTitle = await screen.findByRole('heading', {
			level: 1,
			name: 'Challenge setup'
		});
		const pageTitleRow = pageTitle.closest('.page-header-heading');
		expect(header.contains(pageTitleRow)).toBe(true);
		expect(screen.queryByRole('heading', { level: 1, name: 'Challenge setup' })).toBe(pageTitle);
		expect(
			within(header).getByRole('button', { name: 'Download' }).closest('.page-header-heading')
		).toBe(pageTitleRow);
		expect(container.querySelector('main h1')).toBeNull();

		await fireEvent.click(within(tabs).getByRole('tab', { name: 'Roll' }));
		await waitFor(() =>
			expect(within(tabs).getByRole('tab', { name: 'Roll' }).getAttribute('aria-selected')).toBe(
				'true'
			)
		);
		expect(mockedPage.url.searchParams.get('tab')).toBe('roll');

		await fireEvent.click(within(tabs).getByRole('tab', { name: 'Setup' }));
		await waitFor(() =>
			expect(within(tabs).getByRole('tab', { name: 'Setup' }).getAttribute('aria-selected')).toBe(
				'true'
			)
		);

		await fireEvent.click(within(tabs).getByRole('tab', { name: 'Run' }));
		await waitFor(() =>
			expect(within(tabs).getByRole('tab', { name: 'Run' }).getAttribute('aria-selected')).toBe(
				'true'
			)
		);
		expect(mockedPage.url.searchParams.get('tab')).toBe('run');

		await fireEvent.click(within(tabs).getByRole('tab', { name: 'Setup' }));
		await waitFor(() =>
			expect(within(tabs).getByRole('tab', { name: 'Setup' }).getAttribute('aria-selected')).toBe(
				'true'
			)
		);

		await fireEvent.keyDown(within(tabs).getByRole('tab', { name: 'Setup' }), {
			key: 'ArrowRight'
		});
		await waitFor(() =>
			expect(within(tabs).getByRole('tab', { name: 'Roll' }).getAttribute('aria-selected')).toBe(
				'true'
			)
		);
		await fireEvent.click(within(tabs).getByRole('tab', { name: 'Setup' }));
		await waitFor(() =>
			expect(within(tabs).getByRole('tab', { name: 'Setup' }).getAttribute('aria-selected')).toBe(
				'true'
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Toggle challenge' }));
		await waitFor(() => expect(within(header).queryByRole('tablist')).toBeNull());
		await fireEvent.click(screen.getByRole('button', { name: 'Toggle challenge' }));
		const restoredTabs = await within(header).findByRole('tablist', { name: 'Challenge workflow' });
		expect(
			within(restoredTabs).getByRole('tab', { name: 'Setup' }).getAttribute('aria-selected')
		).toBe('true');
	});

	it('leaves the header center empty when the challenge cannot be loaded', async () => {
		vi.stubGlobal('indexedDB', new IDBFactory());
		const { container } = render(LayoutWithChallenge);
		await screen.findByText('The challenge was not found.');
		const header = container.querySelector('header');
		expect(header).not.toBeNull();
		if (!header) return;
		expect(within(header).queryByRole('tablist')).toBeNull();
	});

	it('links the header icon and app name to the landing page and has no navigation bar', () => {
		const { container } = renderLayout();
		const header = container.querySelector('header');
		expect(header).not.toBeNull();
		if (!header) return;

		expect(within(header).getByRole('button', { name: 'Dark mode' })).toBeTruthy();
		const homeLink = within(header).getByRole('link', { name: 'Soulstone home' });
		expect(homeLink.getAttribute('href')).toBe('/');
		expect(homeLink.classList.contains('action-control')).toBe(true);
		expect(homeLink.classList.contains('action-control--ghost')).toBe(true);
		expect(homeLink.querySelector('img')).not.toBeNull();
		expect(screen.queryByRole('navigation')).toBeNull();
	});

	it.each(views)('does not duplicate the shell in the $name page', ({ page }) => {
		const { container } = render(page);

		expect(container.querySelector('header')).toBeNull();
		expect(container.querySelector('footer')).toBeNull();
		expect(container.querySelectorAll('main')).toHaveLength(0);
	});
});

describe('mobile header scroll-hide', () => {
	let scrollY = 0;
	const changeListeners = new Set<() => void>();
	let isMobile = true;

	const setViewportMobile = (isMatching: boolean) => {
		isMobile = isMatching;
		for (const listener of [...changeListeners]) listener();
	};

	const scrollTo = (y: number) => {
		scrollY = y;
		window.dispatchEvent(new Event('scroll'));
	};

	const renderMobileLayout = () => {
		vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
			return this.tagName === 'HEADER' ? 96 : 0;
		});
		const result = renderLayout();
		const header = result.container.querySelector('header');
		const shell = result.container.querySelector<HTMLElement>('.app-shell');
		if (!header || !shell) throw new Error('Expected the app shell and header');
		return { ...result, header, shell };
	};

	const publishedHeight = (shell: HTMLElement) =>
		shell.style.getPropertyValue('--app-sticky-header-height');

	beforeEach(() => {
		scrollY = 0;
		isMobile = true;
		changeListeners.clear();
		vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY);
		vi.stubGlobal(
			'matchMedia',
			vi.fn(() => ({
				// eslint-disable-next-line @typescript-eslint/naming-convention -- mirrors MediaQueryList.matches
				get matches() {
					return isMobile;
				},
				addEventListener: (type: string, listener: () => void) => changeListeners.add(listener),
				removeEventListener: (type: string, listener: () => void) =>
					changeListeners.delete(listener)
			}))
		);
	});

	it('translates the header away on scroll down, restores it on scroll up and tracks the visible height', async () => {
		const { header, shell } = renderMobileLayout();
		await waitFor(() => expect(publishedHeight(shell)).toBe('96px'));

		scrollTo(40);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-40px)'));
		expect(publishedHeight(shell)).toBe('56px');

		scrollTo(10);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-10px)'));
		expect(publishedHeight(shell)).toBe('86px');

		scrollTo(0);
		await waitFor(() => expect(header.style.transform).toBe(''));
		expect(publishedHeight(shell)).toBe('96px');
	});

	it('never hides more than the header height and never publishes a negative height', async () => {
		const { header, shell } = renderMobileLayout();
		await waitFor(() => expect(publishedHeight(shell)).toBe('96px'));

		scrollTo(500);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-96px)'));
		expect(publishedHeight(shell)).toBe('0px');

		scrollTo(480);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-76px)'));
		expect(publishedHeight(shell)).toBe('20px');
	});

	it('keeps the header fully visible and ignores scrolling on desktop', async () => {
		isMobile = false;
		const { header, shell } = renderMobileLayout();
		await waitFor(() => expect(publishedHeight(shell)).toBe('96px'));

		scrollTo(200);
		await Promise.resolve();
		expect(header.style.transform).toBe('');
		expect(publishedHeight(shell)).toBe('96px');
	});

	it('reveals the header when focus enters it', async () => {
		const { header, shell } = renderMobileLayout();
		await waitFor(() => expect(publishedHeight(shell)).toBe('96px'));
		scrollTo(60);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-60px)'));

		await fireEvent.focusIn(within(header).getByRole('button', { name: 'Dark mode' }));

		await waitFor(() => expect(header.style.transform).toBe(''));
		expect(publishedHeight(shell)).toBe('96px');
		expect(header.classList.contains('revealing')).toBe(true);

		scrollTo(80);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-20px)'));
		expect(header.classList.contains('revealing')).toBe(false);
	});

	it('resets and detaches when leaving the mobile breakpoint, and re-seeds when returning', async () => {
		const { header, shell } = renderMobileLayout();
		await waitFor(() => expect(publishedHeight(shell)).toBe('96px'));
		scrollTo(40);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-40px)'));

		setViewportMobile(false);
		await waitFor(() => expect(header.style.transform).toBe(''));
		expect(publishedHeight(shell)).toBe('96px');
		scrollTo(120);
		await Promise.resolve();
		expect(header.style.transform).toBe('');

		setViewportMobile(true);
		scrollTo(130);
		await waitFor(() => expect(header.style.transform).toBe('translateY(-10px)'));
		expect(publishedHeight(shell)).toBe('86px');
	});

	it('removes the scroll and breakpoint listeners on teardown', async () => {
		const removeListener = vi.spyOn(window, 'removeEventListener');
		const { shell, unmount } = renderMobileLayout();
		await waitFor(() => expect(publishedHeight(shell)).toBe('96px'));
		expect(changeListeners.size).toBe(1);

		unmount();

		expect(changeListeners.size).toBe(0);
		expect(removeListener.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
	});

	it('moves the header with a transform, snaps only when revealed, and honors reduced motion', () => {
		const source = readFileSync('src/routes/+layout.svelte', 'utf8');
		expect(source).toMatch(/style:transform=/);
		expect(source).toMatch(/header\.revealing\s*\{[^}]*transition:\s*transform\s+150ms/s);
		const reduced = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*$/.exec(source)?.[0];
		expect(reduced).toMatch(/header\.revealing\s*\{\s*transition:\s*none\s*;/);
	});
});

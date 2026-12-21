<script lang="ts">
	import '../app.css';
	import { theme } from '#lib/common';
	import { resolve } from '$app/paths';
	import { attributeStep, shrinkOnOverflow, ActionControl } from '#lib/components';
	import { setContext, type Snippet } from 'svelte';
	import type { LayoutProps } from './$types';
	import { nextHeaderOffset } from './scroll-hide';

	let { children }: LayoutProps = $props();
	let headerContent = $state<Snippet>();
	let pageHeader = $state.raw<{ title: string; actions?: Snippet }>();
	let headerHeight = $state<number>();
	let headerOffset = $state(0);
	let isRevealing = $state(false);
	const hiddenOffset = $derived(Math.min(headerOffset, headerHeight ?? 0));
	const visibleHeaderHeight = $derived(
		headerHeight === undefined ? undefined : Math.max(0, headerHeight - hiddenOffset)
	);

	$effect(() => {
		if (typeof window.matchMedia !== 'function') return;
		const query = window.matchMedia('(max-width: 759px)');
		let previousScrollY = 0;
		const onScroll = () => {
			const scrollY = window.scrollY;
			isRevealing = false;
			headerOffset = nextHeaderOffset({
				offset: headerOffset,
				scrollY,
				previousScrollY,
				maxOffset: headerHeight ?? 0
			});
			previousScrollY = scrollY;
		};
		const sync = () => {
			window.removeEventListener('scroll', onScroll);
			if (query.matches) {
				previousScrollY = window.scrollY;
				// eslint-disable-next-line @typescript-eslint/naming-convention -- native AddEventListenerOptions name
				window.addEventListener('scroll', onScroll, { passive: true });
			} else {
				headerOffset = 0;
			}
		};
		sync();
		query.addEventListener('change', sync);
		return () => {
			query.removeEventListener('change', sync);
			window.removeEventListener('scroll', onScroll);
		};
	});

	const revealHeader = () => {
		if (headerOffset === 0) return;
		isRevealing = true;
		headerOffset = 0;
	};

	setContext('app-header-content', {
		setContent(content: Snippet) {
			headerContent = content;
		},
		clearContent(content: Snippet) {
			if (headerContent === content) headerContent = undefined;
		}
	});

	setContext('app-header-title', {
		setContent(content: { title: string; actions?: Snippet }) {
			pageHeader = content;
		},
		clearContent(content: { title: string; actions?: Snippet }) {
			if (pageHeader === content) pageHeader = undefined;
		}
	});
</script>

<svelte:head>
	<link rel="icon" type="image/png" href="/soulstone-logo.png" />
</svelte:head>

<div
	class:theme-dark={theme.isDarkMode}
	class="app-shell"
	style:--app-sticky-header-height={visibleHeaderHeight === undefined || !headerHeight
		? undefined
		: `${visibleHeaderHeight}px`}
>
	<header
		bind:clientHeight={headerHeight}
		class:revealing={isRevealing}
		style:transform={hiddenOffset ? `translateY(-${hiddenOffset}px)` : undefined}
		onfocusin={revealHeader}
	>
		<div
			class="header-content"
			data-name-hidden={undefined}
			data-labels-hidden={undefined}
			use:shrinkOnOverflow={{
				steps: [attributeStep('data-name-hidden'), attributeStep('data-labels-hidden')]
			}}
		>
			<ActionControl
				variant="ghost"
				href={resolve('/')}
				aria-label="Soulstone home"
				title="Soulstone home"
			>
				<img src="/soulstone-logo.png" alt="" width="40" height="40" />
				<span class="header-name">Soulstone Initiative Tracker</span>
			</ActionControl>
			<div class="header-center">
				{#if headerContent}
					{@render headerContent()}
				{/if}
			</div>
			<div class="theme-toggle-action">
				<ActionControl
					variant="neutral"
					aria-pressed={theme.isDarkMode}
					aria-label={theme.isDarkMode ? 'Light mode' : 'Dark mode'}
					title={theme.isDarkMode ? 'Light mode' : 'Dark mode'}
					onclick={() => theme.toggle()}
				>
					{#if theme.isDarkMode}
						<svg class="theme-toggle-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
							<circle cx="10" cy="10" r="3.5" />
							<path
								d="M10 1.8v2M10 16.2v2M18.2 10h-2M3.8 10h-2m14-5.8-1.4 1.4M5.6 14.4l-1.4 1.4m11.6 0-1.4-1.4M5.6 5.6 4.2 4.2"
							/>
						</svg>
						<span class="header-label">Light mode</span>
					{:else}
						<svg class="theme-toggle-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
							<path d="M16.8 12.6A7.3 7.3 0 0 1 7.4 3.2a7.4 7.4 0 1 0 9.4 9.4Z" />
						</svg>
						<span class="header-label">Dark mode</span>
					{/if}
				</ActionControl>
			</div>
		</div>
		{#if pageHeader}
			<div class="page-header-content">
				<div class="page-header-heading">
					<h1>{pageHeader.title}</h1>
					{#if pageHeader.actions}
						<div class="page-header-actions">{@render pageHeader.actions()}</div>
					{/if}
				</div>
			</div>
		{/if}
	</header>

	<main>
		{@render children()}
	</main>

	<footer>
		<p class="version">Version: {APP_VERSION}</p>
	</footer>
</div>

<style>
	.app-shell {
		--app-header-min-height: 72px;
		--app-sticky-header-height: var(--app-header-min-height);

		display: flex;
		min-height: 100vh;
		min-height: 100svh;
		flex-direction: column;
		overflow-x: clip;
		background: var(--color-background);
		color: var(--color-foreground);
		transition:
			background-color var(--transition-theme),
			color var(--transition-theme);
	}

	.header-content,
	.page-header-content,
	main {
		width: min(calc(100% - 40px), 1120px);
		margin-inline: auto;
	}

	main {
		flex: 1;
		padding-bottom: var(--app-sticky-footer-height);
	}

	header {
		position: sticky;
		top: 0;
		z-index: 10;
		background: var(--color-background);
	}

	header.revealing {
		transition: transform 150ms ease-out;
	}

	.header-content {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		min-height: var(--app-header-min-height);
		font-size: 14px;
		font-weight: 600;
		letter-spacing: 0.02em;
	}

	header img {
		display: block;
	}

	.page-header-content {
		padding-bottom: 4px;
	}

	.page-header-heading {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 16px;
	}

	.page-header-heading h1 {
		flex: 1 1 220px;
		min-width: 0;
		margin: 0;
		margin-inline-start: calc(40px + 8px + 8px);
		font-family: var(--font-family-heading);
		font-size: 14px;
		font-weight: 400;
		letter-spacing: -0.03em;
	}

	.page-header-actions {
		display: flex;
		flex: 0 0 auto;
		justify-content: flex-end;
	}

	.header-name,
	.header-label {
		white-space: nowrap;
	}

	/* The first shrink step hides the app name; the last one hides the remaining labels. */
	.header-content[data-name-hidden] .header-name {
		display: none;
	}

	.header-content[data-labels-hidden] .header-label {
		display: none;
	}

	.header-center {
		display: flex;
		justify-content: center;
		min-width: 0;
	}

	header .theme-toggle-icon {
		width: 17px;
		stroke: var(--color-accent);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 1.4;
	}

	main {
		padding-top: 0;
	}

	footer {
		margin-top: 8px;
		padding: 4px;
	}

	footer .version {
		color: var(--color-foreground);
		text-align: right;
		font-size: 0.75rem;
	}

	@media (min-width: 760px) {
		.app-shell {
			--app-header-min-height: 48px;
		}
	}

	@media (max-width: 759px) {
		.app-shell {
			--app-header-min-height: 40px;
		}

		header img {
			width: 32px;
			height: 32px;
		}

		.page-header-heading h1 {
			flex: 0 1 max-content;
			margin-inline-start: calc(32px + 8px + 8px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.app-shell {
			transition: none;
		}

		header.revealing {
			transition: none;
		}
	}
</style>

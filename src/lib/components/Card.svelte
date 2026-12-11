<script lang="ts" module>
	/** Session-storage key holding the keys of collapsed cards. It is a display preference, not challenge data. */
	const COLLAPSED_STORAGE_KEY = 'soulstone-collapsed-cards';

	function readCollapsedKeys(): string[] {
		try {
			const stored: unknown = JSON.parse(sessionStorage.getItem(COLLAPSED_STORAGE_KEY) ?? '[]');
			return Array.isArray(stored)
				? stored.filter((key): key is string => typeof key === 'string')
				: [];
		} catch {
			return [];
		}
	}

	function writeCollapsedKey(key: string, isCollapsed: boolean): void {
		const others = readCollapsedKeys().filter((stored) => stored !== key);
		try {
			sessionStorage.setItem(
				COLLAPSED_STORAGE_KEY,
				JSON.stringify(isCollapsed ? [...others, key] : others)
			);
		} catch {
			// Storage can be full or blocked; the collapsed state then lasts until reload.
		}
	}
</script>

<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import UiButton from './UiButton.svelte';

	interface Props {
		/** Visible title and accessible name of the scrollable content region. */
		title?: string;
		/** Semantic heading level of the title; defaults to h2. */
		headingLevel?: 'h2' | 'h3' | 'h4' | 'h5';
		/** Title size; defaults to large. */
		headerSize?: 'large' | 'medium' | 'small' | 'compact';
		/** Surface treatment; defaults to surface. */
		variant?: 'surface' | 'subtle' | 'inset';
		/** Interior spacing; defaults to standard. */
		spacing?: 'standard' | 'compact';
		/** Fills the layout cell's height, capped at the unobstructed viewport height. */
		isFullHeight?: boolean;
		/** Reserves room for a control positioned over the card's top corner. */
		hasOverlayAction?: boolean;
		/** Adds an icon-only toggle to the card's action group that collapses the card to its title. The body is hidden but stays mounted, so entered values are kept. Cards start expanded. */
		isCollapsible?: boolean;
		/** Stable identity that keeps the collapsed state across page reloads in this browser tab (session storage; not challenge data). Without it, the card starts expanded whenever it is created. */
		persistenceKey?: string;
		/** One small button to show in the card's action group, after the collapse toggle. */
		actions?: Snippet;
		/** Lets the body scroll within the viewport-height cap. When false, the card grows with its content: no height cap, no scrolling and no keyboard focus stop. Defaults to true. */
		isScrollable?: boolean;
		/** Keeps the top margin of a titled card even without a title, so it lines up with titled siblings. */
		hasReservedTitleSpace?: boolean;
		/** Space above the scrollable body in pixels; defaults to zero and clamps negative values to zero. */
		scrollbarInsetTop?: number;
		/** Space below the scrollable body in pixels; defaults to zero and clamps negative values to zero. */
		scrollbarInsetBottom?: number;
		/** Shows the card's accent border and tinted surface. */
		isAccented?: boolean;
		/** CSS color used for the card accent border and surface tint. */
		accentColor?: string;
		/** Replaces an accent tint with the muted surface used for hidden items. */
		isMuted?: boolean;
		/** Sizes the card to its content while keeping it within its parent. */
		isContentSized?: boolean;
		/** Applies the standard width and shrink behavior for an EntityList strip item. */
		isStripItem?: boolean;
		/** Additional caller-owned classes for the outer card. */
		class?: string;
		/** Card contents; scroll independently of the visible title when height is constrained. */
		children: Snippet;
	}

	let {
		title,
		headingLevel = 'h2',
		headerSize = 'large',
		variant = 'surface',
		spacing = 'standard',
		isFullHeight = false,
		hasOverlayAction = false,
		isCollapsible = false,
		persistenceKey,
		actions,
		isScrollable = true,
		hasReservedTitleSpace = false,
		scrollbarInsetTop = 0,
		scrollbarInsetBottom = 0,
		isAccented = false,
		accentColor,
		isMuted = false,
		isContentSized = false,
		isStripItem = false,
		class: className = '',
		children
	}: Props = $props();
	const titleId = $props.id();
	const bodyId = `${titleId}-body`;
	const isTitleSpaceReserved = $derived(Boolean(title) || hasReservedTitleSpace);
	const hasActionGroup = $derived(isCollapsible || Boolean(actions));
	const isActionGroupDouble = $derived(isCollapsible && Boolean(actions));
	let isCollapsedState = $state(false);
	const isCollapsed = $derived(isCollapsible && isCollapsedState);

	onMount(() => {
		if (isCollapsible && persistenceKey && readCollapsedKeys().includes(persistenceKey)) {
			isCollapsedState = true;
		}
	});

	function toggleCollapsed(): void {
		isCollapsedState = !isCollapsedState;
		if (persistenceKey) {
			writeCollapsedKey(persistenceKey, isCollapsedState);
		}
	}
</script>

<div
	class={`card card--${variant} card--${spacing} ${isTitleSpaceReserved ? `card--titled card--header-${headerSize}` : ''} ${isFullHeight ? 'card--full-height' : ''} ${hasOverlayAction || hasActionGroup ? 'card--overlay-action' : ''} ${isActionGroupDouble ? 'card--actions-double' : ''} ${isAccented ? 'card--accented' : ''} ${isMuted ? 'card--muted' : ''} ${isContentSized ? 'card--content-sized' : ''} ${isStripItem ? 'card--strip-item' : ''} ${isCollapsed ? 'card--collapsed' : ''} ${isScrollable ? '' : 'card--unscrollable'} ${className}`}
	style={accentColor ? `--card-accent-color: ${accentColor}` : undefined}
>
	{#if title}
		<svelte:element
			this={headingLevel}
			id={titleId}
			class={`card-header card-header--${headerSize}`}
		>
			{title}
		</svelte:element>
	{/if}
	{#if hasActionGroup}
		<div class="card-actions">
			{#if isCollapsible}
				<UiButton
					variant="neutral"
					size="small"
					aria-label={`${isCollapsed ? 'Expand' : 'Collapse'}${title ? ` ${title}` : ''}`}
					title={isCollapsed ? 'Expand' : 'Collapse'}
					aria-expanded={!isCollapsed}
					aria-controls={bodyId}
					onclick={toggleCollapsed}
				>
					<svg class="card-toggle-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
						<path d={isCollapsed ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} />
					</svg>
				</UiButton>
			{/if}
			{@render actions?.()}
		</div>
	{/if}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- Reason: The card body is scrollable and needs to be focusable for accessibility -->
	<div
		id={bodyId}
		class="card-body"
		class:card-body--unscrollable={!isScrollable}
		hidden={isCollapsed}
		role="region"
		aria-labelledby={titleId}
		tabindex={isScrollable ? 0 : undefined}
		style:--card-scrollbar-inset-top={`${Math.max(0, scrollbarInsetTop)}px`}
		style:--card-scrollbar-inset-bottom={`${Math.max(0, scrollbarInsetBottom)}px`}
	>
		{@render children()}
	</div>
</div>

<style>
	.card {
		--card-padding: 16px;
		--card-viewport-height: 100vh;

		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 0;
		min-block-size: 0;
		max-block-size: max(
			0px,
			calc(
				var(--card-viewport-height) - var(--app-sticky-header-height, 0px) -
					var(--app-sticky-footer-height, 0px) - 12px
			)
		);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: var(--card-padding);
		padding-block-end: min(var(--card-padding), 8px);
	}

	.card-header {
		flex-shrink: 0;
		width: fit-content;
		max-width: 100%;
		overflow-wrap: anywhere;
		margin: calc(0px - var(--card-padding) - 0.6em + 1px) 0 12px calc(0px - var(--card-padding));
		padding: 0 8px;
		font-size: var(--card-header-size);
		font-weight: 600;
		line-height: 1.2;
	}

	.card-body {
		flex: 0 1 auto;
		min-width: 0;
		min-block-size: 0;
		overflow: auto;
		margin: -12px;
		margin-block-start: calc(-12px + var(--card-scrollbar-inset-top));
		margin-block-end: calc(-4px + var(--card-scrollbar-inset-bottom));
		padding: 12px;
		padding-block-end: 4px;
		padding-block-start: calc(8px - min(8px, var(--card-scrollbar-inset-top)));
	}

	/* Keeps a collapsed card tall enough to contain the 24px action buttons that sit against the inner border edge. */
	.card--collapsed {
		min-block-size: 26px;
	}

	.card--collapsed > .card-header {
		margin-block-end: 0;
	}

	.card--unscrollable {
		max-block-size: none;
	}

	.card-body--unscrollable {
		overflow: visible;
	}

	.card-body:focus-visible {
		outline: var(--focus-ring);
		outline-offset: -2px;
	}

	@supports (height: 100dvh) {
		.card {
			--card-viewport-height: 100dvh;
		}
	}

	.card--header-large {
		--card-header-size: 20px;
	}

	.card--header-medium {
		--card-header-size: 17px;
	}

	.card--header-small {
		--card-header-size: 15px;
	}

	.card--header-compact {
		--card-header-size: 14px;
	}

	/* The title hangs 0.6em - 2px above the card's top border; leave 8px above that. */
	.card--titled {
		margin-block-start: calc(var(--card-header-size) * 0.6 + 6px);
	}

	.card--surface {
		background: var(--color-surface);
	}

	.card--subtle {
		background: var(--color-surface-subtle);
	}

	.card--inset {
		background: var(--color-surface-inset);
	}

	.card--compact {
		--card-padding: 12px;
	}

	@media (max-width: 759px) {
		.card--compact {
			--card-padding: var(--mobile-card-padding, 8px);
		}
	}

	@media (max-width: 759px) {
		.card--header-large {
			--card-header-size: 18px;
		}

		.card--header-medium {
			--card-header-size: 15px;
		}

		.card--header-small {
			--card-header-size: 13px;
		}
	}

	.card--full-height {
		box-sizing: border-box;
		height: 100%;
	}

	.card--full-height > .card-body {
		flex-grow: 1;
	}

	.card--overlay-action {
		position: relative;
	}

	.card--overlay-action > .card-header {
		max-width: calc(100% - 48px);
		margin-block-end: 0;
		overflow-wrap: anywhere;
	}

	.card--actions-double > .card-header {
		max-width: calc(100% - 72px);
	}

	/* Buttons sit against the card's top corner, 4px apart. */
	.card-actions {
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		display: flex;
		gap: 4px;
	}

	.card-toggle-icon {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}

	.card--accented {
		border-inline-start: 6px solid var(--card-accent-color, var(--color-border));
		background: color-mix(
			in srgb,
			var(--card-accent-color, var(--color-surface)) 22%,
			var(--color-surface)
		);
	}

	.card--muted {
		background: color-mix(in srgb, #808080 18%, var(--color-surface));
	}

	.card--content-sized {
		width: auto;
		max-width: 100%;
	}

	.card--strip-item {
		flex: 0 1 min(280px, 100%);
		min-width: 0;
	}
</style>

<script lang="ts">
	import { getContext, onMount, setContext, type Snippet } from 'svelte';
	import { ActionControl } from '#lib/components';
	import ValidationCount from '../ValidationCount.svelte';
	import readCollapsedKeys from '../read-collapsed-keys';
	import writeCollapsedKey from '../write-collapsed-key';

	const CARD_DEPTH_CONTEXT = 'card-depth';

	interface Props {
		/** Visible title and accessible name of the content region. */
		title?: string;
		/** Accessible name for the content region when the card has no visible title. */
		bodyAriaLabel?: string;
		/** Semantic heading level of the title; defaults to h2. */
		headingLevel?: 'h2' | 'h3' | 'h4' | 'h5';
		/** Title size; defaults to large. */
		headerSize?: 'large' | 'medium' | 'small' | 'compact';
		/** Interior spacing; defaults to standard. */
		spacing?: 'standard' | 'compact';
		/** Fills the layout cell's height. */
		isFullHeight?: boolean;
		/** Reserves room for a control positioned over the card's top corner. */
		hasOverlayAction?: boolean;
		/** Adds an icon-only toggle to the card's action group that collapses the card to its title. The body is hidden but stays mounted, so entered values are kept. Cards start expanded. */
		isCollapsible?: boolean;
		/** Places the body beside the action group in the card's top row, reserving a grid track for the group. */
		isBodyBesideActionGroup?: boolean;
		/** Stable identity that keeps the collapsed state across page reloads in this browser tab (session storage; not challenge data). Without it, the card starts expanded whenever it is created. */
		persistenceKey?: string;
		/** Number of validation errors inside this card. */
		validationCount?: number;
		/** One small button to show in the card's action group, after the collapse toggle. */
		actions?: Snippet;
		/** Keeps the top margin of a titled card even without a title, so it lines up with titled siblings. */
		hasReservedTitleSpace?: boolean;
		/** Space above the body in pixels, to clear a control the caller overlays itself; defaults to zero and clamps negative values to zero. The card's own action group needs no inset: the body always starts below it. */
		scrollbarInsetTop?: number;
		/** Space below the body in pixels; defaults to zero and clamps negative values to zero. */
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
		/** Card contents. */
		children: Snippet;
	}

	let {
		title,
		bodyAriaLabel,
		headingLevel = 'h2',
		headerSize = 'large',
		spacing = 'standard',
		isFullHeight = false,
		hasOverlayAction = false,
		isCollapsible = false,
		isBodyBesideActionGroup = false,
		persistenceKey,
		validationCount = 0,
		actions,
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
	const validationId = `${titleId}-validation`;
	const parentDepth = getContext<number>(CARD_DEPTH_CONTEXT) ?? 0;
	const cardDepth = parentDepth;
	const depthDrift = Math.min(10, Math.floor((cardDepth - 1) / 2) * 2);
	const cardDepthMix = cardDepth === 0 ? 0 : (cardDepth % 2 === 1 ? 5 : 10) + depthDrift;
	setContext<number>(CARD_DEPTH_CONTEXT, cardDepth + 1);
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

{#snippet cardBody()}
	<div
		id={bodyId}
		class="card-body"
		aria-hidden={isCollapsed}
		inert={isCollapsed}
		role="region"
		aria-label={title ? undefined : bodyAriaLabel}
		aria-labelledby={title ? titleId : undefined}
		style:--card-scrollbar-inset-top={`${Math.max(0, scrollbarInsetTop)}px`}
		style:--card-scrollbar-inset-bottom={`${Math.max(0, scrollbarInsetBottom)}px`}
	>
		{@render children()}
	</div>
{/snippet}

<div
	class={`card card--${spacing} ${isTitleSpaceReserved ? `card--titled card--header-${headerSize}` : ''} ${isFullHeight ? 'card--full-height' : ''} ${hasOverlayAction || hasActionGroup ? 'card--overlay-action' : ''} ${hasActionGroup ? 'card--has-actions' : ''} ${isBodyBesideActionGroup && hasActionGroup ? 'card--body-beside-actions' : ''} ${isActionGroupDouble ? 'card--actions-double' : ''} ${isAccented ? 'card--accented' : ''} ${isMuted ? 'card--muted' : ''} ${isContentSized ? 'card--content-sized' : ''} ${isStripItem ? 'card--strip-item' : ''} ${isCollapsed ? 'card--collapsed' : ''} ${isCollapsed && validationCount > 0 ? 'card--has-validation' : ''} ${className}`}
	style={accentColor ? `--card-accent-color: ${accentColor}` : undefined}
	style:--card-depth-mix={`${cardDepthMix}%`}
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
				{#if isCollapsed && validationCount > 0}
					<ValidationCount count={validationCount} descriptionId={validationId} />
				{/if}
				<ActionControl
					variant="neutral"
					size="small"
					aria-label={`${isCollapsed ? 'Expand' : 'Collapse'}${title ? ` ${title}` : ''}`}
					title={isCollapsed ? 'Expand' : 'Collapse'}
					aria-expanded={!isCollapsed}
					aria-controls={bodyId}
					aria-describedby={isCollapsed && validationCount > 0 ? validationId : undefined}
					onclick={toggleCollapsed}
				>
					<svg class="card-toggle-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
						<path d={isCollapsed ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} />
					</svg>
				</ActionControl>
			{/if}
			{@render actions?.()}
		</div>
	{/if}
	{#if isCollapsible}
		<div class="card-body-motion">
			{@render cardBody()}
		</div>
	{:else}
		{@render cardBody()}
	{/if}
</div>

<style>
	.card {
		--card-padding: 16px;
		--card-background: color-mix(
			in oklab,
			var(--color-surface),
			var(--color-foreground) var(--card-depth-mix)
		);
		--card-surface: var(--card-background);

		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 0;
		min-block-size: 0;
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: var(--card-padding);
		padding-block-end: min(var(--card-padding), 8px);
		background: var(--card-surface);
	}

	.card-header {
		position: relative;
		isolation: isolate;
		align-self: start;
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

	.card-header::before {
		position: absolute;
		z-index: -1;
		inset-block: -0.25em calc(0.6em + 2px);
		inset-inline: 0;
		border-block-start: 1px solid var(--color-border);
		border-inline: 1px solid var(--color-border);
		border-radius: 6px 6px 0 0;
		background: var(--card-surface);
		content: '';
		pointer-events: none;
	}

	.card-body {
		flex: 0 1 auto;
		min-width: 0;
		min-block-size: 0;
		margin: -12px;
		margin-block-start: calc(-12px + var(--card-scrollbar-inset-top));
		margin-block-end: calc(-4px + var(--card-scrollbar-inset-bottom));
		padding: 12px;
		padding-block-end: 4px;
		padding-block-start: calc(8px - min(8px, var(--card-scrollbar-inset-top)));
	}

	.card-body-motion {
		display: grid;
		grid-template-rows: 1fr;
		min-width: 0;
		transition: grid-template-rows 200ms ease;
	}

	.card-body-motion > .card-body {
		min-height: 0;
		overflow: hidden;
		transition:
			padding-block 200ms ease,
			margin-block 200ms ease;
	}

	.card--collapsed > .card-body-motion {
		grid-template-rows: 0fr;
	}

	.card--collapsed > .card-body-motion > .card-body {
		margin-block: 0;
		padding-block: 0;
	}

	@media (prefers-reduced-motion: reduce) {
		.card-body-motion,
		.card-body-motion > .card-body {
			transition-duration: 0ms;
		}
	}

	/* Keeps a collapsed card tall enough to contain the 24px action buttons that sit against the inner border edge. */
	.card--collapsed {
		min-block-size: 26px;
	}

	.card--collapsed > .card-header {
		margin-block-end: 0;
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

	/* The action buttons never cover the body. They share the first grid row with the title, so the
	   body starts below whichever of the two ends lower. The title spans both columns and keeps its
	   own max-width, so title wrapping is unchanged. */
	.card--has-actions {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-content: start;
	}

	.card--has-actions.card--full-height {
		grid-template-rows: auto minmax(0, 1fr);
	}

	.card--has-actions > .card-header {
		grid-area: 1 / 1 / 2 / 3;
	}

	.card--has-actions.card--has-validation > .card-header {
		grid-column: 1;
		max-width: 100%;
	}

	.card--has-actions > .card-actions {
		grid-area: 1 / 2;
	}

	.card--has-actions > .card-body {
		grid-area: 2 / 1 / 3 / 3;
	}

	.card--has-actions > .card-body-motion {
		grid-area: 2 / 1 / 3 / 3;
	}

	.card--body-beside-actions.card--has-actions > .card-body-motion {
		grid-area: 1 / 1 / 2 / 2;
	}

	.card--body-beside-actions.card--has-actions > .card-actions {
		z-index: 1;
	}

	.card--body-beside-actions.card--has-actions:not(.card--collapsed)
		> .card-body-motion
		> .card-body {
		padding-block-start: 4px;
		padding-inline-end: 16px;
	}

	/* Buttons sit against the card's top corner, 4px apart. The bottom margin cancels the body's
	   -4px content offset, so the body content starts at the buttons' bottom edge. */
	.card-actions {
		align-self: start;
		justify-self: end;
		margin-block-start: calc(0px - var(--card-padding));
		margin-inline-end: calc(0px - var(--card-padding));
		display: flex;
		gap: 4px;
		margin-block-end: 4px;
	}

	/* A collapsed card has no body, so the buttons reach into the bottom padding as before. */
	.card--collapsed > .card-actions {
		margin-block-end: calc(0px - min(var(--card-padding), 8px));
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
		--card-surface: color-mix(
			in srgb,
			var(--card-accent-color, var(--color-surface)) 22%,
			var(--card-background)
		);
		background: var(--card-surface);
	}

	.card--muted {
		--card-surface: color-mix(in srgb, #808080 18%, var(--card-background));
		background: var(--card-surface);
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

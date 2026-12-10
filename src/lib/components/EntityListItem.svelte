<script lang="ts" module>
	/** Session-storage key holding the keys of collapsed items. It is a display preference, not challenge data. */
	const COLLAPSED_STORAGE_KEY = 'soulstone-collapsed-entities';

	/** Width of a small overlay button plus the 4px gap between the two buttons. */
	const OVERLAY_BUTTON_STEP = 34;

	/** Distance of an overlay button from the card's inner edge; matches `.ui-button--overlay-action`. */
	const OVERLAY_BUTTON_INSET = 4;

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
	import type { HTMLFieldsetAttributes } from 'svelte/elements';
	import UiButton from './UiButton.svelte';
	import Card from './Card.svelte';

	interface Props extends Omit<HTMLFieldsetAttributes, 'children'> {
		/** Stable identity used to keep the collapsed state across page reloads in this browser tab. Without it, the state resets whenever the item is created. */
		persistenceKey?: string;
		/** Visible card title and accessible name of the entity fieldset. */
		legend: string;
		/** Heading level of the card title. Defaults to h2. */
		headingLevel?: 'h2' | 'h3' | 'h4' | 'h5';
		/** Size of the card title. Defaults to large. */
		headerSize?: 'large' | 'medium' | 'small' | 'compact';
		/** Surface style of the card. Defaults to surface. */
		variant?: 'surface' | 'subtle' | 'inset';
		/** Padding of the card. Defaults to standard. */
		spacing?: 'standard' | 'compact';
		/** Applies the standard width and shrink behavior when used in an EntityList strip. */
		isStripItem?: boolean;
		/** Accessible name of the remove button. */
		removeLabel?: string;
		/** Tooltip text for the remove button. */
		removeText?: string;
		/** Disables the remove button without disabling the rest of the entity. */
		isRemoveDisabled?: boolean;
		/** Called when the remove button is clicked. */
		onRemove?: () => void;
		/** Entity-specific content, rendered after the remove button. */
		children: Snippet;
	}

	let {
		persistenceKey,
		legend,
		headingLevel,
		headerSize,
		variant,
		spacing,
		isStripItem = false,
		removeLabel,
		removeText = 'Remove',
		isRemoveDisabled = false,
		onRemove,
		children,
		...rest
	}: Props = $props();

	const contentId = $props.id();
	let isCollapsed = $state(false);

	onMount(() => {
		if (persistenceKey && readCollapsedKeys().includes(persistenceKey)) {
			isCollapsed = true;
		}
	});

	function toggleCollapsed(): void {
		isCollapsed = !isCollapsed;
		if (persistenceKey) {
			writeCollapsedKey(persistenceKey, isCollapsed);
		}
	}
</script>

<Card
	title={legend}
	{headingLevel}
	{headerSize}
	{variant}
	{spacing}
	hasOverlayAction
	{isStripItem}
	isBodyCollapsed={isCollapsed}
	scrollbarInsetTop={removeLabel && onRemove ? 32 : 0}
>
	<fieldset {...rest}>
		<legend class="entity-list-item-legend">{legend}</legend>
		<UiButton
			variant="neutral"
			size="small"
			isOverlayAction
			aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${legend}`}
			title={isCollapsed ? 'Expand' : 'Collapse'}
			aria-expanded={!isCollapsed}
			aria-controls={contentId}
			style={`inset-inline-end: ${OVERLAY_BUTTON_INSET + (removeLabel && onRemove ? OVERLAY_BUTTON_STEP : 0)}px`}
			onclick={toggleCollapsed}
		>
			<svg class="entity-toggle-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
				<path d={isCollapsed ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} />
			</svg>
		</UiButton>
		{#if removeLabel && onRemove}
			<div class="entity-remove-action">
				<UiButton
					variant="danger"
					size="small"
					isOverlayAction
					aria-label={removeLabel}
					title={removeText}
					disabled={isRemoveDisabled}
					onclick={onRemove}
				>
					<svg class="entity-remove-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
						<path
							d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-6 4v8m4-8v8"
						/>
					</svg>
				</UiButton>
			</div>
		{/if}
		<div id={contentId} class="entity-content" hidden={isCollapsed}>
			{@render children()}
		</div>
	</fieldset>
</Card>

<style>
	.entity-list-item-legend {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}

	.entity-remove-action {
		display: contents;
	}

	.entity-content {
		display: contents;
	}

	.entity-content[hidden] {
		display: none;
	}

	.entity-toggle-icon,
	.entity-remove-icon {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLFieldsetAttributes } from 'svelte/elements';
	import UiButton from '../buttons/UiButton.svelte';
	import Card from './Card.svelte';

	interface Props extends Omit<HTMLFieldsetAttributes, 'children'> {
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
		/** Adds a collapse toggle to the card, left of the remove button. Defaults to false. */
		isCollapsible?: boolean;
		/** Stable identity that keeps the collapsed state across reloads in this browser tab. */
		persistenceKey?: string;
		/** Accessible name of the remove button. */
		removeAriaLabel?: string;
		/** Tooltip text for the remove button. */
		removeTitle?: string;
		/** Disables the remove button without disabling the rest of the entity. */
		isRemoveDisabled?: boolean;
		/** Called when the remove button is clicked. */
		onRemove?: () => void;
		/** Entity-specific content. */
		children: Snippet;
	}

	let {
		legend,
		headingLevel,
		headerSize,
		variant,
		spacing,
		isStripItem = false,
		isCollapsible = false,
		persistenceKey,
		removeAriaLabel,
		removeTitle = 'Remove',
		isRemoveDisabled = false,
		onRemove,
		children,
		...rest
	}: Props = $props();
</script>

{#snippet removeAction()}
	<UiButton
		variant="danger"
		size="small"
		aria-label={removeAriaLabel}
		title={removeTitle}
		data-entity-remove
		disabled={isRemoveDisabled || Boolean(rest.disabled)}
		onclick={onRemove}
	>
		<svg class="entity-remove-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
			<path
				d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-6 4v8m4-8v8"
			/>
		</svg>
	</UiButton>
{/snippet}

<Card
	title={legend}
	{headingLevel}
	{headerSize}
	{variant}
	{spacing}
	hasOverlayAction
	hasReservedTitleSpace
	{isStripItem}
	{isCollapsible}
	{persistenceKey}
	actions={removeAriaLabel && onRemove ? removeAction : undefined}
	scrollbarInsetTop={removeAriaLabel && onRemove ? 28 : 0}
>
	<fieldset {...rest}>
		<legend class="entity-list-item-legend">{legend}</legend>
		{@render children()}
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

	.entity-remove-icon {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
</style>

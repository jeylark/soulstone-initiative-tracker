<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { ActionControl } from '#lib/components';
	import ValidationCount from '../ValidationCount.svelte';
	import readCollapsedKeys from '../read-collapsed-keys';
	import writeCollapsedKey from '../write-collapsed-key';

	interface Props {
		/** Visible title and accessible name of the content region. */
		title: string;
		/** Semantic heading level of the title; defaults to h2. */
		headingLevel?: 'h2' | 'h3' | 'h4' | 'h5';
		/** Stable identity that keeps the collapsed state across reloads in this browser tab. */
		persistenceKey?: string;
		/** Number of errors inside this section. */
		validationCount?: number;
		/** Section contents. */
		children: Snippet;
	}

	let {
		title,
		headingLevel = 'h2',
		persistenceKey,
		validationCount = 0,
		children
	}: Props = $props();
	const titleId = $props.id();
	const bodyId = `${titleId}-body`;
	const validationId = `${titleId}-validation`;
	let isCollapsedState = $state(false);
	const isCollapsed = $derived(isCollapsedState);

	onMount(() => {
		if (persistenceKey && readCollapsedKeys().includes(persistenceKey)) {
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

<section class="section" class:section--collapsed={isCollapsed} aria-labelledby={titleId}>
	<svelte:element this={headingLevel} class="section-heading" aria-label={title}>
		<span id={titleId}>{title}</span>
		<ActionControl
			variant="ghost"
			size="small"
			aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${title}`}
			title={isCollapsed ? 'Expand' : 'Collapse'}
			aria-expanded={!isCollapsed}
			aria-controls={bodyId}
			aria-describedby={isCollapsed && validationCount > 0 ? validationId : undefined}
			onclick={toggleCollapsed}
		>
			<svg class="section-toggle-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
				<path d={isCollapsed ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} />
			</svg>
		</ActionControl>
		{#if isCollapsed && validationCount > 0}
			<ValidationCount count={validationCount} descriptionId={validationId} />
		{/if}
	</svelte:element>
	<div id={bodyId} class="section-body" aria-hidden={isCollapsed} inert={isCollapsed}>
		<div class="section-body-motion">
			<div class="section-content">
				{@render children()}
			</div>
		</div>
	</div>
</section>

<style>
	.section {
		width: 100%;
		min-width: 0;
		border-block-end: 1px solid color-mix(in srgb, var(--color-foreground) 55%, transparent);
		padding-block-end: 8px;
	}

	.section-heading {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		margin: 0;
		overflow-wrap: anywhere;
		font-size: var(--section-heading-size, 20px);
		font-weight: 600;
		line-height: 1.2;
	}

	.section-toggle-icon {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}

	.section-body {
		display: grid;
		grid-template-rows: 1fr;
		transition: grid-template-rows 200ms ease;
	}

	.section-body-motion {
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}

	.section-content {
		padding: 6px;
	}

	.section--collapsed .section-body {
		grid-template-rows: 0fr;
	}

	@media (prefers-reduced-motion: reduce) {
		.section-body {
			transition-duration: 0ms;
		}
	}

	@media (max-width: 759px) {
		.section-heading {
			font-size: 18px;
		}
	}
</style>

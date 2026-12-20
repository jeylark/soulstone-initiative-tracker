<script lang="ts">
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';
	import measureActionControlGroup from './measure-action-control-group';

	interface Props {
		/** Button group items to display. */
		children: Snippet;
		/** Direction in which buttons are arranged. */
		orientation?: 'horizontal' | 'vertical';
		/** Whether the group fills the available width. */
		isFullWidth?: boolean;
		/** Caller-owned class for the group container. */
		class?: string;
	}

	let {
		children,
		orientation = 'horizontal',
		isFullWidth = false,
		class: className = ''
	}: Props = $props();

	let group: HTMLDivElement;
	let measurementHost: HTMLDivElement;
	let measurement = $state.raw<ReturnType<typeof measureActionControlGroup>>();

	onMount(() => {
		measurement = measureActionControlGroup(
			() => group,
			() => measurementHost,
			() => orientation
		);
		return () => measurement?.stop();
	});

	$effect(() => {
		void [orientation, isFullWidth];
		measurement?.measure();
	});
</script>

<div
	bind:this={group}
	class={`action-control-group action-control-group--${orientation} ${isFullWidth ? 'action-control-group--full-width' : ''} ${className}`}
>
	{@render children()}
	<div
		class="action-control-group-measurement"
		aria-hidden="true"
		inert
		bind:this={measurementHost}
	></div>
</div>

<style>
	.action-control-group {
		position: relative;
		display: inline-grid;
		grid-template-columns: repeat(var(--action-control-group-columns, 1), minmax(0, 1fr));
		gap: var(--action-control-group-gap, 8px);
		width: var(--action-control-group-target-width, max-content);
		max-width: 100%;
		min-width: 0;
	}

	.action-control-group--full-width {
		width: 100%;
	}

	.action-control-group-measurement {
		position: absolute;
		visibility: hidden;
		pointer-events: none;
		inline-size: max-content;
	}
</style>

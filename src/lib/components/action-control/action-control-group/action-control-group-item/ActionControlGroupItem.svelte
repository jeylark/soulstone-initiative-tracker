<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** One ActionControl, including its feedback. */
		children: Snippet;
		/** Additional text labels to reserve space for throughout the group's lifetime. */
		sizingLabels?: readonly string[];
	}

	let { children, sizingLabels = [] }: Props = $props();
</script>

<div class="action-control-group-item" data-sizing-labels={JSON.stringify(sizingLabels)}>
	{@render children()}
</div>

<style>
	.action-control-group-item {
		min-width: 0;
		align-self: start;
		--action-control-width: 100%;
		--action-control-max-width: 100%;
		--action-control-height: var(--action-control-group-button-height, auto);
		--action-control-overflow-wrap: anywhere;
	}
</style>

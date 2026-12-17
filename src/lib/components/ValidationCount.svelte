<script lang="ts">
	interface Props {
		/** Number of validation errors. */
		count: number;
		/** ID used to associate the description with its control. */
		descriptionId: string;
	}

	let { count, descriptionId }: Props = $props();
</script>

<span class="validation-count" aria-hidden="true">{count}</span>
<span id={descriptionId} class="validation-description">
	{count} validation {count === 1 ? 'error' : 'errors'}
</span>

<style>
	.validation-count {
		display: inline-flex;
		min-width: 20px;
		height: 20px;
		align-items: center;
		justify-content: center;
		border-radius: 10px;
		padding-inline: 5px;
		background: var(--color-danger-surface);
		color: var(--color-danger);
		font-size: 0.75rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.validation-description {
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
</style>

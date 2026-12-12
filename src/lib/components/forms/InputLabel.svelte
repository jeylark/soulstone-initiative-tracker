<script lang="ts">
	import './form-controls.css';

	/** Public properties for the shared form-control label. */
	interface Props {
		/** Visible label text. */
		readonly label: string;
		/** Optional id so a group can reference the label with `aria-labelledby`. */
		readonly id?: string;
		/** Caller-owned class appended to the shared label class. */
		readonly class?: string;
		/** Whether the label is visually hidden while remaining accessible. */
		readonly isVisuallyHidden?: boolean;
	}

	let { label, id, class: className = '', isVisuallyHidden = false }: Props = $props();
</script>

<span
	{id}
	class={`form-control-label ${className}`.trim()}
	class:visually-hidden={isVisuallyHidden}
>
	{label}
</span>

<style>
	.form-control-label {
		font-size: 14px;
	}
</style>

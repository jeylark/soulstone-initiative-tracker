<script lang="ts">
	/** Public properties for a validation or warning message shown with a form control. */
	interface Props {
		/** Id the control references from `aria-describedby`. */
		readonly id: string;
		/** `invalid` renders an alert in the danger color; `warning` renders a status in the warning color. */
		readonly kind: 'invalid' | 'warning';
		/** Message text. */
		readonly message: string;
	}

	let { id, kind, message }: Props = $props();
</script>

<p
	{id}
	class="validation-message"
	class:validation-message--invalid={kind === 'invalid'}
	class:validation-message--warning={kind === 'warning'}
	role={kind === 'invalid' ? 'alert' : 'status'}
>
	{message}
</p>

<style>
	.validation-message {
		margin: 0;
		font-size: 13px;
		line-height: 1.3;
	}

	.validation-message--warning {
		color: var(--color-warning);
	}

	.validation-message--invalid {
		color: var(--color-danger);
	}
</style>

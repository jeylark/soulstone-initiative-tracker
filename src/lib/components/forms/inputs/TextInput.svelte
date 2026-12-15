<script lang="ts">
	import '../form-controls.css';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import InputLabel from '../InputLabel.svelte';
	import ValidationMessage from '../../ValidationMessage.svelte';

	interface Props extends Omit<HTMLInputAttributes, 'type'> {
		/** Visible label text. */
		label: string;
		/** Caller-owned class applied to the label text. */
		labelClass?: string;
		/** Whether the label is visually hidden while remaining accessible. */
		isLabelVisuallyHidden?: boolean;
		/** Whether to display the warning message. */
		hasWarning?: boolean;
		/** Warning text shown below the input. */
		warningMessage?: string;
		/** Whether the value is invalid. */
		isInvalid?: boolean;
		/** Error text shown below the input. */
		invalidMessage?: string;
	}

	const inputId = $props.id();
	const warningId = `${inputId}-warning`;
	const invalidId = `${inputId}-invalid`;

	let {
		label,
		labelClass = '',
		isLabelVisuallyHidden = false,
		hasWarning = false,
		warningMessage,
		isInvalid = false,
		invalidMessage,
		'aria-describedby': externalDescribedBy,
		'aria-invalid': externalInvalid,
		class: className = '',
		...rest
	}: Props = $props();

	let describedBy = $derived(
		[
			...(externalDescribedBy ? [externalDescribedBy] : []),
			...(isInvalid && invalidMessage ? [invalidId] : []),
			...(hasWarning && warningMessage ? [warningId] : [])
		].join(' ') || undefined
	);
</script>

<div class="form-field-messages form-field-messages--align-labels">
	<label class="form-field">
		<InputLabel {label} class={labelClass} isVisuallyHidden={isLabelVisuallyHidden} />
		<input
			{...rest}
			class={`form-control ${className}${hasWarning ? ' form-control--warning' : ''}${isInvalid ? ' form-control--invalid' : ''}`}
			aria-invalid={isInvalid ? 'true' : externalInvalid}
			aria-describedby={describedBy}
			type="text"
		/>
	</label>
	<div class="form-control-message-area">
		{#if isInvalid && invalidMessage}
			<ValidationMessage id={invalidId} kind="invalid" message={invalidMessage} />
		{/if}
		{#if hasWarning && warningMessage}
			<ValidationMessage id={warningId} kind="warning" message={warningMessage} />
		{/if}
	</div>
</div>

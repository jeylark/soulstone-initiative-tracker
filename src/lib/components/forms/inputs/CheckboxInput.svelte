<script lang="ts">
	import '../form-controls.css';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import ValidationMessage from '../../ValidationMessage.svelte';

	interface Props extends Omit<HTMLInputAttributes, 'type'> {
		label: string;
		isLabelVisuallyHidden?: boolean;
		/** Whether to display the warning message. */
		hasWarning?: boolean;
		/** Warning text shown below the checkbox. */
		warningMessage?: string;
		isInvalid?: boolean;
		invalidMessage?: string;
	}

	const inputId = $props.id();
	const invalidId = `${inputId}-invalid`;
	const warningId = `${inputId}-warning`;

	let {
		label,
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

<div class="form-field-messages">
	<span class="form-control-label-placeholder" aria-hidden="true"></span>
	<label class="form-checkbox-field" class:is-invalid={isInvalid}>
		<input
			{...rest}
			class={`form-checkbox-control ${className}`}
			aria-invalid={isInvalid ? 'true' : externalInvalid}
			aria-describedby={describedBy}
			type="checkbox"
		/>
		<span class:visually-hidden={isLabelVisuallyHidden}>{label}</span>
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

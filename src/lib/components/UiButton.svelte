<script lang="ts">
	import './forms/form-controls.css';
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';

	interface SharedProps {
		/** Visual style. ghost is a borderless text button; tab is a workflow tab with a selected indicator. Defaults to primary. */
		variant?: 'primary' | 'danger' | 'neutral' | 'ghost' | 'tab';
		/** Height of the button: medium (32px) or small (24px). Defaults to medium. */
		size?: 'medium' | 'small';
		/** Positions the button over the top corner of a containing card. */
		isOverlayAction?: boolean;
		/** Extra CSS classes appended to the control. */
		class?: string;
		/** Button or link content. */
		children: Snippet;
		/** Whether the action is invalid; shows `invalidMessage` as an alert. */
		isInvalid?: boolean;
		/** Error text shown after the control. */
		invalidMessage?: string;
		/** Whether to display `warningMessage` as a status. */
		hasWarning?: boolean;
		/** Warning text shown after the control. */
		warningMessage?: string;
		/** Disables a button natively. A link loses its `href`, is skipped by keyboard focus, and ignores clicks. */
		// eslint-disable-next-line @typescript-eslint/naming-convention -- native attribute name
		disabled?: boolean;
	}

	/**
	 * Renders an `<a>` when `href` is given and a `<button>` otherwise. Handlers are typed on
	 * `HTMLElement` so they stay inferable at call sites for both elements.
	 */
	interface Props
		extends
			SharedProps,
			Omit<HTMLAttributes<HTMLElement>, keyof SharedProps>,
			ButtonOnlyProps,
			LinkOnlyProps {
		/** An already resolved URL. Renders the control as a link. */
		href?: string;
	}
	type ButtonOnlyProps = Pick<HTMLButtonAttributes, 'type' | 'name' | 'value' | 'form'>;
	type LinkOnlyProps = Pick<HTMLAnchorAttributes, 'target' | 'rel' | 'download' | 'hreflang'>;

	let {
		variant = 'primary',
		size = 'medium',
		isOverlayAction = false,
		class: className = '',
		isInvalid = false,
		invalidMessage,
		hasWarning = false,
		warningMessage,
		'aria-describedby': externalDescribedBy,
		children,
		href,
		...rest
	}: Props = $props();

	const messageId = $props.id();
	const invalidId = `${messageId}-invalid`;
	const warningId = `${messageId}-warning`;
	let describedBy = $derived(
		[
			...(externalDescribedBy ? [externalDescribedBy] : []),
			...(isInvalid && invalidMessage ? [invalidId] : []),
			...(hasWarning && warningMessage ? [warningId] : [])
		].join(' ') || undefined
	);
	let classes = $derived(
		`ui-button ui-button--${variant} ${size === 'small' ? 'ui-button--small' : ''} ${isOverlayAction ? 'ui-button--overlay-action' : ''} ${className}`
	);
	let linkRest = $derived(rest as HTMLAnchorAttributes & Pick<Props, 'disabled'>);
	let buttonRest = $derived(rest as HTMLButtonAttributes);
</script>

{#if href !== undefined}
	{@const {
		disabled: isDisabled,
		onclick,
		tabindex,
		role,
		'aria-disabled': ariaDisabled,
		...anchorRest
	} = linkRest}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass an already resolved href -->
	<a
		{...anchorRest}
		class={classes}
		href={isDisabled ? undefined : href}
		role={isDisabled ? 'link' : role}
		tabindex={isDisabled ? -1 : tabindex}
		aria-describedby={describedBy}
		aria-disabled={isDisabled ? 'true' : ariaDisabled}
		onclick={isDisabled ? (event) => event.preventDefault() : onclick}
	>
		{@render children()}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button type="button" {...buttonRest} class={classes} aria-describedby={describedBy}>
		{@render children()}
	</button>
{/if}
{#if isInvalid && invalidMessage}
	<p id={invalidId} class="form-control-message form-control-message--invalid" role="alert">
		{invalidMessage}
	</p>
{/if}
{#if hasWarning && warningMessage}
	<p id={warningId} class="form-control-message form-control-message--warning" role="status">
		{warningMessage}
	</p>
{/if}

<style>
	.ui-button {
		display: inline-flex;
		box-sizing: border-box;
		width: var(--ui-button-width, auto);
		max-width: var(--ui-button-max-width, none);
		height: var(--ui-button-height, auto);
		overflow-wrap: var(--ui-button-overflow-wrap, normal);
		min-height: 32px;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 4px 12px;
		border: 1px solid transparent;
		border-radius: 4px;
		cursor: pointer;
		font: inherit;
		text-decoration: none;
	}

	.ui-button:focus-visible {
		outline: var(--focus-ring);
		outline-offset: var(--focus-ring-offset);
	}

	.ui-button:disabled,
	.ui-button[aria-disabled='true'] {
		cursor: not-allowed;
		opacity: 0.55;
	}

	.ui-button--primary {
		color: white;
		border-color: var(--color-accent);
		background: var(--color-accent);
	}

	.ui-button--danger {
		color: var(--color-danger);
		background: var(--color-danger-surface);
	}

	.ui-button--danger:hover:not(:disabled, [aria-disabled='true']) {
		background: var(--color-danger-hover);
	}

	.ui-button--neutral {
		padding-inline: 12px;
		border-color: var(--color-border);
		background: transparent;
		color: var(--color-foreground);
		font-size: 13px;
	}

	.ui-button--neutral:hover:not(:disabled, [aria-disabled='true']) {
		border-color: var(--color-accent);
	}

	.ui-button--ghost {
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		text-decoration: none;
	}

	.ui-button--tab {
		flex: 1 1 0;
		min-width: 0;
		padding-inline: 8px;
		border: 0;
		border-bottom: 3px solid transparent;
		border-radius: 0;
		background: transparent;
		color: var(--color-foreground);
		font-weight: 600;
	}

	.ui-button--tab[aria-selected='true'] {
		border-bottom-color: var(--color-accent);
	}

	.ui-button--tab[aria-disabled='true'] {
		color: color-mix(in srgb, var(--color-foreground) 55%, var(--color-background));
		cursor: not-allowed;
		opacity: 1;
	}

	.ui-button--tab:focus-visible {
		outline-offset: -2px;
	}

	.ui-button--small {
		min-width: 24px;
		min-height: 24px;
		padding: 2px 6px;
	}

	.ui-button--overlay-action {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-end: 4px;
	}
</style>

<script lang="ts">
	import { ValidationMessage } from '#lib/components';
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	interface SharedProps {
		/** Visual style. ghost is a borderless text button; tab is a workflow tab with a selected indicator. Defaults to primary. */
		variant?: 'primary' | 'danger' | 'neutral' | 'ghost' | 'tab';
		/** Height of the button: medium (32px) or small (24px). Defaults to medium. */
		size?: 'medium' | 'small';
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
	}

	type AnchorProps = HTMLAnchorAttributes &
		Required<Pick<HTMLAnchorAttributes, 'href'>> &
		Partial<Pick<HTMLButtonElement, 'disabled'>> &
		SharedProps;
	type ButtonProps = HTMLButtonAttributes & { href?: undefined } & SharedProps;

	/**
	 * Renders an `<a>` when `href` is given and a `<button>` otherwise. Link hrefs must already be
	 * resolved. Disabled links lose their href, are removed from the tab order, and ignore clicks.
	 */
	type Props = AnchorProps | ButtonProps;

	let {
		variant = 'primary',
		size = 'medium',
		isInvalid = false,
		invalidMessage,
		hasWarning = false,
		warningMessage,
		'aria-describedby': ariaDescribedBy,
		children,
		...rest
	}: Props = $props();

	const baseId = $props.id();
	const invalidId = `${baseId}-invalid`;
	const warningId = `${baseId}-warning`;

	let describedBy = $derived(
		[
			...(ariaDescribedBy ? [ariaDescribedBy] : []),
			...(isInvalid && invalidMessage ? [invalidId] : []),
			...(hasWarning && warningMessage ? [warningId] : [])
		].join(' ') || undefined
	);
	let classes = $derived(
		`action-control action-control--${variant} ${size === 'small' ? 'action-control--small' : ''}`
	);
</script>

{#if rest.href !== undefined}
	{@const {
		// remove disabled so it doesn't get passed to the <a> element, which would be invalid HTML
		disabled: isDisabled,
		...anchorProps
	} = rest}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass an already resolved href -->
	<a
		{...anchorProps}
		class={[classes, rest.class]}
		href={isDisabled ? undefined : rest.href}
		role={isDisabled ? 'link' : rest.role}
		tabindex={isDisabled ? -1 : rest.tabindex}
		aria-describedby={describedBy}
		aria-disabled={isDisabled ? 'true' : rest['aria-disabled']}
		onclick={isDisabled ? (event: MouseEvent) => event.preventDefault() : rest.onclick}
	>
		{@render children()}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button type="button" {...rest} class={[classes, rest.class]} aria-describedby={describedBy}>
		{@render children()}
	</button>
{/if}
{#if isInvalid && invalidMessage}
	<ValidationMessage id={invalidId} kind="invalid" message={invalidMessage} />
{/if}
{#if hasWarning && warningMessage}
	<ValidationMessage id={warningId} kind="warning" message={warningMessage} />
{/if}

<style>
	.action-control {
		display: inline-flex;
		box-sizing: border-box;
		width: var(--action-control-width, auto);
		max-width: var(--action-control-max-width, none);
		height: var(--action-control-height, auto);
		overflow-wrap: var(--action-control-overflow-wrap, normal);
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

	.action-control:focus-visible {
		outline: var(--focus-ring);
		outline-offset: var(--focus-ring-offset);
	}

	.action-control:disabled,
	.action-control[aria-disabled='true'] {
		cursor: not-allowed;
		opacity: 0.55;
	}

	.action-control--primary {
		color: white;
		border-color: var(--color-accent);
		background: var(--color-accent);
	}

	.action-control--danger {
		color: var(--color-danger);
		background: var(--color-danger-surface);
	}

	.action-control--danger:hover:not(:disabled, [aria-disabled='true']) {
		background: var(--color-danger-hover);
	}

	.action-control--neutral {
		padding-inline: 12px;
		border-color: var(--color-border);
		background: transparent;
		color: var(--color-foreground);
		font-size: 13px;
	}

	.action-control--neutral:hover:not(:disabled, [aria-disabled='true']) {
		border-color: var(--color-accent);
	}

	.action-control--ghost {
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		text-decoration: none;
	}

	.action-control--tab {
		/* Content-sized shares, so the selected tab keeps its label while the others show icons only. */
		flex: 1 1 auto;
		min-width: 0;
		padding-inline: 8px;
		border: 0;
		border-bottom: 3px solid transparent;
		border-radius: 0;
		background: transparent;
		color: var(--color-foreground);
		font-weight: 600;
	}

	.action-control--tab[aria-selected='true'] {
		border-bottom-color: var(--color-accent);
	}

	.action-control--tab[aria-disabled='true'] {
		color: color-mix(in srgb, var(--color-foreground) 55%, var(--color-background));
		cursor: not-allowed;
		opacity: 1;
	}

	.action-control--tab:focus-visible {
		outline-offset: -2px;
	}

	.action-control--small {
		min-width: 24px;
		min-height: 24px;
		padding: 2px 6px;
	}
</style>

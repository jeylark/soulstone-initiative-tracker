<script lang="ts">
	import type { Snippet } from 'svelte';
	import './faction-tone.css';

	interface Props {
		/** Content containing a Card with the caller-owned faction-card class. */
		children: Snippet;
		/** Active faction color, or a neutral theme surface. */
		activeColor?: string;
		/** Dimmed faction tint, or a neutral theme surface. */
		dimmedColor?: string;
		/** Text color for the active faction color. */
		activeTextColor?: string;
		/** Whether the card represents the current turn. */
		isCurrent?: boolean;
		/** Additional caller-owned wrapper classes. */
		class?: string;
	}

	let {
		children,
		activeColor,
		dimmedColor,
		activeTextColor,
		isCurrent = false,
		class: className = ''
	}: Props = $props();
</script>

<div
	class={`faction-tone ${className}`}
	class:is-current={isCurrent}
	style:--faction-active={activeColor ?? 'var(--color-surface-inset)'}
	style:--faction-dimmed={dimmedColor ?? 'var(--color-surface-subtle)'}
	style:--faction-active-text={activeTextColor ?? 'var(--color-foreground)'}
>
	{@render children()}
</div>

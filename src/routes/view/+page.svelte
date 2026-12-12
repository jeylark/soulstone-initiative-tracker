<script lang="ts">
	import { tick } from 'svelte';
	import { UiButton, TextInput, ViewPage } from '#lib/components';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { joinLiveSession, LiveSessionRequestError } from '#lib';

	let sessionCode = $state('');
	let invalidMessage = $state('');
	let isJoining = $state(false);
	let form: HTMLFormElement;

	function focusSessionCode(): void {
		form.querySelector('input')?.focus();
	}

	async function submitSessionCode(): Promise<void> {
		if (isJoining) return;
		sessionCode = sessionCode.trim().toUpperCase();
		if (!sessionCode) {
			invalidMessage = 'Enter a session code.';
			focusSessionCode();
			return;
		}
		if (
			!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}(?:[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4})?$/.test(
				sessionCode
			)
		) {
			invalidMessage = 'Enter a 4- or 8-character code.';
			focusSessionCode();
			return;
		}
		invalidMessage = '';
		const submittedCode = sessionCode;
		isJoining = true;
		try {
			await joinLiveSession(submittedCode);
			await goto(resolve('/view/[sessioncode]', { sessioncode: submittedCode }));
		} catch (error) {
			invalidMessage =
				error instanceof LiveSessionRequestError
					? error.message
					: 'Unable to join the live session. Check the code and try again.';
		} finally {
			isJoining = false;
		}
		if (invalidMessage) {
			// The field is disabled while joining, which drops focus; restore it once re-enabled.
			await tick();
			focusSessionCode();
		}
	}
</script>

<ViewPage title="Join a live session">
	<form
		bind:this={form}
		onsubmit={(event) => {
			event.preventDefault();
			void submitSessionCode();
		}}
	>
		<TextInput
			label="Session code"
			name="sessionCode"
			value={sessionCode}
			maxlength={8}
			autocomplete="off"
			spellcheck={false}
			disabled={isJoining}
			isInvalid={invalidMessage !== ''}
			{invalidMessage}
			oninput={(event) => {
				sessionCode = event.currentTarget.value;
				invalidMessage = '';
			}}
		/>
		<div class="join-action">
			<UiButton type="submit" disabled={isJoining}>Join session</UiButton>
		</div>
		{#if isJoining}
			<p role="status">Joining live session...</p>
		{/if}
	</form>
</ViewPage>

<style>
	form {
		display: grid;
		gap: 16px;
		max-inline-size: 32rem;
	}

	.join-action {
		justify-self: start;
	}
</style>

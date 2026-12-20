<script lang="ts">
	import { tick } from 'svelte';
	import { ActionControl, TextInput, ViewPage } from '#lib/components';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { joinLiveSession, LiveSessionRequestError } from '#lib/common';

	let viewerCode = $state('');
	let invalidMessage = $state('');
	let isJoining = $state(false);
	let form: HTMLFormElement;

	function focusViewerCode(): void {
		form.querySelector('input')?.focus();
	}

	async function submitViewerCode(): Promise<void> {
		if (isJoining) return;
		viewerCode = viewerCode.trim().toUpperCase();
		if (!viewerCode) {
			invalidMessage = 'Enter a session code.';
			focusViewerCode();
			return;
		}
		if (
			!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}(?:[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4})?$/.test(
				viewerCode
			)
		) {
			invalidMessage = 'Enter a 4- or 8-character code.';
			focusViewerCode();
			return;
		}
		invalidMessage = '';
		const submittedCode = viewerCode;
		isJoining = true;
		try {
			await joinLiveSession(submittedCode);
			await goto(resolve('/view/[viewerCode]', { viewerCode: submittedCode }));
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
			focusViewerCode();
		}
	}
</script>

<ViewPage title="Join a live session">
	<form
		bind:this={form}
		onsubmit={(event) => {
			event.preventDefault();
			void submitViewerCode();
		}}
	>
		<TextInput
			label="Session code"
			name="viewerCode"
			value={viewerCode}
			maxlength={8}
			autocomplete="off"
			spellcheck={false}
			disabled={isJoining}
			isInvalid={invalidMessage !== ''}
			{invalidMessage}
			oninput={(event) => {
				viewerCode = event.currentTarget.value;
				invalidMessage = '';
			}}
		/>
		<div class="join-action">
			<ActionControl type="submit" disabled={isJoining}>Join session</ActionControl>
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

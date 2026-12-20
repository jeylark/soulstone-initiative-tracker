<script lang="ts">
	import { ActionControl, Card } from '#lib/components';

	interface Props {
		/** Whether the create action is unavailable, for example while another operation is running. */
		isDisabled: boolean;
		/** Whether a new challenge is currently being created. */
		isCreating: boolean;
		/** Called when the DM asks to create a new challenge. */
		onCreate: () => void;
	}

	let { isDisabled, isCreating, onCreate }: Props = $props();
</script>

<Card title="New challenge" headingLevel="h3" headerSize="medium" isFullHeight>
	<div class="new-challenge-body">
		<ActionControl disabled={isDisabled} onclick={onCreate}>
			{isCreating ? 'Creating…' : 'Create new challenge'}
		</ActionControl>
	</div>
</Card>

<style>
	.new-challenge-body {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 100%;
	}
</style>

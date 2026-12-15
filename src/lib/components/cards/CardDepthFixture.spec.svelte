<script lang="ts">
	import Card from './Card.svelte';
</script>

<Card title="Depth 0">
	<p>Top-level card</p>
	<Card title="Depth 1">
		<section>
			<Card title="Depth 2">
				<div>
					<Card title="Depth 3">
						<p>Deep card</p>
					</Card>
				</div>
			</Card>
		</section>
	</Card>
</Card>

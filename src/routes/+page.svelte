<script lang="ts">
	import LandingAction from './LandingAction.svelte';
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Soulstone Initiative Tracker</title>
	<meta name="description" content="Manage your own challenge or watch a running challenge." />
</svelte:head>

<section aria-labelledby="page-title">
	<img class="landing-logo" src="/soulstone-logo.png" alt="" width="512" height="512" />

	<div class="landing-copy">
		<h1 id="page-title">Initiative Tracker</h1>

		<ul aria-label="Available actions">
			<li>
				<LandingAction
					href={resolve('/challenges')}
					title="Host"
					description="Manage your own challenge"
				/>
			</li>
			<li>
				<LandingAction
					href={resolve('/view')}
					title="Join"
					description="Watch a running challenge"
				/>
			</li>
		</ul>
	</div>
</section>

<style>
	section {
		padding-top: clamp(64px, 12svh, 112px);
	}

	.landing-logo {
		display: block;
		width: clamp(96px, 30vw, 128px);
		max-width: 100%;
		height: auto;
		margin-bottom: 12px;
	}

	h1 {
		margin: 0 0 28px;
		font-family: var(--font-family-heading);
		font-size: clamp(26px, 8vw, 42px);
		font-weight: 400;
		letter-spacing: -0.045em;
	}

	ul {
		margin: 0;
		padding: 0;
		border-top: 1px solid var(--color-border-subtle);
		list-style: none;
	}

	li {
		margin: 0;
	}

	@media (min-width: 760px) {
		section {
			display: grid;
			min-height: calc(100svh - 168px);
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
			align-items: center;
			column-gap: clamp(48px, 8vw, 128px);
			padding-block: 48px;
		}

		.landing-logo {
			width: clamp(280px, 34vw, 440px);
			margin: 0;
			justify-self: center;
		}

		h1 {
			margin: 0 0 40px;
			font-size: clamp(40px, 5vw, 64px);
			line-height: 1.08;
		}
	}

	@media (min-width: 1440px) {
		section {
			column-gap: 140px;
		}
	}
</style>

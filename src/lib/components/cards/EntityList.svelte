<script lang="ts" generics="T extends { id: StableId }">
	import { tick, type Snippet } from 'svelte';
	import type { HTMLFieldsetAttributes } from 'svelte/elements';
	import { ActionControl } from '#lib/components';
	import attributeStep from '../overflow/attribute-step';
	import shrinkOnOverflow from '../overflow/shrink-on-overflow';
	import type { StableId } from '#lib/data';
	import EntityListItem from './EntityListItem.svelte';
	import type { DeepReadonly } from '#lib/common';

	type AddIcon = 'faction' | 'player' | 'npc' | 'npcType' | 'turn';

	/** SVG path data (24x24 viewBox, stroked) for each entity icon. */
	const iconPaths: Record<AddIcon, readonly string[]> = {
		faction: ['M5 21V4', 'M5 4h12l-2.5 4L17 12H5'],
		player: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1'],
		npc: [
			'M5 21V11a7 7 0 0 1 14 0v10l-2.33-2L14.33 21 12 19l-2.33 2L7.33 19z',
			'M9.5 11h.01',
			'M14.5 11h.01'
		],
		npcType: [
			'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z',
			'M7.5 7.5h.01'
		],
		turn: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2']
	};

	interface AddAction {
		/** Visible label of the add action. Keep it short. */
		label: string;
		/** Accessible name when the visible label needs more context. It must contain the visible label. */
		ariaLabel?: string;
		/** Entity icon shown after a plus icon. The label text of all actions is hidden only while the actions would overflow or wrap; the accessible name stays. */
		icon?: AddIcon;
		/** Whether this action is currently unavailable. */
		isDisabled?: boolean;
		/** Called when the action is activated. */
		onAdd: () => void;
	}

	interface EntityItemOptions {
		/** Heading level of the entity card. */
		headingLevel?: 'h2' | 'h3' | 'h4' | 'h5';
		/** Visual size of the entity card heading. */
		headerSize?: 'large' | 'medium' | 'small' | 'compact';
		/** Padding of the entity card. */
		spacing?: 'standard' | 'compact';
		/** Adds a collapse toggle to the entity card. The collapsed state is remembered by entity id. */
		isCollapsible?: boolean;
		/** Number of validation errors inside this entity. */
		validationCount?: number;
		/** Tooltip shown on the remove button. */
		removeTitle?: string;
		/** Whether the remove button is disabled. */
		isRemoveDisabled?: boolean;
		/** Attributes applied to the entity fieldset. */
		fieldsetAttributes?: HTMLFieldsetAttributes;
	}

	interface Props {
		/** Caller-owned class applied to the list root. */
		class?: string;
		/** Add actions shown after the entity items. */
		addActions: readonly AddAction[];
		/** Each snippet renders one supplemental item after entities and before add actions. */
		afterEntityItems?: readonly Snippet[];
		/** Selects the accessible name of each entity group. */
		legendSelector?: (entity: DeepReadonly<T>, index: number) => string;
		/** Selects the accessible name of each remove button. */
		removeAriaLabelSelector?: (entity: DeepReadonly<T>, index: number) => string;
		/** Selects item presentation and fieldset attributes for an entity. */
		itemOptionsSelector?: (entity: DeepReadonly<T>, index: number) => EntityItemOptions;
		/** Called with the entity whose remove button was activated. */
		onRemove?: (entity: DeepReadonly<T>) => void;
		/** How the items are arranged: vertical stack, wrapping strip, or responsive grid. */
		layout?: 'grid' | 'strip' | 'stack';
		/** Whether grid items keep their width when other tracks are empty. */
		isGridItemWidthStable?: boolean;
		/** Entities rendered in the list. */
		entities: readonly DeepReadonly<T>[];
		/** Content rendered inside each entity item, with its zero-based index. */
		entityEditor: Snippet<[DeepReadonly<T>, number]>;
	}

	let {
		class: className = '',
		addActions,
		onRemove,
		removeAriaLabelSelector,
		itemOptionsSelector,
		layout = 'stack',
		isGridItemWidthStable = false,
		entities,
		entityEditor,
		legendSelector,
		afterEntityItems
	}: Props = $props();

	let root: HTMLElement | undefined;

	/**
	 * Removes an entity and keeps keyboard focus in the list. A removed item takes its focused
	 * remove button with it, so focus moves to the remove button now at the same position, the
	 * last one, or the first enabled add action. Nothing moves when the caller declined the
	 * removal or focus is already elsewhere.
	 */
	async function removeEntity(entity: DeepReadonly<T>, index: number): Promise<void> {
		const hasFocusOnRemove =
			document.activeElement instanceof HTMLElement &&
			document.activeElement.hasAttribute('data-entity-remove');
		onRemove?.(entity);
		if (!hasFocusOnRemove) return;

		await tick();
		const active = document.activeElement;
		if (!root || (active && active !== document.body)) return;
		const removeButtons = [
			...root.querySelectorAll<HTMLButtonElement>('[data-entity-remove]')
		].filter((button) => button.closest('.entity-list') === root);
		const addButtons = [
			...root.querySelectorAll<HTMLButtonElement>('.entity-list-actions > button')
		].filter((button) => button.closest('.entity-list') === root);
		[removeButtons[index], removeButtons.at(-1), ...addButtons]
			.find((button) => button && !button.disabled)
			?.focus();
	}
</script>

<div class={`entity-list ${className}`} bind:this={root}>
	<div
		class={`entity-list-items entity-list-items--${layout}`}
		class:entity-list-items--grid-stable={layout === 'grid' && isGridItemWidthStable}
	>
		{#each entities as entity, index (entity.id)}
			{@const itemOptions = itemOptionsSelector?.(entity, index) ?? {}}
			<EntityListItem
				legend={legendSelector?.(entity, index) ?? ''}
				removeAriaLabel={removeAriaLabelSelector?.(entity, index) ?? ''}
				onRemove={onRemove ? () => removeEntity(entity, index) : undefined}
				headingLevel={itemOptions.headingLevel}
				headerSize={itemOptions.headerSize}
				spacing={itemOptions.spacing}
				isStripItem={layout === 'strip'}
				isCollapsible={itemOptions.isCollapsible}
				validationCount={itemOptions.validationCount}
				persistenceKey={entity.id}
				removeTitle={itemOptions.removeTitle}
				isRemoveDisabled={itemOptions.isRemoveDisabled}
				{...itemOptions.fieldsetAttributes}
			>
				{@render entityEditor(entity, index)}
			</EntityListItem>
		{/each}
		{#each afterEntityItems ?? [] as afterEntityItem, index (index)}
			{#if layout === 'strip'}
				<div class="entity-list-strip-item">{@render afterEntityItem()}</div>
			{:else}
				{@render afterEntityItem()}
			{/if}
		{/each}
	</div>
	<div
		class="entity-list-actions"
		data-labels-hidden={undefined}
		use:shrinkOnOverflow={{ steps: [attributeStep('data-labels-hidden')] }}
	>
		{#each addActions as addAction, index (index)}
			<ActionControl
				aria-label={addAction.ariaLabel ?? (addAction.icon ? addAction.label : undefined)}
				disabled={addAction.isDisabled}
				onclick={addAction.onAdd}
			>
				{#if addAction.icon}
					<svg
						class="entity-list-add-icon"
						data-icon="plus"
						aria-hidden="true"
						focusable="false"
						viewBox="0 0 24 24"
					>
						<path d="M12 5v14M5 12h14" />
					</svg>
					<svg
						class="entity-list-add-icon"
						data-icon={addAction.icon}
						aria-hidden="true"
						focusable="false"
						viewBox="0 0 24 24"
					>
						{#each iconPaths[addAction.icon] as path (path)}
							<path d={path} />
						{/each}
					</svg>
					<span class="entity-list-add-label">{addAction.label}</span>
				{:else}
					{addAction.label}
				{/if}
			</ActionControl>
		{/each}
	</div>
</div>

<style>
	.entity-list {
		display: grid;
		gap: 8px;
		min-width: 0;
	}

	.entity-list-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.entity-list-add-icon {
		flex: none;
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}

	.entity-list-actions[data-labels-hidden] .entity-list-add-label {
		display: none;
	}

	.entity-list-items:empty {
		display: none;
	}

	.entity-list-items--stack {
		display: grid;
		gap: 12px;
	}

	.entity-list-items--strip {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 12px;
	}

	.entity-list-strip-item {
		flex: 0 1 min(280px, 100%);
		min-width: 0;
	}

	.entity-list-items--grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
		align-items: start;
		gap: 12px;
	}

	.entity-list-items--grid-stable {
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
	}
</style>

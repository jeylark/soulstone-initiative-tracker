<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import type { CssLength } from '../turn-order/css-length';

	interface Props {
		children: Snippet;
		minItemWidth: CssLength;
		gap: CssLength;
		isHeightOptimized?: boolean;
	}

	let { children, minItemWidth, gap, isHeightOptimized = true }: Props = $props();
	let container: HTMLDivElement;

	type InlineStyle = { value: string; priority: string };
	type ManagedStyles = { element: HTMLElement; properties: Record<string, InlineStyle> };
	const managedProperties = ['flex-grow', 'flex-shrink', 'flex-basis', 'min-width'];
	const originalStyles: ManagedStyles[] = [];

	function rememberStyles(element: HTMLElement): void {
		if (originalStyles.some((entry) => entry.element === element)) return;
		const properties: Record<string, InlineStyle> = {};
		for (const property of managedProperties) {
			properties[property] = {
				value: element.style.getPropertyValue(property),
				priority: element.style.getPropertyPriority(property)
			};
		}
		originalStyles.push({ element, properties });
	}

	function restoreStyles(element: HTMLElement): void {
		const index = originalStyles.findIndex((entry) => entry.element === element);
		const entry = originalStyles[index];
		if (!entry) return;

		for (const [property, original] of Object.entries(entry.properties)) {
			if (original.value) {
				element.style.setProperty(property, original.value, original.priority);
			} else {
				element.style.removeProperty(property);
			}
		}
		originalStyles.splice(index, 1);
	}

	onMount(() => {
		let frame: number | undefined;

		function arrangeItems(): void {
			const items = [...container.children].filter(
				(item): item is HTMLElement => item instanceof HTMLElement
			);
			const currentItems = new Set(items);

			for (const { element } of [...originalStyles]) {
				if (!currentItems.has(element)) restoreStyles(element);
			}

			for (const item of items) {
				rememberStyles(item);
				item.style.setProperty('flex-grow', '1');
				item.style.setProperty('flex-shrink', '1');
				item.style.setProperty('flex-basis', minItemWidth);
				item.style.setProperty('min-width', `min(${minItemWidth}, 100%)`);
			}

			if (!isHeightOptimized) return;

			let totalHeight = container.getBoundingClientRect().height;
			const fullRowItems: HTMLElement[] = [];
			while (true) {
				let bestItem: HTMLElement | undefined;
				let bestHeight = totalHeight;

				for (const item of items) {
					if (fullRowItems.includes(item)) continue;
					item.style.setProperty('flex-basis', '100%');
					const candidateHeight = container.getBoundingClientRect().height;
					item.style.setProperty('flex-basis', minItemWidth);

					if (candidateHeight < bestHeight) {
						bestItem = item;
						bestHeight = candidateHeight;
					}
				}

				if (!bestItem) break;
				fullRowItems.push(bestItem);
				bestItem.style.setProperty('flex-basis', '100%');
				totalHeight = bestHeight;
			}
		}

		function scheduleArrange(): void {
			if (frame !== undefined) cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				frame = undefined;
				arrangeItems();
			});
		}

		const resizeObserver = new ResizeObserver(scheduleArrange);
		const mutationObserver = new MutationObserver(scheduleArrange);
		const mutationOptions: MutationObserverInit = {};
		mutationOptions['childList'] = true;
		resizeObserver.observe(container);
		mutationObserver.observe(container, mutationOptions);
		scheduleArrange();

		return () => {
			if (frame !== undefined) cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			mutationObserver.disconnect();
			for (const { element } of [...originalStyles]) restoreStyles(element);
		};
	});
</script>

<div
	bind:this={container}
	class="flex-container"
	style={`display: flex; flex-wrap: wrap; align-items: start; gap: ${gap};`}
>
	{@render children()}
</div>

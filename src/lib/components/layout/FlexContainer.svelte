<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import type { CssLength } from '../turn-order/css-length';

	interface Props {
		children: Snippet;
		minItemWidth: CssLength;
		gap: CssLength;
	}

	let { children, minItemWidth, gap }: Props = $props();
	let container: HTMLDivElement;

	type InlineStyle = { value: string; priority: string };
	type ManagedStyles = { element: HTMLElement; properties: Record<string, InlineStyle> };
	type ItemRect = { left: number; top: number; width: number; height: number };
	const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
	const LAYOUT_ANIMATION_DURATION_MS = 180;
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
		let hasPendingArrange = false;
		const lastRects = new SvelteMap<HTMLElement, ItemRect>();
		const activeAnimations = new SvelteMap<HTMLElement, Animation>();
		const observedItems = new SvelteSet<HTMLElement>();

		const resizeObserver = new ResizeObserver(scheduleArrange);
		const mutationObserver = new MutationObserver(scheduleArrange);
		const mutationOptions: MutationObserverInit = {};
		mutationOptions['childList'] = true;

		function readItemRects(items: HTMLElement[]): Map<HTMLElement, ItemRect> {
			const containerRect = container.getBoundingClientRect();
			return new Map(
				items.map((item) => {
					const rect = item.getBoundingClientRect();
					return [
						item,
						{
							left: rect.left - containerRect.left,
							top: rect.top - containerRect.top,
							width: rect.width,
							height: rect.height
						}
					];
				})
			);
		}

		function arrangeItems(hasDeferredArrange = false): void {
			if (activeAnimations.size > 0) {
				hasPendingArrange = true;
				return;
			}

			const items = [...container.children].filter(
				(item): item is HTMLElement => item instanceof HTMLElement
			);
			const currentItems = new Set(items);
			const previousRects = hasDeferredArrange ? readItemRects(items) : new SvelteMap(lastRects);

			for (const { element } of [...originalStyles]) {
				if (!currentItems.has(element)) restoreStyles(element);
			}

			for (const item of observedItems) {
				if (currentItems.has(item)) continue;
				resizeObserver.unobserve(item);
				observedItems.delete(item);
				lastRects.delete(item);
			}

			for (const item of items) {
				if (!observedItems.has(item)) {
					resizeObserver.observe(item);
					observedItems.add(item);
				}
				rememberStyles(item);
				item.style.setProperty('flex-grow', '1');
				item.style.setProperty('flex-shrink', '1');
				item.style.setProperty('flex-basis', minItemWidth);
				item.style.setProperty('min-width', `min(${minItemWidth}, 100%)`);
			}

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

			const nextRects = readItemRects(items);
			const canAnimate =
				typeof window.matchMedia !== 'function' || !window.matchMedia(REDUCED_MOTION_QUERY).matches;

			if (canAnimate) {
				for (const item of items) {
					const previous = previousRects.get(item);
					const next = nextRects.get(item);
					if (!previous || !next) continue;
					if (
						Math.abs(previous.left - next.left) < 0.5 &&
						Math.abs(previous.top - next.top) < 0.5 &&
						Math.abs(previous.width - next.width) < 0.5 &&
						Math.abs(previous.height - next.height) < 0.5
					) {
						continue;
					}

					const scaleX = next.width > 0 ? previous.width / next.width : 1;
					const scaleY = next.height > 0 ? previous.height / next.height : 1;
					const translateX = previous.left - next.left + (previous.width - next.width) / 2;
					const translateY = previous.top - next.top + (previous.height - next.height) / 2;
					const animation = item.animate(
						[
							{
								translate: `${translateX}px ${translateY}px`,
								scale: `${scaleX} ${scaleY}`
							},
							{ translate: '0px 0px', scale: '1 1' }
						],
						{ duration: LAYOUT_ANIMATION_DURATION_MS, easing: 'ease-out' }
					);
					activeAnimations.set(item, animation);
					animation.onfinish = () => {
						if (activeAnimations.get(item) === animation) activeAnimations.delete(item);
						if (activeAnimations.size === 0 && hasPendingArrange) scheduleArrange();
					};
				}
			}

			lastRects.clear();
			for (const [item, rect] of nextRects) lastRects.set(item, rect);
		}

		function scheduleArrange(): void {
			if (activeAnimations.size > 0) {
				hasPendingArrange = true;
				return;
			}
			if (frame !== undefined) cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				frame = undefined;
				const hasDeferredArrange = hasPendingArrange;
				hasPendingArrange = false;
				arrangeItems(hasDeferredArrange);
			});
		}

		resizeObserver.observe(container);
		mutationObserver.observe(container, mutationOptions);
		scheduleArrange();

		return () => {
			if (frame !== undefined) cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			mutationObserver.disconnect();
			for (const animation of activeAnimations.values()) animation.cancel();
			activeAnimations.clear();
			lastRects.clear();
			observedItems.clear();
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

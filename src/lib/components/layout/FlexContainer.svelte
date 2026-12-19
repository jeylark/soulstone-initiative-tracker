<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import type { CssLength } from '../turn-order/css-length';

	interface Props {
		children: Snippet;
		minItemWidth: CssLength;
		gap: CssLength;
		/** Optional descendant selector whose max-content width raises the shared item minimum. */
		minItemWidthProbeSelector?: string;
	}

	let { children, minItemWidth, gap, minItemWidthProbeSelector }: Props = $props();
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

		function readRowCounts(items: HTMLElement[]): number[] {
			const rows: { top: number; count: number }[] = [];
			for (const item of items) {
				const top = item.getBoundingClientRect().top;
				const row = rows.find((entry) => Math.abs(entry.top - top) < 0.5);
				if (row) {
					row.count += 1;
				} else {
					rows.push({ top, count: 1 });
				}
			}
			return rows.map((row) => row.count);
		}

		function measureProbeWidth(item: HTMLElement, selector: string): number | undefined {
			const probe = item.querySelector<HTMLElement>(selector);
			if (!probe) return undefined;

			function horizontalSpace(styles: CSSStyleDeclaration): number {
				return [
					styles.paddingLeft,
					styles.paddingRight,
					styles.borderLeftWidth,
					styles.borderRightWidth,
					styles.marginLeft,
					styles.marginRight
				].reduce((total, value) => {
					const pixels = Number.parseFloat(value);
					return total + (Number.isFinite(pixels) ? pixels : 0);
				}, 0);
			}

			let outerWidth = 0;
			let currentElement: HTMLElement | null = probe;
			while (currentElement && currentElement !== item) {
				outerWidth += horizontalSpace(getComputedStyle(currentElement));
				currentElement = currentElement.parentElement;
			}
			if (currentElement !== item) return undefined;

			outerWidth += horizontalSpace(getComputedStyle(item));
			const managedProbeProperties = ['width', 'flex-grow', 'flex-shrink', 'flex-basis'];
			const originalProbeStyles = new Map(
				managedProbeProperties.map((property) => [
					property,
					{
						value: probe.style.getPropertyValue(property),
						priority: probe.style.getPropertyPriority(property)
					}
				])
			);

			try {
				probe.style.setProperty('width', 'max-content', 'important');
				probe.style.setProperty('flex-grow', '0', 'important');
				probe.style.setProperty('flex-shrink', '0', 'important');
				probe.style.setProperty('flex-basis', 'auto', 'important');
				return Math.ceil(probe.offsetWidth + outerWidth);
			} finally {
				for (const [property, original] of originalProbeStyles) {
					if (original?.value) {
						probe.style.setProperty(property, original.value, original.priority);
					} else {
						probe.style.removeProperty(property);
					}
				}
			}
		}

		function getBalanceScore(rowCounts: number[]): number {
			if (rowCounts.length === 0) return 0;
			const average = rowCounts.reduce((total, count) => total + count, 0) / rowCounts.length;
			return rowCounts.reduce((score, count) => score + (count - average) ** 2, 0);
		}

		function isBetterLayout(
			candidateHeight: number,
			currentHeight: number,
			candidateRowCounts: number[],
			currentRowCounts: number[]
		): boolean {
			if (candidateHeight < currentHeight - 0.5) return true;
			if (candidateHeight > currentHeight + 0.5) return false;

			const candidateBalance = getBalanceScore(candidateRowCounts);
			const currentBalance = getBalanceScore(currentRowCounts);
			if (candidateBalance < currentBalance - 0.001) return true;
			if (candidateBalance > currentBalance + 0.001) return false;
			return candidateRowCounts.length < currentRowCounts.length;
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

			const measuredMinWidth = minItemWidthProbeSelector
				? items.reduce(
						(width, item) =>
							Math.max(width, measureProbeWidth(item, minItemWidthProbeSelector) ?? 0),
						0
					)
				: 0;
			const itemMinWidth =
				measuredMinWidth > 0
					? `min(max(${minItemWidth}, ${measuredMinWidth}px), 100%)`
					: `min(${minItemWidth}, 100%)`;
			for (const item of items) {
				item.style.setProperty('min-width', itemMinWidth);
			}

			let selectedBases = items.map(() => minItemWidth);
			let totalHeight = container.getBoundingClientRect().height;
			let rowCounts = readRowCounts(items);
			const maxColumns = Math.max(...rowCounts, 0);
			const availableWidth = container.clientWidth;
			const columnGap = Number.parseFloat(getComputedStyle(container).columnGap);
			const resolvedGap = Number.isFinite(columnGap) ? columnGap : 0;

			if (availableWidth > 0 && maxColumns > 0) {
				const minRowCount = Math.ceil(items.length / maxColumns);
				for (let rowCount = minRowCount; rowCount <= items.length; rowCount += 1) {
					const baseItemsPerRow = Math.floor(items.length / rowCount);
					const extraItemsInRows = items.length % rowCount;
					const candidateBases: CssLength[] = [];

					for (let row = 0; row < rowCount; row += 1) {
						const itemsInRow = baseItemsPerRow + (row < extraItemsInRows ? 1 : 0);
						const basisWidth = (availableWidth - (itemsInRow - 1) * resolvedGap) / itemsInRow;
						if (basisWidth <= 0) break;
						candidateBases.push(
							...Array.from({ length: itemsInRow }, (): CssLength => `${basisWidth}px`)
						);
					}

					if (candidateBases.length !== items.length) continue;
					for (const [index, item] of items.entries()) {
						item.style.setProperty('flex-basis', candidateBases[index] ?? minItemWidth);
					}
					const candidateHeight = container.getBoundingClientRect().height;
					const candidateRowCounts = readRowCounts(items);
					if (isBetterLayout(candidateHeight, totalHeight, candidateRowCounts, rowCounts)) {
						selectedBases = candidateBases;
						totalHeight = candidateHeight;
						rowCounts = candidateRowCounts;
					}
				}
			}

			for (const [index, item] of items.entries()) {
				item.style.setProperty('flex-basis', selectedBases[index] ?? minItemWidth);
			}
			totalHeight = container.getBoundingClientRect().height;
			rowCounts = readRowCounts(items);
			const fullRowItems: HTMLElement[] = [];
			while (true) {
				let bestItemIndex = -1;
				let bestHeight = totalHeight;
				let bestRowCounts = rowCounts;

				for (const [index, item] of items.entries()) {
					if (fullRowItems.includes(item)) continue;
					item.style.setProperty('flex-basis', '100%');
					const candidateHeight = container.getBoundingClientRect().height;
					const candidateRowCounts = readRowCounts(items);
					item.style.setProperty('flex-basis', selectedBases[index] ?? minItemWidth);

					if (isBetterLayout(candidateHeight, bestHeight, candidateRowCounts, bestRowCounts)) {
						bestItemIndex = index;
						bestHeight = candidateHeight;
						bestRowCounts = candidateRowCounts;
					}
				}

				const bestItem = items[bestItemIndex];
				if (!bestItem) break;
				fullRowItems.push(bestItem);
				bestItem.style.setProperty('flex-basis', '100%');
				totalHeight = bestHeight;
				rowCounts = bestRowCounts;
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

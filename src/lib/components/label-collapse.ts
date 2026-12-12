import type { Action } from 'svelte/action';

/**
 * Attribute that `collapseLabels` sets on a group while its labels do not fit.
 * Owning components hide the label elements with a rule such as
 * `.group[data-labels-collapsed] .label { display: none; }`.
 */
export const COLLAPSED_LABELS_ATTRIBUTE = 'data-labels-collapsed';

/**
 * Value of the attribute for the second stage, which only a group with `hasSecondStage` reaches.
 * The first stage sets an empty value.
 */
export const COLLAPSED_ALL_LABELS_VALUE = 'all';

/** Options of `collapseLabels`. */
export interface CollapseLabelsOptions {
	/**
	 * Adds a second stage for a group whose first stage hides only some labels, such as tabs that
	 * keep the selected label. When the group still overflows in the first stage, the attribute
	 * value becomes `all` and the owning component hides every label.
	 */
	hasSecondStage?: boolean;
}

/** Whether a rendered box is wider than the space it is laid out in. */
function isClipped(element: HTMLElement): boolean {
	return element.scrollWidth > element.clientWidth;
}

/** Whether a direct child starts below the end of the first child, which means the row wrapped. */
function hasWrapped(group: HTMLElement): boolean {
	const [first, ...rest] = Array.from(group.children);
	if (!first) return false;
	const firstRect = first.getBoundingClientRect();
	// Unrendered boxes (zero height, such as `display: none`) have no position to compare.
	if (firstRect.height === 0) return false;
	return rest.some((child) => {
		const rect = child.getBoundingClientRect();
		return rect.height > 0 && rect.top >= firstRect.bottom;
	});
}

function isOverflowing(group: HTMLElement): boolean {
	return (
		isClipped(group) ||
		hasWrapped(group) ||
		Array.from(group.querySelectorAll<HTMLElement>('.ui-button')).some(isClipped)
	);
}

/**
 * Collapses the labels of a group of buttons to icon-only display only while the group with all
 * labels shown overflows or wraps within its parent. The labels stay in the DOM; the owning
 * component hides them through the `data-labels-collapsed` attribute, so the buttons need an
 * explicit accessible name.
 *
 * Every measurement first removes the attribute, so the decision always compares the full-label
 * width with the space that is available now. The group is measured on mount, when the group or
 * its parent resizes, when its content changes, and after web fonts load.
 */
export const collapseLabels: Action<HTMLElement, CollapseLabelsOptions | undefined> = (
	group,
	options
) => {
	let currentOptions = options;
	let isActive = true;
	let pendingFrame: number | undefined;

	function measure(): void {
		pendingFrame = undefined;
		if (!isActive) return;
		group.removeAttribute(COLLAPSED_LABELS_ATTRIBUTE);
		if (!isOverflowing(group)) return;
		group.setAttribute(COLLAPSED_LABELS_ATTRIBUTE, '');
		if (currentOptions?.hasSecondStage && isOverflowing(group)) {
			group.setAttribute(COLLAPSED_LABELS_ATTRIBUTE, COLLAPSED_ALL_LABELS_VALUE);
		}
	}

	// Measuring inside an observer callback can resize observed boxes again, so defer it a frame.
	function scheduleMeasure(): void {
		if (pendingFrame !== undefined) return;
		pendingFrame = requestAnimationFrame(measure);
	}

	measure();

	const resizeObserver =
		typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(scheduleMeasure);
	resizeObserver?.observe(group);
	if (group.parentElement) resizeObserver?.observe(group.parentElement);

	const mutationObserver =
		typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(scheduleMeasure);
	mutationObserver?.observe(group, {
		['childList']: true,
		['characterData']: true,
		['subtree']: true
	});

	void document.fonts?.ready.then(scheduleMeasure, () => undefined);

	return {
		update(nextOptions) {
			currentOptions = nextOptions;
			scheduleMeasure();
		},
		destroy() {
			isActive = false;
			resizeObserver?.disconnect();
			mutationObserver?.disconnect();
			if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
		}
	};
};

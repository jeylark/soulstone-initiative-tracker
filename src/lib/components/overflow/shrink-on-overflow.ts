import type { Action } from 'svelte/action';

/** One way to make a parent element's content smaller, applied while the parent overflows. */
export interface ShrinkStep {
	/** Makes the content of `parent` smaller, for example by setting an attribute CSS reacts to. */
	apply(parent: HTMLElement): void;
	/** Undoes `apply`. Omit it when the next measurement needs no cleanup. */
	revert?(parent: HTMLElement): void;
}

/** Options of `shrinkOnOverflow`. */
export interface ShrinkOnOverflowOptions {
	/**
	 * Steps in the order they are tried. While the parent still overflows, the next step is applied
	 * on top of the earlier ones. All applied steps stay applied when none of them fits.
	 */
	steps: readonly ShrinkStep[];
}

/**
 * A step that sets an attribute on the parent and removes it on revert. The owning component hides
 * or shrinks content with a selector such as `.parent[data-name-hidden] .name { display: none; }`.
 * Svelte prunes a selector whose attribute the template never declares, so the parent also needs a
 * placeholder such as `data-name-hidden={undefined}`.
 *
 * @param name Attribute name, for example `data-name-hidden`.
 * @param value Attribute value. Defaults to the empty value.
 * @returns The step.
 */
export function attributeStep(name: string, value = ''): ShrinkStep {
	return {
		apply: (parent) => parent.setAttribute(name, value),
		revert: (parent) => parent.removeAttribute(name)
	};
}

/** Whether a rendered box is wider than the space it is laid out in. */
function isClipped(element: Element): boolean {
	return element.scrollWidth > element.clientWidth;
}

/** Whether a direct child starts below the end of the first child, which means the row wrapped. */
function hasWrapped(parent: HTMLElement): boolean {
	const [first, ...rest] = Array.from(parent.children);
	if (!first) return false;
	const firstRect = first.getBoundingClientRect();
	// Unrendered boxes (zero height, such as `display: none`) have no position to compare.
	if (firstRect.height === 0) return false;
	return rest.some((child) => {
		const rect = child.getBoundingClientRect();
		return rect.height > 0 && rect.top >= firstRect.bottom;
	});
}

/**
 * Whether the parent is wider than its box, a child wrapped to a new row, or any descendant is
 * wider than its own box. Text that wraps inside one child is not detected, so give text that
 * must trigger a step `white-space: nowrap`.
 */
function isOverflowing(parent: HTMLElement): boolean {
	return (
		isClipped(parent) ||
		hasWrapped(parent) ||
		Array.from(parent.querySelectorAll('*')).some(
			// A box of at most 1px is visually hidden on purpose, so its clipped text is not overflow.
			(element) => element.clientWidth > 1 && isClipped(element)
		)
	);
}

/**
 * Makes the content of any parent element smaller, one step after another, only while the parent
 * overflows or wraps within its own parent. Each measurement first reverts every applied step, so
 * the decision always compares the full-size content with the space available now. The steps stay
 * the owning component's choice: they may hide labels, change a class, or set a custom property.
 *
 * The parent is measured on mount, when it or its parent resizes, when its content changes, when
 * the options change, and after web fonts load.
 */
export const shrinkOnOverflow: Action<HTMLElement, ShrinkOnOverflowOptions> = (parent, options) => {
	let currentOptions = options;
	let isActive = true;
	let pendingFrame: number | undefined;
	let appliedSteps: ShrinkStep[] = [];

	function revertAppliedSteps(): void {
		for (const step of appliedSteps.toReversed()) step.revert?.(parent);
		appliedSteps = [];
	}

	function measure(): void {
		pendingFrame = undefined;
		if (!isActive) return;
		revertAppliedSteps();
		for (const step of currentOptions?.steps ?? []) {
			if (!isOverflowing(parent)) return;
			step.apply(parent);
			appliedSteps.push(step);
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
	resizeObserver?.observe(parent);
	if (parent.parentElement) resizeObserver?.observe(parent.parentElement);

	const mutationObserver =
		typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(scheduleMeasure);
	mutationObserver?.observe(parent, {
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

/** One way to make a parent element's content smaller, applied while the parent overflows. */
interface ShrinkStep {
	apply(parent: HTMLElement): void;
	revert?(parent: HTMLElement): void;
}

/**
 * A step that sets an attribute on the parent and removes it on revert.
 *
 * @param name Attribute name, for example `data-name-hidden`.
 * @param value Attribute value. Defaults to the empty value.
 * @returns The step.
 */
function attributeStep(name: string, value = ''): ShrinkStep {
	return {
		apply: (parent) => parent.setAttribute(name, value),
		revert: (parent) => parent.removeAttribute(name)
	};
}

export default attributeStep;

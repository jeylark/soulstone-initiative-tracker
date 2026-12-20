import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeepReadonly } from '#lib/common';
import attributeStep from './attribute-step';
import shrinkOnOverflow from './shrink-on-overflow';
type ShrinkStep = { apply(parent: HTMLElement): void; revert?(parent: HTMLElement): void };

const observers: TestResizeObserver[] = [];

class TestResizeObserver {
	readonly targets = new Set<DeepReadonly<Element>>();
	readonly callback: () => void;

	constructor(callback: () => void) {
		this.callback = callback;
		observers.push(this);
	}

	observe(target: DeepReadonly<Element>) {
		this.targets.add(target);
	}

	disconnect() {
		this.targets.clear();
	}
}

const frames: FrameRequestCallback[] = [];

function stubBrowserApis() {
	observers.length = 0;
	frames.length = 0;
	vi.stubGlobal('ResizeObserver', TestResizeObserver);
	vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
	vi.stubGlobal('cancelAnimationFrame', vi.fn());
}

function flushFrames() {
	for (const frame of frames.splice(0)) frame(0);
}

/** Mocks the layout size of an element, which JSDOM does not compute. */
function mockSize(element: HTMLElement, size: { scrollWidth: () => number; clientWidth: number }) {
	vi.spyOn(element, 'scrollWidth', 'get').mockImplementation(size.scrollWidth);
	vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(size.clientWidth);
}

function mockRect(element: HTMLElement, rect: { top: number; bottom: number }) {
	vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
		...rect,
		x: 0,
		y: rect.top,
		left: 0,
		right: 0,
		width: 0,
		height: rect.bottom - rect.top,
		['toJSON']: () => ({})
	});
}

function mountGroup(childCount = 2) {
	const parent = document.createElement('div');
	const group = document.createElement('div');
	for (let index = 0; index < childCount; index += 1) {
		group.append(document.createElement('div'));
	}
	parent.append(group);
	document.body.append(parent);
	return { parent, group, children: Array.from(group.children) as HTMLElement[] };
}

/**
 * Mocks a group whose full width depends on the steps applied to it: each attribute that is set
 * removes the width listed for it.
 */
function mockWidthByAttributes(
	group: HTMLElement,
	fullWidth: number,
	savings: Record<string, number>
) {
	vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(
		() =>
			fullWidth -
			Object.entries(savings).reduce(
				(total, [name, saved]) => total + (group.hasAttribute(name) ? saved : 0),
				0
			)
	);
}

const NAME_HIDDEN = 'data-name-hidden';
const LABELS_HIDDEN = 'data-labels-hidden';

afterEach(() => {
	document.body.replaceChildren();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('attributeStep', () => {
	it('sets the attribute with an empty value on apply and removes it on revert', () => {
		const element = document.createElement('div');
		const step = attributeStep(NAME_HIDDEN);

		step.apply(element);
		expect(element.getAttribute(NAME_HIDDEN)).toBe('');

		step.revert?.(element);
		expect(element.hasAttribute(NAME_HIDDEN)).toBe(false);
	});

	it('sets the given value', () => {
		const element = document.createElement('div');

		attributeStep('data-size', 'small').apply(element);

		expect(element.getAttribute('data-size')).toBe('small');
	});
});

describe('shrinkOnOverflow', () => {
	it('applies no step when nothing overflows', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(false);
	});

	it('does nothing without steps', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 120, clientWidth: 100 });

		shrinkOnOverflow(group, { steps: [] });

		expect(group.getAttributeNames()).toEqual([]);
	});

	it('applies a step when the group is wider than its box', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 120, clientWidth: 100 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
	});

	it('applies a step when any descendant is wider than its box', () => {
		stubBrowserApis();
		const { group, children } = mountGroup();
		const nested = document.createElement('span');
		children[1].append(nested);
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockSize(nested, { scrollWidth: () => 80, clientWidth: 60 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
	});

	it('ignores clipped text inside a visually hidden descendant', () => {
		stubBrowserApis();
		const { group, children } = mountGroup();
		const hidden = document.createElement('span');
		children[1].append(hidden);
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockSize(hidden, { scrollWidth: () => 80, clientWidth: 1 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(false);
	});

	it('applies a step when a child wraps below the first child', () => {
		stubBrowserApis();
		const { group, children } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockRect(children[0], { top: 0, bottom: 32 });
		mockRect(children[1], { top: 40, bottom: 72 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
	});

	it('applies no step when children of different heights share a row', () => {
		stubBrowserApis();
		const { group, children } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockRect(children[0], { top: 0, bottom: 40 });
		mockRect(children[1], { top: 4, bottom: 36 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(false);
	});

	describe('with several steps', () => {
		const steps = () => [attributeStep(NAME_HIDDEN), attributeStep(LABELS_HIDDEN)];

		function mountOverflowing(clientWidth: number) {
			const { group } = mountGroup();
			mockWidthByAttributes(group, 160, { [NAME_HIDDEN]: 40, [LABELS_HIDDEN]: 40 });
			const width = vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(clientWidth);
			return { group, width };
		}

		it('stops at the first step that fits', () => {
			stubBrowserApis();
			const { group } = mountOverflowing(130);

			shrinkOnOverflow(group, { steps: steps() });

			expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(false);
		});

		it('keeps earlier steps applied while it applies the next one', () => {
			stubBrowserApis();
			const { group } = mountOverflowing(100);

			shrinkOnOverflow(group, { steps: steps() });

			expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(true);
		});

		it('keeps every step applied when none of them fits', () => {
			stubBrowserApis();
			const { group } = mountOverflowing(50);

			shrinkOnOverflow(group, { steps: steps() });

			expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(true);
		});

		it('measures with every step reverted and applies the steps again as the space changes', () => {
			stubBrowserApis();
			const { group, width } = mountOverflowing(100);
			shrinkOnOverflow(group, { steps: steps() });
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(true);

			width.mockReturnValue(130);
			observers[0].callback();
			flushFrames();
			expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(false);

			width.mockReturnValue(170);
			observers[0].callback();
			flushFrames();
			expect(group.hasAttribute(NAME_HIDDEN)).toBe(false);
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(false);
		});

		it('reverts the applied steps of the old list when the steps change', () => {
			stubBrowserApis();
			const { group } = mountOverflowing(100);
			const teardown = shrinkOnOverflow(group, { steps: steps() });
			if (typeof teardown !== 'object' || teardown === null) {
				throw new Error('Expected the action to provide an update callback');
			}

			teardown.update?.({ steps: [attributeStep('data-compact')] });
			flushFrames();

			expect(group.hasAttribute(NAME_HIDDEN)).toBe(false);
			expect(group.hasAttribute(LABELS_HIDDEN)).toBe(false);
			expect(group.hasAttribute('data-compact')).toBe(true);
		});
	});

	it('runs any step, such as one that sets a class or a custom property', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		let width = 120;
		vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(() => width);
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(100);
		const compact: ShrinkStep = {
			apply(element) {
				element.classList.add('compact');
				width = 90;
			},
			revert(element) {
				element.classList.remove('compact');
				width = 120;
			}
		};
		const gap: ShrinkStep = {
			apply: (element) => element.style.setProperty('--gap', '0px')
		};

		shrinkOnOverflow(group, { steps: [compact, gap] });

		expect(group.classList.contains('compact')).toBe(true);
		expect(group.style.getPropertyValue('--gap')).toBe('');
	});

	it('observes the group and its parent and coalesces notifications into one frame', () => {
		stubBrowserApis();
		const { parent, group } = mountGroup();
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(100);
		// Each measurement of a fitting group reads the group's own width once.
		const widthReads = vi.spyOn(group, 'scrollWidth', 'get').mockReturnValue(100);

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });
		const [observer] = observers;
		expect([...observer.targets]).toEqual([group, parent]);

		widthReads.mockClear();
		observer.callback();
		observer.callback();
		expect(frames).toHaveLength(1);
		flushFrames();
		expect(widthReads).toHaveBeenCalledTimes(1);
	});

	it('remeasures when the group content changes', async () => {
		stubBrowserApis();
		const { group } = mountGroup();
		let isOverflowing = false;
		vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(() => (isOverflowing ? 120 : 100));
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(100);

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });
		expect(group.hasAttribute(NAME_HIDDEN)).toBe(false);

		isOverflowing = true;
		group.append(document.createElement('span'));
		await Promise.resolve();
		flushFrames();

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
	});

	it('stops observing and cancels a pending frame on destroy', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });

		const teardown = shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });
		const [observer] = observers;
		observer.callback();
		if (typeof teardown !== 'object' || teardown === null) {
			throw new Error('Expected the action to provide teardown');
		}
		teardown.destroy?.();

		expect(observer.targets.size).toBe(0);
		expect(cancelAnimationFrame).toHaveBeenCalled();
		const frameCount = frames.length;
		flushFrames();
		expect(frameCount).toBe(1);
	});

	it('still measures once when ResizeObserver is unavailable', () => {
		stubBrowserApis();
		vi.stubGlobal('ResizeObserver', undefined);
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 120, clientWidth: 100 });

		shrinkOnOverflow(group, { steps: [attributeStep(NAME_HIDDEN)] });

		expect(group.hasAttribute(NAME_HIDDEN)).toBe(true);
	});
});

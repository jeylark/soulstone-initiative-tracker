import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeepReadonly } from '../../DeepReadonly';
import {
	COLLAPSED_ALL_LABELS_VALUE,
	COLLAPSED_LABELS_ATTRIBUTE,
	collapseLabels
} from './label-collapse';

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

function mountGroup(buttonCount = 2) {
	const parent = document.createElement('div');
	const group = document.createElement('div');
	for (let index = 0; index < buttonCount; index += 1) {
		const button = document.createElement('button');
		button.className = 'ui-button';
		group.append(button);
	}
	parent.append(group);
	document.body.append(parent);
	return { parent, group, buttons: Array.from(group.querySelectorAll('button')) };
}

afterEach(() => {
	document.body.replaceChildren();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('collapseLabels', () => {
	it('keeps labels when nothing overflows', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });

		collapseLabels(group);

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(false);
	});

	it('collapses labels when the group is wider than its box', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 120, clientWidth: 100 });

		collapseLabels(group);

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);
	});

	it('collapses labels when a button is wider than its box', () => {
		stubBrowserApis();
		const { group, buttons } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockSize(buttons[1], { scrollWidth: () => 80, clientWidth: 60 });

		collapseLabels(group);

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);
	});

	it('collapses labels when a child wraps below the first child', () => {
		stubBrowserApis();
		const { group, buttons } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockRect(buttons[0], { top: 0, bottom: 32 });
		mockRect(buttons[1], { top: 40, bottom: 72 });

		collapseLabels(group);

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);
	});

	it('keeps labels when children of different heights share a row', () => {
		stubBrowserApis();
		const { group, buttons } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		mockRect(buttons[0], { top: 0, bottom: 40 });
		mockRect(buttons[1], { top: 4, bottom: 36 });

		collapseLabels(group);

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(false);
	});

	it('measures with labels shown and restores them once the space allows', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		let availableWidth = 100;
		// The full-label width only shows while the labels are not collapsed.
		vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(() =>
			group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE) ? 40 : 120
		);
		vi.spyOn(group, 'clientWidth', 'get').mockImplementation(() => availableWidth);

		collapseLabels(group);
		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);

		observers[0].callback();
		flushFrames();
		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);

		availableWidth = 130;
		observers[0].callback();
		flushFrames();
		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(false);
	});

	describe('with a second stage', () => {
		function mountOverflowing(widths: { shown: number; partial: number; all: number }) {
			const { group } = mountGroup();
			vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(() => {
				const stage = group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE);
				if (stage === null) return widths.shown;
				return stage === COLLAPSED_ALL_LABELS_VALUE ? widths.all : widths.partial;
			});
			vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(100);
			return group;
		}

		it('stops at the first stage when that fits', () => {
			stubBrowserApis();
			const group = mountOverflowing({ shown: 140, partial: 90, all: 60 });

			collapseLabels(group, { stages: ['', COLLAPSED_ALL_LABELS_VALUE] });

			expect(group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe('');
		});

		it('collapses every label when the first stage still overflows', () => {
			stubBrowserApis();
			const group = mountOverflowing({ shown: 160, partial: 120, all: 80 });

			collapseLabels(group, { stages: ['', COLLAPSED_ALL_LABELS_VALUE] });

			expect(group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(COLLAPSED_ALL_LABELS_VALUE);
		});

		it('keeps every label when nothing overflows', () => {
			stubBrowserApis();
			const group = mountOverflowing({ shown: 90, partial: 80, all: 60 });

			collapseLabels(group, { stages: ['', COLLAPSED_ALL_LABELS_VALUE] });

			expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(false);
		});

		it('applies each listed stage in order and keeps the last one when nothing fits', () => {
			stubBrowserApis();
			const stages = ['name', 'secondary', COLLAPSED_ALL_LABELS_VALUE];
			const widthByStage: Record<string, number> = {
				name: 150,
				secondary: 120,
				[COLLAPSED_ALL_LABELS_VALUE]: 110
			};
			const { group } = mountGroup();
			vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(
				() => widthByStage[group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE) ?? ''] ?? 200
			);
			const clientWidth = vi.spyOn(group, 'clientWidth', 'get');

			clientWidth.mockReturnValue(160);
			collapseLabels(group, { stages });
			expect(group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe('name');

			clientWidth.mockReturnValue(125);
			observers[0].callback();
			flushFrames();
			expect(group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe('secondary');

			clientWidth.mockReturnValue(50);
			observers[0].callback();
			flushFrames();
			expect(group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(COLLAPSED_ALL_LABELS_VALUE);
		});

		it('uses the single empty stage without the option', () => {
			stubBrowserApis();
			const group = mountOverflowing({ shown: 160, partial: 120, all: 80 });

			collapseLabels(group);

			expect(group.getAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe('');
		});
	});

	it('observes the group and its parent and coalesces notifications into one frame', () => {
		stubBrowserApis();
		const { parent, group } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });
		const measure = vi.spyOn(group, 'removeAttribute');

		collapseLabels(group);
		const [observer] = observers;
		expect([...observer.targets]).toEqual([group, parent]);

		measure.mockClear();
		observer.callback();
		observer.callback();
		expect(frames).toHaveLength(1);
		flushFrames();
		expect(measure).toHaveBeenCalledTimes(1);
	});

	it('remeasures when the group content changes', async () => {
		stubBrowserApis();
		const { group } = mountGroup();
		let isOverflowing = false;
		vi.spyOn(group, 'scrollWidth', 'get').mockImplementation(() => (isOverflowing ? 120 : 100));
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(100);

		collapseLabels(group);
		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(false);

		isOverflowing = true;
		group.append(document.createElement('span'));
		await Promise.resolve();
		flushFrames();

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);
	});

	it('stops observing and cancels a pending frame on destroy', () => {
		stubBrowserApis();
		const { group } = mountGroup();
		mockSize(group, { scrollWidth: () => 100, clientWidth: 100 });

		const teardown = collapseLabels(group);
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

		collapseLabels(group);

		expect(group.hasAttribute(COLLAPSED_LABELS_ATTRIBUTE)).toBe(true);
	});
});

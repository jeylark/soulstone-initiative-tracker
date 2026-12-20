import { cleanup, render } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FlexContainerTestHarness from './FlexContainerTestHarness.svelte';

let pendingFrames: FrameRequestCallback[] = [];
let resizeObservers: MockResizeObserver[] = [];
let animateMock: ReturnType<typeof vi.fn<HTMLElement['animate']>>;
let mockAnimations: Array<{
	cancel: ReturnType<typeof vi.fn>;
	onfinish: Animation['onfinish'];
}> = [];
let originalAnimateDescriptor: PropertyDescriptor | undefined;
let isReducedMotion = false;

class MockResizeObserver implements ResizeObserver {
	observe = vi.fn();
	unobserve = vi.fn();
	disconnect = vi.fn();
	takeRecords = vi.fn((): ResizeObserverEntry[] => []);

	constructor(private callback: ResizeObserverCallback) {
		resizeObservers.push(this);
	}

	notify(): void {
		this.callback([], this);
	}
}

async function flushAnimationFrames(): Promise<void> {
	while (pendingFrames.length > 0) {
		const callbacks = pendingFrames.splice(0);
		for (const callback of callbacks) callback(0);
		await Promise.resolve();
	}
}

function mockFlexLayout(getHeight: (rowCounts: number[]) => number): void {
	const containerWidth = 420;
	const gap = 12;

	function readLayout(container: HTMLElement): {
		rowCounts: number[];
		rows: Map<HTMLElement, number>;
	} {
		let row = 0;
		let itemsInRow = 0;
		let widthInRow = 0;
		const rowCounts: number[] = [];
		const rows = new Map<HTMLElement, number>();

		for (const item of [...container.children] as HTMLElement[]) {
			const flexBasis = item.style.flexBasis;
			if (flexBasis === '100%') {
				if (itemsInRow > 0) row += 1;
				rows.set(item, row);
				rowCounts[row] = (rowCounts[row] ?? 0) + 1;
				row += 1;
				itemsInRow = 0;
				widthInRow = 0;
				continue;
			}

			const itemWidth = flexBasis.endsWith('rem')
				? Number.parseFloat(flexBasis) * 16
				: Number.parseFloat(flexBasis);
			if (itemsInRow > 0 && widthInRow + gap + itemWidth > containerWidth) {
				row += 1;
				itemsInRow = 0;
				widthInRow = 0;
			}

			rows.set(item, row);
			rowCounts[row] = (rowCounts[row] ?? 0) + 1;
			widthInRow += (itemsInRow > 0 ? gap : 0) + itemWidth;
			itemsInRow += 1;
		}

		return { rowCounts: rowCounts.filter((count) => count > 0), rows };
	}

	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
		this: HTMLElement
	) {
		return this.classList.contains('flex-container') ? containerWidth : 0;
	});
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
		this: HTMLElement
	) {
		if (this.classList.contains('flex-container')) {
			const { rowCounts } = readLayout(this);
			return new DOMRect(0, 0, containerWidth, getHeight(rowCounts));
		}

		const parent = this.parentElement;
		if (!parent?.classList.contains('flex-container')) return new DOMRect();
		const { rowCounts, rows } = readLayout(parent);
		const row = rows.get(this) ?? 0;
		const itemsInRow = rowCounts[row] ?? 1;
		const width = (containerWidth - gap * (itemsInRow - 1)) / itemsInRow;
		return new DOMRect(0, row * 60, width, 40);
	});
}

beforeEach(() => {
	pendingFrames = [];
	resizeObservers = [];
	mockAnimations = [];
	isReducedMotion = false;
	originalAnimateDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
	animateMock = vi.fn<HTMLElement['animate']>(() => {
		const animation = { cancel: vi.fn(), onfinish: null as Animation['onfinish'] };
		mockAnimations.push(animation);
		return animation as unknown as Animation;
	});
	const animateDescriptor: PropertyDescriptor = {};
	animateDescriptor['configurable'] = true;
	animateDescriptor['value'] = animateMock;
	Object.defineProperty(Element.prototype, 'animate', animateDescriptor);
	vi.stubGlobal('ResizeObserver', MockResizeObserver);
	const mediaQuery = {} as MediaQueryList;
	Object.defineProperty(mediaQuery, 'matches', { get: () => isReducedMotion });
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => mediaQuery)
	);
	vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
		pendingFrames.push(callback);
		return pendingFrames.length;
	});
	vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	if (originalAnimateDescriptor) {
		Object.defineProperty(Element.prototype, 'animate', originalAnimateDescriptor);
	} else {
		delete (Element.prototype as { animate?: Element['animate'] }).animate;
	}
});

describe('FlexContainer', () => {
	it('applies caller classes to the container', () => {
		const { container } = render(FlexContainerTestHarness, {
			class: 'entity-list-items entity-list-items--strip'
		});

		expect(
			container.querySelector('.flex-container.entity-list-items.entity-list-items--strip')
		).toBeTruthy();
	});

	it('styles generic element children inline and preserves their source order', async () => {
		const { container } = render(FlexContainerTestHarness);
		const flexContainer = container.querySelector('.flex-container') as HTMLElement;
		await flushAnimationFrames();
		const items = [...flexContainer.children] as HTMLElement[];

		expect(flexContainer.style.display).toBe('flex');
		expect(flexContainer.style.flexWrap).toBe('wrap');
		expect(flexContainer.style.gap).toBe('16px');
		expect(items.map((item) => item.textContent)).toEqual(['First', 'Second', 'Long', 'Styled']);
		expect(items.map((item) => item.style.flex)).toEqual([
			'1 1 10rem',
			'1 1 10rem',
			'1 1 10rem',
			'1 1 10rem'
		]);
		expect(items.map((item) => item.style.minWidth)).toEqual([
			'min(10rem, 100%)',
			'min(10rem, 100%)',
			'min(10rem, 100%)',
			'min(10rem, 100%)'
		]);
	});

	it('uses the widest content probe as a shared minimum width', async () => {
		vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
			this: HTMLElement
		) {
			return this.classList.contains('flex-container') ? 420 : 0;
		});
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
			this: HTMLElement
		) {
			if (this.classList.contains('flex-container')) return new DOMRect(0, 0, 420, 120);
			if (this.hasAttribute('data-width-probe')) {
				return new DOMRect(0, 0, 20, 20);
			}
			if (this.parentElement?.classList.contains('flex-container')) {
				return new DOMRect(0, 0, 200, 40);
			}
			return new DOMRect();
		});
		vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
			this: HTMLElement
		) {
			if (!this.hasAttribute('data-width-probe')) return 0;
			return this.style.width === 'max-content' ? 220 : 100;
		});

		const { container } = render(FlexContainerTestHarness, {
			minItemWidth: '8rem',
			minItemWidthProbeSelector: '[data-width-probe]'
		});
		await flushAnimationFrames();

		const items = [...container.querySelector('.flex-container')!.children] as HTMLElement[];
		expect(items.map((item) => item.style.minWidth)).toEqual([
			'min(max(8rem, 242px), 100%)',
			'min(max(8rem, 242px), 100%)',
			'min(max(8rem, 242px), 100%)',
			'min(max(8rem, 242px), 100%)'
		]);
		expect((container.querySelector('[data-width-probe]') as HTMLElement).style.width).toBe('');
	});

	it('chooses the full-row break that reduces total height the most', async () => {
		let isFullRowLayoutShorter = true;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
			this: HTMLElement
		) {
			if (!this.classList.contains('flex-container')) return new DOMRect();

			const fullRowItems = [...this.children]
				.filter((item) => (item as HTMLElement).style.flexBasis === '100%')
				.map((item) => (item as HTMLElement).getAttribute('data-item'));
			let height = 300;
			if (fullRowItems.length > 1 || !isFullRowLayoutShorter) {
				height = 350;
			} else if (fullRowItems[0] === 'long') {
				height = 140;
			} else if (fullRowItems.length === 1) {
				height = 250;
			}
			return new DOMRect(0, 0, 320, height);
		});

		const { container, unmount } = render(FlexContainerTestHarness, {
			minItemWidth: '8rem',
			gap: '12px'
		});
		const flexContainer = container.querySelector('.flex-container') as HTMLElement;
		const longItem = flexContainer.querySelector('[data-item="long"]') as HTMLButtonElement;
		longItem.focus();
		await flushAnimationFrames();

		expect(longItem.style.flexBasis).toBe('100%');
		expect((flexContainer.children[0] as HTMLElement).style.flexBasis).toBe('8rem');
		expect(document.activeElement).toBe(longItem);
		expect([...flexContainer.children].map((item) => item.getAttribute('data-item'))).toEqual([
			'first',
			'second',
			'long',
			'styled'
		]);

		isFullRowLayoutShorter = false;
		resizeObservers[0]?.notify();
		await flushAnimationFrames();

		expect(longItem.style.flexBasis).toBe('8rem');
		unmount();
		expect(resizeObservers[0]?.disconnect).toHaveBeenCalledOnce();
	});

	it('balances row counts when candidate layouts have equal heights', async () => {
		mockFlexLayout((rowCounts) => (rowCounts.length === 2 ? 200 : rowCounts.length * 100));

		const { container } = render(FlexContainerTestHarness, {
			minItemWidth: '8rem',
			gap: '12px'
		});
		await flushAnimationFrames();

		const flexContainer = container.querySelector('.flex-container') as HTMLElement;
		const items = [...flexContainer.children] as HTMLElement[];
		expect(items.map((item) => item.style.flexBasis)).toEqual(['204px', '204px', '204px', '204px']);
		expect(items.map((item) => item.getBoundingClientRect().top)).toEqual([0, 0, 60, 60]);
	});

	it('prefers a shorter layout over a more balanced row distribution', async () => {
		mockFlexLayout((rowCounts) => {
			if (rowCounts.join(',') === '3,1') return 180;
			if (rowCounts.join(',') === '2,2') return 220;
			return 100 + rowCounts.length * 100;
		});

		const { container } = render(FlexContainerTestHarness, {
			minItemWidth: '8rem',
			gap: '12px'
		});
		await flushAnimationFrames();

		const flexContainer = container.querySelector('.flex-container') as HTMLElement;
		const items = [...flexContainer.children] as HTMLElement[];
		expect(items.map((item) => item.style.flexBasis)).toEqual(['8rem', '8rem', '8rem', '8rem']);
		expect(items.map((item) => item.getBoundingClientRect().top)).toEqual([0, 0, 0, 60]);
	});

	it('animates child position and size changes', async () => {
		let hasLayoutChanged = false;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
			this: HTMLElement
		) {
			if (this.classList.contains('flex-container')) return new DOMRect(0, 0, 320, 300);
			const index = [...(this.parentElement?.children ?? [])].indexOf(this);
			return hasLayoutChanged
				? new DOMRect(index * 20, index * 30, 120, 60)
				: new DOMRect(index * 10, index * 15, 100, 50);
		});

		const { container } = render(FlexContainerTestHarness);
		await flushAnimationFrames();
		expect(animateMock).not.toHaveBeenCalled();

		hasLayoutChanged = true;
		resizeObservers[0]?.notify();
		await flushAnimationFrames();

		expect(animateMock).toHaveBeenCalled();
		const [keyframes, options] = animateMock.mock.calls[0] ?? [];
		expect(keyframes).toEqual([
			expect.objectContaining({
				translate: expect.any(String),
				scale: expect.any(String)
			}),
			{ translate: '0px 0px', scale: '1 1' }
		]);
		expect(options).toMatchObject({ duration: 180, easing: 'ease-out' });
		expect(container.querySelector('.flex-container')?.children.length).toBe(4);
	});

	it('does not animate when reduced motion is requested', async () => {
		isReducedMotion = true;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
			this: HTMLElement
		) {
			if (this.classList.contains('flex-container')) return new DOMRect(0, 0, 320, 300);
			const index = [...(this.parentElement?.children ?? [])].indexOf(this);
			return new DOMRect(index * 20, index * 30, 120, 60);
		});

		render(FlexContainerTestHarness);
		await flushAnimationFrames();
		resizeObservers[0]?.notify();
		await flushAnimationFrames();

		expect(animateMock).not.toHaveBeenCalled();
	});

	it('defers wrapping recalculation until the active animation finishes', async () => {
		let hasLayoutChanged = false;
		let containerReadCount = 0;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
			this: HTMLElement
		) {
			if (this.classList.contains('flex-container')) {
				containerReadCount += 1;
				return new DOMRect(0, 0, 320, 300);
			}
			const index = [...(this.parentElement?.children ?? [])].indexOf(this);
			return hasLayoutChanged
				? new DOMRect(index * 20, index * 30, 120, 60)
				: new DOMRect(index * 10, index * 15, 100, 50);
		});

		render(FlexContainerTestHarness);
		await flushAnimationFrames();

		hasLayoutChanged = true;
		resizeObservers[0]?.notify();
		await flushAnimationFrames();
		const readCountWhileAnimating = containerReadCount;
		const animationCount = animateMock.mock.calls.length;

		resizeObservers[0]?.notify();
		await flushAnimationFrames();

		expect(containerReadCount).toBe(readCountWhileAnimating);
		expect(animateMock).toHaveBeenCalledTimes(animationCount);

		for (const animation of mockAnimations) {
			animation.onfinish?.call(
				animation as unknown as Animation,
				new Event('finish') as AnimationPlaybackEvent
			);
		}
		await flushAnimationFrames();

		expect(containerReadCount).toBeGreaterThan(readCountWhileAnimating);
	});

	it('restores a child’s original inline sizing when unmounted', async () => {
		const { container, unmount } = render(FlexContainerTestHarness);
		const item = container.querySelector('[data-item="styled"]') as HTMLElement;
		await flushAnimationFrames();

		unmount();

		expect(item.style.flex).toBe('2 0 4rem');
		expect(item.style.minWidth).toBe('6rem');
	});
});

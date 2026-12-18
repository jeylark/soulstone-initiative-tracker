import { cleanup, render } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FlexContainerTestHarness from './FlexContainerTestHarness.svelte';

let pendingFrames: FrameRequestCallback[] = [];
let resizeObservers: MockResizeObserver[] = [];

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

beforeEach(() => {
	pendingFrames = [];
	resizeObservers = [];
	vi.stubGlobal('ResizeObserver', MockResizeObserver);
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
});

describe('FlexContainer', () => {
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

	it('restores a child’s original inline sizing when unmounted', async () => {
		const { container, unmount } = render(FlexContainerTestHarness);
		const item = container.querySelector('[data-item="styled"]') as HTMLElement;
		await flushAnimationFrames();

		unmount();

		expect(item.style.flex).toBe('2 0 4rem');
		expect(item.style.minWidth).toBe('6rem');
	});

	it('can preserve natural wrapping without height-based full-row breaks', async () => {
		const { container } = render(FlexContainerTestHarness, {
			minItemWidth: '8rem',
			gap: '12px',
			isHeightOptimized: false
		});
		const items = [
			...(container.querySelector('.flex-container')?.children ?? [])
		] as HTMLElement[];
		await flushAnimationFrames();

		expect(items.map((item) => item.style.flexBasis)).toEqual(['8rem', '8rem', '8rem', '8rem']);
	});
});

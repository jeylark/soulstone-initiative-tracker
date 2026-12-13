import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeepReadonly } from '../../DeepReadonly';
import { createFontSizeFitter } from './font-size-fitter';

class TestResizeObserver {
	readonly targets = new Set<DeepReadonly<Element>>();
	readonly callback: (entries: readonly { readonly target: DeepReadonly<Element> }[]) => void;

	constructor(callback: TestResizeObserver['callback']) {
		this.callback = callback;
	}

	observe(target: DeepReadonly<Element>) {
		this.targets.add(target);
	}

	unobserve(target: DeepReadonly<Element>) {
		this.targets.delete(target);
	}

	disconnect() {
		this.targets.clear();
	}
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('createFontSizeFitter', () => {
	it('shrinks a fitted element to its minimum font size', () => {
		vi.stubGlobal('ResizeObserver', TestResizeObserver);
		const element = document.createElement('div');
		vi.spyOn(element, 'scrollWidth', 'get').mockReturnValue(30);
		vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(20);

		const action = createFontSizeFitter('10px', '40px', '40px');
		const teardown = action(element);

		expect(element.style.fontSize).toBe('10px');
		if (typeof teardown !== 'object' || teardown === null) {
			throw new Error('Expected the font-size action to provide teardown');
		}
		teardown.destroy?.();
	});

	it('does not install an observer when ResizeObserver is unavailable', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		const element = document.createElement('div');
		const action = createFontSizeFitter();

		expect(action(element)).toBeUndefined();
		expect(element.style.fontSize).toBe('');
	});
});

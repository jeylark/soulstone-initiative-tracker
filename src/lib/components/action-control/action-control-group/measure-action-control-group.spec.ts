import { afterEach, describe, expect, it, vi } from 'vitest';
import measureButtonGroup from './measure-action-control-group';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('measureButtonGroup', () => {
	it('removes its viewport listener and temporary measurement copies on cleanup', () => {
		const group = document.createElement('div');
		group.className = 'action-control-group';
		group.innerHTML =
			'<div class="action-control-group-item"><button class="action-control">Save</button></div>';
		const host = document.createElement('div');
		group.append(host);
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(200);
		const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
			width: 80,
			height: 40
		} as DOMRect);
		const measurement = measureButtonGroup(
			() => group,
			() => host,
			() => 'horizontal'
		);
		expect(host.childElementCount).toBe(0);
		expect(group.style.getPropertyValue('--action-control-group-button-height')).toBe('40px');
		measurement.stop();
		measure.mockClear();
		window.dispatchEvent(new Event('resize'));
		expect(measure).not.toHaveBeenCalled();
	});

	it('uses the rendered gap when sizing horizontal tracks', () => {
		const group = document.createElement('div');
		group.className = 'action-control-group';
		group.innerHTML = `
			<div class="action-control-group-item"><button class="action-control">One</button></div>
			<div class="action-control-group-item"><button class="action-control">Two</button></div>
		`;
		const computedStyle = document.createElement('div').style;
		computedStyle.columnGap = '4px';
		vi.spyOn(window, 'getComputedStyle').mockReturnValue(computedStyle);
		const host = document.createElement('div');
		group.append(host);
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(250);
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
			width: 100,
			height: 40
		} as DOMRect);

		const measurement = measureButtonGroup(
			() => group,
			() => host,
			() => 'horizontal'
		);

		expect(group.style.getPropertyValue('--action-control-group-target-width')).toBe('204px');
		measurement.stop();
	});

	it('remeasures the snapshot when initially loading fonts become ready', async () => {
		let resolveFonts = () => {};
		const ready = new Promise<void>((resolve) => {
			resolveFonts = resolve;
		});
		const descriptor: PropertyDescriptor = { value: { ready } };
		descriptor['configurable'] = true;
		Object.defineProperty(document, 'fonts', descriptor);
		try {
			const group = document.createElement('div');
			group.className = 'action-control-group';
			group.innerHTML =
				'<div class="action-control-group-item"><button class="action-control">Save</button></div>';
			const host = document.createElement('div');
			group.append(host);
			vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(200);
			let width = 80;
			vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
				() => ({ width, height: 40 }) as DOMRect
			);
			const measurement = measureButtonGroup(
				() => group,
				() => host,
				() => 'horizontal'
			);
			expect(group.style.getPropertyValue('--action-control-group-natural-width')).toBe('80px');
			width = 120;
			resolveFonts();
			await ready;
			expect(group.style.getPropertyValue('--action-control-group-natural-width')).toBe('120px');
			measurement.stop();
		} finally {
			Reflect.deleteProperty(document, 'fonts');
		}
	});

	it('retains icon content when measuring alternate labels', () => {
		const group = document.createElement('div');
		group.className = 'action-control-group';
		group.innerHTML = `<div class="action-control-group-item" data-sizing-labels='["Saving changes"]'>
			<button class="action-control"><svg aria-hidden="true"><path /></svg><span>Save</span></button>
		</div>`;
		const host = document.createElement('div');
		group.append(host);
		vi.spyOn(group, 'clientWidth', 'get').mockReturnValue(200);
		const hasIconWithAlternateLabel: boolean[] = [];
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: {
			readonly textContent: string | null;
			readonly querySelector: (selector: string) => Element | null;
		}) {
			if (this.textContent?.includes('Saving changes')) {
				hasIconWithAlternateLabel.push(this.querySelector('svg') !== null);
			}
			return { width: 120, height: 40 } as DOMRect;
		});
		const measurement = measureButtonGroup(
			() => group,
			() => host,
			() => 'horizontal'
		);
		expect(hasIconWithAlternateLabel).toEqual([true, true]);
		measurement.stop();
	});
});

import { describe, expect, it, vi } from 'vitest';
import { toPxValue } from './css-length';

describe('toPxValue', () => {
	it('converts supported CSS lengths to pixels', () => {
		vi.stubGlobal('innerWidth', 1000);
		vi.stubGlobal('innerHeight', 800);
		document.documentElement.style.fontSize = '16px';

		expect(toPxValue('12px')).toBe(12);
		expect(toPxValue('1rem')).toBe(16);
		expect(toPxValue('10vw')).toBe(100);
		expect(toPxValue('50vh')).toBe(400);
		expect(toPxValue('50vmin')).toBe(400);
		expect(toPxValue('50vmax')).toBe(500);
	});

	it('converts percentage lengths relative to the element parent width', () => {
		const parent = document.createElement('div');
		vi.spyOn(parent, 'clientWidth', 'get').mockReturnValue(240);
		const element = document.createElement('span');
		parent.append(element);

		expect(toPxValue('25%', element)).toBe(60);
	});

	it('rejects unsupported CSS lengths', () => {
		expect(() => toPxValue('2pt' as '2px')).toThrow('Unsupported CSS length: 2pt');
	});
});

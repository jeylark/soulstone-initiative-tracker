import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMeasurementTable, locatePosition, measureElements } from './measure-elements.mjs';

const viewport = { width: 320, height: 568 };

test('locatePosition reports an element inside the viewport as visible', () => {
	const result = locatePosition({ x: 20, y: 297, width: 172, height: 32 }, viewport, 0);
	assert.equal(result.visibility, 'visible');
	assert.equal(result.scrollToReveal, 0);
});

test('locatePosition reports an element below the fold and the scroll needed to show it', () => {
	const result = locatePosition({ x: 20, y: 571, width: 280, height: 99 }, viewport, 0);
	assert.equal(result.visibility, 'below');
	assert.equal(result.scrollToReveal, 102);
});

test('locatePosition reports an element that crosses the bottom edge as partly visible', () => {
	const result = locatePosition({ x: 20, y: 500, width: 280, height: 99 }, viewport, 0);
	assert.equal(result.visibility, 'partly');
	assert.equal(result.scrollToReveal, 31);
});

test('locatePosition reports an element scrolled above the top edge', () => {
	const result = locatePosition({ x: 20, y: 100, width: 280, height: 50 }, viewport, 300);
	assert.equal(result.visibility, 'above');
	assert.equal(result.scrollToReveal, -200);
});

test('locatePosition treats an element past the right edge as partly visible', () => {
	const result = locatePosition({ x: 300, y: 10, width: 60, height: 20 }, viewport, 0);
	assert.equal(result.visibility, 'partly');
});

test('measureElements returns page coordinates, document size, and missing elements', async () => {
	const present = {
		count: async () => 1,
		first: () => present,
		boundingBox: async () => ({ x: 20, y: -80, width: 100, height: 40 })
	};
	const missing = { count: async () => 0 };
	const page = {
		viewportSize: () => viewport,
		evaluate: async () => ({ scrollY: 300, documentHeight: 900, hasHorizontalScroll: false })
	};
	const result = await measureElements(page, [
		{ label: 'primary', locator: present },
		{ label: 'gone', locator: missing }
	]);
	assert.deepEqual(result.viewport, viewport);
	assert.equal(result.documentHeight, 900);
	assert.equal(result.elements[0].rect.y, 220);
	assert.equal(result.elements[0].visibility, 'above');
	assert.equal(result.elements[1].rect, null);
	assert.equal(result.elements[1].visibility, 'missing');
});

test('formatMeasurementTable renders one Markdown row per element', () => {
	const table = formatMeasurementTable({
		viewport,
		scrollY: 0,
		documentHeight: 1037,
		hasHorizontalScroll: false,
		elements: [
			{
				label: 'Next turn',
				rect: { x: 20, y: 297, width: 172, height: 32 },
				visibility: 'visible',
				scrollToReveal: 0
			},
			{ label: 'gone', rect: null, visibility: 'missing', scrollToReveal: null }
		]
	});
	assert.match(table, /^\| Element \| Position \| Visibility \| Scroll to reveal \|/);
	assert.match(table, /\| Next turn \| 20,297 172×32 \| visible \| 0 \|/);
	assert.match(table, /\| gone \| not rendered \| missing \| n\/a \|/);
});

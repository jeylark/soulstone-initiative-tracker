import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
	INTERACTIVE_SELECTOR,
	auditMetrics,
	collectMetrics,
	findClipped,
	findHoverOnly,
	findMissingFocusIndicator,
	findOverflow,
	findSmallInputFonts,
	findSmallTargets,
	findViewportMetaIssues,
	findViewportUnitRisks
} from './page-audit.mjs';

const rect = (x, y, width, height) => ({ x, y, width, height });
const target = (selector, box, extra = {}) => ({
	selector,
	label: selector,
	rect: box,
	isInline: false,
	isDisabled: false,
	...extra
});

test('findOverflow reports nothing within a one pixel tolerance', () => {
	const findings = findOverflow({
		viewport: { width: 390, height: 844 },
		document: { scrollWidth: 391, clientWidth: 390 },
		offscreen: []
	});

	assert.deepEqual(findings, []);
});

test('findOverflow reports a wider document with both widths', () => {
	const findings = findOverflow({
		viewport: { width: 390, height: 844 },
		document: { scrollWidth: 440, clientWidth: 390 },
		offscreen: []
	});

	assert.equal(findings.length, 1);
	assert.equal(findings[0].check, 'horizontal-overflow');
	assert.equal(findings[0].severity, 'high');
	assert.match(findings[0].detail, /440px/);
	assert.match(findings[0].detail, /390px/);
});

test('findOverflow reports clipped content beyond the viewport edge', () => {
	const findings = findOverflow({
		viewport: { width: 390, height: 844 },
		document: { scrollWidth: 390, clientWidth: 390 },
		offscreen: [{ selector: 'div.card > img', left: 20, right: 450 }]
	});

	assert.deepEqual(findings, [
		{
			check: 'content-beyond-viewport',
			severity: 'medium',
			selector: 'div.card > img',
			detail: 'Extends 60px past the right edge of the 390px viewport, so it may be cut off.'
		}
	]);
});

test('findSmallTargets applies the 24px minimum and its boundaries', () => {
	const findings = findSmallTargets([
		target('button.ok', rect(0, 0, 24, 24)),
		target('button.narrow', rect(24, 0, 23, 24)),
		target('button.short', rect(0, 24, 24, 23))
	]);

	assert.deepEqual(
		findings.map((finding) => finding.selector),
		['button.narrow', 'button.short']
	);
	assert.equal(findings[0].check, 'small-target');
	assert.equal(findings[0].severity, 'medium');
	assert.match(findings[0].detail, /23×24px/);
	assert.match(findings[0].detail, /24×24px/);
});

test('findSmallTargets skips disabled and inline targets', () => {
	const findings = findSmallTargets([
		target('button.off', rect(0, 0, 10, 10), { isDisabled: true }),
		target('a.inline', rect(50, 0, 10, 10), { isInline: true })
	]);

	assert.deepEqual(findings, []);
});

test('findSmallTargets accepts an undersized target with enough spacing', () => {
	const findings = findSmallTargets([
		target('button.small', rect(100, 100, 20, 20)),
		target('button.large', rect(125, 100, 44, 44))
	]);

	assert.deepEqual(findings, []);
});

test('findSmallTargets flags an undersized target whose spacing circle meets a neighbor', () => {
	const findings = findSmallTargets([
		target('button.small', rect(100, 100, 20, 20)),
		target('button.large', rect(118, 100, 44, 44))
	]);

	assert.deepEqual(
		findings.map((finding) => finding.selector),
		['button.small']
	);
});

test('findSmallTargets flags two undersized targets whose circles overlap', () => {
	const findings = findSmallTargets([
		target('button.a', rect(100, 100, 20, 20)),
		target('button.b', rect(122, 100, 20, 20))
	]);

	assert.deepEqual(
		findings.map((finding) => finding.selector),
		['button.a', 'button.b']
	);
});

test('findClipped reports hidden overflow and downgrades intentional ellipsis', () => {
	const base = {
		overflowX: 'hidden',
		overflowY: 'visible',
		scrollWidth: 200,
		clientWidth: 100,
		scrollHeight: 20,
		clientHeight: 20,
		hasEllipsis: false
	};
	const findings = findClipped([
		{ ...base, selector: 'p.cut' },
		{ ...base, selector: 'p.ellipsis', hasEllipsis: true },
		{ ...base, selector: 'p.fits', scrollWidth: 101 },
		{ ...base, selector: 'p.scrolls', overflowX: 'auto' },
		{
			...base,
			selector: 'span.visually-hidden',
			clientWidth: 1,
			scrollWidth: 130,
			clientHeight: 1,
			scrollHeight: 19
		},
		{ ...base, selector: 'p.tall', overflowX: 'visible', overflowY: 'clip', scrollHeight: 60 }
	]);

	assert.deepEqual(
		findings.map((finding) => [finding.selector, finding.severity]),
		[
			['p.cut', 'medium'],
			['p.ellipsis', 'low'],
			['p.tall', 'medium']
		]
	);
	assert.equal(findings[0].check, 'clipped-content');
});

test('findSmallInputFonts flags text fields below 16px and ignores other controls', () => {
	const findings = findSmallInputFonts([
		{ selector: 'input#a', type: 'text', fontSizePx: 15 },
		{ selector: 'input#b', type: 'email', fontSizePx: 16 },
		{ selector: 'textarea#c', type: 'textarea', fontSizePx: 12.5 },
		{ selector: 'input#d', type: 'checkbox', fontSizePx: 10 },
		{ selector: 'select#e', type: 'select', fontSizePx: 14 }
	]);

	assert.deepEqual(
		findings.map((finding) => finding.selector),
		['input#a', 'textarea#c', 'select#e']
	);
	assert.equal(findings[0].check, 'small-input-font');
	assert.equal(findings[0].severity, 'medium');
	assert.match(findings[0].detail, /15px/);
});

test('findViewportUnitRisks rates vh by property and skips covered declarations', () => {
	const findings = findViewportUnitRisks([
		{ selector: '.hero', property: 'height', value: '100vh' },
		{ selector: '.floor', property: 'min-height', value: '100vh' },
		{ selector: '.pinned', property: 'bottom', value: '10vh' },
		{ selector: '.token', property: '--page-height', value: '100vh' },
		{ selector: '.covered', property: 'height', value: '100vh' },
		{ selector: '.covered', property: 'height', value: '100dvh' },
		{ selector: '.small', property: 'height', value: '100svh' },
		{ selector: '.calc', property: 'min-height', value: 'calc(100vh - 56px)' }
	]);

	assert.deepEqual(
		findings.map((finding) => [finding.selector, finding.severity]),
		[
			['.hero', 'medium'],
			['.pinned', 'medium'],
			['.floor', 'low'],
			['.token', 'low'],
			['.calc', 'low']
		]
	);
	assert.equal(findings[0].check, 'viewport-unit');
	assert.match(findings[0].detail, /svh|dvh/);
});

test('findHoverOnly flags hover reveals without a focus alternative', () => {
	const findings = findHoverOnly([
		{ selector: '.menu:hover .sub', properties: ['display'], hasFocusAlternative: false },
		{ selector: '.tip:hover > span', properties: ['opacity'], hasFocusAlternative: true }
	]);

	assert.deepEqual(findings, [
		{
			check: 'hover-only',
			severity: 'low',
			selector: '.menu:hover .sub',
			detail:
				'Changes display on :hover only. Confirm touch and keyboard users can reach the same content.'
		}
	]);
});

test('findMissingFocusIndicator accepts an outline or a style change and flags none', () => {
	const none = {
		outlineStyle: 'none',
		outlineWidth: 0,
		outlineColor: 'rgb(0, 0, 0)',
		boxShadow: 'none',
		borderColor: 'rgb(0, 0, 0)',
		backgroundColor: 'rgb(255, 255, 255)',
		textDecorationLine: 'none',
		color: 'rgb(0, 0, 0)'
	};
	const findings = findMissingFocusIndicator([
		{ selector: 'a.bare', focused: none, unfocused: none },
		{
			selector: 'a.outline',
			focused: { ...none, outlineStyle: 'solid', outlineWidth: 2 },
			unfocused: none
		},
		{
			selector: 'a.native',
			focused: { ...none, outlineStyle: 'auto' },
			unfocused: none
		},
		{
			selector: 'a.shadow',
			focused: { ...none, boxShadow: 'rgb(0, 0, 255) 0px 0px 0px 2px' },
			unfocused: none
		},
		{
			selector: 'a.clear',
			focused: {
				...none,
				outlineStyle: 'solid',
				outlineWidth: 2,
				outlineColor: 'rgba(0, 0, 0, 0)'
			},
			unfocused: none
		}
	]);

	assert.deepEqual(
		findings.map((finding) => finding.selector),
		['a.bare', 'a.clear']
	);
	assert.equal(findings[0].check, 'missing-focus-indicator');
	assert.equal(findings[0].severity, 'high');
});

test('findViewportMetaIssues covers missing meta, zoom locks, and safe-area use', () => {
	const checks = (meta) => findViewportMetaIssues(meta).map((finding) => finding.check);

	assert.deepEqual(checks({ content: null, hasSafeAreaInset: false }), ['viewport-meta']);
	assert.deepEqual(
		checks({ content: 'width=device-width, initial-scale=1', hasSafeAreaInset: false }),
		[]
	);
	assert.deepEqual(
		checks({ content: 'width=device-width, user-scalable=no', hasSafeAreaInset: false }),
		['zoom-locked']
	);
	assert.deepEqual(
		checks({ content: 'width=device-width, maximum-scale=1', hasSafeAreaInset: false }),
		['zoom-locked']
	);
	assert.deepEqual(
		checks({ content: 'width=device-width, maximum-scale=5', hasSafeAreaInset: false }),
		[]
	);
	assert.deepEqual(
		checks({ content: 'width=device-width, viewport-fit=cover', hasSafeAreaInset: false }),
		['safe-area']
	);
	assert.deepEqual(
		checks({ content: 'width=device-width, viewport-fit=cover', hasSafeAreaInset: true }),
		[]
	);
	assert.deepEqual(checks({ content: 'width=device-width', hasSafeAreaInset: true }), [
		'safe-area'
	]);
});

test('auditMetrics sorts by severity and applies touch-only checks only to touch profiles', () => {
	const metrics = {
		viewport: { width: 390, height: 844 },
		document: { scrollWidth: 500, clientWidth: 390 },
		offscreen: [],
		targets: [
			target('button.tiny', rect(0, 0, 10, 10)),
			target('button.large', rect(12, 0, 44, 44))
		],
		clipped: [],
		inputs: [{ selector: 'input#a', type: 'text', fontSizePx: 12 }],
		viewportUnits: [{ selector: '.floor', property: 'min-height', value: '100vh' }],
		hoverRules: [],
		meta: { content: null, hasSafeAreaInset: false }
	};

	const touch = auditMetrics(metrics, { isTouch: true });
	const desktop = auditMetrics(metrics, { isTouch: false });

	assert.deepEqual(
		touch.map((finding) => [finding.severity, finding.check]),
		[
			['high', 'horizontal-overflow'],
			['high', 'viewport-meta'],
			['medium', 'small-input-font'],
			['medium', 'small-target'],
			['low', 'viewport-unit']
		]
	);
	assert.deepEqual(
		desktop.map((finding) => finding.check),
		['horizontal-overflow', 'small-target', 'viewport-unit']
	);
});

test('collectMetrics runs in a page and reads stylesheets, inputs, targets, and meta', () => {
	const dom = new JSDOM(
		`<!doctype html><html><head>
			<meta name="viewport" content="width=device-width, viewport-fit=cover">
			<style>
				.hero { height: 100vh; }
				.menu:hover .sub { display: block; }
				.safe { --inset: env(safe-area-inset-bottom); }
			</style>
		</head><body>
			<input id="name" type="text" style="font-size: 14px">
			<button id="go" class="primary">Go</button>
			<button id="off" disabled>Off</button>
		</body></html>`,
		{ runScripts: 'outside-only' }
	);
	dom.window.Element.prototype.getBoundingClientRect = () => ({
		x: 0,
		y: 0,
		left: 0,
		top: 0,
		right: 100,
		bottom: 30,
		width: 100,
		height: 30
	});

	const metrics = JSON.parse(
		dom.window.eval(
			`JSON.stringify((${collectMetrics.toString()})(${JSON.stringify(INTERACTIVE_SELECTOR)}))`
		)
	);

	assert.equal(metrics.meta.content, 'width=device-width, viewport-fit=cover');
	assert.equal(metrics.meta.hasSafeAreaInset, true);
	assert.deepEqual(metrics.viewportUnits, [
		{ selector: '.hero', property: 'height', value: '100vh' }
	]);
	assert.deepEqual(metrics.hoverRules, [
		{ selector: '.menu:hover .sub', properties: ['display'], hasFocusAlternative: false }
	]);
	assert.deepEqual(
		metrics.inputs.map((input) => [input.selector, input.type, input.fontSizePx]),
		[['#name', 'text', 14]]
	);
	assert.deepEqual(
		metrics.targets.map((entry) => [entry.selector, entry.isDisabled]),
		[
			['#name', false],
			['#go', false],
			['#off', true]
		]
	);
	assert.deepEqual(metrics.targets[1].rect, { x: 0, y: 0, width: 100, height: 30 });
});

test('auditMetrics lists a finding once even when selector paths collide', () => {
	const metrics = {
		viewport: { width: 390, height: 844 },
		document: { scrollWidth: 390, clientWidth: 390 },
		offscreen: [],
		targets: [
			target('label > input', rect(0, 0, 18, 18)),
			target('label > input', rect(0, 30, 18, 18)),
			target('button.big', rect(20, 0, 44, 44))
		],
		clipped: [],
		inputs: [],
		viewportUnits: [],
		hoverRules: [],
		meta: { content: 'width=device-width', hasSafeAreaInset: false }
	};

	const findings = auditMetrics(metrics, { isTouch: true });

	assert.deepEqual(
		findings.map((finding) => finding.selector),
		['label > input']
	);
});

test('collectMetrics treats the larger label area as the target of a labelled control', () => {
	const dom = new JSDOM(
		`<!doctype html><html><body>
			<label id="option" data-rect="0,0,40,40"><input id="radio" type="radio" data-rect="0,0,18,18"></label>
			<input id="bare" type="checkbox" data-rect="0,100,18,18">
		</body></html>`,
		{ runScripts: 'outside-only' }
	);
	dom.window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
		const [x, y, width, height] = (this.getAttribute('data-rect') ?? '0,0,0,0')
			.split(',')
			.map(Number);
		return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
	};

	const metrics = JSON.parse(
		dom.window.eval(
			`JSON.stringify((${collectMetrics.toString()})(${JSON.stringify(INTERACTIVE_SELECTOR)}))`
		)
	);

	assert.deepEqual(
		metrics.targets.map((entry) => [entry.selector, entry.rect.width, entry.rect.height]),
		[
			['#radio', 40, 40],
			['#bare', 18, 18]
		]
	);
});

test('collectMetrics also reports svh and dvh declarations so fallbacks can be recognised', () => {
	const dom = new JSDOM(
		`<!doctype html><html><head><style>
			.box { --h: 100vh; }
			.box { --h: 100dvh; }
		</style></head><body></body></html>`,
		{ runScripts: 'outside-only' }
	);

	const metrics = JSON.parse(
		dom.window.eval(
			`JSON.stringify((${collectMetrics.toString()})(${JSON.stringify(INTERACTIVE_SELECTOR)}))`
		)
	);

	assert.deepEqual(metrics.viewportUnits, [
		{ selector: '.box', property: '--h', value: '100vh' },
		{ selector: '.box', property: '--h', value: '100dvh' }
	]);
	assert.deepEqual(findViewportUnitRisks(metrics.viewportUnits), []);
});

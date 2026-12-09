import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { INTERACTIVE_SELECTOR } from './page-audit.mjs';
import {
	computeKeyboardRegion,
	coveredRatio,
	findObscuredDialogActions,
	findObscuredFocus,
	findUnreachableBottom,
	findViewportJump,
	installProbe,
	pageJumped
} from './mobile-conditions.mjs';
import { resolveConditions, resolveProfiles } from './viewports.mjs';

const rect = (x, y, width, height) => ({ x, y, width, height });
const visible = { width: 390, height: 544 };

test('computeKeyboardRegion covers the bottom of the layout viewport in the visual model', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [visual] = resolveConditions(['keyboard-visual'], mobile);

	assert.deepEqual(computeKeyboardRegion(visual), {
		name: 'keyboard',
		rect: rect(0, 544, 390, 300)
	});
});

test('computeKeyboardRegion is empty when the layout viewport already excludes the keyboard', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [resize, urlBar, overlay] = resolveConditions(
		['keyboard-resize', 'urlbar-toggle', 'bottom-overlay'],
		mobile
	);

	assert.equal(computeKeyboardRegion(resize), null);
	assert.equal(computeKeyboardRegion(urlBar), null);
	assert.equal(computeKeyboardRegion(overlay), null);
});

test('computeKeyboardRegion handles a keyboard taller than half the landscape screen', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['landscape-keyboard'], mobile, { keyboardLandscape: 250 });

	assert.deepEqual(computeKeyboardRegion(condition), {
		name: 'keyboard',
		rect: rect(0, 140, 844, 250)
	});
});

test('coveredRatio is zero for a rect that only touches a region', () => {
	const regions = [{ name: 'bar', rect: rect(0, 100, 390, 50) }];

	assert.equal(coveredRatio(rect(10, 60, 100, 40), regions), 0);
});

test('coveredRatio measures partial and full coverage', () => {
	const regions = [{ name: 'bar', rect: rect(0, 100, 390, 50) }];

	assert.equal(coveredRatio(rect(10, 80, 100, 40), regions), 0.5);
	assert.equal(coveredRatio(rect(10, 110, 100, 30), regions), 1);
});

test('coveredRatio does not count overlapping regions twice', () => {
	const regions = [
		{ name: 'a', rect: rect(0, 100, 390, 30) },
		{ name: 'b', rect: rect(0, 110, 390, 30) }
	];

	assert.equal(coveredRatio(rect(0, 100, 100, 40), regions), 1);
	assert.equal(coveredRatio(rect(0, 90, 100, 40), regions), 0.75);
});

test('coveredRatio ignores the outside area for an element larger than the viewport that is partly visible', () => {
	assert.equal(coveredRatio(rect(0, -100, 390, 2000), [], visible), 0);
	assert.equal(coveredRatio(rect(0, 100, 390, 2000), [], visible), 0);
	assert.equal(coveredRatio(rect(0, 600, 390, 2000), [], visible), 1);
	assert.equal(coveredRatio(rect(0, -2500, 390, 2000), [], visible), 1);
});

test('coveredRatio still counts regions that cover a large element', () => {
	const regions = [{ name: 'bar', rect: rect(0, 0, 390, 272) }];

	assert.equal(coveredRatio(rect(0, 0, 390, 2000), regions, visible), 272 / 2000);
});

test('coveredRatio counts the part outside the visible area as covered', () => {
	assert.equal(coveredRatio(rect(10, 524, 100, 40), [], visible), 0.5);
	assert.equal(coveredRatio(rect(10, 600, 100, 40), [], visible), 1);
	assert.equal(coveredRatio(rect(10, -20, 100, 40), [], visible), 0.5);
	assert.equal(coveredRatio(rect(10, 100, 100, 40), [], visible), 0);
});

test('findObscuredFocus reports a field fully hidden behind the keyboard as high severity', () => {
	const findings = findObscuredFocus(
		{ selector: 'input#email', rect: rect(20, 560, 300, 44) },
		[{ name: 'keyboard', rect: rect(0, 544, 390, 300) }],
		{ width: 390, height: 844 }
	);

	assert.deepEqual(findings, [
		{
			check: 'obscured-focus',
			severity: 'high',
			selector: 'input#email',
			detail:
				'Focused element is completely covered by: keyboard (WCAG 2.2 SC 2.4.11 Focus Not Obscured).'
		}
	]);
});

test('findObscuredFocus reports a partly covered field as medium and names each cover', () => {
	const findings = findObscuredFocus(
		{ selector: 'input#email', rect: rect(20, 30, 300, 40) },
		[
			{ name: 'pinned: header.top', rect: rect(0, 0, 390, 50) },
			{ name: 'keyboard', rect: rect(0, 544, 390, 300) }
		],
		visible
	);

	assert.equal(findings.length, 1);
	assert.equal(findings[0].severity, 'medium');
	assert.equal(findings[0].check, 'obscured-focus');
	assert.match(findings[0].detail, /50% of the focused element is covered by: pinned: header\.top/);
	assert.doesNotMatch(findings[0].detail, /keyboard/);
});

test('findObscuredFocus ignores a clear field and sub-pixel overlap', () => {
	const regions = [{ name: 'keyboard', rect: rect(0, 544, 390, 300) }];

	assert.deepEqual(
		findObscuredFocus({ selector: 'a', rect: rect(0, 100, 200, 44) }, regions, visible),
		[]
	);
	assert.deepEqual(
		findObscuredFocus({ selector: 'a', rect: rect(0, 504.5, 200, 40) }, regions, visible),
		[]
	);
});

test('findObscuredFocus covers a landscape field under a keyboard taller than half the screen', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['landscape-keyboard'], mobile, { keyboardLandscape: 250 });
	const keyboard = computeKeyboardRegion(condition);

	const findings = findObscuredFocus(
		{ selector: 'input#q', rect: rect(20, 200, 300, 44) },
		[keyboard],
		condition.visualViewport
	);

	assert.equal(findings[0].severity, 'high');
});

test('findUnreachableBottom reports a last control under a bottom overlay', () => {
	const regions = [{ name: 'bottom-overlay', rect: rect(0, 796, 390, 48) }];

	assert.deepEqual(
		findUnreachableBottom({ selector: 'button.save', rect: rect(20, 786, 120, 40) }, regions, {
			width: 390,
			height: 844
		}),
		[
			{
				check: 'unreachable-bottom',
				severity: 'medium',
				selector: 'button.save',
				detail:
					'75% of the last interactive element is covered by: bottom-overlay, even when scrolled to the end. Add bottom padding or safe-area spacing.'
			}
		]
	);
	assert.deepEqual(
		findUnreachableBottom({ selector: 'button.save', rect: rect(20, 700, 120, 44) }, regions, {
			width: 390,
			height: 844
		}),
		[]
	);
	assert.equal(
		findUnreachableBottom({ selector: 'button.save', rect: rect(20, 800, 120, 40) }, regions)[0]
			.severity,
		'high'
	);
	assert.deepEqual(findUnreachableBottom(null, regions), []);
});

test('findObscuredDialogActions reports each hidden action', () => {
	const regions = [{ name: 'keyboard', rect: rect(0, 544, 390, 300) }];
	const findings = findObscuredDialogActions(
		[
			{ selector: 'button.cancel', label: 'Cancel', rect: rect(20, 500, 100, 44) },
			{ selector: 'button.ok', label: 'OK', rect: rect(140, 560, 100, 44) },
			{ selector: 'button.fine', label: 'Fine', rect: rect(260, 100, 100, 44) }
		],
		regions,
		{ width: 390, height: 844 }
	);

	assert.deepEqual(
		findings.map((finding) => [finding.selector, finding.severity]),
		[['button.ok', 'high']]
	);
	assert.equal(findings[0].check, 'dialog-action-obscured');
	assert.match(findings[0].detail, /"OK"/);
});

test('pageJumped compares on-screen anchor positions with a tolerance', () => {
	const before = { selector: 'h2', scrollY: 400, anchorTop: 120, viewportHeight: 788 };

	assert.equal(pageJumped(before, { ...before, anchorTop: 121, viewportHeight: 844 }), false);
	assert.equal(pageJumped(before, { ...before, anchorTop: 122, viewportHeight: 844 }), false);
	assert.equal(pageJumped(before, { ...before, anchorTop: 140, viewportHeight: 844 }), true);
	assert.equal(pageJumped(before, { ...before, anchorTop: 95, viewportHeight: 844 }), true);
});

test('findViewportJump describes the shift and both viewport heights', () => {
	const before = { selector: 'h2.title', scrollY: 400, anchorTop: 120, viewportHeight: 788 };
	const after = { ...before, scrollY: 380, anchorTop: 160, viewportHeight: 844 };

	assert.deepEqual(findViewportJump(before, after), [
		{
			check: 'viewport-jump',
			severity: 'medium',
			selector: 'h2.title',
			detail:
				'Content moved 40px on screen (top 120px to 160px, scroll 400px to 380px) when the viewport height changed from 788px to 844px.'
		}
	]);
	assert.deepEqual(findViewportJump(before, { ...before, viewportHeight: 844 }), []);
	assert.deepEqual(findViewportJump(null, after), []);
});

test('findViewportJump ignores a move that only comes from the scroll resetting at the page end', () => {
	const before = {
		selector: '#page-title',
		scrollY: 17,
		anchorTop: 164,
		viewportHeight: 334,
		scrollHeight: 351
	};
	const clamped = { ...before, scrollY: 0, anchorTop: 181, viewportHeight: 390, scrollHeight: 390 };

	assert.deepEqual(findViewportJump(before, clamped), []);
	// Layout that also moved is still reported, even when the scroll reset at the end.
	assert.equal(findViewportJump(before, { ...clamped, anchorTop: 190 }).length, 1);
	// A scroll change away from the page end is still reported.
	assert.equal(
		findViewportJump(before, { ...clamped, scrollHeight: 2000 }).length,
		1,
		'not at the page end'
	);
});

/**
 * Builds a page whose elements take their geometry from a `data-rect="x,y,width,height"`
 * attribute, because jsdom does no layout.
 */
function createPage(body, { width = 390, height = 844 } = {}) {
	const dom = new JSDOM(`<!doctype html><html><body>${body}</body></html>`, {
		runScripts: 'outside-only'
	});
	const { window } = dom;
	Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
	Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
	window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
		const raw = this.getAttribute('data-rect');
		const [x, y, boxWidth, boxHeight] = raw ? raw.split(',').map(Number) : [0, 0, 0, 0];
		return {
			x,
			y,
			left: x,
			top: y,
			right: x + boxWidth,
			bottom: y + boxHeight,
			width: boxWidth,
			height: boxHeight
		};
	};
	return window;
}

function installIn(window, options = {}) {
	window.eval(
		`(${installProbe.toString()})(${JSON.stringify({ interactiveSelector: INTERACTIVE_SELECTOR, ...options })})`
	);
	return {
		call: (name, ...args) =>
			JSON.parse(
				window.eval(`JSON.stringify(window.__browserCheck.${name}(...${JSON.stringify(args)}))`) ??
					'null'
			)
	};
}

test('probe showOverlay adds a pointer-capturing fixed bar and replaces one of the same name', () => {
	const window = createPage('<main></main>');
	const probe = installIn(window);

	const region = probe.call('showOverlay', 'bottom-overlay', 48);
	probe.call('showOverlay', 'bottom-overlay', 64);

	const bars = window.document.querySelectorAll('[data-browser-check="bottom-overlay"]');
	assert.deepEqual(region, { name: 'bottom-overlay', rect: rect(0, 796, 390, 48) });
	assert.equal(bars.length, 1);
	assert.equal(bars[0].style.position, 'fixed');
	assert.equal(bars[0].style.height, '64px');
	assert.equal(bars[0].style.bottom, '0px');
	assert.equal(bars[0].style.pointerEvents, 'auto');

	probe.call('clearOverlay', 'bottom-overlay');
	assert.equal(window.document.querySelectorAll('[data-browser-check]').length, 0);
});

test('probe fakes a visual viewport only on request and notifies listeners when it changes', () => {
	const plain = createPage('<main></main>');
	installIn(plain);
	assert.equal(plain.visualViewport, undefined);

	const window = createPage('<main></main>');
	const probe = installIn(window, { shouldFakeVisualViewport: true });
	window.eval(`
		window.events = [];
		window.visualViewport.addEventListener('resize', () => window.events.push('resize'));
		window.visualViewport.addEventListener('scroll', () => window.events.push('scroll'));
	`);

	assert.equal(window.visualViewport.height, 844);
	probe.call('setVisualViewportHeight', 544, 12);

	assert.equal(window.visualViewport.height, 544);
	assert.equal(window.visualViewport.width, 390);
	assert.equal(window.visualViewport.offsetTop, 12);
	assert.deepEqual([...window.events], ['resize', 'scroll']);
});

test('probe measureFocusedField reports the focused element and ignores the body', () => {
	const window = createPage('<input id="email" data-rect="20,560,300,44">');
	const probe = installIn(window);

	assert.equal(probe.call('measureFocusedField'), null);

	window.document.getElementById('email').focus();
	assert.deepEqual(probe.call('measureFocusedField'), {
		selector: '#email',
		rect: rect(20, 560, 300, 44)
	});
});

test('probe scrollFocusedIntoView scrolls just enough to clear the visible height', () => {
	const window = createPage('<input id="email" data-rect="20,560,300,44">');
	const calls = [];
	const intoView = [];
	window.scrollBy = (options) => calls.push(options);
	const probe = installIn(window);
	window.document.getElementById('email').scrollIntoView = (options) => intoView.push(options);
	window.document.getElementById('email').focus();

	assert.deepEqual(probe.call('scrollFocusedIntoView', 544), { scrolledBy: 68 });
	assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ top: 68, behavior: 'instant' }]);
	assert.deepEqual(JSON.parse(JSON.stringify(intoView)), [{ block: 'nearest' }]);

	assert.deepEqual(probe.call('scrollFocusedIntoView', 800), { scrolledBy: 0 });
	window.document.getElementById('email').setAttribute('data-rect', '20,-50,300,44');
	assert.deepEqual(probe.call('scrollFocusedIntoView', 800), { scrolledBy: -58 });
});

/** Gives an element a scroll range and a scrollTop that clamps like a real browser. */
function makeScroller(element, { scrollHeight, clientHeight }) {
	let top = 0;
	Object.defineProperties(element, {
		scrollHeight: { value: scrollHeight },
		clientHeight: { value: clientHeight },
		scrollTop: {
			get: () => top,
			set: (value) => {
				top = Math.max(0, Math.min(value, scrollHeight - clientHeight));
			}
		}
	});
}

test('probe scrollFocusedIntoView scrolls an inner scroll area before the page', () => {
	const window = createPage(
		'<div id="scroller" style="overflow-y: auto"><input id="email" data-rect="20,560,300,44"></div>'
	);
	const calls = [];
	window.scrollBy = (options) => calls.push(options);
	const scroller = window.document.getElementById('scroller');
	makeScroller(scroller, { scrollHeight: 1000, clientHeight: 400 });
	const probe = installIn(window);
	window.document.getElementById('email').focus();

	assert.deepEqual(probe.call('scrollFocusedIntoView', 544), { scrolledBy: 68 });
	assert.equal(scroller.scrollTop, 68);
	assert.deepEqual(calls, []);
});

test('probe scrollFocusedIntoView passes what an inner scroll area cannot absorb to the page', () => {
	const window = createPage(
		'<div id="scroller" style="overflow-y: auto"><input id="email" data-rect="20,560,300,44"></div>'
	);
	const calls = [];
	window.scrollBy = (options) => calls.push(options);
	const scroller = window.document.getElementById('scroller');
	makeScroller(scroller, { scrollHeight: 420, clientHeight: 400 });
	const probe = installIn(window);
	window.document.getElementById('email').focus();

	probe.call('scrollFocusedIntoView', 544);

	assert.equal(scroller.scrollTop, 20);
	assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ top: 48, behavior: 'instant' }]);
});
test('probe collectPinned finds fixed and sticky bars and skips the focus container and overlays', () => {
	const window = createPage(`
		<header id="top" style="position: sticky" data-rect="0,0,390,56"></header>
		<footer id="bottom" style="position: fixed" data-rect="0,788,390,56"></footer>
		<div id="dialog" style="position: fixed" data-rect="20,100,350,300"><input id="field" data-rect="30,120,200,44"></div>
		<div id="backdrop" style="position: fixed" data-rect="0,0,390,844"></div>
		<div id="plain" data-rect="0,300,390,40"></div>
	`);
	const probe = installIn(window);
	probe.call('showOverlay', 'bottom-overlay', 48);
	window.document.getElementById('field').focus();

	assert.deepEqual(probe.call('collectPinned'), [
		{ selector: '#top', position: 'sticky', anchor: 'top', rect: rect(0, 0, 390, 56) },
		{ selector: '#bottom', position: 'fixed', anchor: 'bottom', rect: rect(0, 788, 390, 56) }
	]);
});

test('probe measureLastTarget scrolls to the end and picks the lowest non-pinned control', () => {
	const window = createPage(`
		<button id="first" data-rect="20,100,100,44"></button>
		<button id="last" data-rect="20,790,100,44"></button>
		<nav id="bar" style="position: fixed" data-rect="0,788,390,56"><button id="pinned" data-rect="20,800,40,40"></button></nav>
	`);
	const scrolls = [];
	const intoView = [];
	window.scrollTo = (...args) => scrolls.push(args);
	window.document.getElementById('last').scrollIntoView = (options) => intoView.push(options);
	const probe = installIn(window);

	assert.deepEqual(probe.call('measureLastTarget'), {
		selector: '#last',
		rect: rect(20, 790, 100, 44)
	});
	assert.equal(scrolls.length, 1);
	assert.deepEqual(JSON.parse(JSON.stringify(intoView)), [{ block: 'nearest' }]);
});

test('probe measureDialogActions lists the buttons inside open dialogs only', () => {
	const window = createPage(`
		<div role="dialog" data-rect="20,100,350,300">
			<button id="cancel" data-rect="30,340,100,44">Cancel</button>
			<a id="more" href="#" data-rect="30,300,100,20">More</a>
		</div>
		<button id="outside" data-rect="20,500,100,44">Outside</button>
	`);
	const probe = installIn(window);

	assert.deepEqual(probe.call('measureDialogActions'), [
		{ selector: '#cancel', label: 'Cancel', rect: rect(30, 340, 100, 44) }
	]);
});

test('probe captureAnchor and measureAnchor follow the same element across a layout change', () => {
	const window = createPage(`
		<header style="position: fixed" data-rect="0,0,390,56"><h1 id="brand" data-rect="10,10,100,30">Brand</h1></header>
		<h2 id="title" data-rect="20,120,200,30">Title</h2>
	`);
	Object.defineProperty(window, 'scrollY', { value: 400, configurable: true });
	const probe = installIn(window);

	assert.deepEqual(probe.call('captureAnchor'), {
		selector: '#title',
		scrollY: 400,
		anchorTop: 120,
		viewportHeight: 844,
		scrollHeight: 0
	});

	window.document.getElementById('title').setAttribute('data-rect', '20,160,200,30');
	Object.defineProperty(window, 'innerHeight', { value: 788, configurable: true });
	assert.deepEqual(probe.call('measureAnchor'), {
		selector: '#title',
		scrollY: 400,
		anchorTop: 160,
		viewportHeight: 788,
		scrollHeight: 0
	});
});

test('probe pinStableViewportUnits rewrites svh and lvh to fixed pixels and leaves vh and dvh', () => {
	const window = createPage(`
		<style>
			.title { padding-top: clamp(64px, 12svh, 112px); }
			@media (min-width: 1px) { .hero { min-height: 50lvh !important; } }
			.fill { height: 100dvh; min-height: 100vh; }
		</style>
		<p class="title">Title</p>
	`);
	const probe = installIn(window);

	assert.equal(probe.call('pinStableViewportUnits', { small: 788, large: 844 }), 2);

	const [title, media, fill] = window.document.styleSheets[0].cssRules;
	// JSDOM simplifies some math functions when serializing, so check the pinned value only.
	const padding = title.style.getPropertyValue('padding-top');
	assert.match(padding, /94\.56px/);
	assert.doesNotMatch(padding, /svh/);
	const hero = media.cssRules[0].style;
	assert.match(hero.getPropertyValue('min-height'), /422px/);
	assert.doesNotMatch(hero.getPropertyValue('min-height'), /lvh/);
	assert.equal(hero.getPropertyPriority('min-height'), 'important');
	assert.equal(fill.style.getPropertyValue('height'), '100dvh');
	assert.equal(fill.style.getPropertyValue('min-height'), '100vh');
});

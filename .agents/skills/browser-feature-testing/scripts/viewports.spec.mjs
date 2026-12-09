import assert from 'node:assert/strict';
import test from 'node:test';
import {
	CONDITION_NAMES,
	DEFAULT_CONDITION_SIZES,
	PROFILE_NAMES,
	contextOptions,
	resolveConditions,
	resolveProfiles,
	safeAreaInsets,
	screenshotName
} from './viewports.mjs';

test('resolveProfiles returns every profile by default, desktop first', () => {
	const profiles = resolveProfiles();

	assert.deepEqual(
		profiles.map((profile) => profile.name),
		['desktop', 'tablet', 'mobile', 'mobile-small', 'mobile-landscape']
	);
	assert.deepEqual(
		profiles.map((profile) => profile.name),
		PROFILE_NAMES
	);
});

test('resolveProfiles describes the documented sizes and touch capability', () => {
	const bySize = Object.fromEntries(
		resolveProfiles().map((profile) => [
			profile.name,
			[profile.width, profile.height, profile.isTouch]
		])
	);

	assert.deepEqual(bySize, {
		desktop: [1280, 800, false],
		tablet: [768, 1024, true],
		mobile: [390, 844, true],
		'mobile-small': [360, 640, true],
		'mobile-landscape': [844, 390, true]
	});
});

test('resolveProfiles keeps the requested order and drops duplicates', () => {
	const names = resolveProfiles(['mobile', 'desktop', 'mobile']).map((profile) => profile.name);

	assert.deepEqual(names, ['mobile', 'desktop']);
});

test('resolveProfiles rejects an unknown name and lists the known ones', () => {
	assert.throws(
		() => resolveProfiles(['phablet']),
		/Unknown viewport profile "phablet"\. Known profiles: desktop, tablet, mobile/
	);
});

test('contextOptions maps a profile to browser context options', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [desktop] = resolveProfiles(['desktop']);

	assert.deepEqual(contextOptions(mobile), {
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
		deviceScaleFactor: 3
	});
	assert.deepEqual(contextOptions(desktop), {
		viewport: { width: 1280, height: 800 },
		hasTouch: false,
		isMobile: false,
		deviceScaleFactor: 1
	});
});

test('resolveConditions lists the supported condition names', () => {
	assert.deepEqual(CONDITION_NAMES, [
		'keyboard-resize',
		'keyboard-visual',
		'urlbar-toggle',
		'bottom-overlay',
		'landscape-keyboard'
	]);
});

test('keyboard-resize shrinks the layout and visual viewport by the portrait keyboard height', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['keyboard-resize'], mobile);

	assert.equal(DEFAULT_CONDITION_SIZES.keyboardPortrait, 300);
	assert.deepEqual(condition, {
		name: 'keyboard-resize',
		kind: 'keyboard',
		model: 'resize',
		sizePx: 300,
		isRotated: false,
		layoutViewport: { width: 390, height: 544 },
		visualViewport: { width: 390, height: 544 }
	});
});

test('keyboard-visual keeps the layout viewport and shrinks only the visual viewport', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['keyboard-visual'], mobile);

	assert.equal(condition.model, 'visual');
	assert.deepEqual(condition.layoutViewport, { width: 390, height: 844 });
	assert.deepEqual(condition.visualViewport, { width: 390, height: 544 });
});

test('keyboard conditions use the shorter landscape keyboard on a landscape profile', () => {
	const [landscape] = resolveProfiles(['mobile-landscape']);
	const [condition] = resolveConditions(['keyboard-resize'], landscape);

	assert.equal(DEFAULT_CONDITION_SIZES.keyboardLandscape, 200);
	assert.equal(condition.sizePx, 200);
	assert.deepEqual(condition.layoutViewport, { width: 844, height: 190 });
});

test('landscape-keyboard rotates a portrait profile and shows the landscape keyboard', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['landscape-keyboard'], mobile);

	assert.deepEqual(condition, {
		name: 'landscape-keyboard',
		kind: 'keyboard',
		model: 'visual',
		sizePx: 200,
		isRotated: true,
		layoutViewport: { width: 844, height: 390 },
		visualViewport: { width: 844, height: 190 }
	});
});

test('landscape-keyboard does not rotate a profile that is already landscape', () => {
	const [landscape] = resolveProfiles(['mobile-landscape']);
	const [condition] = resolveConditions(['landscape-keyboard'], landscape);

	assert.equal(condition.isRotated, false);
	assert.deepEqual(condition.layoutViewport, { width: 844, height: 390 });
});

test('urlbar-toggle starts with the bar shown and toggles to the full profile height', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['urlbar-toggle'], mobile);

	assert.equal(DEFAULT_CONDITION_SIZES.urlBar, 56);
	assert.deepEqual(condition, {
		name: 'urlbar-toggle',
		kind: 'urlbar',
		sizePx: 56,
		isRotated: false,
		layoutViewport: { width: 390, height: 788 },
		toggledLayoutViewport: { width: 390, height: 844 }
	});
});

test('bottom-overlay keeps the viewport and reports the overlay height', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const [condition] = resolveConditions(['bottom-overlay'], mobile);

	assert.equal(DEFAULT_CONDITION_SIZES.bottomOverlay, 48);
	assert.deepEqual(condition, {
		name: 'bottom-overlay',
		kind: 'overlay',
		sizePx: 48,
		isRotated: false,
		layoutViewport: { width: 390, height: 844 }
	});
});

test('resolveConditions applies size overrides', () => {
	const [mobile] = resolveProfiles(['mobile']);
	const conditions = resolveConditions(
		['keyboard-resize', 'urlbar-toggle', 'bottom-overlay', 'landscape-keyboard'],
		mobile,
		{ keyboardPortrait: 250, keyboardLandscape: 150, urlBar: 80, bottomOverlay: 64 }
	);

	assert.deepEqual(
		conditions.map((condition) => condition.sizePx),
		[250, 80, 64, 150]
	);
});

test('resolveConditions defaults to every condition and keeps the requested order', () => {
	const [mobile] = resolveProfiles(['mobile']);

	assert.deepEqual(
		resolveConditions(undefined, mobile).map((condition) => condition.name),
		CONDITION_NAMES
	);
	assert.deepEqual(
		resolveConditions(['bottom-overlay', 'keyboard-resize', 'bottom-overlay'], mobile).map(
			(condition) => condition.name
		),
		['bottom-overlay', 'keyboard-resize']
	);
});

test('resolveConditions rejects an unknown name and lists the known ones', () => {
	const [mobile] = resolveProfiles(['mobile']);

	assert.throws(
		() => resolveConditions(['shake'], mobile),
		/Unknown condition "shake"\. Known conditions: keyboard-resize, keyboard-visual/
	);
});

test('resolveConditions rejects a profile without touch', () => {
	const [desktop] = resolveProfiles(['desktop']);

	assert.throws(
		() => resolveConditions(['keyboard-resize'], desktop),
		/Conditions require a touch profile, but "desktop" has no touch/
	);
});

test('resolveConditions rejects a size that leaves no viewport', () => {
	const [mobile] = resolveProfiles(['mobile']);

	assert.throws(
		() => resolveConditions(['keyboard-resize'], mobile, { keyboardPortrait: 844 }),
		/leaves no visible viewport/
	);
	assert.throws(
		() => resolveConditions(['bottom-overlay'], mobile, { bottomOverlay: -1 }),
		/must be a positive whole number/
	);
});

test('screenshotName joins route, profile, color scheme, and condition', () => {
	assert.equal(
		screenshotName('/items/42', 'mobile', 'dark', 'keyboard-visual'),
		'items_42__mobile__dark__keyboard-visual.png'
	);
});

test('screenshotName names the root route and absent options', () => {
	assert.equal(screenshotName('/', 'desktop'), 'root__desktop__default__none.png');
});

test('screenshotName encodes characters that are unsafe in file names without collisions', () => {
	const query = screenshotName('/list?tab=2&q=a b', 'mobile', 'light', 'bottom-overlay');
	const underscore = screenshotName('/a_b', 'mobile');
	const slash = screenshotName('/a/b', 'mobile');

	assert.equal(query, 'list~3ftab~3d2~26q~3da~20b__mobile__light__bottom-overlay.png');
	assert.notEqual(underscore, slash);
	assert.match(query, /^[a-z0-9_~-]+(?:__[a-z0-9-]+){3}\.png$/);
});

test('safeAreaInsets describes notch and home-indicator insets per orientation', () => {
	const [desktop, mobile, landscape] = resolveProfiles(['desktop', 'mobile', 'mobile-landscape']);

	assert.deepEqual(safeAreaInsets(mobile), { top: 47, right: 0, bottom: 34, left: 0 });
	assert.deepEqual(safeAreaInsets(landscape), { top: 0, right: 47, bottom: 21, left: 47 });
	assert.deepEqual(safeAreaInsets(desktop), { top: 0, right: 0, bottom: 0, left: 0 });
});

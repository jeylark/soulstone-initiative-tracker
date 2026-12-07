/**
 * Viewport profiles and mobile condition presets for browser feature testing.
 * Pure data and helpers: nothing here opens a browser or knows about a specific app.
 */

/**
 * @typedef {object} ViewportProfile
 * @property {string} name Profile identifier used on the command line and in file names.
 * @property {number} width Layout viewport width in CSS pixels.
 * @property {number} height Layout viewport height in CSS pixels, with browser chrome hidden.
 * @property {boolean} isTouch Whether the profile emulates a touch device.
 * @property {number} deviceScaleFactor Device pixel ratio.
 */

/**
 * @typedef {object} Size
 * @property {number} width Width in CSS pixels.
 * @property {number} height Height in CSS pixels.
 */

/**
 * @typedef {object} Condition
 * @property {string} name Condition identifier.
 * @property {'keyboard' | 'urlbar' | 'overlay'} kind What the condition simulates.
 * @property {'resize' | 'visual'} [model] Keyboard only. `resize` shrinks the layout viewport
 *   (Firefox and older Android Chrome). `visual` shrinks only the visual viewport (iOS Safari
 *   and current Android Chrome).
 * @property {number} sizePx Height in CSS pixels of the keyboard, URL bar, or bottom overlay.
 * @property {boolean} isRotated Whether the profile is rotated to landscape for this condition.
 * @property {Size} layoutViewport Layout viewport while the condition is active. For `urlbar`
 *   this is the state with the bar shown.
 * @property {Size} [visualViewport] Keyboard only. Visual viewport while the keyboard is open.
 * @property {Size} [toggledLayoutViewport] URL bar only. Layout viewport with the bar hidden.
 */

/**
 * @typedef {object} ConditionSizes
 * @property {number} [keyboardPortrait] Soft keyboard height on a portrait profile.
 * @property {number} [keyboardLandscape] Soft keyboard height on a landscape profile.
 * @property {number} [urlBar] Height of a collapsing browser URL bar.
 * @property {number} [bottomOverlay] Height of a fixed bottom overlay such as a system
 *   navigation bar or a bottom browser toolbar.
 */

/** @type {readonly ViewportProfile[]} */
const PROFILES = Object.freeze(
	[
		{ name: 'desktop', width: 1280, height: 800, isTouch: false, deviceScaleFactor: 1 },
		{ name: 'tablet', width: 768, height: 1024, isTouch: true, deviceScaleFactor: 2 },
		{ name: 'mobile', width: 390, height: 844, isTouch: true, deviceScaleFactor: 3 },
		{ name: 'mobile-small', width: 360, height: 640, isTouch: true, deviceScaleFactor: 3 },
		{ name: 'mobile-landscape', width: 844, height: 390, isTouch: true, deviceScaleFactor: 3 }
	].map((profile) => Object.freeze(profile))
);

/** Profile names in their default order. */
export const PROFILE_NAMES = PROFILES.map((profile) => profile.name);

/** Condition names in their default order. */
export const CONDITION_NAMES = [
	'keyboard-resize',
	'keyboard-visual',
	'urlbar-toggle',
	'bottom-overlay',
	'landscape-keyboard'
];

/** Default condition sizes in CSS pixels. Override per run with {@link resolveConditions}. */
export const DEFAULT_CONDITION_SIZES = Object.freeze({
	keyboardPortrait: 300,
	keyboardLandscape: 200,
	urlBar: 56,
	bottomOverlay: 48
});

/**
 * Selects viewport profiles by name.
 *
 * @param {readonly string[]} [names] Profile names. All profiles when omitted.
 * @returns {ViewportProfile[]} Profiles in the requested order without duplicates.
 * @throws {Error} When a name is not a known profile.
 */
export function resolveProfiles(names) {
	if (!names) return [...PROFILES];

	const selected = [];
	for (const name of new Set(names)) {
		const profile = PROFILES.find((candidate) => candidate.name === name);
		if (!profile) {
			throw new Error(
				`Unknown viewport profile "${name}". Known profiles: ${PROFILE_NAMES.join(', ')}`
			);
		}
		selected.push(profile);
	}
	return selected;
}

/**
 * Maps a profile to browser context options (Playwright `newContext` shape).
 *
 * @param {ViewportProfile} profile Profile to emulate.
 * @returns {{ viewport: Size, hasTouch: boolean, isMobile: boolean, deviceScaleFactor: number }}
 *   Context options.
 */
export function contextOptions(profile) {
	return {
		viewport: { width: profile.width, height: profile.height },
		hasTouch: profile.isTouch,
		isMobile: profile.isTouch,
		deviceScaleFactor: profile.deviceScaleFactor
	};
}

/**
 * Representative safe-area insets: a notch and home indicator in portrait, side cutouts in
 * landscape. Used with the Chromium `Emulation.setSafeAreaInsetsOverride` protocol command.
 *
 * @param {{ isTouch: boolean, width: number, height: number }} screen Profile or current
 *   viewport size.
 * @returns {{ top: number, right: number, bottom: number, left: number }} Insets in CSS pixels.
 *   All zero for a non-touch profile.
 */
export function safeAreaInsets(screen) {
	if (!screen.isTouch) return { top: 0, right: 0, bottom: 0, left: 0 };
	return screen.width > screen.height
		? { top: 0, right: 47, bottom: 21, left: 47 }
		: { top: 47, right: 0, bottom: 34, left: 0 };
}

/**
 * Builds the conditions that stress mobile viewport dynamics for a touch profile.
 *
 * @param {readonly string[]} [names] Condition names. All conditions when omitted.
 * @param {ViewportProfile} profile Touch profile the conditions apply to.
 * @param {ConditionSizes} [overrides] Replacement sizes in CSS pixels.
 * @returns {Condition[]} Conditions in the requested order without duplicates.
 * @throws {Error} For an unknown name, a profile without touch, or an invalid size.
 */
export function resolveConditions(names, profile, overrides = {}) {
	if (!profile.isTouch) {
		throw new Error(`Conditions require a touch profile, but "${profile.name}" has no touch`);
	}

	const sizes = { ...DEFAULT_CONDITION_SIZES, ...overrides };
	for (const [key, value] of Object.entries(sizes)) {
		if (!Number.isInteger(value) || value <= 0) {
			throw new Error(`Condition size ${key} must be a positive whole number, got ${value}`);
		}
	}

	const selectedNames = names ? [...new Set(names)] : CONDITION_NAMES;
	return selectedNames.map((name) => buildCondition(name, profile, sizes));
}

/**
 * @param {string} name Condition name.
 * @param {ViewportProfile} profile Touch profile.
 * @param {Required<ConditionSizes>} sizes Condition sizes.
 * @returns {Condition} The condition.
 */
function buildCondition(name, profile, sizes) {
	const isLandscape = profile.width > profile.height;
	const full = { width: profile.width, height: profile.height };
	const keyboardSize = isLandscape ? sizes.keyboardLandscape : sizes.keyboardPortrait;

	switch (name) {
		case 'keyboard-resize': {
			const shrunk = shrink(name, profile, full, keyboardSize);
			return {
				name,
				kind: 'keyboard',
				model: 'resize',
				sizePx: keyboardSize,
				isRotated: false,
				layoutViewport: shrunk,
				visualViewport: { ...shrunk }
			};
		}
		case 'keyboard-visual':
			return {
				name,
				kind: 'keyboard',
				model: 'visual',
				sizePx: keyboardSize,
				isRotated: false,
				layoutViewport: full,
				visualViewport: shrink(name, profile, full, keyboardSize)
			};
		case 'landscape-keyboard': {
			const isRotated = !isLandscape;
			const landscape = isRotated ? { width: full.height, height: full.width } : full;
			return {
				name,
				kind: 'keyboard',
				model: 'visual',
				sizePx: sizes.keyboardLandscape,
				isRotated,
				layoutViewport: landscape,
				visualViewport: shrink(name, profile, landscape, sizes.keyboardLandscape)
			};
		}
		case 'urlbar-toggle':
			return {
				name,
				kind: 'urlbar',
				sizePx: sizes.urlBar,
				isRotated: false,
				layoutViewport: shrink(name, profile, full, sizes.urlBar),
				toggledLayoutViewport: full
			};
		case 'bottom-overlay':
			shrink(name, profile, full, sizes.bottomOverlay);
			return {
				name,
				kind: 'overlay',
				sizePx: sizes.bottomOverlay,
				isRotated: false,
				layoutViewport: full
			};
		default:
			throw new Error(
				`Unknown condition "${name}". Known conditions: ${CONDITION_NAMES.join(', ')}`
			);
	}
}

/**
 * @param {string} conditionName Condition being built, for the error message.
 * @param {ViewportProfile} profile Profile being stressed.
 * @param {Size} size Starting size.
 * @param {number} reduction Height to remove in CSS pixels.
 * @returns {Size} The size with the reduction applied.
 * @throws {Error} When nothing of the viewport would remain.
 */
function shrink(conditionName, profile, size, reduction) {
	if (reduction >= size.height) {
		throw new Error(
			`Condition "${conditionName}" size ${reduction}px leaves no visible viewport on profile "${profile.name}" (height ${size.height}px)`
		);
	}
	return { width: size.width, height: size.height - reduction };
}

/**
 * @param {string} text Text to encode.
 * @param {boolean} isRoute Whether `/` maps to `_` and `_` itself is encoded.
 * @returns {string} Lowercase text with every character outside `a-z0-9-` encoded as `~xx`
 *   per UTF-8 byte, so distinct inputs stay distinct.
 */
function encodeSegment(text, isRoute) {
	let encoded = '';
	for (const character of text.toLowerCase()) {
		if (/[a-z0-9-]/.test(character)) {
			encoded += character;
		} else if (isRoute && character === '/') {
			encoded += '_';
		} else {
			for (const byte of new TextEncoder().encode(character)) {
				encoded += `~${byte.toString(16).padStart(2, '0')}`;
			}
		}
	}
	return encoded;
}

/**
 * Builds a collision-free screenshot file name. Matching is case-insensitive because file
 * systems on Windows and macOS are.
 *
 * @param {string} route URL path and query, such as `/items/42`.
 * @param {string} profileName Viewport profile name.
 * @param {string} [colorScheme] Color scheme, `default` when omitted.
 * @param {string} [conditionName] Condition name, `none` when omitted.
 * @returns {string} File name ending in `.png`.
 */
export function screenshotName(route, profileName, colorScheme, conditionName) {
	const routePart = encodeSegment(route.replace(/^\//, ''), true) || 'root';
	return [
		routePart,
		encodeSegment(profileName, false),
		encodeSegment(colorScheme ?? 'default', false),
		encodeSegment(conditionName ?? 'none', false)
	]
		.join('__')
		.concat('.png');
}

/**
 * Generic page audit for browser feature testing.
 *
 * `collectMetrics` and `measureFocusIndicator` run inside the page (for example through
 * `page.evaluate`) and only measure. The `find*` evaluators are pure functions that turn those
 * measurements into findings, so the judgement is testable without a browser. Nothing here
 * knows about a specific app.
 */

/**
 * @typedef {object} Finding
 * @property {string} check Check identifier, such as `small-target`.
 * @property {'high' | 'medium' | 'low'} severity How much the finding matters.
 * @property {string} selector Short selector path of the affected element, or `document`.
 * @property {string} detail Human-readable explanation with the measured values.
 */

/**
 * @typedef {object} Rect
 * @property {number} x Left edge in CSS pixels.
 * @property {number} y Top edge in CSS pixels.
 * @property {number} width Width in CSS pixels.
 * @property {number} height Height in CSS pixels.
 */

/**
 * @typedef {object} PageMetrics
 * @property {{ width: number, height: number }} viewport Layout viewport size.
 * @property {{ scrollWidth: number, clientWidth: number }} document Root element widths.
 * @property {{ selector: string, left: number, right: number }[]} offscreen Elements that
 *   extend past a viewport edge outside any horizontal scroll container.
 * @property {{ selector: string, label: string, rect: Rect, isInline: boolean,
 *   isDisabled: boolean }[]} targets Rendered interactive elements.
 * @property {{ selector: string, overflowX: string, overflowY: string, scrollWidth: number,
 *   clientWidth: number, scrollHeight: number, clientHeight: number,
 *   hasEllipsis: boolean }[]} clipped Text containers that clip their content.
 * @property {{ selector: string, type: string, fontSizePx: number }[]} inputs Rendered fields.
 * @property {{ selector: string, property: string, value: string }[]} viewportUnits
 *   Stylesheet declarations that use viewport-height units.
 * @property {{ selector: string, properties: string[], hasFocusAlternative: boolean }[]}
 *   hoverRules Stylesheet rules that reveal content on `:hover`.
 * @property {{ content: string | null, hasSafeAreaInset: boolean }} meta Viewport meta tag
 *   content and whether any stylesheet uses `env(safe-area-inset-*)`.
 */

/**
 * @typedef {object} FocusSnapshot
 * @property {string} outlineStyle Computed outline style.
 * @property {number} outlineWidth Computed outline width in pixels.
 * @property {string} outlineColor Computed outline color.
 * @property {string} boxShadow Computed box shadow.
 * @property {string} borderColor Computed border color.
 * @property {string} backgroundColor Computed background color.
 * @property {string} textDecorationLine Computed text decoration line.
 * @property {string} color Computed text color.
 */

/**
 * @typedef {object} FocusSample
 * @property {string} selector Selector path of the focused element.
 * @property {FocusSnapshot} focused Styles while focused.
 * @property {FocusSnapshot} unfocused Styles while not focused.
 */

/** Severities from most to least important. */
export const SEVERITY_ORDER = ['high', 'medium', 'low'];

/** Smallest pointer target size in CSS pixels (WCAG 2.2 SC 2.5.8). */
const MIN_TARGET_SIZE = 24;
/** Smallest field font size in CSS pixels that avoids iOS focus zoom. */
const MIN_INPUT_FONT_SIZE = 16;
/** Layout rounding tolerance in CSS pixels. */
const TOLERANCE = 1;
const TEXT_INPUT_TYPES = new Set([
	'',
	'text',
	'search',
	'email',
	'url',
	'tel',
	'password',
	'number',
	'date',
	'datetime-local',
	'time',
	'month',
	'week',
	'textarea',
	'select'
]);
const CLIPPING_VALUES = new Set(['hidden', 'clip']);

/**
 * CSS selector for elements a user can operate. Pass it to {@link collectMetrics} and
 * `installProbe`, because in-page functions cannot read module constants.
 */
export const INTERACTIVE_SELECTOR = [
	'a[href]',
	'button',
	'input:not([type="hidden"])',
	'select',
	'textarea',
	'summary',
	'[role="button"]',
	'[role="link"]',
	'[role="checkbox"]',
	'[role="radio"]',
	'[role="tab"]',
	'[role="switch"]',
	'[role="menuitem"]',
	'[role="option"]',
	'[role="slider"]',
	'[role="combobox"]',
	'[tabindex]:not([tabindex="-1"])',
	'[contenteditable=""]',
	'[contenteditable="true"]'
].join(',');

/**
 * Measures the page. Runs inside the page, so it must stay free of references to anything
 * outside its own body.
 *
 * @param {string} interactiveSelector Selector for operable elements, usually
 *   {@link INTERACTIVE_SELECTOR}.
 * @returns {PageMetrics} Measurements for the evaluators.
 */
export function collectMetrics(interactiveSelector) {
	const clippingValues = ['hidden', 'clip'];
	const viewportHeightProperty =
		/^(?:height|min-height|max-height|top|bottom|inset(?:-block(?:-start|-end)?)?|(?:min-|max-)?block-size|--.+)$/;
	const hoverReveal = /:hover(?:\([^)]*\))?\s*[>+~\s]\s*[.#[\w*]/;
	const revealProperties = [
		'display',
		'visibility',
		'opacity',
		'height',
		'max-height',
		'transform',
		'clip-path',
		'pointer-events'
	];

	const escapeIdent = (value) => value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
	const describe = (element) => {
		if (element === document.body || element === document.documentElement) {
			return element.localName;
		}
		const parts = [];
		let current = element;
		while (
			current &&
			current !== document.body &&
			current !== document.documentElement &&
			parts.length < 3
		) {
			if (current.id) {
				parts.unshift(`#${escapeIdent(current.id)}`);
				break;
			}
			const tag = current.localName;
			const classes = Array.from(current.classList)
				.slice(0, 2)
				.map((name) => `.${escapeIdent(name)}`)
				.join('');
			let part = `${tag}${classes}`;
			const parent = current.parentElement;
			if (parent) {
				const sameTag = Array.from(parent.children).filter((sibling) => sibling.localName === tag);
				if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(current) + 1})`;
			}
			parts.unshift(part);
			current = parent;
		}
		return parts.join(' > ');
	};
	const isRendered = (element) => {
		const style = getComputedStyle(element);
		if (
			style.display === 'none' ||
			style.visibility === 'hidden' ||
			style.visibility === 'collapse'
		) {
			return false;
		}
		const box = element.getBoundingClientRect();
		return box.width > 0 && box.height > 0;
	};
	const hasOwnText = (element) =>
		Array.from(element.childNodes).some(
			(node) => node.nodeType === 3 && node.textContent.trim().length > 0
		);
	const isInScrollContainer = (element) => {
		for (
			let ancestor = element.parentElement;
			ancestor && ancestor !== document.body && ancestor !== document.documentElement;
			ancestor = ancestor.parentElement
		) {
			const overflowX = getComputedStyle(ancestor).overflowX;
			if (overflowX === 'auto' || overflowX === 'scroll') return true;
		}
		return false;
	};

	const viewportWidth = window.innerWidth;
	const targets = [];
	for (const element of document.querySelectorAll(interactiveSelector)) {
		if (targets.length >= 500) break;
		if (!isRendered(element)) continue;
		let box = element.getBoundingClientRect();
		// A label activates its control, so the larger of the two is the hit area.
		for (const label of Array.from(element.labels ?? [])) {
			const labelBox = label.getBoundingClientRect();
			if (labelBox.width * labelBox.height > box.width * box.height) box = labelBox;
		}
		const parent = element.parentElement;
		targets.push({
			selector: describe(element),
			label: (
				element.getAttribute('aria-label') ||
				element.textContent ||
				element.value ||
				element.getAttribute('placeholder') ||
				element.getAttribute('title') ||
				''
			)
				.replace(/\s+/g, ' ')
				.trim()
				.slice(0, 40),
			rect: { x: box.left, y: box.top, width: box.width, height: box.height },
			isInline:
				getComputedStyle(element).display === 'inline' && parent !== null && hasOwnText(parent),
			isDisabled: element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true'
		});
	}

	const offending = new Set();
	const offscreen = [];
	const clipped = [];
	for (const element of document.body.querySelectorAll('*')) {
		const style = getComputedStyle(element);
		if (style.display === 'none' || style.visibility === 'hidden') continue;
		const box = element.getBoundingClientRect();
		if (box.width === 0 || box.height === 0) continue;

		if (offending.has(element.parentElement)) {
			offending.add(element);
		} else if (
			offscreen.length < 20 &&
			(box.right > viewportWidth + 1 || (box.left < -1 && box.right > 0)) &&
			!isInScrollContainer(element)
		) {
			offending.add(element);
			offscreen.push({ selector: describe(element), left: box.left, right: box.right });
		}

		if (
			clipped.length < 50 &&
			hasOwnText(element) &&
			(clippingValues.includes(style.overflowX) || clippingValues.includes(style.overflowY)) &&
			(element.scrollWidth > element.clientWidth + 1 ||
				element.scrollHeight > element.clientHeight + 1)
		) {
			clipped.push({
				selector: describe(element),
				overflowX: style.overflowX,
				overflowY: style.overflowY,
				scrollWidth: element.scrollWidth,
				clientWidth: element.clientWidth,
				scrollHeight: element.scrollHeight,
				clientHeight: element.clientHeight,
				hasEllipsis: style.textOverflow === 'ellipsis'
			});
		}
	}

	const inputs = [];
	for (const element of document.querySelectorAll('input, textarea, select')) {
		if (!isRendered(element)) continue;
		inputs.push({
			selector: describe(element),
			type:
				element.localName === 'input'
					? (element.getAttribute('type') ?? 'text')
					: element.localName,
			fontSizePx: parseFloat(getComputedStyle(element).fontSize)
		});
	}

	const viewportUnits = [];
	const hoverCandidates = [];
	const selectorTexts = new Set();
	let hasSafeAreaInset = false;
	const walkRules = (rules) => {
		for (const rule of Array.from(rules)) {
			if (rule.selectorText && rule.style) {
				selectorTexts.add(rule.selectorText);
				if (rule.cssText.includes('safe-area-inset')) hasSafeAreaInset = true;
				for (let index = 0; index < rule.style.length; index += 1) {
					const property = rule.style[index];
					const value = rule.style.getPropertyValue(property);
					if (viewportHeightProperty.test(property) && /[\d.](?:s|d|l)?vh\b/.test(value)) {
						viewportUnits.push({ selector: rule.selectorText, property, value });
					}
				}
				if (hoverReveal.test(rule.selectorText)) {
					const properties = revealProperties.filter(
						(property) => rule.style.getPropertyValue(property) !== ''
					);
					if (properties.length) hoverCandidates.push({ selector: rule.selectorText, properties });
				}
			}
			if (rule.cssRules) walkRules(rule.cssRules);
		}
	};
	for (const sheet of Array.from(document.styleSheets)) {
		let rules;
		try {
			rules = sheet.cssRules;
		} catch {
			continue;
		}
		walkRules(rules);
	}
	const hoverRules = hoverCandidates.map((candidate) => ({
		...candidate,
		hasFocusAlternative: [':focus-within', ':focus-visible', ':focus'].some((state) =>
			selectorTexts.has(candidate.selector.replaceAll(':hover', state))
		)
	}));

	return {
		viewport: { width: viewportWidth, height: window.innerHeight },
		document: {
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth
		},
		offscreen,
		targets,
		clipped,
		inputs,
		viewportUnits,
		hoverRules,
		meta: {
			content: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? null,
			hasSafeAreaInset
		}
	};
}

/**
 * Compares the focused and unfocused styles of the active element. Runs inside the page, after
 * the caller focused an element (for example with Tab). The element is blurred and refocused
 * to read its unfocused styles, so focus handlers on it run again.
 *
 * @returns {FocusSample | null} The sample, or `null` when nothing but the body has focus.
 */
export function measureFocusIndicator() {
	const element = document.activeElement;
	if (!element || element === document.body || element === document.documentElement) return null;

	const snapshot = () => {
		const style = getComputedStyle(element);
		return {
			outlineStyle: style.outlineStyle,
			outlineWidth: parseFloat(style.outlineWidth) || 0,
			outlineColor: style.outlineColor,
			boxShadow: style.boxShadow,
			borderColor: style.borderColor,
			backgroundColor: style.backgroundColor,
			textDecorationLine: style.textDecorationLine,
			color: style.color
		};
	};
	const focused = snapshot();
	element.blur();
	const unfocused = snapshot();
	element.focus({ preventScroll: true });

	const classes = Array.from(element.classList)
		.slice(0, 2)
		.map((name) => `.${name}`)
		.join('');
	return {
		selector: element.id ? `#${element.id}` : `${element.localName}${classes}`,
		focused,
		unfocused
	};
}

/**
 * @param {PageMetrics} metrics Measurements from {@link collectMetrics}.
 * @returns {Finding[]} Findings for a horizontally scrolling page and for content cut off at a
 *   viewport edge.
 */
export function findOverflow(metrics) {
	const findings = [];
	const { viewport } = metrics;
	if (metrics.document.scrollWidth > metrics.document.clientWidth + TOLERANCE) {
		findings.push({
			check: 'horizontal-overflow',
			severity: 'high',
			selector: 'document',
			detail: `Document is ${metrics.document.scrollWidth}px wide in a ${viewport.width}px viewport.`
		});
	}
	for (const entry of metrics.offscreen) {
		const isRight = entry.right > viewport.width + TOLERANCE;
		const distance = Math.round(isRight ? entry.right - viewport.width : -entry.left);
		findings.push({
			check: 'content-beyond-viewport',
			severity: 'medium',
			selector: entry.selector,
			detail: `Extends ${distance}px past the ${isRight ? 'right' : 'left'} edge of the ${viewport.width}px viewport, so it may be cut off.`
		});
	}
	return findings;
}

/**
 * Applies the WCAG 2.2 SC 2.5.8 minimum target size. Disabled and inline targets are exempt.
 * An undersized target also passes when a 24px circle centered on it touches no other target
 * and no other undersized target's circle (the spacing exception).
 *
 * @param {PageMetrics['targets']} targets Interactive elements.
 * @returns {Finding[]} One finding per failing target, in input order.
 */
export function findSmallTargets(targets) {
	const isSmall = (entry) =>
		entry.rect.width < MIN_TARGET_SIZE || entry.rect.height < MIN_TARGET_SIZE;
	const centerOf = (entry) => ({
		x: entry.rect.x + entry.rect.width / 2,
		y: entry.rect.y + entry.rect.height / 2
	});
	const radius = MIN_TARGET_SIZE / 2;
	const active = targets.filter((entry) => !entry.isDisabled);

	const hasSpacing = (entry) => {
		const center = centerOf(entry);
		return active
			.filter((other) => other !== entry)
			.every((other) => {
				if (isSmall(other)) {
					const otherCenter = centerOf(other);
					return Math.hypot(center.x - otherCenter.x, center.y - otherCenter.y) >= MIN_TARGET_SIZE;
				}
				const nearestX = Math.min(
					Math.max(center.x, other.rect.x),
					other.rect.x + other.rect.width
				);
				const nearestY = Math.min(
					Math.max(center.y, other.rect.y),
					other.rect.y + other.rect.height
				);
				return Math.hypot(center.x - nearestX, center.y - nearestY) >= radius;
			});
	};

	return targets
		.filter((entry) => !entry.isDisabled && !entry.isInline && isSmall(entry) && !hasSpacing(entry))
		.map((entry) => ({
			check: 'small-target',
			severity: 'medium',
			selector: entry.selector,
			detail: `${round(entry.rect.width)}×${round(entry.rect.height)}px, below the ${MIN_TARGET_SIZE}×${MIN_TARGET_SIZE}px minimum${entry.label ? ` ("${entry.label}")` : ''}.`
		}));
}

/**
 * @param {PageMetrics['clipped']} clipped Text containers that may clip their content.
 * @returns {Finding[]} Findings for content cut off by `overflow: hidden` or `clip`. A single
 *   horizontal cut with `text-overflow: ellipsis` is rated low because it is usually intended.
 */
export function findClipped(clipped) {
	const findings = [];
	for (const entry of clipped) {
		// A box of one pixel or less is the screen-reader-only idiom, hidden on purpose.
		if (entry.clientWidth <= TOLERANCE || entry.clientHeight <= TOLERANCE) continue;
		const isCutX =
			CLIPPING_VALUES.has(entry.overflowX) && entry.scrollWidth > entry.clientWidth + TOLERANCE;
		const isCutY =
			CLIPPING_VALUES.has(entry.overflowY) && entry.scrollHeight > entry.clientHeight + TOLERANCE;
		if (!isCutX && !isCutY) continue;

		const parts = [];
		if (isCutX)
			parts.push(`horizontally (${entry.scrollWidth}px of content in ${entry.clientWidth}px)`);
		if (isCutY)
			parts.push(`vertically (${entry.scrollHeight}px of content in ${entry.clientHeight}px)`);
		findings.push({
			check: 'clipped-content',
			severity: isCutX && !isCutY && entry.hasEllipsis ? 'low' : 'medium',
			selector: entry.selector,
			detail: `Content is cut off ${parts.join(' and ')}.`
		});
	}
	return findings;
}

/**
 * @param {PageMetrics['inputs']} inputs Rendered fields.
 * @returns {Finding[]} Findings for text-entry fields below 16px, which make iOS Safari zoom
 *   the page when the field gains focus.
 */
export function findSmallInputFonts(inputs) {
	return inputs
		.filter((entry) => TEXT_INPUT_TYPES.has(entry.type) && entry.fontSizePx < MIN_INPUT_FONT_SIZE)
		.map((entry) => ({
			check: 'small-input-font',
			severity: 'medium',
			selector: entry.selector,
			detail: `Computed font size is ${round(entry.fontSizePx)}px. iOS Safari zooms the page when a field below ${MIN_INPUT_FONT_SIZE}px gains focus.`
		}));
}

/**
 * @param {PageMetrics['viewportUnits']} declarations Declarations that use viewport units.
 * @returns {Finding[]} Findings for plain `vh` declarations with no `svh`, `dvh`, or `lvh`
 *   declaration of the same property on the same selector. Mobile browsers size `vh` to the
 *   largest viewport, so content can sit under the URL bar. `min-height` and custom properties
 *   are low, other properties medium.
 */
export function findViewportUnitRisks(declarations) {
	const isPlain = (value) => /[\d.]vh\b/.test(value);
	const isModern = (value) => /[\d.](?:s|d|l)vh\b/.test(value);
	const key = (entry) => `${entry.selector}\u0000${entry.property}`;
	const covered = new Set(
		declarations.filter((entry) => isModern(entry.value)).map((entry) => key(entry))
	);

	return declarations
		.filter((entry) => isPlain(entry.value) && !covered.has(key(entry)))
		.map((entry) => ({
			check: 'viewport-unit',
			severity: /^(?:--|min-)/.test(entry.property) ? 'low' : 'medium',
			selector: entry.selector,
			detail: `Uses vh for ${entry.property} (${entry.value}). Mobile browsers size vh to the largest viewport, so content can sit under the URL bar. Add an svh or dvh declaration.`
		}))
		.sort(
			(left, right) =>
				SEVERITY_ORDER.indexOf(left.severity) - SEVERITY_ORDER.indexOf(right.severity)
		);
}

/**
 * @param {PageMetrics['hoverRules']} rules Rules that reveal content on `:hover`.
 * @returns {Finding[]} Low-severity findings for reveals with no matching focus rule.
 */
export function findHoverOnly(rules) {
	return rules
		.filter((rule) => !rule.hasFocusAlternative)
		.map((rule) => ({
			check: 'hover-only',
			severity: 'low',
			selector: rule.selector,
			detail: `Changes ${rule.properties.join(', ')} on :hover only. Confirm touch and keyboard users can reach the same content.`
		}));
}

/**
 * @param {FocusSample[]} samples Focus samples from {@link measureFocusIndicator}.
 * @returns {Finding[]} Findings for elements whose focus changes no visible style.
 */
export function findMissingFocusIndicator(samples) {
	const isTransparent = (color) =>
		color === 'transparent' ||
		/^rgba\(.*,\s*0(?:\.0+)?\s*\)$/.test(color) ||
		/\/\s*0(?:\.0+)?%?\s*\)$/.test(color);
	return samples
		.filter((sample) => {
			const { focused, unfocused } = sample;
			const hasOutline =
				focused.outlineStyle === 'auto' ||
				(focused.outlineStyle !== 'none' &&
					focused.outlineWidth > 0 &&
					!isTransparent(focused.outlineColor));
			const hasShadow = focused.boxShadow !== 'none' && focused.boxShadow !== unfocused.boxShadow;
			const hasChange = ['borderColor', 'backgroundColor', 'textDecorationLine', 'color'].some(
				(property) => focused[property] !== unfocused[property]
			);
			return !hasOutline && !hasShadow && !hasChange;
		})
		.map((sample) => ({
			check: 'missing-focus-indicator',
			severity: 'high',
			selector: sample.selector,
			detail: 'No visible style change when focused (WCAG 2.4.7 Focus Visible).'
		}));
}

/**
 * @param {PageMetrics['meta']} meta Viewport meta content and safe-area use.
 * @returns {Finding[]} Findings for a missing viewport meta tag, locked zoom, and safe-area
 *   handling that does not match `viewport-fit`.
 */
export function findViewportMetaIssues(meta) {
	if (meta.content === null) {
		return [
			{
				check: 'viewport-meta',
				severity: 'high',
				selector: 'document',
				detail:
					'No <meta name="viewport">. Mobile browsers lay the page out at a desktop width (about 980px) and scale it down.'
			}
		];
	}

	const findings = [];
	const directives = Object.fromEntries(
		meta.content
			.split(/[,;]/)
			.map((part) => part.split('=').map((token) => token.trim().toLowerCase()))
			.filter(([name]) => name)
			.map(([name, value]) => [name, value ?? ''])
	);
	const maximumScale = parseFloat(directives['maximum-scale']);
	if (
		['no', '0'].includes(directives['user-scalable']) ||
		(Number.isFinite(maximumScale) && maximumScale < 2)
	) {
		findings.push({
			check: 'zoom-locked',
			severity: 'medium',
			selector: 'meta[name=viewport]',
			detail: `Viewport "${meta.content}" prevents zooming to 200% (WCAG 1.4.4 Resize Text).`
		});
	}

	const isCover = directives['viewport-fit'] === 'cover';
	if (isCover && !meta.hasSafeAreaInset) {
		findings.push({
			check: 'safe-area',
			severity: 'medium',
			selector: 'meta[name=viewport]',
			detail:
				'viewport-fit=cover draws under notches and system bars, but no stylesheet uses env(safe-area-inset-*).'
		});
	} else if (!isCover && meta.hasSafeAreaInset) {
		findings.push({
			check: 'safe-area',
			severity: 'low',
			selector: 'meta[name=viewport]',
			detail:
				'env(safe-area-inset-*) is used without viewport-fit=cover, so the insets are always 0.'
		});
	}
	return findings;
}

/**
 * Runs every evaluator over one page's metrics. Field zoom, hover-only content, and the
 * viewport meta tag only matter on touch devices.
 *
 * @param {PageMetrics} metrics Measurements from {@link collectMetrics}.
 * @param {{ isTouch: boolean }} options Whether the profile emulates touch.
 * @returns {Finding[]} Findings ordered by severity, then check, then selector.
 */
export function auditMetrics(metrics, { isTouch }) {
	const findings = [
		...findOverflow(metrics),
		...findSmallTargets(metrics.targets ?? []),
		...findClipped(metrics.clipped ?? []),
		...findViewportUnitRisks(metrics.viewportUnits ?? [])
	];
	if (isTouch) {
		findings.push(
			...findSmallInputFonts(metrics.inputs ?? []),
			...findHoverOnly(metrics.hoverRules ?? []),
			...findViewportMetaIssues(metrics.meta)
		);
	}
	const seen = new Set();
	return findings
		.filter((finding) => {
			const key = JSON.stringify([finding.check, finding.selector, finding.detail]);
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		})
		.sort(bySeverity);
}

/**
 * @param {Finding} left First finding.
 * @param {Finding} right Second finding.
 * @returns {number} Sort order by severity, then check, then selector.
 */
function bySeverity(left, right) {
	return (
		SEVERITY_ORDER.indexOf(left.severity) - SEVERITY_ORDER.indexOf(right.severity) ||
		left.check.localeCompare(right.check) ||
		left.selector.localeCompare(right.selector)
	);
}

/**
 * @param {number} value Pixel value.
 * @returns {number} The value rounded to one decimal place.
 */
function round(value) {
	return Math.round(value * 10) / 10;
}

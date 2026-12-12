/**
 * Browser feature check CLI and scenario helpers.
 *
 * Opens any web app at several viewport profiles, color schemes, and mobile conditions, runs the
 * generic page audit, and writes screenshots plus `report.json`. It needs a running server and
 * knows nothing about the app under test. Run with `--help` for options.
 *
 * Agents can import `launchBrowser` and `openSession` to script a feature flow on top of the same
 * emulation.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
	computeKeyboardRegion,
	findObscuredDialogActions,
	findObscuredFocus,
	findUnreachableBottom,
	findViewportJump,
	installProbe
} from './mobile-conditions.mjs';
import {
	INTERACTIVE_SELECTOR,
	SEVERITY_ORDER,
	auditMetrics,
	collectMetrics,
	findMissingFocusIndicator,
	findOverflow,
	measureFocusIndicator
} from './page-audit.mjs';
import { assertServerReachable, startServer } from './dev-server.mjs';
import {
	CONDITION_NAMES,
	PROFILE_NAMES,
	contextOptions,
	resolveConditions,
	resolveProfiles,
	safeAreaInsets,
	screenshotName
} from './viewports.mjs';

/**
 * @typedef {import('./page-audit.mjs').Finding} Finding
 * @typedef {import('./viewports.mjs').ViewportProfile} ViewportProfile
 * @typedef {import('./viewports.mjs').Condition} Condition
 */

/**
 * @typedef {object} CheckOptions
 * @property {boolean} isHelp Whether `--help` was requested.
 * @property {string} baseUrl Origin and optional base path of the running app.
 * @property {string[]} paths Paths to open, each appended to the base URL.
 * @property {string[]} profileNames Viewport profiles to run.
 * @property {(string | null)[]} colorSchemes `light`, `dark`, or `null` for the browser default.
 * @property {string[]} conditionNames Mobile conditions to run on touch profiles.
 * @property {[string, string][]} localStorage Entries set before the app loads.
 * @property {string | null} initScript Path of a script that runs before the app loads.
 * @property {string | null} setupScript Path of a module whose default export prepares app data
 *   in the page before each run and returns values for `{name}` tokens in the paths.
 * @property {string | null} outDirectory Output directory, a temp directory when `null`.
 * @property {boolean} hasScreenshots Whether to capture screenshots.
 * @property {boolean} isSafeAreaEmulated Whether to emulate safe-area insets on touch profiles.
 * @property {'high' | 'medium' | 'low' | 'never'} failOn Lowest severity that fails the run.
 * @property {number} maxTabs Most Tab presses per page for the focus pass.
 * @property {number} maxFields Most text fields per page for keyboard conditions.
 * @property {string | null} startCommand Shell command that starts the app, or `null` when it
 *   already runs.
 * @property {string | null} startDirectory Directory for the start command, `null` for the
 *   current one.
 * @property {number} startTimeoutSeconds How long to wait for the app to answer.
 */

/**
 * @typedef {object} RunResult
 * @property {string} route Path that was opened.
 * @property {string} profile Viewport profile name.
 * @property {string | null} colorScheme Color scheme, or `null` for the default.
 * @property {string | null} condition Condition name, or `null` for the plain run.
 * @property {string | null} screenshot Screenshot file name, or `null`.
 * @property {Finding[]} findings Findings for this run.
 * @property {string[]} [notes] Things that were skipped or not applicable.
 */

/**
 * @typedef {object} KeyboardMeasurement
 * @property {number} index Position of the field among the text fields on the page.
 * @property {string} selector Short selector that describes the focused field.
 * @property {{ x: number, y: number, width: number, height: number }} rect Field rectangle in
 *   viewport coordinates, after the field was scrolled into view.
 * @property {{ width: number, height: number }} visibleArea Visible viewport with the keyboard open.
 * @property {object | null} keyboardRegion Rectangle the emulated keyboard covers, or `null`
 *   for models that resize the viewport.
 * @property {{ selector: string, rect: object }[]} pinned Fixed and sticky elements at that moment.
 */

/** Selector for fields that open a soft keyboard. */
export const TEXT_FIELD_SELECTOR = [
	'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="image"]):not(:disabled):not([readonly])',
	'textarea:not(:disabled):not([readonly])',
	'[contenteditable=""]',
	'[contenteditable="true"]'
].join(',');

const COLOR_SCHEMES = ['light', 'dark'];
const FAIL_LEVELS = ['high', 'medium', 'low', 'never'];
const MAX_EVENTS_PER_KIND = 10;
const SETTLE_MS = 150;

export const HELP_TEXT = `Usage: node browser-check.mjs --base-url <url> [options]

Opens a running app at several viewports, runs generic layout, touch, focus, and mobile
viewport checks, and writes screenshots and report.json.

Options:
  --base-url <url>          Running app, for example http://localhost:5173 (required)
  --path <path>             Path to open, repeatable (default: /)
  --viewports <list>        Comma list of ${PROFILE_NAMES.join(', ')} (default: all)
  --color-schemes <list>    light, dark, or both (default: browser default)
  --conditions <list>       Mobile conditions for touch profiles, or "all":
                            ${CONDITION_NAMES.join(', ')}
  --local-storage <k=v>     Set before the app loads, repeatable (for example a theme key)
  --init-script <file>      Script that runs before the app loads
  --setup-script <file>     Module whose default export, async ({ page, baseUrl, route, profile,
                            colorScheme, condition }) => values, prepares app data through the
                            UI before each run. The values it returns replace {name} tokens in
                            --path, for example --path /items/{id}
  --safe-area               Emulate safe-area insets on touch profiles
  --out <dir>               Output directory (default: a temp directory)
  --no-screenshots          Skip screenshots
  --fail-on <level>         high, medium (default), low, or never
  --max-tabs <n>            Tab presses per page for the focus pass (default: 30)
  --max-fields <n>          Text fields per page for keyboard conditions (default: 8)
  --start <command>         Start the app with this shell command, wait until --base-url
                            answers, and stop it afterwards. An app that already answers
                            is reused and left running.
  --start-cwd <dir>         Directory for the start command (default: current directory)
  --start-timeout <s>       Seconds to wait for the app to answer (default: 60)
  -h, --help                Show this help

Exit code: 0 when clean, 1 when findings reach --fail-on, 2 for invalid arguments, 3 when the
app or the browser could not be started.`;

/**
 * Parses command line arguments.
 *
 * @param {readonly string[]} argv Arguments after the script name.
 * @returns {CheckOptions} Validated options with defaults applied.
 * @throws {Error} With a message naming the offending option.
 */
export function parseArgs(argv) {
	const valueFlags = new Set([
		'--base-url',
		'--path',
		'--viewports',
		'--color-schemes',
		'--conditions',
		'--local-storage',
		'--init-script',
		'--setup-script',
		'--out',
		'--fail-on',
		'--max-tabs',
		'--max-fields',
		'--start',
		'--start-cwd',
		'--start-timeout'
	]);
	const values = new Map();
	const flags = new Set();

	for (let index = 0; index < argv.length; index += 1) {
		const [flag, inlineValue] = splitFlag(argv[index]);
		if (['--help', '-h', '--no-screenshots', '--safe-area'].includes(flag)) {
			flags.add(flag);
		} else if (valueFlags.has(flag)) {
			let value = inlineValue;
			if (value === undefined) {
				const next = argv[index + 1];
				if (next === undefined || next.startsWith('--')) throw new Error(`${flag} needs a value`);
				value = next;
				index += 1;
			}
			values.set(flag, [...(values.get(flag) ?? []), value]);
		} else {
			throw new Error(`Unknown option ${argv[index]}`);
		}
	}

	const last = (flag) => values.get(flag)?.at(-1);
	const list = (flag) =>
		last(flag)
			? last(flag)
					.split(',')
					.map((item) => item.trim())
			: null;
	const positiveInteger = (flag, fallback) => {
		const raw = last(flag);
		if (raw === undefined) return fallback;
		const number = Number(raw);
		if (!Number.isInteger(number) || number <= 0) {
			throw new Error(`${flag} must be a positive whole number, got "${raw}"`);
		}
		return number;
	};
	const defaults = {
		isHelp: flags.has('--help') || flags.has('-h'),
		baseUrl: '',
		paths: ['/'],
		profileNames: PROFILE_NAMES,
		colorSchemes: [null],
		conditionNames: [],
		localStorage: [],
		initScript: last('--init-script') ?? null,
		setupScript: last('--setup-script') ?? null,
		outDirectory: last('--out') ?? null,
		hasScreenshots: !flags.has('--no-screenshots'),
		isSafeAreaEmulated: flags.has('--safe-area'),
		failOn: 'medium',
		maxTabs: positiveInteger('--max-tabs', 30),
		maxFields: positiveInteger('--max-fields', 8),
		startCommand: last('--start') ?? null,
		startDirectory: last('--start-cwd') ?? null,
		startTimeoutSeconds: positiveInteger('--start-timeout', 60)
	};
	if (defaults.isHelp) return defaults;

	const baseUrl = last('--base-url');
	if (!baseUrl) throw new Error('--base-url is required');
	let parsedUrl;
	try {
		parsedUrl = new URL(baseUrl);
	} catch {
		parsedUrl = null;
	}
	if (!parsedUrl || !['http:', 'https:'].includes(parsedUrl.protocol)) {
		throw new Error(`--base-url must be an http or https URL, got "${baseUrl}"`);
	}

	const paths = values.get('--path') ?? defaults.paths;
	for (const path of paths) {
		if (!path.startsWith('/')) throw new Error(`--path must start with "/", got "${path}"`);
	}

	const profileNames = list('--viewports')
		? resolveProfiles(list('--viewports')).map((profile) => profile.name)
		: defaults.profileNames;

	const colorSchemes = list('--color-schemes') ?? defaults.colorSchemes;
	for (const scheme of colorSchemes) {
		if (scheme !== null && !COLOR_SCHEMES.includes(scheme)) {
			throw new Error(`--color-schemes accepts light and dark, got "${scheme}"`);
		}
	}

	let conditionNames = list('--conditions') ?? defaults.conditionNames;
	if (conditionNames.includes('all')) conditionNames = CONDITION_NAMES;
	for (const name of conditionNames) {
		if (!CONDITION_NAMES.includes(name)) {
			throw new Error(
				`Unknown condition "${name}". Known conditions: ${CONDITION_NAMES.join(', ')}`
			);
		}
	}

	const localStorage = (values.get('--local-storage') ?? []).map((entry) => {
		const separator = entry.indexOf('=');
		if (separator <= 0) throw new Error(`--local-storage expects key=value, got "${entry}"`);
		return [entry.slice(0, separator), entry.slice(separator + 1)];
	});

	const failOn = last('--fail-on') ?? defaults.failOn;
	if (!FAIL_LEVELS.includes(failOn)) {
		throw new Error(`--fail-on must be high, medium, low, or never, got "${failOn}"`);
	}

	return {
		...defaults,
		baseUrl,
		paths,
		profileNames,
		colorSchemes,
		conditionNames,
		localStorage,
		failOn
	};
}

/**
 * @param {string} argument One command line argument.
 * @returns {[string, string | undefined]} The flag and its `=value`, when given inline.
 */
function splitFlag(argument) {
	const separator = argument.startsWith('--') ? argument.indexOf('=') : -1;
	return separator === -1
		? [argument, undefined]
		: [argument.slice(0, separator), argument.slice(separator + 1)];
}

/**
 * @param {{ consoleErrors: string[], pageErrors: string[], failedRequests: { url: string,
 *   failure: string }[], badResponses: { url: string, status: number }[] }} events What the page
 *   reported while loading and running.
 * @returns {Finding[]} Findings for uncaught errors, console errors, and failed or error
 *   responses, at most ten per kind.
 */
export function findingsFromEvents(events) {
	const cap = (items) => items.slice(0, MAX_EVENTS_PER_KIND);
	const clip = (text) => (text.length > 300 ? `${text.slice(0, 300)}…` : text);
	return [
		...cap(events.pageErrors).map((message) => ({
			check: 'page-error',
			severity: 'high',
			selector: 'document',
			detail: `Uncaught page error: ${clip(message)}`
		})),
		...cap(events.consoleErrors).map((message) => ({
			check: 'console-error',
			severity: 'medium',
			selector: 'document',
			detail: `Console error: ${clip(message)}`
		})),
		...cap(events.failedRequests).map((request) => ({
			check: 'request-failed',
			severity: 'medium',
			selector: request.url,
			detail: `Request failed (${request.failure}).`
		})),
		...cap(events.badResponses).map((response) => ({
			check: 'http-error',
			severity: 'medium',
			selector: response.url,
			detail: `Response status HTTP ${response.status}.`
		}))
	];
}

/**
 * @param {Partial<CheckOptions>} options Options the runs used.
 * @param {RunResult[]} runs Results of every run.
 * @param {Date} [now] Timestamp for the report.
 * @returns {object} Report with the runs and a severity summary. Local storage values are
 *   dropped, since they can hold credentials.
 */
export function buildReport(options, runs, now = new Date()) {
	const counts = { high: 0, medium: 0, low: 0 };
	for (const run of runs) {
		for (const finding of run.findings) counts[finding.severity] += 1;
	}
	return {
		generatedAt: now.toISOString(),
		baseUrl: options.baseUrl,
		options: { ...options, localStorage: (options.localStorage ?? []).map(([key]) => key) },
		runs,
		summary: {
			runs: runs.length,
			cleanRuns: runs.filter((run) => run.findings.length === 0).length,
			...counts
		}
	};
}

/**
 * @param {{ summary: Record<string, number> }} report Report from {@link buildReport}.
 * @param {CheckOptions['failOn']} failOn Lowest severity that fails the run.
 * @returns {0 | 1} Process exit code.
 */
export function exitCodeFor(report, failOn) {
	if (failOn === 'never') return 0;
	const failing = SEVERITY_ORDER.slice(0, SEVERITY_ORDER.indexOf(failOn) + 1);
	return failing.some((severity) => report.summary[severity] > 0) ? 1 : 0;
}

/**
 * @param {{ runs: RunResult[], summary: Record<string, number> }} report Report to print.
 * @param {{ outDirectory: string }} where Directory holding the results.
 * @returns {string} Readable summary grouped by run.
 */
export function formatSummary(report, { outDirectory }) {
	const { summary } = report;
	const label = (run) =>
		[run.profile, run.colorScheme, run.condition, run.route].filter(Boolean).join(' / ');
	const lines = [
		`${summary.runs} run${summary.runs === 1 ? '' : 's'}: ${summary.high} high, ${summary.medium} medium, ${summary.low} low`,
		''
	];

	const withFindings = report.runs.filter((run) => run.findings.length > 0);
	for (const run of withFindings) {
		const worst = SEVERITY_ORDER.find((severity) =>
			run.findings.some((finding) => finding.severity === severity)
		);
		lines.push(`[${worst}] ${label(run)}`);
		for (const finding of run.findings) {
			lines.push(`  ${finding.check}  ${finding.selector}  ${finding.detail}`);
		}
		for (const note of run.notes ?? []) lines.push(`  note: ${note}`);
		if (run.screenshot) lines.push(`  screenshot: ${run.screenshot}`);
	}

	const clean = report.runs.filter((run) => run.findings.length === 0);
	if (withFindings.length === 0) lines.push('No findings.');
	else if (clean.length > 0) lines.push('', `Clean: ${clean.map(label).join('; ')}`);
	for (const run of clean) {
		for (const note of run.notes ?? []) lines.push(`note (${label(run)}): ${note}`);
	}
	lines.push('', `Results: ${outDirectory}`);
	return lines.join('\n');
}

/**
 * Focuses the text field at an index. Runs inside the page.
 *
 * @param {{ index: number, selector: string }} input Field index and the field selector.
 * @returns {{ count: number, isFocused: boolean }} Number of rendered fields and whether the
 *   field at the index took focus.
 */
export function focusTextFieldAt({ index, selector }) {
	const fields = Array.from(document.querySelectorAll(selector)).filter((element) => {
		const style = getComputedStyle(element);
		const box = element.getBoundingClientRect();
		return (
			style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0
		);
	});
	if (index >= fields.length) return { count: fields.length, isFocused: false };
	window.scrollTo({ top: 0, behavior: 'instant' });
	fields[index].focus();
	return { count: fields.length, isFocused: document.activeElement === fields[index] };
}

/**
 * Tells whether Tab navigation has ended, by reaching the end of the page or coming back to the
 * first element. Runs inside the page.
 *
 * @returns {{ isEnd: boolean }} Whether to stop pressing Tab.
 */
export function trackFocus() {
	const state = (window.__browserCheckTab ??= { start: null });
	const element = document.activeElement;
	if (!element || element === document.body || element === document.documentElement) {
		return { isEnd: true };
	}
	if (state.start === element) return { isEnd: true };
	state.start ??= element;
	return { isEnd: false };
}

/**
 * Starts a browser session emulating a viewport profile.
 *
 * @param {object} options Options.
 * @param {import('playwright').Browser} options.browser Browser from {@link launchBrowser}.
 * @param {ViewportProfile} options.profile Viewport profile.
 * @param {string | null} [options.colorScheme] `light`, `dark`, or `null` for the default.
 * @param {Condition | null} [options.condition] Condition. The `visual` keyboard model needs it
 *   at the start, so the fake visual viewport exists before the app reads it.
 * @param {[string, string][]} [options.localStorage] Entries set before the app loads.
 * @param {string | null} [options.initScript] Script file that runs before the app loads.
 * @param {boolean} [options.isSafeAreaEmulated] Whether to emulate safe-area insets.
 * @returns {Promise<{ context: import('playwright').BrowserContext, page:
 *   import('playwright').Page, applySafeArea: (size: { width: number, height: number }) =>
 *   Promise<void>, close: () => Promise<void> }>} The session. `window.__browserCheck` is
 *   available in the page.
 */
export async function openSession({
	browser,
	profile,
	colorScheme = null,
	condition = null,
	localStorage = [],
	initScript = null,
	isSafeAreaEmulated = false
}) {
	const context = await browser.newContext({
		...contextOptions(profile),
		...(colorScheme ? { colorScheme } : {})
	});
	await context.addInitScript(installProbe, {
		interactiveSelector: INTERACTIVE_SELECTOR,
		shouldFakeVisualViewport: condition?.model === 'visual'
	});
	if (localStorage.length > 0) {
		await context.addInitScript((entries) => {
			for (const [key, value] of entries) {
				try {
					window.localStorage.setItem(key, value);
				} catch {
					// Storage is unavailable on opaque origins such as about:blank.
				}
			}
		}, localStorage);
	}
	if (initScript) await context.addInitScript({ path: resolve(initScript) });

	const page = await context.newPage();
	let session = null;
	const applySafeArea = async (size) => {
		if (!isSafeAreaEmulated || !profile.isTouch) return;
		session ??= await context.newCDPSession(page);
		await session.send('Emulation.setSafeAreaInsetsOverride', {
			insets: safeAreaInsets({ isTouch: true, ...size })
		});
	};
	await applySafeArea({ width: profile.width, height: profile.height });
	return { context, page, applySafeArea, close: () => context.close() };
}

/**
 * Replaces each `{name}` in a path with the value a setup script returned for it.
 *
 * @param {string} route Path that may contain `{name}` tokens.
 * @param {Record<string, string> | undefined} values Values by token name.
 * @returns {string} The path to open.
 * @throws {Error} Naming the first token without a value.
 */
export function fillRouteTokens(route, values) {
	return route.replace(/\{(\w+)\}/g, (_, name) => {
		const value = values?.[name];
		if (value === undefined) {
			throw new Error(`The path uses {${name}}, but the setup script did not return "${name}".`);
		}
		return String(value);
	});
}

/**
 * Loads a setup module and runs its default export.
 *
 * @param {string} file Path of the module.
 * @param {object} context Passed to the default export: `page`, `baseUrl`, `route`, `profile`,
 *   `colorScheme`, and `condition`.
 * @returns {Promise<Record<string, string> | undefined>} Values for path tokens.
 * @throws {Error} When the module has no default export function.
 */
export async function runSetupScript(file, context) {
	const module = await import(pathToFileURL(resolve(file)).href);
	if (typeof module.default !== 'function') {
		throw new Error(`The setup script ${file} must have a default export function.`);
	}
	return module.default(context);
}

/**
 * Launches Chromium through the project's `@playwright/test`. Install the browser once with
 * `npx playwright install chromium`.
 *
 * @returns {Promise<import('playwright').Browser>} The browser. Close it when done.
 * @throws {Error} With the install commands when the package or Chromium is missing.
 */
export async function launchBrowser() {
	let chromium;
	try {
		({ chromium } = await import('@playwright/test'));
	} catch (error) {
		throw new Error(
			'Could not load @playwright/test. Run `npm install` in the repository, or use any other browser tool.',
			{ cause: error }
		);
	}
	try {
		return await chromium.launch();
	} catch (error) {
		throw new Error(
			`Could not launch Chromium. Run \`npx playwright install chromium\`, or use any other browser tool.\n${error instanceof Error ? error.message : error}`,
			{ cause: error }
		);
	}
}

/**
 * @param {Finding[]} findings Findings that may repeat across Tab stops and fields.
 * @returns {Finding[]} The findings without exact duplicates.
 */
function uniqueFindings(findings) {
	const seen = new Set();
	return findings.filter((finding) => {
		const key = JSON.stringify([finding.check, finding.selector, finding.detail]);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

/**
 * @param {{ selector: string, rect: object }[]} pinned Pinned elements from the probe.
 * @returns {{ name: string, rect: object }[]} Regions for the coverage evaluators.
 */
function pinnedRegions(pinned) {
	return pinned.map((entry) => ({ name: `pinned: ${entry.selector}`, rect: entry.rect }));
}

/**
 * Tabs through the page and checks each stop for a focus indicator and for being covered.
 *
 * @param {import('playwright').Page} page Page under test.
 * @param {CheckOptions} options Run options.
 * @returns {Promise<Finding[]>} Findings from the focus pass.
 */
export async function focusPass(page, options) {
	const findings = [];
	const samples = [];
	const viewport = page.viewportSize();
	await page.evaluate(() => {
		window.scrollTo({ top: 0, behavior: 'instant' });
		document.activeElement?.blur?.();
	});
	for (let press = 0; press < options.maxTabs; press += 1) {
		await page.keyboard.press('Tab');
		if ((await page.evaluate(trackFocus)).isEnd) break;
		const sample = await page.evaluate(measureFocusIndicator);
		if (!sample) break;
		samples.push(sample);
		const field = await page.evaluate(() => window.__browserCheck.measureFocusedField());
		const pinned = await page.evaluate(() => window.__browserCheck.collectPinned());
		if (field) findings.push(...findObscuredFocus(field, pinnedRegions(pinned), viewport));
	}
	findings.push(...findMissingFocusIndicator(samples));
	return findings;
}

/**
 * Opens each text field with the soft keyboard shown and checks that it stays visible.
 *
 * @param {object} context Page, condition, options, session helpers, and screenshot callback.
 * @param {boolean} [context.isMeasured] Whether to record each field's measurements, such as
 *   to report them when a run is clean. Defaults to `false`.
 * @returns {Promise<{ findings: Finding[], notes: string[], measurements: KeyboardMeasurement[]
 *   }>} Findings, skipped steps, and one measurement per focused field after scrolling it into
 *   view. `measurements` is empty unless `isMeasured` is `true`.
 */
export async function keyboardPass({
	page,
	condition,
	options,
	session,
	capture,
	isMeasured = false
}) {
	const findings = [];
	const measurements = [];
	if (condition.model === 'resize' || condition.isRotated) {
		await page.setViewportSize(condition.layoutViewport);
		await session.applySafeArea(condition.layoutViewport);
		await page.waitForTimeout(SETTLE_MS);
	}
	const visibleArea = {
		width: condition.visualViewport.width,
		height: condition.visualViewport.height
	};
	const keyboardRegion = computeKeyboardRegion(condition);

	let count = Infinity;
	for (let index = 0; index < Math.min(count, options.maxFields); index += 1) {
		const focus = await page.evaluate(focusTextFieldAt, { index, selector: TEXT_FIELD_SELECTOR });
		count = focus.count;
		if (!focus.isFocused) continue;

		if (condition.model === 'visual') {
			await page.evaluate(
				({ size, height }) => {
					window.__browserCheck.showOverlay('keyboard', size);
					window.__browserCheck.setVisualViewportHeight(height);
				},
				{ size: condition.sizePx, height: visibleArea.height }
			);
		}
		await page.evaluate(
			(height) => window.__browserCheck.scrollFocusedIntoView(height),
			visibleArea.height
		);

		const field = await page.evaluate(() => window.__browserCheck.measureFocusedField());
		const pinned = await page.evaluate(() => window.__browserCheck.collectPinned());
		const actions = await page.evaluate(() => window.__browserCheck.measureDialogActions());
		const regions = [...(keyboardRegion ? [keyboardRegion] : []), ...pinnedRegions(pinned)];
		if (field) findings.push(...findObscuredFocus(field, regions, visibleArea));
		findings.push(...findObscuredDialogActions(actions, regions, visibleArea));
		if (isMeasured && field) {
			measurements.push({
				index,
				selector: field.selector,
				rect: field.rect,
				visibleArea,
				keyboardRegion: keyboardRegion?.rect ?? null,
				pinned: pinned.map(({ selector, rect }) => ({ selector, rect }))
			});
		}
		if (index === 0) await capture();

		await page.evaluate((isVisual) => {
			document.activeElement?.blur?.();
			window.__browserCheck.clearOverlay('keyboard');
			if (isVisual) window.__browserCheck.setVisualViewportHeight(window.innerHeight);
		}, condition.model === 'visual');
	}
	const notes = count === 0 ? ['No text fields found, so keyboard checks were skipped.'] : [];
	return { findings, notes, measurements };
}

/**
 * Switches between the URL-bar-shown and URL-bar-hidden viewport heights on a scrolled page.
 *
 * @param {object} context Page, condition, session helpers, and screenshot callback.
 * @returns {Promise<{ findings: Finding[], notes: string[] }>} Findings and skipped steps.
 */
export async function urlBarPass({ page, condition, session, capture }) {
	const findings = [];
	const toggle = async (size) => {
		await page.setViewportSize(size);
		await session.applySafeArea(size);
		await page.waitForTimeout(SETTLE_MS);
	};
	await toggle(condition.layoutViewport);
	// Chromium keeps content steady with scroll anchoring, but Safari has none. Turning it off
	// shows the shift that layouts depending on the viewport height cause there.
	await page.addStyleTag({
		content: '*, *::before, *::after { overflow-anchor: none !important; }'
	});
	// Phones keep svh at the bar-shown height and lvh at the bar-hidden height.
	await page.evaluate((heights) => window.__browserCheck.pinStableViewportUnits(heights), {
		small: condition.layoutViewport.height,
		large: condition.toggledLayoutViewport.height
	});
	await page.waitForTimeout(SETTLE_MS);
	await page.evaluate(() =>
		window.scrollTo({
			top: Math.round((document.documentElement.scrollHeight - window.innerHeight) * 0.3),
			behavior: 'instant'
		})
	);
	const shown = await page.evaluate(() => window.__browserCheck.captureAnchor());

	await toggle(condition.toggledLayoutViewport);
	const hidden = await page.evaluate(() => window.__browserCheck.measureAnchor());
	findings.push(...findViewportJump(shown, hidden));
	findings.push(...findOverflow(await page.evaluate(collectMetrics, INTERACTIVE_SELECTOR)));
	await capture();

	await toggle(condition.layoutViewport);
	const shownAgain = await page.evaluate(() => window.__browserCheck.measureAnchor());
	findings.push(...findViewportJump(hidden, shownAgain));
	findings.push(...findOverflow(await page.evaluate(collectMetrics, INTERACTIVE_SELECTOR)));

	const notes = shown ? [] : ['No visible text element to track, so the jump check was skipped.'];
	return { findings, notes };
}

/**
 * Shows a bottom overlay and checks that the last control is reachable above it.
 *
 * @param {object} context Page, condition, and screenshot callback.
 * @returns {Promise<{ findings: Finding[], notes: string[] }>} Findings and skipped steps.
 */
export async function overlayPass({ page, condition, capture }) {
	const overlay = await page.evaluate(
		(size) => window.__browserCheck.showOverlay('bottom-overlay', size),
		condition.sizePx
	);
	const lastTarget = await page.evaluate(() => window.__browserCheck.measureLastTarget());
	const pinned = await page.evaluate(() => window.__browserCheck.collectPinned());
	const bottomPinned = pinned.filter((entry) => entry.anchor === 'bottom');
	const findings = findUnreachableBottom(
		lastTarget,
		[overlay, ...pinnedRegions(bottomPinned)],
		page.viewportSize()
	);
	await capture();
	const notes = lastTarget ? [] : ['No interactive element found, so reachability was skipped.'];
	return { findings, notes };
}

/**
 * Runs every check for one profile, color scheme, condition, and path.
 *
 * @param {object} input Run description.
 * @param {import('playwright').Browser} input.browser Browser.
 * @param {CheckOptions} input.options Run options.
 * @param {ViewportProfile} input.profile Viewport profile.
 * @param {string | null} input.colorScheme Color scheme.
 * @param {Condition | null} input.condition Condition, or `null` for the plain run.
 * @param {string} input.route Path to open.
 * @param {string} input.outDirectory Where screenshots go.
 * @returns {Promise<RunResult>} The run result.
 */
async function checkPage({
	browser,
	options,
	profile,
	colorScheme,
	condition,
	route,
	outDirectory
}) {
	const session = await openSession({
		browser,
		profile,
		colorScheme,
		condition,
		localStorage: options.localStorage,
		initScript: options.initScript,
		isSafeAreaEmulated: options.isSafeAreaEmulated
	});
	const { page } = session;
	const events = { consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };
	page.on('console', (message) => {
		if (message.type() === 'error') events.consoleErrors.push(message.text());
	});
	page.on('pageerror', (error) => events.pageErrors.push(String(error.message ?? error)));
	page.on('requestfailed', (request) =>
		events.failedRequests.push({
			url: request.url(),
			failure: request.failure()?.errorText ?? 'failed'
		})
	);
	page.on('response', (response) => {
		if (response.status() >= 400) {
			events.badResponses.push({ url: response.url(), status: response.status() });
		}
	});

	const result = {
		route,
		profile: profile.name,
		colorScheme,
		condition: condition?.name ?? null,
		screenshot: null,
		findings: [],
		notes: []
	};
	const capture = async (isFullPage = false) => {
		if (!options.hasScreenshots || result.screenshot) return;
		const name = screenshotName(route, profile.name, colorScheme ?? undefined, condition?.name);
		await page.screenshot({ path: join(outDirectory, name), fullPage: isFullPage });
		result.screenshot = name;
	};

	try {
		const openedRoute = options.setupScript
			? fillRouteTokens(
					route,
					await runSetupScript(options.setupScript, {
						page,
						baseUrl: options.baseUrl,
						route,
						profile,
						colorScheme,
						condition
					})
				)
			: route;
		await page.goto(`${options.baseUrl.replace(/\/$/, '')}${openedRoute}`, { waitUntil: 'load' });
		await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});

		if (condition === null) {
			result.findings.push(
				...auditMetrics(await page.evaluate(collectMetrics, INTERACTIVE_SELECTOR), {
					isTouch: profile.isTouch
				})
			);
			await capture(true);
			result.findings.push(...(await focusPass(page, options)));
		} else {
			const passes = { keyboard: keyboardPass, urlbar: urlBarPass, overlay: overlayPass };
			const outcome = await passes[condition.kind]({
				page,
				condition,
				options,
				session,
				capture
			});
			result.findings.push(...outcome.findings);
			result.notes.push(...outcome.notes);
		}
	} catch (error) {
		result.findings.push({
			check: 'run-failed',
			severity: 'high',
			selector: route,
			detail: `The check could not finish: ${error.message}`
		});
	} finally {
		await session.close();
	}

	result.findings = uniqueFindings([...result.findings, ...findingsFromEvents(events)]);
	return result;
}

/**
 * Runs the checks for every combination of profile, color scheme, condition, and path.
 *
 * @param {object} input Input.
 * @param {import('playwright').Browser} input.browser Browser from {@link launchBrowser}.
 * @param {CheckOptions} input.options Parsed options.
 * @param {string} input.outDirectory Directory for screenshots.
 * @param {(message: string) => void} [input.log] Progress callback.
 * @returns {Promise<object>} The report from {@link buildReport}.
 */
export async function runChecks({ browser, options, outDirectory, log = () => {} }) {
	const runs = [];
	for (const profile of resolveProfiles(options.profileNames)) {
		const conditions =
			profile.isTouch && options.conditionNames.length > 0
				? resolveConditions(options.conditionNames, profile)
				: [];
		for (const colorScheme of options.colorSchemes) {
			for (const condition of [null, ...conditions]) {
				for (const route of options.paths) {
					log(
						`Checking ${[profile.name, colorScheme, condition?.name, route].filter(Boolean).join(' / ')}`
					);
					runs.push(
						await checkPage({
							browser,
							options,
							profile,
							colorScheme,
							condition,
							route,
							outDirectory
						})
					);
				}
			}
		}
	}
	return buildReport(options, runs);
}

/**
 * Command line entry point.
 *
 * @param {readonly string[]} argv Arguments after the script name.
 * @returns {Promise<number>} Process exit code.
 */
async function main(argv) {
	let options;
	try {
		options = parseArgs(argv);
	} catch (error) {
		console.error(`${error.message}\n\n${HELP_TEXT}`);
		return 2;
	}
	if (options.isHelp) {
		console.log(HELP_TEXT);
		return 0;
	}

	const outDirectory =
		options.outDirectory ??
		join(
			tmpdir(),
			'browser-feature-testing',
			'runs',
			new Date().toISOString().replaceAll(':', '-')
		);
	mkdirSync(outDirectory, { recursive: true });

	let server = null;
	let browser = null;
	const stopOnSignal = () => {
		void Promise.all([browser?.close(), server?.stop()]).finally(() => process.exit(130));
	};
	process.once('SIGINT', stopOnSignal);
	process.once('SIGTERM', stopOnSignal);
	try {
		if (options.startCommand) {
			console.error(`Starting the app: ${options.startCommand}`);
			server = await startServer({
				command: options.startCommand,
				baseUrl: options.baseUrl,
				cwd: options.startDirectory ?? undefined,
				timeoutMs: options.startTimeoutSeconds * 1000
			});
			console.error(
				server.isReused
					? `Reusing the app already running at ${options.baseUrl}.`
					: `The app answers at ${options.baseUrl}.`
			);
		} else {
			await assertServerReachable({ baseUrl: options.baseUrl });
		}
		browser = await launchBrowser();
		const report = await runChecks({
			browser,
			options,
			outDirectory,
			log: (message) => console.error(message)
		});
		writeFileSync(join(outDirectory, 'report.json'), JSON.stringify(report, null, 2));
		console.log(formatSummary(report, { outDirectory }));
		return exitCodeFor(report, options.failOn);
	} catch (error) {
		console.error(error.message);
		return 3;
	} finally {
		process.off('SIGINT', stopOnSignal);
		process.off('SIGTERM', stopOnSignal);
		await browser?.close();
		await server?.stop();
	}
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
	process.exitCode = await main(process.argv.slice(2));
}

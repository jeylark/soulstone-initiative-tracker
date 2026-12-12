/**
 * Runs the checks in a real Chromium against small synthetic pages. It uses the project's
 * Playwright and is skipped unless that Chromium is installed, so the test suite never downloads
 * a browser. Install it once with `npx playwright install chromium`.
 */

import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
	keyboardPass,
	launchBrowser,
	openSession,
	parseArgs,
	runChecks
} from './browser-check.mjs';
import { resolveConditions, resolveProfiles } from './viewports.mjs';

const isInstalled = existsSync(chromium.executablePath());

const page = (title, head, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body { margin: 0; font: 16px sans-serif; } ${head}</style></head><body>${body}</body></html>`;

const coverPage = (style) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Cover</title>
<style>${style}</style></head><body><p id="probe">Cover</p></body></html>`;

const PAGES = {
	'/clean': page(
		'Clean',
		`main { padding: 16px; } input, button { min-height: 44px; min-width: 44px; font-size: 16px; }
		input { width: calc(100% - 24px); } :focus-visible { outline: 3px solid #06c; }`,
		`<header style="padding: 8px"><h1 style="margin: 0">Clean page</h1></header>
		<main><label>Name <input type="text" id="name"></label><p>Some text.</p><button>Save</button></main>`
	),
	'/broken': page(
		'Broken',
		`header { position: fixed; top: 0; left: 0; right: 0; height: 56px; background: #eee; }
		main { padding: 20px 16px; } .wide { width: 600px; height: 20px; background: #fcc; }
		.tiny { width: 12px; height: 12px; padding: 0; border: 1px solid; }
		input { font-size: 12px; width: 200px; height: 44px; display: block; }
		.hero { height: 100vh; } .plain:focus { outline: none; } .sub { display: none; }
		.menu:hover .sub { display: block; }`,
		`<header><a href="#home" class="plain">Home</a></header>
		<main><input type="text" id="first"><div class="wide"></div>
		<button class="tiny" aria-label="a"></button><button class="tiny" aria-label="b"></button>
		<div class="menu">Menu<div class="sub">Hidden</div></div><div class="hero"></div></main>`
	).replace('initial-scale=1"', 'initial-scale=1, user-scalable=no"'),
	'/trap': page(
		'Trap',
		`html, body { height: 100%; overflow: hidden; }
		input { position: absolute; bottom: 24px; left: 16px; right: 16px; height: 44px; font-size: 16px; }`,
		'<input type="text" id="bottom-field">'
	),
	'/long': page(
		'Long',
		'main { height: 3000px; position: relative; } button { position: absolute; bottom: 0; left: 16px; width: 120px; height: 44px; font-size: 16px; }',
		'<main><button>Last</button></main>'
	),
	'/jump': page(
		'Jump',
		'.spacer { height: 100vh; } main { min-height: 3000px; }',
		`<div class="spacer"></div><main>${Array.from({ length: 60 }, (_, index) => `<p>Paragraph ${index}</p>`).join('')}</main>`
	),
	'/stable-jump': page(
		'Stable',
		'.spacer { height: clamp(64px, 30svh, 400px); } .tall { height: 100lvh; } main { min-height: 3000px; }',
		`<div class="spacer"></div><div class="tall"></div><main>${Array.from({ length: 60 }, (_, index) => `<p>Paragraph ${index}</p>`).join('')}</main>`
	),
	'/dynamic-jump': page(
		'Dynamic',
		'.spacer { height: 100dvh; } main { min-height: 3000px; }',
		`<div class="spacer"></div><main>${Array.from({ length: 60 }, (_, index) => `<p>Paragraph ${index}</p>`).join('')}</main>`
	),
	'/covered-vh': page(
		'Covered',
		'.box { height: 100vh; } @supports (height: 100dvh) { .box { height: 100dvh; } }',
		'<div class="box">Box</div>'
	),
	'/cover': coverPage('body { margin: 0; padding-bottom: env(safe-area-inset-bottom, 0px); }'),
	'/cover-bare': coverPage('body { margin: 0; }')
};

describe(
	'browser check in a real browser',
	{ skip: !isInstalled && 'Chromium is not installed for the project Playwright' },
	() => {
		let server;
		let baseUrl;
		let browser;

		before(async () => {
			server = createServer((request, response) => {
				const html = PAGES[request.url?.split('?')[0] ?? ''];
				response.writeHead(html ? 200 : 404, { 'content-type': 'text/html' });
				response.end(html ?? 'not found');
			});
			await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
			baseUrl = `http://127.0.0.1:${server.address().port}`;
			browser = await launchBrowser();
		});

		after(async () => {
			await browser?.close();
			await new Promise((resolve) => server?.close(resolve));
		});

		const check = async (path, args = []) => {
			const options = parseArgs([
				'--base-url',
				baseUrl,
				'--path',
				path,
				'--no-screenshots',
				...args
			]);
			return runChecks({ browser, options, outDirectory: tmpdir() });
		};
		const checksOf = (report, predicate = () => true) =>
			report.runs
				.filter(predicate)
				.flatMap((run) => run.findings)
				.map((finding) => finding.check);

		test('a well-built page has no high or medium findings on any profile or condition', async () => {
			const report = await check('/clean', [
				'--viewports',
				'desktop,mobile',
				'--conditions',
				'all'
			]);

			assert.equal(report.runs.length, 7);
			const serious = report.runs.flatMap((run) =>
				run.findings
					.filter((finding) => finding.severity !== 'low')
					.map((finding) => `${run.profile}/${run.condition}: ${finding.check} ${finding.detail}`)
			);
			assert.deepEqual(serious, []);
		});

		test('a broken page reports layout, touch, focus, and viewport-meta problems on mobile', async () => {
			const report = await check('/broken', ['--viewports', 'mobile']);
			const checks = new Set(checksOf(report));

			for (const expected of [
				'horizontal-overflow',
				'small-target',
				'small-input-font',
				'viewport-unit',
				'zoom-locked',
				'hover-only',
				'missing-focus-indicator',
				'obscured-focus'
			]) {
				assert.ok(checks.has(expected), `missing ${expected}; got ${[...checks].join(', ')}`);
			}
		});

		test('desktop skips the touch-only checks', async () => {
			const checks = checksOf(await check('/broken', ['--viewports', 'desktop']));

			assert.ok(checks.includes('small-target'));
			assert.ok(!checks.includes('small-input-font'));
			assert.ok(!checks.includes('hover-only'));
			assert.ok(!checks.includes('zoom-locked'));
		});

		test('a field near the bottom is hidden by a visual keyboard but not by a resized viewport', async () => {
			const report = await check('/trap', [
				'--viewports',
				'mobile',
				'--conditions',
				'keyboard-visual,keyboard-resize'
			]);

			const byCondition = (name) => checksOf(report, (run) => run.condition === name);
			assert.ok(byCondition('keyboard-visual').includes('obscured-focus'));
			assert.deepEqual(byCondition('keyboard-resize'), []);
		});

		test('keyboardPass returns per-field measurements only when asked', async () => {
			const [mobile] = resolveProfiles(['mobile']);
			const [condition] = resolveConditions(['keyboard-visual'], mobile);
			const run = async (isMeasured) => {
				const session = await openSession({ browser, profile: mobile, condition });
				try {
					await session.page.goto(`${baseUrl}/trap`);
					return await keyboardPass({
						page: session.page,
						condition,
						options: { maxFields: 8 },
						session,
						capture: async () => {},
						...(isMeasured === undefined ? {} : { isMeasured })
					});
				} finally {
					await session.close();
				}
			};

			assert.deepEqual((await run()).measurements, []);
			assert.deepEqual((await run(false)).measurements, []);

			const { findings, measurements } = await run(true);
			assert.ok(findings.some((finding) => finding.check === 'obscured-focus'));
			assert.equal(measurements.length, 1);
			const [measurement] = measurements;
			assert.equal(measurement.index, 0);
			assert.match(measurement.selector, /bottom-field/);
			assert.deepEqual(measurement.visibleArea, {
				width: condition.visualViewport.width,
				height: condition.visualViewport.height
			});
			assert.equal(typeof measurement.rect.y, 'number');
			assert.equal(typeof measurement.rect.height, 'number');
			assert.ok(measurement.keyboardRegion);
			assert.ok(Array.isArray(measurement.pinned));
		});

		test('a last control at the end of the page is covered by a bottom overlay', async () => {
			const report = await check('/long', [
				'--viewports',
				'mobile',
				'--conditions',
				'bottom-overlay'
			]);

			assert.deepEqual(
				checksOf(report, (run) => run.condition === 'bottom-overlay'),
				['unreachable-bottom']
			);
			assert.deepEqual(
				checksOf(report, (run) => run.condition === null),
				[]
			);
		});

		test('content that depends on vh jumps when the URL bar toggles', async () => {
			const report = await check('/jump', [
				'--viewports',
				'mobile',
				'--conditions',
				'urlbar-toggle'
			]);

			assert.ok(
				checksOf(report, (run) => run.condition === 'urlbar-toggle').includes('viewport-jump')
			);
			assert.ok(checksOf(report, (run) => run.condition === null).includes('viewport-unit'));
		});

		test('content sized with svh and lvh stays put when the URL bar toggles', async () => {
			const report = await check('/stable-jump', [
				'--viewports',
				'mobile',
				'--conditions',
				'urlbar-toggle'
			]);

			const checks = checksOf(report, (run) => run.condition === 'urlbar-toggle');
			assert.ok(!checks.includes('viewport-jump'), checks.join(', '));
		});

		test('content sized with dvh still jumps when the URL bar toggles', async () => {
			const report = await check('/dynamic-jump', [
				'--viewports',
				'mobile',
				'--conditions',
				'urlbar-toggle'
			]);

			assert.ok(
				checksOf(report, (run) => run.condition === 'urlbar-toggle').includes('viewport-jump')
			);
		});

		test('a vh height with a dvh counterpart is not reported', async () => {
			const checks = checksOf(await check('/covered-vh', ['--viewports', 'mobile']));

			assert.ok(!checks.includes('viewport-unit'), checks.join(', '));
		});

		test('a page with viewport-fit=cover and no env() use is reported', async () => {
			const bare = checksOf(await check('/cover-bare', ['--viewports', 'mobile']));
			const covered = checksOf(await check('/cover', ['--viewports', 'mobile']));

			assert.ok(bare.includes('safe-area'));
			assert.ok(!covered.includes('safe-area'));
		});

		test('openSession emulates safe-area insets only when asked', async () => {
			const [mobile] = resolveProfiles(['mobile']);
			const padding = async (isSafeAreaEmulated) => {
				const session = await openSession({ browser, profile: mobile, isSafeAreaEmulated });
				try {
					await session.page.goto(`${baseUrl}/cover`);
					return await session.page.evaluate(() => getComputedStyle(document.body).paddingBottom);
				} finally {
					await session.close();
				}
			};

			assert.equal(await padding(false), '0px');
			assert.equal(await padding(true), '34px');
		});

		test('the keyboard model is installed before the app runs, so it can read the fake viewport', async () => {
			const [mobile] = resolveProfiles(['mobile']);
			const [condition] = resolveConditions(['keyboard-visual'], mobile);
			const session = await openSession({ browser, profile: mobile, condition });
			try {
				await session.page.goto(`${baseUrl}/clean`);
				await session.page.evaluate(() => window.__browserCheck.setVisualViewportHeight(544));

				assert.equal(await session.page.evaluate(() => window.visualViewport.height), 544);
				assert.equal(await session.page.evaluate(() => window.innerHeight), 844);
			} finally {
				await session.close();
			}
		});

		test('the command line writes screenshots and a report and sets the exit code', async () => {
			const out = mkdtempSync(join(tmpdir(), 'browser-check-'));
			const script = fileURLToPath(new URL('./browser-check.mjs', import.meta.url));
			// An asynchronous spawn keeps this process free to serve the fixture pages.
			const run = (args) =>
				new Promise((resolve) => {
					execFile(
						process.execPath,
						[script, ...args],
						{ encoding: 'utf8' },
						(error, stdout, stderr) => resolve({ status: error ? error.code : 0, stdout, stderr })
					);
				});
			const args = [
				'--base-url',
				baseUrl,
				'--path',
				'/broken',
				'--viewports',
				'desktop',
				'--out',
				out
			];

			const failing = await run(args);
			assert.equal(failing.status, 1, failing.stderr);
			assert.match(failing.stdout, /\[(high|medium)\] desktop \/ \/broken/);
			assert.ok(existsSync(join(out, 'report.json')));
			assert.ok(existsSync(join(out, 'broken__desktop__default__none.png')));

			assert.equal((await run([...args, '--fail-on', 'never'])).status, 0);
			assert.equal((await run(['--bogus'])).status, 2);
		});

		test('--start launches the app, checks it, and stops it again', async () => {
			const directory = mkdtempSync(join(tmpdir(), 'start-app-'));
			const appScript = join(directory, 'app.mjs');
			writeFileSync(
				appScript,
				`import { createServer } from 'node:http';
createServer((request, response) => {
	response.writeHead(200, { 'content-type': 'text/html' });
	response.end('<!doctype html><meta name="viewport" content="width=device-width"><title>t</title><p>hi</p>');
}).listen(Number(process.argv[2]), '127.0.0.1');
`
			);
			const port = await new Promise((resolve) => {
				const probe = createNetServer().listen(0, '127.0.0.1', () => {
					const { port: free } = probe.address();
					probe.close(() => resolve(free));
				});
			});
			const url = `http://127.0.0.1:${port}`;
			const isUp = async () => {
				try {
					await fetch(url, { signal: AbortSignal.timeout(1000) });
					return true;
				} catch {
					return false;
				}
			};
			const script = fileURLToPath(new URL('./browser-check.mjs', import.meta.url));

			const result = await new Promise((resolve) => {
				execFile(
					process.execPath,
					[
						script,
						'--base-url',
						url,
						'--start',
						`"${process.execPath}" "${appScript}" ${port}`,
						'--viewports',
						'desktop',
						'--no-screenshots',
						'--fail-on',
						'never',
						'--out',
						directory
					],
					{ encoding: 'utf8' },
					(error, stdout, stderr) => resolve({ status: error ? error.code : 0, stdout, stderr })
				);
			});

			assert.equal(result.status, 0, result.stderr);
			assert.match(result.stderr, /Starting the app/);
			assert.match(result.stderr, new RegExp(`The app answers at ${url}`));
			let isStillUp = true;
			for (let attempt = 0; attempt < 20 && isStillUp; attempt += 1) {
				isStillUp = await isUp();
				if (isStillUp) await new Promise((resolve) => setTimeout(resolve, 200));
			}
			assert.equal(isStillUp, false);
		});
	}
);

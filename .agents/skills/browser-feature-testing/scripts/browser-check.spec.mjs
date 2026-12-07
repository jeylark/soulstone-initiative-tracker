import assert from 'node:assert/strict';
import test from 'node:test';
import {
	buildReport,
	exitCodeFor,
	findingsFromEvents,
	formatSummary,
	parseArgs
} from './browser-check.mjs';

const finding = (severity, check = 'small-target', selector = 'button.a') => ({
	check,
	severity,
	selector,
	detail: `${check} detail`
});
const run = (overrides = {}) => ({
	route: '/',
	profile: 'mobile',
	colorScheme: null,
	condition: null,
	screenshot: null,
	findings: [],
	...overrides
});

test('parseArgs applies defaults and requires only a base URL', () => {
	const options = parseArgs(['--base-url', 'http://localhost:5173']);

	assert.deepEqual(options, {
		isHelp: false,
		baseUrl: 'http://localhost:5173',
		paths: ['/'],
		profileNames: ['desktop', 'tablet', 'mobile', 'mobile-small', 'mobile-landscape'],
		colorSchemes: [null],
		conditionNames: [],
		localStorage: [],
		initScript: null,
		outDirectory: null,
		hasScreenshots: true,
		isSafeAreaEmulated: false,
		failOn: 'medium',
		maxTabs: 30,
		maxFields: 8,
		startCommand: null,
		startDirectory: null,
		startTimeoutSeconds: 60
	});
});

test('parseArgs reads every option', () => {
	const options = parseArgs([
		'--base-url=https://example.test/app/',
		'--path',
		'/a',
		'--path',
		'/b?x=1',
		'--viewports',
		'desktop,mobile',
		'--color-schemes',
		'light,dark',
		'--conditions',
		'keyboard-visual,urlbar-toggle',
		'--local-storage',
		'theme=dark',
		'--local-storage',
		'token=a=b',
		'--init-script',
		'setup.js',
		'--out',
		'results',
		'--no-screenshots',
		'--safe-area',
		'--fail-on',
		'high',
		'--max-tabs',
		'5',
		'--max-fields',
		'2',
		'--start',
		'npm run dev -- --port 5199',
		'--start-cwd',
		'app',
		'--start-timeout',
		'90'
	]);

	assert.equal(options.startCommand, 'npm run dev -- --port 5199');
	assert.equal(options.startDirectory, 'app');
	assert.equal(options.startTimeoutSeconds, 90);

	assert.equal(options.baseUrl, 'https://example.test/app/');
	assert.deepEqual(options.paths, ['/a', '/b?x=1']);
	assert.deepEqual(options.profileNames, ['desktop', 'mobile']);
	assert.deepEqual(options.colorSchemes, ['light', 'dark']);
	assert.deepEqual(options.conditionNames, ['keyboard-visual', 'urlbar-toggle']);
	assert.deepEqual(options.localStorage, [
		['theme', 'dark'],
		['token', 'a=b']
	]);
	assert.equal(options.initScript, 'setup.js');
	assert.equal(options.outDirectory, 'results');
	assert.equal(options.hasScreenshots, false);
	assert.equal(options.isSafeAreaEmulated, true);
	assert.equal(options.failOn, 'high');
	assert.equal(options.maxTabs, 5);
	assert.equal(options.maxFields, 2);
});

test('parseArgs expands all conditions and accepts help without a base URL', () => {
	assert.deepEqual(
		parseArgs(['--base-url', 'http://x.test', '--conditions', 'all']).conditionNames,
		['keyboard-resize', 'keyboard-visual', 'urlbar-toggle', 'bottom-overlay', 'landscape-keyboard']
	);
	assert.equal(parseArgs(['--help']).isHelp, true);
	assert.equal(parseArgs(['-h']).isHelp, true);
});

test('parseArgs rejects invalid input with a clear message', () => {
	const base = ['--base-url', 'http://x.test'];

	assert.throws(() => parseArgs([]), /--base-url is required/);
	assert.throws(() => parseArgs(['--base-url', 'not a url']), /--base-url must be an http/);
	assert.throws(() => parseArgs(['--base-url', 'ftp://x.test']), /--base-url must be an http/);
	assert.throws(() => parseArgs([...base, '--path', 'no-slash']), /--path must start with "\/"/);
	assert.throws(() => parseArgs([...base, '--viewports', 'phablet']), /Unknown viewport profile/);
	assert.throws(() => parseArgs([...base, '--conditions', 'shake']), /Unknown condition "shake"/);
	assert.throws(() => parseArgs([...base, '--color-schemes', 'sepia']), /--color-schemes/);
	assert.throws(() => parseArgs([...base, '--local-storage', 'novalue']), /--local-storage/);
	assert.throws(() => parseArgs([...base, '--fail-on', 'critical']), /--fail-on/);
	assert.throws(() => parseArgs([...base, '--max-tabs', '0']), /--max-tabs must be a positive/);
	assert.throws(
		() => parseArgs([...base, '--start-timeout', 'soon']),
		/--start-timeout must be a positive/
	);
	assert.throws(() => parseArgs([...base, '--bogus']), /Unknown option --bogus/);
	assert.throws(() => parseArgs([...base, '--path']), /--path needs a value/);
});

test('findingsFromEvents turns page errors and failed requests into findings', () => {
	const findings = findingsFromEvents({
		consoleErrors: ['Uncaught TypeError: x'],
		pageErrors: ['ReferenceError: y is not defined'],
		failedRequests: [{ url: 'http://x.test/app.js', failure: 'net::ERR_FAILED' }],
		badResponses: [{ url: 'http://x.test/api', status: 500 }]
	});

	assert.deepEqual(
		findings.map((entry) => [entry.check, entry.severity, entry.selector]),
		[
			['page-error', 'high', 'document'],
			['console-error', 'medium', 'document'],
			['request-failed', 'medium', 'http://x.test/app.js'],
			['http-error', 'medium', 'http://x.test/api']
		]
	);
	assert.match(findings[2].detail, /net::ERR_FAILED/);
	assert.match(findings[3].detail, /500/);
});

test('findingsFromEvents returns nothing for a quiet page and caps repeated messages', () => {
	assert.deepEqual(
		findingsFromEvents({ consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] }),
		[]
	);

	const noisy = findingsFromEvents({
		consoleErrors: Array.from({ length: 30 }, (_, index) => `error ${index}`),
		pageErrors: [],
		failedRequests: [],
		badResponses: []
	});
	assert.equal(noisy.length, 10);
});

test('buildReport counts findings by severity across runs', () => {
	const report = buildReport(
		{ baseUrl: 'http://x.test' },
		[
			run({ findings: [finding('high'), finding('low')] }),
			run({ profile: 'desktop', findings: [finding('medium'), finding('low')] }),
			run({ profile: 'tablet' })
		],
		new Date('2025-01-02T03:04:05.000Z')
	);

	assert.equal(report.generatedAt, '2025-01-02T03:04:05.000Z');
	assert.equal(report.baseUrl, 'http://x.test');
	assert.equal(report.runs.length, 3);
	assert.deepEqual(report.summary, { runs: 3, cleanRuns: 1, high: 1, medium: 1, low: 2 });
});

test('exitCodeFor fails from the chosen severity upward', () => {
	const report = (...severities) =>
		buildReport({}, [run({ findings: severities.map((severity) => finding(severity)) })]);

	assert.equal(exitCodeFor(report('low'), 'medium'), 0);
	assert.equal(exitCodeFor(report('medium'), 'medium'), 1);
	assert.equal(exitCodeFor(report('medium'), 'high'), 0);
	assert.equal(exitCodeFor(report('high'), 'high'), 1);
	assert.equal(exitCodeFor(report('low'), 'low'), 1);
	assert.equal(exitCodeFor(report('high'), 'never'), 0);
	assert.equal(exitCodeFor(report(), 'low'), 0);
});

test('formatSummary lists findings per run, the clean runs, and where results are', () => {
	const report = buildReport({ baseUrl: 'http://x.test' }, [
		run({
			route: '/form',
			condition: 'keyboard-visual',
			colorScheme: 'dark',
			screenshot: 'form__mobile__dark__keyboard-visual.png',
			findings: [
				{
					check: 'obscured-focus',
					severity: 'high',
					selector: 'input#email',
					detail: 'Focused element is completely covered by: keyboard.'
				}
			]
		}),
		run({ profile: 'desktop' })
	]);

	const text = formatSummary(report, { outDirectory: 'out' });

	assert.match(text, /2 runs: 1 high, 0 medium, 0 low/);
	assert.match(text, /\[high\] mobile \/ dark \/ keyboard-visual \/ \/form/);
	assert.match(
		text,
		/obscured-focus {2}input#email {2}Focused element is completely covered by: keyboard\./
	);
	assert.match(text, /Clean: desktop \/ \//);
	assert.match(text, /Results: out/);
});

test('formatSummary says so when every run is clean', () => {
	const report = buildReport({}, [run()]);

	assert.match(formatSummary(report, { outDirectory: 'out' }), /No findings\./);
});

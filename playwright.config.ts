import { defineConfig } from '@playwright/test';
import { projects } from './e2e/playwright-projects.mjs';

/**
 * End-to-end suite. It runs against an already running instance at `BASE_URL`, which defaults to
 * the Vite dev server, and never starts a server itself. CI starts the shared container image
 * and passes its address.
 */
export default defineConfig({
	testDir: './e2e',
	testMatch: '**/*.spec.ts',
	outputDir: './test-results',
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	// In CI, retry once, and up to three times when the browser or worker crashed.
	retries: process.env.CI
		? [{ count: 1 }, { count: 3, condition: /Target crashed|worker process exited unexpectedly/ }]
		: 0,
	reporter: process.env.CI
		? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
		: [['list']],
	use: {
		baseURL: process.env.BASE_URL ?? 'http://localhost:5173',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects
});

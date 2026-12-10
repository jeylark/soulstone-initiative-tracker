/**
 * The four browser projects of the E2E suite. They cover a mobile Chromium, a mobile WebKit, a
 * mobile Firefox, and a desktop Chromium.
 */

import { devices } from '@playwright/test';

/**
 * A phone profile for Firefox. Playwright's device list has no Firefox phone, and Firefox does not
 * support the `isMobile` option, so this profile sets the phone viewport, touch input, scale, and
 * user agent by hand.
 */
const FIREFOX_PHONE = {
	viewport: { width: 393, height: 851 },
	screen: { width: 393, height: 851 },
	deviceScaleFactor: 2.625,
	hasTouch: true,
	userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0'
};

/**
 * Project definitions for `playwright.config.ts`. A project name is also the matrix value of the
 * CI job that runs it, so keep the names stable.
 *
 * @type {import('@playwright/test').PlaywrightTestConfig['projects']}
 */
export const projects = [
	{ name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
	{ name: 'mobile-webkit', use: { ...devices['iPhone 14'] } },
	{ name: 'mobile-firefox', use: { browserName: 'firefox', ...FIREFOX_PHONE } },
	{ name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } }
];

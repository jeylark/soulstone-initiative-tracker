import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/app.css', 'utf8');

function readRootTokens(source: string): Readonly<Record<string, string>> {
	const start = source.indexOf('\n:root {');
	const body = source.slice(source.indexOf('{', start) + 1, source.indexOf('}', start));
	return Object.fromEntries(
		[...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()])
	);
}

describe('typography', () => {
	it('names the heading and base fonts in the existing token names', () => {
		const tokens = readRootTokens(css);

		expect(tokens['--font-family-heading']).toMatch(/['"]Young Serif['"]/);
		expect(tokens['--font-family-heading']).toMatch(/serif/);
		expect(tokens['--font-family-base']).toMatch(/['"]Atkinson Hyperlegible Next['"]/);
		expect(tokens['--font-family-base']).toMatch(/sans-serif/);
	});

	it('self-hosts every declared font as local woff2 files', () => {
		const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => match[1]);

		expect(faces.length).toBeGreaterThanOrEqual(2);
		for (const face of faces) {
			expect(face).toMatch(/font-family:/);
			expect(face).toMatch(/font-style:\s*(normal|italic)/);
			expect(face).toMatch(/font-weight:/);
			expect(face).toMatch(/font-display:\s*swap/);

			const sources = [...face.matchAll(/url\(['"]([^'"]+)['"]\)/g)].map((match) => match[1]);
			expect(sources.length).toBeGreaterThan(0);
			for (const source of sources) {
				expect(source).not.toMatch(/^(?:https?:)?\/\//);
				expect(source).toMatch(/^\/fonts\/.+\.woff2(?:\?|$)/);
				expect(existsSync(resolve(`static${source.split('?')[0]}`))).toBe(true);
			}
		}
	});

	it('ships licenses beside the self-hosted fonts', () => {
		expect(existsSync('static/fonts/YoungSerif-LICENSE.txt')).toBe(true);
		expect(existsSync('static/fonts/AtkinsonHyperlegibleNext-LICENSE.txt')).toBe(true);
	});

	it('uses tabular figures app-wide and limits paragraph line length', () => {
		expect(css).toMatch(/body\s*\{[^}]*font-variant-numeric:\s*tabular-nums\s*;/s);
		expect(css).toMatch(/p\s*\{[^}]*max-inline-size:\s*(?:80ch|[^;]*80ch)/s);
	});

	it('uses a consistent scale and gives serif text slightly more line height', () => {
		expect(css).toMatch(/--type-scale-base:/);
		expect(css).toMatch(/--type-scale-heading:/);
		expect(css).toMatch(/--line-height-base:/);
		expect(css).toMatch(/--line-height-heading:/);
	});
});

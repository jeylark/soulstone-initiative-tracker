import assert from 'node:assert/strict';
import test from 'node:test';
import { isUppercaseMarkdownFilename } from './check-markdown-filenames.mjs';

test('isUppercaseMarkdownFilename accepts uppercase names with underscore separators', () => {
	assert.equal(isUppercaseMarkdownFilename('README.md'), true);
	assert.equal(isUppercaseMarkdownFilename('2.16_INITIATIVE_ROLLS.md'), true);
	assert.equal(isUppercaseMarkdownFilename('PROJECT_DECISIONS.md'), true);
});

test('isUppercaseMarkdownFilename rejects hyphen-separated, lowercase, and uppercase extensions', () => {
	assert.equal(isUppercaseMarkdownFilename('PULL-REQUEST-TEMPLATE.md'), false);
	assert.equal(isUppercaseMarkdownFilename('coding.md'), false);
	assert.equal(isUppercaseMarkdownFilename('README.MD'), false);
});

test('isUppercaseMarkdownFilename applies to every Markdown filename', () => {
	assert.equal(isUppercaseMarkdownFilename('+page.md'), false);
});

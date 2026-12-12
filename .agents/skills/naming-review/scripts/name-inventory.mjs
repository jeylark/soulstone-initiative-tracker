/**
 * Lists the names declared in source files together with their context, so a naming review can
 * judge each name against the purpose and location of its unit. Read-only and advisory: findings
 * never change the exit code.
 *
 * Usage:
 *   node name-inventory.mjs [--format markdown|json] [--max-names <n>] <path...>
 *   node name-inventory.mjs [--format markdown|json] [--max-names <n>] --diff <base-ref>
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, extname, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseSvelte } from 'svelte/compiler';
import ts from 'typescript';

const ANALYZED_EXTENSIONS = new Set(['.ts', '.js', '.mjs', '.svelte', '.css']);
const REFERENCE_EXTENSIONS = new Set([
	'.ts',
	'.js',
	'.mjs',
	'.svelte',
	'.css',
	'.md',
	'.json',
	'.html'
]);
const MAX_REFERENCE_FILE_BYTES = 1_000_000;
const DEFAULT_MAX_NAMES = 200;
const USAGE = `Usage:
  node name-inventory.mjs [--format markdown|json] [--max-names <n>] <path...>
  node name-inventory.mjs [--format markdown|json] [--max-names <n>] --diff <base-ref>`;

class UsageError extends Error {}

export function parseArgs(argv) {
	const options = { paths: [], diff: undefined, format: 'markdown', maxNames: DEFAULT_MAX_NAMES };
	for (let index = 0; index < argv.length; index++) {
		const argument = argv[index];
		if (argument === '--diff' || argument === '--format' || argument === '--max-names') {
			const value = argv[++index];
			if (value === undefined || value.startsWith('--')) {
				throw new UsageError(`${argument} needs a value.`);
			}
			if (argument === '--diff') options.diff = value;
			if (argument === '--format') {
				if (value !== 'markdown' && value !== 'json') {
					throw new UsageError(`Unknown format "${value}". Use markdown or json.`);
				}
				options.format = value;
			}
			if (argument === '--max-names') {
				if (!/^[1-9]\d*$/.test(value)) {
					throw new UsageError('--max-names needs a positive integer.');
				}
				options.maxNames = Number(value);
			}
		} else if (argument.startsWith('--')) {
			throw new UsageError(`Unknown option ${argument}.`);
		} else {
			options.paths.push(argument);
		}
	}
	if (options.diff !== undefined && options.paths.length) {
		throw new UsageError('Use paths or --diff, not both.');
	}
	if (options.diff === undefined && !options.paths.length) {
		throw new UsageError('Give at least one path or --diff <base-ref>.');
	}
	return options;
}

function git(args, cwd) {
	const result = spawnSync('git', ['-c', 'core.quotepath=false', ...args], {
		cwd,
		encoding: 'utf8',
		maxBuffer: 256 * 1024 * 1024
	});
	if (result.error || result.status !== 0) {
		throw new UsageError(
			`git ${args.join(' ')} failed: ${(result.stderr || result.error?.message || '').trim()}`
		);
	}
	return result.stdout;
}

const splitNul = (output) => output.split('\0').filter(Boolean);
const toPosix = (path) => path.replaceAll('\\', '/');
const isAnalyzed = (path) => ANALYZED_EXTENSIONS.has(extname(path));

/** Lists files under a directory (or the file itself) relative to the repository root. */
function expandPath(argument, root) {
	const absolute = resolve(argument);
	if (!existsSync(absolute)) throw new UsageError(`Path not found: ${argument}`);
	const relativePath = toPosix(relative(root, realpathSync.native(absolute)));
	if (relativePath.startsWith('..'))
		throw new UsageError(`Path is outside the repository: ${argument}`);
	if (statSync(absolute).isFile()) return [relativePath];
	const listed = git(
		['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', relativePath || '.'],
		root
	);
	return splitNul(listed).filter((path) => existsSync(resolve(root, path)));
}

/** Selects files changed against a base ref, with the old path of moved files. */
function diffFiles(baseRef, root) {
	try {
		git(['rev-parse', '--verify', '--quiet', `${baseRef}^{commit}`], root);
	} catch {
		throw new UsageError(`Unknown base ref: ${baseRef}`);
	}
	const tokens = splitNul(
		git(['diff', '-z', '--name-status', '-M', '--diff-filter=ACMR', baseRef], root)
	);
	const entries = [];
	for (let index = 0; index < tokens.length;) {
		const status = tokens[index++];
		if (status.startsWith('R') || status.startsWith('C')) {
			const oldPath = tokens[index++];
			const path = tokens[index++];
			entries.push({ path, oldPath: status.startsWith('R') ? oldPath : undefined });
		} else {
			entries.push({ path: tokens[index++] });
		}
	}
	for (const path of splitNul(git(['ls-files', '-z', '--others', '--exclude-standard'], root))) {
		entries.push({ path });
	}
	return entries;
}

function lineStarts(text) {
	const starts = [0];
	for (let index = 0; index < text.length; index++) {
		if (text[index] === '\n') starts.push(index + 1);
	}
	return starts;
}

function lineOfOffset(starts, offset) {
	let low = 0;
	let high = starts.length - 1;
	while (low < high) {
		const middle = Math.ceil((low + high) / 2);
		if (starts[middle] <= offset) low = middle;
		else high = middle - 1;
	}
	return low + 1;
}

// --- TypeScript and JavaScript -------------------------------------------------------------

const hasExportModifier = (node) =>
	Boolean(node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword));

function isLoopInitializer(declaration) {
	const list = declaration.parent;
	return list?.parent?.kind === ts.SyntaxKind.ForStatement && list.parent.initializer === list;
}

/**
 * Collects declared names from script text. `lineOffset` is the number of lines before the text in
 * its host file, `isProps` marks Svelte `$props()` destructuring as component props.
 */
function extractScriptNames(text, fileName, lineOffset, scriptKind) {
	const sourceFile = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, scriptKind);
	const diagnostics = sourceFile.parseDiagnostics ?? [];
	if (diagnostics.length) {
		const first = diagnostics[0];
		const { line } = sourceFile.getLineAndCharacterOfPosition(first.start ?? 0);
		const message = ts.flattenDiagnosticMessageText(first.messageText, ' ');
		throw new Error(`${message} (line ${line + 1 + lineOffset})`);
	}

	const names = [];
	const exportedLocals = new Set();
	const add = (name, kind, node, exported, topLevel) => {
		if (!name || name === '_') return;
		const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line;
		names.push({ name, kind, line: line + 1 + lineOffset, exported, topLevel });
	};

	function bindingNames(binding, kind, exported, topLevel, includeShorthand) {
		if (ts.isIdentifier(binding)) {
			add(binding.text, kind, binding, exported, topLevel);
		} else if (ts.isObjectBindingPattern(binding)) {
			for (const element of binding.elements) {
				const isUnchangedAlias =
					!element.propertyName && !element.dotDotDotToken && ts.isIdentifier(element.name);
				if (isUnchangedAlias && !includeShorthand) continue;
				bindingNames(element.name, kind, exported, topLevel, includeShorthand);
			}
		} else {
			for (const element of binding.elements) {
				if (!ts.isOmittedExpression(element)) {
					bindingNames(element.name, kind, exported, topLevel, includeShorthand);
				}
			}
		}
	}

	const isTopLevel = (node) => node.parent?.kind === ts.SyntaxKind.SourceFile;

	function visit(node) {
		if (ts.isVariableDeclaration(node) && !isLoopInitializer(node)) {
			const statement = node.parent.parent;
			const topLevel = ts.isVariableStatement(statement) && isTopLevel(statement);
			const isProps =
				node.initializer !== undefined &&
				ts.isCallExpression(node.initializer) &&
				ts.isIdentifier(node.initializer.expression) &&
				node.initializer.expression.text === '$props';
			if (isProps) {
				bindingNames(node.name, 'prop', true, topLevel, true);
			} else {
				const exported = ts.isVariableStatement(statement) && hasExportModifier(statement);
				bindingNames(node.name, 'variable', exported, topLevel, false);
			}
		} else if (ts.isFunctionDeclaration(node) && node.name) {
			add(node.name.text, 'function', node.name, hasExportModifier(node), isTopLevel(node));
		} else if (ts.isClassDeclaration(node) && node.name) {
			add(node.name.text, 'class', node.name, hasExportModifier(node), isTopLevel(node));
		} else if (ts.isInterfaceDeclaration(node)) {
			add(node.name.text, 'interface', node.name, hasExportModifier(node), isTopLevel(node));
		} else if (ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node)) {
			add(node.name.text, 'type', node.name, hasExportModifier(node), isTopLevel(node));
		} else if (ts.isParameter(node)) {
			bindingNames(node.name, 'parameter', false, false, false);
		} else if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name)) {
			add(node.name.text, 'function', node.name, false, false);
		} else if (
			(ts.isPropertySignature(node) || ts.isPropertyDeclaration(node)) &&
			(ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))
		) {
			add(node.name.text, 'property', node.name, false, false);
		} else if (ts.isExportDeclaration(node) && !node.moduleSpecifier && node.exportClause) {
			if (ts.isNamedExports(node.exportClause)) {
				for (const specifier of node.exportClause.elements) {
					exportedLocals.add((specifier.propertyName ?? specifier.name).text);
				}
			}
		} else if (ts.isExportAssignment(node) && ts.isIdentifier(node.expression)) {
			exportedLocals.add(node.expression.text);
		}
		ts.forEachChild(node, visit);
	}
	visit(sourceFile);

	for (const entry of names) {
		if (entry.topLevel && exportedLocals.has(entry.name)) entry.exported = true;
	}
	return names;
}

// --- CSS ---------------------------------------------------------------------------------

/** Minimal extractor for class selectors and custom property declarations. */
function extractCssNames(text, baseLine) {
	const names = [];
	let line = baseLine;
	let segment = '';
	let segmentLine = baseLine;

	const endPrelude = () => {
		const trimmed = segment.trim();
		if (trimmed && !trimmed.startsWith('@')) {
			const body = segment.trimStart();
			for (const match of body.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
				const before = body.slice(0, match.index);
				const extraLines = (before.match(/\n/g) ?? []).length;
				names.push({
					name: match[1],
					kind: 'css-class',
					line: segmentLine + extraLines,
					exported: false
				});
			}
		}
	};
	const endDeclaration = () => {
		const match = /^(--[\w-]+)\s*:/.exec(segment.trim());
		if (match) {
			names.push({
				name: match[1],
				kind: 'css-custom-property',
				line: segmentLine,
				exported: false
			});
		}
	};

	for (let index = 0; index < text.length; index++) {
		const character = text[index];
		if (character === '/' && text[index + 1] === '*') {
			const end = text.indexOf('*/', index + 2);
			const stop = end === -1 ? text.length : end + 2;
			line += (text.slice(index, stop).match(/\n/g) ?? []).length;
			index = stop - 1;
			continue;
		}
		if (character === '"' || character === "'") {
			let stop = index + 1;
			while (stop < text.length && text[stop] !== character && text[stop] !== '\n') {
				if (text[stop] === '\\') stop++;
				stop++;
			}
			if (!segment.trim()) segmentLine = line;
			segment += text.slice(index, stop + 1);
			index = stop;
			continue;
		}
		if (character === '{') {
			endPrelude();
			segment = '';
		} else if (character === '}' || character === ';') {
			endDeclaration();
			segment = '';
		} else {
			if (!segment.trim() && !/\s/.test(character)) segmentLine = line;
			segment += character;
		}
		if (character === '\n') line++;
	}
	return names;
}

// --- Svelte ------------------------------------------------------------------------------

function patternNames(pattern, found = []) {
	if (!pattern) return found;
	switch (pattern.type) {
		case 'Identifier':
			found.push(pattern);
			break;
		case 'ObjectPattern':
			for (const property of pattern.properties) {
				patternNames(property.type === 'RestElement' ? property.argument : property.value, found);
			}
			break;
		case 'ArrayPattern':
			for (const element of pattern.elements) patternNames(element, found);
			break;
		case 'AssignmentPattern':
			patternNames(pattern.left, found);
			break;
		case 'RestElement':
			patternNames(pattern.argument, found);
			break;
	}
	return found;
}

function walkTemplate(node, visit) {
	if (Array.isArray(node)) {
		for (const child of node) walkTemplate(child, visit);
	} else if (node && typeof node === 'object') {
		if (typeof node.type === 'string') visit(node);
		for (const value of Object.values(node)) {
			if (value && typeof value === 'object') walkTemplate(value, visit);
		}
	}
}

function extractSvelteNames(source) {
	const root = parseSvelte(source, { modern: true });
	const starts = lineStarts(source);
	const names = [];
	for (const script of [root.module, root.instance]) {
		if (!script) continue;
		const text = source.slice(script.content.start, script.content.end);
		const offset = lineOfOffset(starts, script.content.start) - 1;
		names.push(...extractScriptNames(text, 'component.ts', offset, ts.ScriptKind.TS));
	}
	walkTemplate(root.fragment, (node) => {
		const add = (identifier, kind) =>
			names.push({
				name: identifier.name,
				kind,
				line: lineOfOffset(starts, identifier.start),
				exported: false
			});
		if (node.type === 'SnippetBlock') {
			add(node.expression, 'snippet');
			for (const parameter of node.parameters ?? []) {
				for (const identifier of patternNames(parameter)) add(identifier, 'parameter');
			}
		} else if (node.type === 'ConstTag') {
			for (const declaration of node.declaration?.declarations ?? []) {
				for (const identifier of patternNames(declaration.id)) add(identifier, 'variable');
			}
		}
	});
	if (root.css) {
		const { start, end } = root.css.content;
		names.push(...extractCssNames(source.slice(start, end), lineOfOffset(starts, start)));
	}
	const props = new Set(names.filter((entry) => entry.kind === 'prop').map((entry) => entry.name));
	return names.filter((entry) => !(entry.kind === 'property' && props.has(entry.name)));
}

// --- Per-file analysis -------------------------------------------------------------------

function leadingDoc(text, extension) {
	let body = text.trimStart();
	if (extension === '.svelte') {
		const comment = /^<!--([\s\S]*?)-->/.exec(body);
		if (comment) return cleanDoc(comment[1]);
		const script = /^<script[^>]*>\s*(\/\*[\s\S]*?\*\/)/.exec(body);
		body = script ? script[1] : '';
	}
	const comment = /^\/\*\*?([\s\S]*?)\*\//.exec(body);
	return comment ? cleanDoc(comment[1]) : '';
}

function cleanDoc(comment) {
	const doc = comment
		.split(/\r?\n/)
		.map((line) => line.replace(/^\s*\*\s?/, '').trim())
		.filter(Boolean)
		.join(' ');
	return doc.length > 300 ? `${doc.slice(0, 297)}...` : doc;
}

function analyzeFile(path, root) {
	const extension = extname(path);
	const text = readFileSync(resolve(root, path), 'utf8');
	let found;
	if (extension === '.svelte') found = extractSvelteNames(text);
	else if (extension === '.css') found = extractCssNames(text, 1);
	else {
		const kind = extension === '.ts' ? ts.ScriptKind.TS : ts.ScriptKind.JS;
		found = extractScriptNames(text, path, 0, kind);
	}
	const seen = new Set();
	const names = found
		.filter((entry) => {
			const key = `${entry.kind}:${entry.name}`;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		})
		.sort((left, right) => left.line - right.line)
		.map(({ name, kind, line, exported }) => ({ name, kind, line, exported }));
	return {
		path,
		folder: toPosix(dirname(path)),
		unit: basename(path, extension),
		doc: leadingDoc(text, extension),
		names
	};
}

// --- References --------------------------------------------------------------------------

/** Reads every tracked file once and answers whole-word reference queries. */
function createReferenceIndex(root) {
	const paths = splitNul(
		git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], root)
	);
	const files = [];
	for (const path of paths) {
		if (!REFERENCE_EXTENSIONS.has(extname(path))) continue;
		const absolute = resolve(root, path);
		try {
			if (statSync(absolute).size > MAX_REFERENCE_FILE_BYTES) continue;
			const text = readFileSync(absolute, 'utf8');
			files.push({
				path,
				folder: toPosix(dirname(path)),
				words: new Set(text.match(/[\w$]+/g)),
				tokens: new Set(text.match(/[\w$-]+/g))
			});
		} catch {
			// A path in the index that is missing from the working tree has nothing to read.
		}
	}
	return (name, kind, ownPath, ownFolder) => {
		const useTokens = kind === 'css-class' || kind === 'css-custom-property';
		let references = 0;
		let isPublic = false;
		for (const file of files) {
			if (file.path === ownPath) continue;
			if (!(useTokens ? file.tokens : file.words).has(name)) continue;
			references++;
			if (file.folder !== ownFolder) isPublic = true;
		}
		return { references, public: isPublic };
	};
}

// --- Stale terms -------------------------------------------------------------------------

function wordsOf(text) {
	return text
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.split(/[^A-Za-z0-9]+/)
		.filter(Boolean)
		.map((word) => word.toLowerCase())
		.map((word) =>
			word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word
		);
}

const withoutExtension = (path) => path.slice(0, path.length - extname(path).length);

/** Old path words that still appear in the new file's names but no longer in its path. */
function staleTermsFor(oldPath, newPath, names) {
	const newWords = new Set(wordsOf(withoutExtension(newPath)));
	const nameWords = new Set(names.flatMap((entry) => wordsOf(entry.name)));
	return [...new Set(wordsOf(withoutExtension(oldPath)))].filter(
		(word) => nameWords.has(word) && !newWords.has(word)
	);
}

// --- Report ------------------------------------------------------------------------------

export function buildReport(options, cwd = process.cwd()) {
	const root = realpathSync.native(git(['rev-parse', '--show-toplevel'], cwd).trim());
	const entries =
		options.diff !== undefined
			? diffFiles(options.diff, root)
			: options.paths.flatMap((path) =>
					expandPath(resolve(cwd, path), root).map((file) => ({ path: file }))
				);
	const selected = [...new Map(entries.map((entry) => [entry.path, entry])).values()]
		.filter((entry) => isAnalyzed(entry.path))
		.sort((left, right) => left.path.localeCompare(right.path));

	const countReferences = createReferenceIndex(root);
	const files = [];
	const unparsed = [];
	for (const entry of selected) {
		let analysis;
		try {
			analysis = analyzeFile(entry.path, root);
		} catch (error) {
			unparsed.push({
				path: entry.path,
				reason: error instanceof Error ? error.message : String(error)
			});
			continue;
		}
		const omitted = Math.max(0, analysis.names.length - options.maxNames);
		const staleTerms = entry.oldPath
			? staleTermsFor(entry.oldPath, entry.path, analysis.names)
			: undefined;
		const kept = analysis.names.slice(0, options.maxNames).map((name) => ({
			...name,
			...countReferences(name.name, name.kind, entry.path, analysis.folder)
		}));
		files.push({
			path: analysis.path,
			...(entry.oldPath ? { oldPath: entry.oldPath } : {}),
			folder: analysis.folder,
			unit: analysis.unit,
			doc: analysis.doc,
			...(staleTerms ? { staleTerms } : {}),
			names: kept,
			omitted
		});
	}
	return {
		mode: options.diff !== undefined ? 'diff' : 'paths',
		scope: options.diff !== undefined ? options.diff : options.paths,
		files,
		unparsed
	};
}

export function formatMarkdown(report) {
	const scope = report.mode === 'diff' ? `diff against ${report.scope}` : report.scope.join(', ');
	const lines = [`# Name inventory (${scope})`, ''];
	for (const file of report.files) {
		lines.push(`## ${file.path}`, '');
		if (file.oldPath) lines.push(`Moved from: \`${file.oldPath}\``);
		lines.push(`Unit: ${file.unit}. Folder: ${file.folder}.`);
		if (file.doc) lines.push(`Doc: ${file.doc}`);
		if (file.staleTerms?.length) {
			lines.push(`Stale terms: ${file.staleTerms.join(', ')}`);
		}
		lines.push(
			'',
			'| name | kind | line | exported | refs | public |',
			'| --- | --- | --- | --- | --- | --- |'
		);
		for (const name of file.names) {
			lines.push(
				`| ${name.name} | ${name.kind} | ${name.line} | ${name.exported ? 'yes' : 'no'} | ${name.references} | ${name.public ? 'yes' : 'no'} |`
			);
		}
		if (file.omitted) lines.push('', `_${file.omitted} more names omitted by --max-names._`);
		lines.push('');
	}
	if (!report.files.length) lines.push('No analyzable files.', '');
	if (report.unparsed.length) {
		lines.push('## Unparsed', '');
		for (const entry of report.unparsed) lines.push(`- \`${entry.path}\`: ${entry.reason}`);
		lines.push('');
	}
	return lines.join('\n');
}

export function main(argv) {
	let options;
	try {
		options = parseArgs(argv);
		const report = buildReport(options);
		process.stdout.write(
			options.format === 'json'
				? `${JSON.stringify(report, null, 2)}\n`
				: `${formatMarkdown(report)}\n`
		);
		return 0;
	} catch (error) {
		if (!(error instanceof UsageError)) throw error;
		process.stderr.write(`${error.message}\n${USAGE}\n`);
		return 2;
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.exitCode = main(process.argv.slice(2));
}

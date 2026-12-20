import nodePath from 'node:path';

/** @param {string} filename */
function isExcludedFile(filename) {
	const normalizedFilename = filename.replaceAll('\\', '/');
	const basename = nodePath.basename(normalizedFilename);
	const isSvelteKitRouteEntry =
		normalizedFilename.includes('/src/routes/') && /^\+[^/]+\.ts$/u.test(basename);
	const isSvelteKitParamMatcher = normalizedFilename.includes('/src/params/');
	const isSvelteKitHook = /\/src\/hooks\.[^/]+\.ts$/u.test(normalizedFilename);
	return (
		!normalizedFilename.includes('/src/') ||
		!basename.endsWith('.ts') ||
		basename.endsWith('.d.ts') ||
		basename === 'index.ts' ||
		isSvelteKitHook ||
		normalizedFilename.endsWith('/src/test-setup.ts') ||
		normalizedFilename.endsWith('/src/service-worker.ts') ||
		isSvelteKitRouteEntry ||
		isSvelteKitParamMatcher ||
		/\.(?:spec|test)\.ts$/u.test(basename)
	);
}

/**
 * @param {import('estree').Node | import('estree').ExportDefaultDeclaration['declaration'] | import('@typescript-eslint/types').TSESTree.Node | undefined} node
 */
function getIdentifierName(node) {
	return node?.type === 'Identifier' ? node.name : undefined;
}

/** @param {import('estree').Node | import('@typescript-eslint/types').TSESTree.Node} node */
function getDefaultExportName(node) {
	if (node.type === 'ExportDefaultDeclaration') {
		const declaration = node.declaration;
		if ('id' in declaration && declaration.id) return getIdentifierName(declaration.id);
		return getIdentifierName(declaration);
	}

	if (node.type !== 'ExportNamedDeclaration' || node.specifiers.length !== 1) return undefined;
	const specifier = node.specifiers[0];
	if (getIdentifierName(specifier?.exported) !== 'default') return undefined;

	const localName = getIdentifierName(specifier?.local);
	if (localName && localName !== 'default') return localName;
	if (typeof node.source?.value !== 'string') return undefined;
	return moduleNameFromPath(node.source.value);
}

/** @param {string} source */
function moduleNameFromPath(source) {
	return nodePath.basename(source).replace(/(?:\.svelte)?\.(?:ts|js)$/u, '');
}

/** @param {string} name */
function kebabCase(name) {
	if (/^[A-Z0-9_]+$/u.test(name)) return name.toLowerCase().replaceAll('_', '-');
	return name
		.replace(/([A-Z]+)([A-Z][a-z])/gu, '$1-$2')
		.replace(/([a-z0-9])([A-Z])/gu, '$1-$2')
		.replace(/([a-zA-Z])([0-9])/gu, '$1-$2')
		.replace(/([0-9])([a-zA-Z])/gu, '$1-$2')
		.replaceAll('_', '-')
		.toLowerCase();
}

/** @param {string} filename */
function getFileName(filename) {
	return nodePath.basename(filename).replace(/\.svelte\.ts$|\.ts$/u, '');
}

/** @type {import('eslint').Rule.RuleModule} */
const defaultExportMatchesFilename = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Require src TypeScript module names to match their default export'
		},
		messages: {
			uncheckableDefault:
				'Use a named default export so the exported item can be matched to the filename.',
			filenameMismatch:
				'Filename "{{filename}}" must match the default-exported item "{{name}}" (expected "{{expected}}").'
		},
		schema: []
	},
	create(context) {
		if (isExcludedFile(context.filename)) return {};

		return {
			Program(node) {
				const exports = node.body.filter(
					(statement) =>
						statement.type === 'ExportDefaultDeclaration' ||
						statement.type === 'ExportNamedDeclaration'
				);
				if (
					exports.length !== 1 ||
					(exports[0]?.type === 'ExportNamedDeclaration' &&
						(exports[0].specifiers.length !== 1 ||
							getIdentifierName(exports[0].specifiers[0]?.exported) !== 'default'))
				) {
					return;
				}

				const exportedName = getDefaultExportName(exports[0]);
				if (!exportedName) {
					context.report({ node: exports[0], messageId: 'uncheckableDefault' });
					return;
				}

				const filename = getFileName(context.filename);
				const expectedFilename = kebabCase(exportedName);
				const normalizedFilename = filename.replaceAll('-', '').toLowerCase();
				const normalizedExportedName = exportedName.replaceAll('_', '').toLowerCase();
				if (filename !== expectedFilename && normalizedFilename !== normalizedExportedName) {
					context.report({
						node: exports[0],
						messageId: 'filenameMismatch',
						data: { filename, name: exportedName, expected: expectedFilename }
					});
				}
			}
		};
	}
};

export default defaultExportMatchesFilename;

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

/** @param {import('estree').Node | import('@typescript-eslint/types').TSESTree.Node} node */
function isExportNode(node) {
	return (
		node.type === 'ExportNamedDeclaration' ||
		node.type === 'ExportDefaultDeclaration' ||
		node.type === 'ExportAllDeclaration' ||
		node.type === 'TSExportAssignment' ||
		node.type === 'TSNamespaceExportDeclaration'
	);
}

/** @param {import('estree').Node | import('@typescript-eslint/types').TSESTree.Node} node */
function isDefaultExport(node) {
	return (
		node.type === 'ExportDefaultDeclaration' ||
		(node.type === 'ExportNamedDeclaration' &&
			node.specifiers.length === 1 &&
			node.specifiers[0]?.exported.type === 'Identifier' &&
			node.specifiers[0]?.exported.name === 'default')
	);
}

/** @type {import('eslint').Rule.RuleModule} */
const oneDefaultExportPerFile = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Require one default export per production TypeScript module under src'
		},
		messages: {
			oneDefaultExport:
				'Each production TypeScript module under src must contain exactly one default export.'
		},
		schema: []
	},
	create(context) {
		if (isExcludedFile(context.filename)) return {};

		return {
			Program(node) {
				const exports = node.body.filter(isExportNode);
				if (exports.length === 1 && isDefaultExport(exports[0])) return;

				context.report({
					node,
					messageId: 'oneDefaultExport'
				});
			}
		};
	}
};

export default oneDefaultExportPerFile;

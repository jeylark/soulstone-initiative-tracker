import nodePath from 'node:path';

/**
 * ESLint rule that prevents server-only modules from entering browser route code.
 * API route modules and the server hook are server execution boundaries.
 * @type {import('eslint').Rule.RuleModule}
 */
const projectBoundaries = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Keep server-only imports inside server route and hook boundaries'
		},
		messages: {
			serverImport:
				'Server-only module "{{source}}" must not be imported outside API routes or hooks.server.ts.'
		},
		schema: []
	},
	create(context) {
		const filename = nodePath.resolve(context.filename);
		const normalizedFilename = filename.replaceAll('\\', '/');
		const basename = nodePath.basename(filename);
		const isTestFile = /\.(?:spec|test)\.[^.]+$/.test(basename);
		const isApiRoute = normalizedFilename.includes('/src/routes/api/');
		const isServerHook = basename === 'hooks.server.ts';

		if (isTestFile || isApiRoute || isServerHook) {
			return {};
		}

		return {
			ImportDeclaration(node) {
				if (typeof node.source.value !== 'string') return;

				const source = node.source.value;
				if (
					source === '#lib/server' ||
					source.startsWith('#lib/server/') ||
					source.includes('src/lib/server')
				) {
					context.report({
						node,
						messageId: 'serverImport',
						data: { source }
					});
				}
			}
		};
	}
};

export default projectBoundaries;

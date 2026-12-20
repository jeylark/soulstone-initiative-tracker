import nodePath from 'node:path';

/**
 * ESLint rule that enforces the repository's module ownership boundaries.
 * API route modules and the server hook are server execution boundaries.
 * @type {import('eslint').Rule.RuleModule}
 */
const projectBoundaries = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Keep imports within documented module ownership boundaries'
		},
		messages: {
			serverImport:
				'Server-only module "{{source}}" must not be imported outside API routes or hooks.server.ts.',
			challengeComponentImport:
				'Challenge-domain modules must not import shared UI components: "{{source}}".',
			challengeRouteImport:
				'Challenge-domain modules must not import route composition: "{{source}}".',
			challengeServerImport:
				'Challenge-domain modules must not import server-only modules: "{{source}}".',
			componentRouteImport: 'Shared components must not import route modules: "{{source}}".',
			serverComponentImport: 'Server modules must not import shared UI components: "{{source}}".',
			serverStorageImport:
				'Server modules must not import browser-only challenge storage: "{{source}}".',
			apiComponentImport: 'API routes must not import shared UI component internals: "{{source}}".'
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
		const isChallengeModule =
			normalizedFilename.includes('/src/lib/challenge/') ||
			normalizedFilename.includes('/src/lib/data/');
		const isComponentModule = normalizedFilename.includes('/src/lib/components/');
		const isServerModule = normalizedFilename.includes('/src/lib/server/');

		if (isTestFile || isServerHook) {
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
					if (!isApiRoute && !isChallengeModule) {
						context.report({
							node,
							messageId: 'serverImport',
							data: { source }
						});
					}
				}

				const isComponentImport =
					source === '#lib/components' ||
					source.startsWith('#lib/components/') ||
					source.includes('src/lib/components') ||
					source.includes('/components/');
				const isRouteImport =
					source.includes('/routes/') ||
					source.includes('src/routes') ||
					source.includes('../routes/') ||
					source.includes('./routes/');
				const resolvedSource = nodePath
					.resolve(nodePath.dirname(filename), source)
					.replaceAll('\\', '/');
				const isBrowserStorageImport =
					/^(?:#lib|\$lib)\/data\/storage(?:\/|$)/.test(source) ||
					/\/src\/lib\/data\/storage(?:\/|$)/.test(resolvedSource);

				if (isChallengeModule) {
					if (isComponentImport) {
						context.report({ node, messageId: 'challengeComponentImport', data: { source } });
					}
					if (isRouteImport) {
						context.report({ node, messageId: 'challengeRouteImport', data: { source } });
					}
					if (
						source === '#lib/server' ||
						source.startsWith('#lib/server/') ||
						source.includes('src/lib/server')
					) {
						context.report({ node, messageId: 'challengeServerImport', data: { source } });
					}
				}

				if (isComponentModule && isRouteImport) {
					context.report({ node, messageId: 'componentRouteImport', data: { source } });
				}

				if (isServerModule) {
					if (isComponentImport) {
						context.report({ node, messageId: 'serverComponentImport', data: { source } });
					}
					if (isRouteImport) {
						context.report({ node, messageId: 'serverImport', data: { source } });
					}
					if (isBrowserStorageImport) {
						context.report({ node, messageId: 'serverStorageImport', data: { source } });
					}
				}

				if (isApiRoute && isComponentImport) {
					context.report({ node, messageId: 'apiComponentImport', data: { source } });
				}
			}
		};
	}
};

export default projectBoundaries;

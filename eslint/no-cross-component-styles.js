/** @type {import('eslint').Rule.RuleModule} */
const noCrossComponentStyles = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Disallow cross-component and global Svelte styles'
		},
		messages: {
			globalSelector: 'Avoid :global(); use a shared stylesheet or explicit caller-owned class.',
			routeCssImport:
				'Avoid route-local CSS imports in Svelte components; move styles into the owning component.'
		},
		schema: []
	},
	create(context) {
		return {
			ImportDeclaration(node) {
				const source = typeof node.source.value === 'string' ? node.source.value : '';
				if (!source.endsWith('.css')) return;

				const filename = context.filename.replaceAll('\\', '/');
				const isSharedComponent = filename.includes('/src/lib/components/');
				const isRouteLayoutAppCss =
					filename.endsWith('/src/routes/+layout.svelte') && source === '../app.css';
				if (isSharedComponent || isRouteLayoutAppCss) return;

				if (filename.includes('/src/routes/')) {
					context.report({ node, messageId: 'routeCssImport' });
				}
			},
			/**
			 * @param {import('eslint').Rule.Node | import('svelte-eslint-parser/lib/ast/index.js').SvelteStyleElement} node
			 */
			SvelteStyleElement(node) {
				if (node.type !== 'SvelteStyleElement') {
					return;
				}

				const styleText = node.children
					.map((child) => (typeof child.value === 'string' ? child.value : ''))
					.join('');
				if (/:global\s*\(/.test(styleText)) {
					context.report({ node, messageId: 'globalSelector' });
				}
			}
		};
	}
};

export default noCrossComponentStyles;

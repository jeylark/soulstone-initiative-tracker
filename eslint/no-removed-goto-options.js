/** `goto` options that SvelteKit 3 removed. Passing one makes `goto` reject at runtime. */
const REMOVED_OPTIONS = new Set(['keepFocus', 'noScroll']);

/**
 * Returns the static name of an object property key, for identifier, string, and computed string keys.
 *
 * @param {import('estree').Property} property
 * @returns {string | undefined}
 */
function propertyName(property) {
	const { key } = property;
	if (key.type === 'Identifier' && !property.computed) return key.name;
	if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
	return undefined;
}

/** @type {import('eslint').Rule.RuleModule} */
const noRemovedGotoOptions = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Disallow goto options that SvelteKit 3 removed (keepFocus and noScroll)'
		},
		messages: {
			removedOption:
				'SvelteKit 3 removed the goto option `{{name}}` and rejects the call. Use `reset: false`, or restore focus after the navigation.'
		},
		schema: []
	},
	create(context) {
		return {
			/** @param {import('estree').CallExpression} node */
			CallExpression(node) {
				if (node.callee.type !== 'Identifier' || node.callee.name !== 'goto') return;
				const options = node.arguments[1];
				if (options?.type !== 'ObjectExpression') return;
				for (const property of options.properties) {
					if (property.type !== 'Property') continue;
					const name = propertyName(property);
					if (name && REMOVED_OPTIONS.has(name)) {
						context.report({ node: property, messageId: 'removedOption', data: { name } });
					}
				}
			}
		};
	}
};

export default noRemovedGotoOptions;

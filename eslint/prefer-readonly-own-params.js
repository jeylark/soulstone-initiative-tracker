import { ESLintUtils } from '@typescript-eslint/utils';
import {
	isTypeReadonly,
	readonlynessOptionsDefaults,
	readonlynessOptionsSchema
} from '@typescript-eslint/type-utils';

const { getParserServices } = ESLintUtils;

/**
 * ESLint rule that requires function parameters to be typed as readonly, but
 * only for function declarations and standalone function/arrow expressions
 * authored in this project.
 *
 * Unlike `@typescript-eslint/prefer-readonly-parameter-types`, this rule skips:
 * - Arrow functions and function expressions passed directly as call or
 *   constructor arguments (callbacks implementing a third-party signature).
 * - All TypeScript type-level signature nodes (`TSFunctionType`,
 *   `TSMethodSignature`, `TSCallSignatureDeclaration`,
 *   `TSConstructSignatureDeclaration`, `TSDeclareFunction`,
 *   `TSEmptyBodyFunctionExpression`).
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const preferReadonlyOwnParams = {
	meta: {
		type: 'suggestion',
		docs: {
			description:
				'Require own function declaration parameters to be typed as readonly to prevent accidental mutation of inputs'
		},
		messages: {
			shouldBeReadonly: 'Parameter should be a read only type.'
		},
		schema: [
			{
				type: 'object',
				additionalProperties: false,
				properties: {
					/** An array of type specifiers to treat as already readonly. */
					allow: {
						...readonlynessOptionsSchema.properties.allow,
						description: 'An array of type specifiers to ignore.'
					}
				}
			}
		]
	},

	create(context) {
		const options = context.options[0] ?? {};
		const allow = options.allow ?? readonlynessOptionsDefaults.allow;
		const services = getParserServices(context);

		/**
		 * Returns `true` when `node` is passed directly as an argument to a call
		 * or `new` expression, meaning it implements a third-party signature.
		 *
		 * @param {import('eslint').Rule.Node} node
		 * @returns {boolean}
		 */
		function isCallbackArgument(node) {
			const parent = node.parent;
			return (
				(parent.type === 'CallExpression' || parent.type === 'NewExpression') &&
				parent.arguments.includes(node)
			);
		}

		/**
		 * Checks each parameter of `node` and reports any that are not readonly.
		 *
		 * @param {import('eslint').Rule.Node} node
		 */
		function checkParams(node) {
			if (isCallbackArgument(node)) {
				return;
			}

			for (const param of node.params) {
				// Resolve through TSParameterProperty to the actual parameter node.
				const actualParam = param.type === 'TSParameterProperty' ? param.parameter : param;

				// Skip parameters with no explicit type annotation. Their types are
				// constrained by contextual typing (e.g. a variable declared as `Handle`)
				// rather than by the author, so enforcing readonly here is not useful.
				if (actualParam.typeAnnotation == null) {
					continue;
				}

				const type = (() => {
					if (actualParam.typeAnnotation?.typeAnnotation) {
						// Get type from annotation to preserve aliasSymbol, allowing
						// the `allow` list to match aliased types like DeepReadonly<T>.
						const checker = services.program.getTypeChecker();
						const tsTypeNode = services.esTreeNodeToTSNodeMap.get(
							actualParam.typeAnnotation.typeAnnotation
						);
						return checker.getTypeFromTypeNode(tsTypeNode);
					}
					return services.getTypeAtLocation(actualParam);
				})();

				const isReadonly = isTypeReadonly(services.program, type, {
					allow,
					treatMethodsAsReadonly: false
				});

				if (!isReadonly) {
					context.report({ node: actualParam, messageId: 'shouldBeReadonly' });
				}
			}
		}

		return {
			FunctionDeclaration: checkParams,
			ArrowFunctionExpression: checkParams,
			FunctionExpression: checkParams
		};
	}
};

export default preferReadonlyOwnParams;

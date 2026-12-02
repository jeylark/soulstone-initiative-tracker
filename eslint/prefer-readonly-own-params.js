import nodePath from 'node:path';
import { getCanonicalFileName } from '@typescript-eslint/typescript-estree';
import { ESLintUtils } from '@typescript-eslint/utils';
import ts from 'typescript';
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
 * - Parameters with no explicit type annotation (types constrained by
 *   contextual typing, e.g. a variable declared as a framework handler type).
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
		 * Returns `true` when the type annotation node refers to a type alias that
		 * matches one of the `allow` entries, checking both the alias name and its
		 * declaration source.
		 *
		 * `getTypeFromTypeNode` does not preserve `aliasSymbol` for instantiated
		 * conditional generic aliases (e.g. `DeepReadonly<Element>`). Instead, the
		 * alias is identified via `checker.getSymbolAtLocation(tsTypeNode.typeName)`,
		 * which reliably returns the alias symbol regardless of how the type is
		 * instantiated.
		 *
		 * `isTypeReadonly` from `@typescript-eslint/type-utils` passes
		 * `type.getSymbol() ?? type.aliasSymbol` to `specifierSourceMatches`,
		 * which for conditional generic aliases resolves to the structural result
		 * type's symbol rather than the alias declaration, breaking `{ from: 'file' }`
		 * matching. This helper avoids that by using the AST node's symbol directly.
		 *
		 * @param {import('typescript').TypeReferenceNode | null} tsTypeNode
		 * @param {readonly unknown[]} allowList
		 * @param {import('typescript').Program} program
		 * @returns {boolean}
		 */
		function isAllowedByAlias(tsTypeNode, allowList, program) {
			if (!tsTypeNode || !tsTypeNode.typeName) return false;

			const checker = program.getTypeChecker();
			const aliasSymbol = checker.getSymbolAtLocation(tsTypeNode.typeName);
			if (!aliasSymbol) return false;

			const aliasName = aliasSymbol.getName();

			// Follow through re-export aliases to reach the original declaration file.
			// getSymbolAtLocation returns the import/re-export symbol when the type is
			// accessed via a barrel; getAliasedSymbol resolves to the original declaration.
			const resolvedSymbol =
				aliasSymbol.flags & ts.SymbolFlags.Alias
					? checker.getAliasedSymbol(aliasSymbol)
					: aliasSymbol;

			const cwd = getCanonicalFileName(program.getCurrentDirectory());
			const declarationFiles = (resolvedSymbol.getDeclarations() ?? []).map((d) =>
				getCanonicalFileName(d.getSourceFile().fileName)
			);

			return allowList.some((specifier) => {
				if (typeof specifier === 'string') {
					return aliasName === specifier;
				}
				if (specifier.from !== 'file') {
					// 'lib' and 'package' cases are handled correctly by isTypeReadonly.
					return false;
				}
				if (aliasName !== specifier.name) return false;
				if (specifier.path == null) {
					return declarationFiles.some((f) => f.startsWith(cwd));
				}
				const absolutePath = getCanonicalFileName(
					nodePath.join(program.getCurrentDirectory(), specifier.path)
				);
				return declarationFiles.some((f) => f === absolutePath);
			});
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

				const checker = services.program.getTypeChecker();
				const tsTypeNode = actualParam.typeAnnotation?.typeAnnotation
					? services.esTreeNodeToTSNodeMap.get(actualParam.typeAnnotation.typeAnnotation)
					: null;

				// Check alias-based allow entries via the AST type-reference node before
				// calling isTypeReadonly. getTypeFromTypeNode does not preserve aliasSymbol
				// for instantiated conditional generics, so we look up the alias symbol via
				// checker.getSymbolAtLocation on the type reference name instead.
				if (isAllowedByAlias(tsTypeNode, allow, services.program)) {
					continue;
				}

				const type = tsTypeNode
					? checker.getTypeFromTypeNode(tsTypeNode)
					: services.getTypeAtLocation(actualParam);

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

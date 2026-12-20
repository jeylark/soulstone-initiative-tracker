import nodePath from 'node:path';

const fileTypes = [
	{
		extension: '.js',
		suffixes: ['.spec', '.test', '.config'],
		pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u,
		messageId: 'kebabCase'
	},
	{
		extension: '.ts',
		suffixes: [
			'.integration.spec',
			'.server.spec',
			'.client.spec',
			'.spec',
			'.test',
			'.svelte',
			'.config',
			'.d',
			'.server',
			'.client'
		],
		pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u,
		messageId: 'kebabCase'
	},
	{
		extension: '.svelte',
		suffixes: ['.spec', '.fixture'],
		pattern: /^(?!.*[A-Z]{2,})[A-Z][A-Za-z0-9]*$/u,
		messageId: 'pascalCase'
	}
];

/** @param {string} filename */
function getFileType(filename) {
	const normalizedFilename = filename.replaceAll('\\', '/');
	const basename = nodePath.posix.basename(normalizedFilename);
	if (basename.startsWith('+')) return undefined;

	const fileType = fileTypes.find((type) => basename.toLowerCase().endsWith(type.extension));
	if (!fileType) return undefined;

	const extension = basename.slice(-fileType.extension.length);
	let name = basename.slice(0, -fileType.extension.length);
	const suffix = fileType.suffixes.find((candidate) => name.toLowerCase().endsWith(candidate));
	const suffixIsCorrect = !suffix || name.endsWith(suffix);
	if (suffix) name = name.slice(0, -suffix.length);

	return { fileType, name, extension, suffixIsCorrect };
}

/** @type {import('eslint').Rule.RuleModule} */
const fileNameCasing = {
	meta: {
		type: 'problem',
		docs: {
			description: 'Enforce kebab-case JavaScript/TypeScript and PascalCase Svelte filenames'
		},
		messages: {
			kebabCase: 'Filename "{{filename}}" must use kebab-case.',
			pascalCase: 'Filename "{{filename}}" must use PascalCase.'
		},
		schema: []
	},
	create(context) {
		return {
			Program(node) {
				const fileType = getFileType(context.filename);
				if (
					!fileType ||
					(fileType.extension === fileType.fileType.extension &&
						fileType.suffixIsCorrect &&
						fileType.fileType.pattern.test(fileType.name))
				) {
					return;
				}

				context.report({
					node,
					messageId: fileType.fileType.messageId,
					data: { filename: nodePath.basename(context.filename) }
				});
			}
		};
	}
};

export default fileNameCasing;

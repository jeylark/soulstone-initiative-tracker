export default function createFileName(challengeName: string): string {
	const slug = challengeName
		.normalize('NFKD')
		.replace(/[^\w\s-]/g, '')
		.trim()
		.replace(/[\s_-]+/g, '-')
		.toLowerCase();
	return `${slug || 'challenge'}.json`;
}

import type { DeepReadonly } from '#lib/common';
import ChallengeJsonFileError from './challenge-json-file-error';

const GZIP_MAGIC_BYTES = [0x1f, 0x8b];

function transformBody(
	source: string | DeepReadonly<Uint8Array<ArrayBuffer>>,
	transform: DeepReadonly<ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>>
): ReadableStream<Uint8Array> {
	const body = new Response(source).body;
	if (!body) throw new Error('Unable to stream the file contents.');
	return body.pipeThrough(transform);
}

export default async function readFile(file: Readonly<File>): Promise<string> {
	try {
		const bytes = new Uint8Array(await file.arrayBuffer());
		const isGzip = GZIP_MAGIC_BYTES.every((byte, index) => bytes[index] === byte);
		if (!isGzip) return new TextDecoder().decode(bytes);
		if (typeof DecompressionStream === 'undefined') {
			throw new Error('Decompression is not supported by this browser.');
		}
		const stream = transformBody(bytes, new DecompressionStream('gzip'));
		return await new Response(stream).text();
	} catch (cause) {
		throw new ChallengeJsonFileError(
			'file-read-failed',
			'Unable to read the selected challenge file.',
			[],
			cause
		);
	}
}

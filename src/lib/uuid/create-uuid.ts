import type { UUID as Uuid } from 'node:crypto';

/**
 * Creates a random UUID for a new challenge-library entity.
 * @returns A cryptographically random UUID.
 */

export default function createUuid(): Uuid {
	return globalThis.crypto.randomUUID() as Uuid;
}

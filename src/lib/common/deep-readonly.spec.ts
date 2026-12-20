import { describe, expect, expectTypeOf, it } from 'vitest';
import type { DeepReadonly } from './deep-readonly';

describe('DeepReadonly', () => {
	it('recursively marks object properties and arrays readonly', () => {
		type Input = {
			name: string;
			nested: { values: number[] };
		};
		type Expected = {
			readonly name: string;
			readonly nested: { readonly values: readonly number[] };
		};

		expectTypeOf<DeepReadonly<Input>>().toEqualTypeOf<Expected>();

		const value: DeepReadonly<Input> = {
			name: 'Aria',
			nested: { values: [1, 2] }
		};
		expect(value.nested.values).toEqual([1, 2]);
	});
});

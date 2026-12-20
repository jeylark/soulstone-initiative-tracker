/**
 * Recursively marks a value and its nested properties as readonly.
 * @typeParam T Type whose nested properties should be readonly.
 */
type DeepReadonly<T> = T extends (...args: never[]) => unknown
	? T
	: T extends readonly unknown[]
		? {
				readonly [P in keyof T]: DeepReadonly<T[P]>;
			}
		: T extends object
			? {
					readonly [P in keyof T]: DeepReadonly<T[P]>;
				}
			: T;

export type { DeepReadonly as default };

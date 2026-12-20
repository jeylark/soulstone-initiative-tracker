function areStoredValuesEqual(
	left: unknown,
	right: unknown,
	leftSeen = new WeakMap<object, object>(),
	rightSeen = new WeakMap<object, object>()
): boolean {
	if (Object.is(left, right)) return true;
	if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null)
		return false;
	if (left instanceof Date || right instanceof Date) {
		return (
			left instanceof Date && right instanceof Date && Object.is(left.getTime(), right.getTime())
		);
	}
	if (Array.isArray(left) !== Array.isArray(right)) return false;
	if (
		!Array.isArray(left) &&
		(Object.getPrototypeOf(left) !== Object.prototype ||
			Object.getPrototypeOf(right) !== Object.prototype)
	)
		return false;
	const previousRight = leftSeen.get(left);
	const previousLeft = rightSeen.get(right);
	if (previousRight || previousLeft) return previousRight === right && previousLeft === left;
	leftSeen.set(left, right);
	rightSeen.set(right, left);
	const leftKeys = Object.keys(left);
	const rightKeys = Object.keys(right);
	if (leftKeys.length !== rightKeys.length) return false;
	if (Array.isArray(left) && Array.isArray(right) && left.length !== right.length) return false;
	return leftKeys.every(
		(key) =>
			Object.hasOwn(right, key) &&
			areStoredValuesEqual(Reflect.get(left, key), Reflect.get(right, key), leftSeen, rightSeen)
	);
}

export default areStoredValuesEqual;

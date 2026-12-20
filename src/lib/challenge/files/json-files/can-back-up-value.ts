export default function canBackUpValue(
	value: unknown,
	key: string,
	ancestors: Set<object>
): boolean {
	if (typeof value === 'string') {
		if (key !== 'createdAt' && key !== 'updatedAt') return true;
		const date = new Date(value);
		return !Number.isFinite(date.getTime()) || date.toISOString() !== value;
	}
	if (value === null || typeof value === 'boolean') return true;
	if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0);
	if (value instanceof Date)
		return (key === 'createdAt' || key === 'updatedAt') && Number.isFinite(value.getTime());
	if (typeof value !== 'object' || ancestors.has(value)) return false;
	if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return false;
	ancestors.add(value);
	const keys = Object.keys(value);
	const isCompleteArray =
		!Array.isArray(value) ||
		(keys.length === value.length && keys.every((childKey, index) => childKey === String(index)));
	const isValid =
		isCompleteArray &&
		keys.every((childKey) => canBackUpValue(Reflect.get(value, childKey), childKey, ancestors));
	ancestors.delete(value);
	return isValid;
}

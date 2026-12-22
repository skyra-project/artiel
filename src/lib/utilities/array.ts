import { random } from '#lib/utilities/utils';

export function arrayWith<const T>(length: number, cb: (index: number) => T): T[] {
	const array = [];
	for (let i = 0; i < length; ++i) array.push(cb(i));
	return array;
}

export function shuffle<const T>(values: readonly T[]): T[] {
	const array = [...values];
	for (let i = array.length - 1; i > 0; --i) {
		const j = random(i + 1);
		[array[i], array[j]] = [array[j], array[i]];
	}

	return array;
}

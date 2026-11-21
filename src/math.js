// minimal column-major 4x4 matrix helpers (matches the layout WebGL expects)

export function identity() {
	return new Float32Array([
		1, 0, 0, 0,
		0, 1, 0, 0,
		0, 0, 1, 0,
		0, 0, 0, 1
	]);
}

export function multiply(a, b) {
	const out = new Float32Array(16);

	for (let column = 0; column < 4; column++) {
		for (let row = 0; row < 4; row++) {
			let sum = 0;

			for (let k = 0; k < 4; k++) {
				sum += a[k * 4 + row] * b[column * 4 + k];
			}

			out[column * 4 + row] = sum;
		}
	}

	return out;
}

export function perspective(fieldOfView, aspect, near, far) {
	const f = 1 / Math.tan(fieldOfView / 2);
	const rangeInverse = 1 / (near - far);

	return new Float32Array([
		f / aspect, 0, 0, 0,
		0, f, 0, 0,
		0, 0, (near + far) * rangeInverse, -1,
		0, 0, 2 * near * far * rangeInverse, 0
	]);
}

export function translation(x, y, z) {
	const out = identity();
	out[12] = x;
	out[13] = y;
	out[14] = z;

	return out;
}

export function rotationX(angle) {
	const c = Math.cos(angle);
	const s = Math.sin(angle);

	return new Float32Array([
		1, 0, 0, 0,
		0, c, s, 0,
		0, -s, c, 0,
		0, 0, 0, 1
	]);
}

export function rotationY(angle) {
	const c = Math.cos(angle);
	const s = Math.sin(angle);

	return new Float32Array([
		c, 0, -s, 0,
		0, 1, 0, 0,
		s, 0, c, 0,
		0, 0, 0, 1
	]);
}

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

// translation, then rotation (unit quaternion x, y, z, w), then scale, the way gltf nodes store their transform
export function compose([tx, ty, tz], [x, y, z, w], [sx, sy, sz]) {
	return new Float32Array([
		(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
		2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
		2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
		tx, ty, tz, 1
	]);
}

// determinant of the upper left 3x3 part, negative when the matrix mirrors
export function determinant3(m) {
	return m[0] * (m[5] * m[10] - m[9] * m[6])
		- m[4] * (m[1] * m[10] - m[9] * m[2])
		+ m[8] * (m[1] * m[6] - m[5] * m[2]);
}

// inverse transpose of the upper left 3x3 part as a column-major 3x3 matrix, keeps normals perpendicular under non-uniform scaling
export function normalMatrix(m) {
	const determinant = determinant3(m) || 1;

	// the inverse is the transposed cofactor matrix divided by the determinant, transposing it again leaves the cofactors
	return new Float32Array([
		(m[5] * m[10] - m[6] * m[9]) / determinant,
		(m[6] * m[8] - m[4] * m[10]) / determinant,
		(m[4] * m[9] - m[5] * m[8]) / determinant,
		(m[2] * m[9] - m[1] * m[10]) / determinant,
		(m[0] * m[10] - m[2] * m[8]) / determinant,
		(m[1] * m[8] - m[0] * m[9]) / determinant,
		(m[1] * m[6] - m[2] * m[5]) / determinant,
		(m[2] * m[4] - m[0] * m[6]) / determinant,
		(m[0] * m[5] - m[1] * m[4]) / determinant
	]);
}

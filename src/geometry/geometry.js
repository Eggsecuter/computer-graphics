// CPU side vertex data, triangles are wound counter-clockwise when seen from the outside
export class Geometry {
	positions = [];
	normals = [];
	texcoords = [];
	indices = [];

	get vertexCount() {
		return this.positions.length / 3;
	}

	addVertex(position, normal, texcoord = [0, 0]) {
		this.positions.push(...position);
		this.normals.push(...normal);
		this.texcoords.push(...texcoord);

		return this.vertexCount - 1;
	}

	addTriangle(a, b, c) {
		this.indices.push(a, b, c);
	}

	addQuad(a, b, c, d) {
		this.addTriangle(a, b, c);
		this.addTriangle(a, c, d);
	}
}

// centers the geometries together at the origin and scales them to fit into a sphere with the given radius
export function fit(geometries, radius = 1) {
	const minimum = [Infinity, Infinity, Infinity];
	const maximum = [-Infinity, -Infinity, -Infinity];

	for (const geometry of geometries) {
		for (let index = 0; index < geometry.positions.length; index++) {
			const axis = index % 3;

			minimum[axis] = Math.min(minimum[axis], geometry.positions[index]);
			maximum[axis] = Math.max(maximum[axis], geometry.positions[index]);
		}
	}

	const center = minimum.map((value, axis) => (value + maximum[axis]) / 2);

	let largestDistance = 0;

	for (const geometry of geometries) {
		for (let index = 0; index < geometry.positions.length; index += 3) {
			const x = geometry.positions[index] - center[0];
			const y = geometry.positions[index + 1] - center[1];
			const z = geometry.positions[index + 2] - center[2];

			largestDistance = Math.max(largestDistance, Math.hypot(x, y, z));
		}
	}

	const scale = largestDistance > 0 ? radius / largestDistance : 1;

	for (const geometry of geometries) {
		for (let index = 0; index < geometry.positions.length; index++) {
			geometry.positions[index] = (geometry.positions[index] - center[index % 3]) * scale;
		}
	}
}

import { Material } from './material.js';
import { Mesh } from './mesh.js';

// a model is a list of parts, each with its own geometry and material
export class Model {
	#gl;
	#opaqueParts;
	#blendedParts;

	constructor(gl, parts) {
		this.#gl = gl;

		const gpuParts = parts.map(({ geometry, material }) => ({
			mesh: new Mesh(gl, geometry),
			material: new Material(gl, material),
			center: boundingBoxCenter(geometry.positions)
		}));

		this.#opaqueParts = gpuParts.filter(part => !part.material.blended);
		this.#blendedParts = gpuParts.filter(part => part.material.blended);
	}

	// the model view matrix is needed to sort the blended parts by their distance to the camera
	draw(program, modelView) {
		const gl = this.#gl;

		for (const part of this.#opaqueParts) {
			part.material.apply(program);
			part.mesh.draw();
		}

		if (!this.#blendedParts.length) {
			return;
		}

		// blending mixes with what's already drawn, so transparent parts come last and back to front
		// the camera looks down -z, the furthest part has the smallest view space z
		const viewDepth = ([x, y, z]) => modelView[2] * x + modelView[6] * y + modelView[10] * z + modelView[14];
		const sorted = [...this.#blendedParts].sort((a, b) => viewDepth(a.center) - viewDepth(b.center));

		// the alpha channel is kept at 1, otherwise the page behind the canvas would shine through
		gl.enable(gl.BLEND);
		gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

		// transparent parts are tested against the depth buffer but don't write to it, so they don't hide each other
		gl.depthMask(false);

		for (const part of sorted) {
			part.material.apply(program);
			part.mesh.draw();
		}

		gl.depthMask(true);
		gl.disable(gl.BLEND);
	}
}

function boundingBoxCenter(positions) {
	const minimum = [Infinity, Infinity, Infinity];
	const maximum = [-Infinity, -Infinity, -Infinity];

	for (let index = 0; index < positions.length; index++) {
		minimum[index % 3] = Math.min(minimum[index % 3], positions[index]);
		maximum[index % 3] = Math.max(maximum[index % 3], positions[index]);
	}

	return minimum.map((value, axis) => (value + maximum[axis]) / 2);
}

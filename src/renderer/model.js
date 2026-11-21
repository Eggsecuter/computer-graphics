import { Material } from './material.js';
import { Mesh } from './mesh.js';

// a model is a list of parts, each with its own geometry and material
export class Model {
	#parts;

	constructor(gl, parts) {
		this.#parts = parts.map(({ geometry, material }) => ({
			mesh: new Mesh(gl, geometry),
			material: new Material(gl, material)
		}));
	}

	get materialNames() {
		return this.#parts.map(part => part.material.name);
	}

	draw(program) {
		for (const part of this.#parts) {
			part.material.apply(program);
			part.mesh.draw();
		}
	}
}

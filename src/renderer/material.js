import { loadTexture, whiteTexture } from './texture.js';

// texture units the maps are bound to
const diffuseMapUnit = 0;
const emissiveMapUnit = 1;

// must match the alpha modes in the fragment shader
const alphaModes = { OPAQUE: 0, MASK: 1, BLEND: 2 };

// gpu side of a material description (see src/geometry/glb.js)
export class Material {
	#gl;
	#diffuseMap;
	#emissiveMap;

	constructor(gl, {
		name = 'default',
		diffuse = [0.8, 0.8, 0.8],
		specular = [0.5, 0.5, 0.5],
		emissive = [0, 0, 0],
		shininess = 32,
		diffuseMap = null,
		emissiveMap = null,
		opacity = 1,
		alphaMode = 'OPAQUE',
		alphaCutoff = 0.5,
		doubleSided = false
	} = {}) {
		this.#gl = gl;

		this.name = name;
		this.diffuse = diffuse;
		this.specular = specular;
		this.emissive = emissive;
		this.doubleSided = doubleSided;
		this.opacity = opacity;
		this.alphaCutoff = alphaCutoff;

		if (!(alphaMode in alphaModes)) {
			console.warn(`material ${name} has unknown alpha mode ${alphaMode}, drawing it opaque`);
			alphaMode = 'OPAQUE';
		}

		this.alphaMode = alphaMode;

		// pow(x, 0) is undefined in glsl
		this.shininess = Math.max(shininess, 1);

		this.#diffuseMap = diffuseMap ? loadTexture(gl, diffuseMap) : whiteTexture(gl);
		this.#emissiveMap = emissiveMap ? loadTexture(gl, emissiveMap) : whiteTexture(gl);
	}

	// blended materials have to be drawn after the opaque ones, see Model.draw
	get blended() {
		return this.alphaMode == 'BLEND';
	}

	apply(program) {
		const gl = this.#gl;

		// back faces of single sided materials are hidden by the rest of the model, culling them saves work
		if (this.doubleSided) {
			gl.disable(gl.CULL_FACE);
		} else {
			gl.enable(gl.CULL_FACE);
		}

		program.setVector3('uMaterial.diffuse', this.diffuse);
		program.setVector3('uMaterial.specular', this.specular);
		program.setVector3('uMaterial.emissive', this.emissive);
		program.setFloat('uMaterial.shininess', this.shininess);
		program.setFloat('uMaterial.opacity', this.opacity);
		program.setInt('uMaterial.alphaMode', alphaModes[this.alphaMode]);
		program.setFloat('uMaterial.alphaCutoff', this.alphaCutoff);

		gl.activeTexture(gl.TEXTURE0 + diffuseMapUnit);
		gl.bindTexture(gl.TEXTURE_2D, this.#diffuseMap);
		program.setInt('uMaterial.diffuseMap', diffuseMapUnit);

		gl.activeTexture(gl.TEXTURE0 + emissiveMapUnit);
		gl.bindTexture(gl.TEXTURE_2D, this.#emissiveMap);
		program.setInt('uMaterial.emissiveMap', emissiveMapUnit);
	}
}

import { loadTexture, whiteTexture } from './texture.js';

// texture unit the diffuse map is bound to
const diffuseMapUnit = 0;

// gpu side of a material description (see src/materials/mtl.js)
export class Material {
	#gl;
	#diffuseMap;

	constructor(gl, {
		name = 'default',
		diffuse = [0.8, 0.8, 0.8],
		specular = [0.5, 0.5, 0.5],
		emissive = [0, 0, 0],
		shininess = 32,
		diffuseMap = null
	} = {}) {
		this.#gl = gl;

		this.name = name;
		this.diffuse = diffuse;
		this.specular = specular;
		this.emissive = emissive;

		// pow(x, 0) is undefined in glsl, mtl files may contain Ns 0
		this.shininess = Math.max(shininess, 1);

		this.#diffuseMap = diffuseMap ? loadTexture(gl, diffuseMap) : whiteTexture(gl);
	}

	apply(program) {
		const gl = this.#gl;

		program.setVector3('uMaterial.diffuse', this.diffuse);
		program.setVector3('uMaterial.specular', this.specular);
		program.setVector3('uMaterial.emissive', this.emissive);
		program.setFloat('uMaterial.shininess', this.shininess);

		gl.activeTexture(gl.TEXTURE0 + diffuseMapUnit);
		gl.bindTexture(gl.TEXTURE_2D, this.#diffuseMap);
		program.setInt('uMaterial.diffuseMap', diffuseMapUnit);
	}
}

// must match the layout locations in the vertex shaders
export const attributeLocations = {
	position: 0,
	normal: 1,
	texcoord: 2
};

// uploads a geometry to the GPU, independent of the shader program used to draw it
export class Mesh {
	#gl;
	#vertexArray;
	#indexCount;

	constructor(gl, geometry) {
		this.#gl = gl;
		this.#indexCount = geometry.indices.length;

		this.#vertexArray = gl.createVertexArray();
		gl.bindVertexArray(this.#vertexArray);

		this.#createAttributeBuffer(attributeLocations.position, geometry.positions, 3);
		this.#createAttributeBuffer(attributeLocations.normal, geometry.normals, 3);
		this.#createAttributeBuffer(attributeLocations.texcoord, geometry.texcoords, 2);

		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geometry.indices), gl.STATIC_DRAW);

		gl.bindVertexArray(null);
	}

	draw() {
		const gl = this.#gl;

		gl.bindVertexArray(this.#vertexArray);
		gl.drawElements(gl.TRIANGLES, this.#indexCount, gl.UNSIGNED_INT, 0);
		gl.bindVertexArray(null);
	}

	#createAttributeBuffer(location, data, size) {
		const gl = this.#gl;

		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);

		gl.enableVertexAttribArray(location);
		gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
	}
}

async function loadText(url) {
	const response = await fetch(url);

	if (!response.ok) {
		throw new Error(`could not load ${url}: ${response.status}`);
	}

	return response.text();
}

function compileShader(gl, type, source, url) {
	const shader = gl.createShader(type);
	gl.shaderSource(shader, source);
	gl.compileShader(shader);

	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		const log = gl.getShaderInfoLog(shader);
		gl.deleteShader(shader);

		throw new Error(`compiling ${url} failed:\n${log}`);
	}

	return shader;
}

export class ShaderProgram {
	#gl;
	#program;
	#uniformLocations = new Map();

	static async load(gl, vertexUrl, fragmentUrl) {
		const [vertexSource, fragmentSource] = await Promise.all([loadText(vertexUrl), loadText(fragmentUrl)]);

		return new ShaderProgram(gl, vertexSource, fragmentSource, { vertexUrl, fragmentUrl });
	}

	constructor(gl, vertexSource, fragmentSource, { vertexUrl = 'vertex shader', fragmentUrl = 'fragment shader' } = {}) {
		this.#gl = gl;
		this.#program = gl.createProgram();

		const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource, vertexUrl);
		const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource, fragmentUrl);

		gl.attachShader(this.#program, vertexShader);
		gl.attachShader(this.#program, fragmentShader);
		gl.linkProgram(this.#program);

		// the shaders are part of the program now and no longer needed on their own
		gl.deleteShader(vertexShader);
		gl.deleteShader(fragmentShader);

		if (!gl.getProgramParameter(this.#program, gl.LINK_STATUS)) {
			throw new Error(`linking ${vertexUrl} and ${fragmentUrl} failed:\n${gl.getProgramInfoLog(this.#program)}`);
		}
	}

	use() {
		this.#gl.useProgram(this.#program);
	}

	setInt(name, value) {
		this.#gl.uniform1i(this.#location(name), value);
	}

	setFloat(name, value) {
		this.#gl.uniform1f(this.#location(name), value);
	}

	setVector2(name, value) {
		this.#gl.uniform2fv(this.#location(name), value);
	}

	// also takes a flat array to set a vec3[] uniform
	setVector3(name, value) {
		this.#gl.uniform3fv(this.#location(name), value);
	}

	setMatrix4(name, value) {
		this.#gl.uniformMatrix4fv(this.#location(name), false, value);
	}

	// uniforms the shader doesn't use resolve to null, which WebGL silently ignores
	#location(name) {
		if (!this.#uniformLocations.has(name)) {
			this.#uniformLocations.set(name, this.#gl.getUniformLocation(this.#program, name));
		}

		return this.#uniformLocations.get(name);
	}
}

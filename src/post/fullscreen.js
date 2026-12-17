import { ShaderProgram } from '../renderer/shader-program.js';

const vertexUrl = new URL('../shaders/post/fullscreen.vert.glsl', import.meta.url);

// every pass shares the fullscreen triangle vertex shader, which provides vUv
export function loadFullscreenProgram(gl, fragmentUrl) {
	return ShaderProgram.load(gl, vertexUrl, fragmentUrl);
}

// draws a triangle covering the whole output, expects the state PostProcessor.render sets up (no depth test, no culling, a vertex array bound)
// inputs: sampler uniform name → render target or texture, bound to texture units 0, 1, ... in order
// uResolution is the size of the output in pixels, setUniforms sets the rest while the program is in use
export function drawFullscreen(gl, program, output, inputs, setUniforms = () => {}) {
	output.bind();
	program.use();

	// units are always activated explicitly: the materials leave a different unit active after drawing
	Object.entries(inputs).forEach(([uniform, source], unit) => {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, source instanceof WebGLTexture ? source : source.texture);
		program.setInt(uniform, unit);
	});

	program.setVector2('uResolution', [output.width, output.height]);
	setUniforms(program);

	gl.drawArrays(gl.TRIANGLES, 0, 3);
}

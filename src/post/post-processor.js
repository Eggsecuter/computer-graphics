import { RenderTarget } from '../renderer/render-target.js';
import { ShaderProgram } from '../renderer/shader-program.js';

const vertexUrl = new URL('../shaders/post/fullscreen.vert.glsl', import.meta.url);

export class PostProcessor {
	#gl;
	#programs;
	#targets;
	#vertexArray;

	effects;

	// loads the program of every effect, they all share the fullscreen vertex shader
	static async load(gl, effects) {
		const programs = await Promise.all(effects.map(effect => ShaderProgram.load(gl, vertexUrl, effect.fragment)));

		return new PostProcessor(gl, effects, programs);
	}

	constructor(gl, effects, programs) {
		this.#gl = gl;
		this.effects = effects;
		this.#programs = new Map(effects.map((effect, index) => [effect, programs[index]]));

		// the scene is drawn into the first one, then the effects alternate between them:
		// effect 1 reads 0 and writes 1, effect 2 reads 1 and writes 0, ...
		// only the scene needs depth, but both need to be the same size
		this.#targets = [new RenderTarget(gl, { depth: true }), new RenderTarget(gl)];

		// the fullscreen triangle has no attributes, but drawing still needs a vertex array bound
		this.#vertexArray = gl.createVertexArray();
	}

	resize(width, height) {
		for (const target of this.#targets) {
			target.resize(width, height);
		}
	}

	// everything drawn afterwards is the input of the first effect
	beginScene() {
		this.#targets[0].bind();
	}

	// runs every enabled effect in order, the last one draws to the canvas
	render(context = {}) {
		const gl = this.#gl;
		const effects = this.effects.filter(effect => effect.enabled);
		let [input, output] = this.#targets;

		// nothing to do, copy the scene to the canvas as is
		if (!effects.length) {
			gl.bindFramebuffer(gl.READ_FRAMEBUFFER, input.framebuffer);
			gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
			gl.blitFramebuffer(0, 0, input.width, input.height, 0, 0, input.width, input.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

			return;
		}

		// a single triangle covering the screen, nothing to sort or hide
		gl.disable(gl.DEPTH_TEST);
		gl.disable(gl.CULL_FACE);

		gl.bindVertexArray(this.#vertexArray);

		// unit 0 explicitly: the materials leave a different unit active after drawing
		gl.activeTexture(gl.TEXTURE0);

		effects.forEach((effect, index) => {
			if (index == effects.length - 1) {
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				gl.viewport(0, 0, input.width, input.height);
			} else {
				output.bind();
			}

			const program = this.#programs.get(effect);
			program.use();

			gl.bindTexture(gl.TEXTURE_2D, input.texture);
			program.setInt('uInput', 0);
			program.setVector2('uResolution', [input.width, input.height]);

			effect.setUniforms(program, context);

			gl.drawArrays(gl.TRIANGLES, 0, 3);

			// what was just written is the input of the next effect
			[input, output] = [output, input];
		});

		gl.bindVertexArray(null);
	}
}

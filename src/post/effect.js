import { drawFullscreen, loadFullscreenProgram } from './fullscreen.js';

// a step of the post processing chain: reads the previous result and writes its own
// by default a single fullscreen pass with the previous result as uInput, effects that need more passes override load and render
export class Effect {
	name;
	fragment;
	enabled;

	// uniform name → { label, value, min, max, step, pixels? }, min/max/step are for the ui
	parameters;

	// false: reads and writes display colors (gamma encoded, 0 to 1, what the screen shows)
	// true: reads and writes linear colors (light, can be above 1), e.g. to add light like bloom does
	// the post processor converts between the two where needed
	linear;

	#program;

	constructor({ name, fragment, enabled = false, parameters = {}, linear = false }) {
		this.name = name;
		this.fragment = fragment;
		this.enabled = enabled;
		this.parameters = parameters;
		this.linear = linear;
	}

	// called once before the first frame
	async load(gl) {
		this.#program = await loadFullscreenProgram(gl, this.fragment);
	}

	// input is a RenderTarget, output a RenderTarget or the CanvasTarget, both have the same size
	// context: what main passes on (time, camera) and the scene's depth and normal textures (scene.depth, scene.normals)
	render(gl, input, output, context) {
		drawFullscreen(gl, this.#program, output, this.inputs(input, context), program => this.setUniforms(program, context));
	}

	// the textures the shader reads, as sampler uniform name → render target or texture
	// effects that read more than the previous result, e.g. the scene's depth, override this
	inputs(input, context) {
		return { uInput: input };
	}

	// every parameter is a float uniform by default, effects that need more (other types, derived values) override this
	setUniforms(program, context) {
		for (const [uniform, parameter] of Object.entries(this.parameters)) {
			program.setFloat(uniform, parameter.pixels ? toCanvasPixels(parameter.value) : parameter.value);
		}
	}
}

// the size is set in css pixels so blocks look the same on every screen, the canvas has devicePixelRatio times as many pixels
// rounded, because with e.g. 7.5 pixels the blocks would alternate between 7 and 8 pixels wide
function toCanvasPixels(value) {
	return Math.max(1, Math.round(value * devicePixelRatio));
}

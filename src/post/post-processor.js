import { CanvasTarget, linearFormat, RenderTarget } from '../renderer/render-target.js';
import { Effect } from './effect.js';
import { ToneMapping } from './tone-mapping.js';

export class PostProcessor {
	#gl;
	#targets;
	#canvas;
	#vertexArray;
	#linearize;

	effects;

	// converts the linear scene for the screen, its settings are shown in the ui
	toneMapping = new ToneMapping();

	// loads the programs of every effect and of the conversions between linear and display colors
	static async load(gl, effects) {
		const postProcessor = new PostProcessor(gl, effects);

		await Promise.all([...effects, postProcessor.toneMapping, postProcessor.#linearize].map(effect => effect.load(gl)));

		return postProcessor;
	}

	constructor(gl, effects) {
		this.#gl = gl;
		this.effects = effects;

		this.#linearize = new Effect({
			name: 'Linearize',
			fragment: new URL('../shaders/post/linearize.frag.glsl', import.meta.url),
			linear: true
		});

		// two targets per kind of color, the effects alternate between them: one is read while the other is written
		// the scene is drawn into the first linear one, it's the only one that needs depth
		const format = linearFormat(gl);

		this.#targets = {
			linear: [new RenderTarget(gl, { depth: true, format }), new RenderTarget(gl, { format })],
			display: [new RenderTarget(gl), new RenderTarget(gl)]
		};

		this.#canvas = new CanvasTarget(gl);

		// the fullscreen triangle has no attributes, but drawing still needs a vertex array bound
		this.#vertexArray = gl.createVertexArray();
	}

	resize(width, height) {
		for (const target of [...this.#targets.linear, ...this.#targets.display]) {
			target.resize(width, height);
		}

		this.#canvas.resize(width, height);
	}

	// everything drawn afterwards is the input of the first effect, in linear colors
	beginScene() {
		this.#targets.linear[0].bind();
	}

	// runs every enabled effect in order, the last step draws to the canvas
	render(context = {}) {
		const gl = this.#gl;
		const steps = this.#steps();
		let input = this.#targets.linear[0];

		// fullscreen triangles, nothing to sort or hide
		gl.disable(gl.DEPTH_TEST);
		gl.disable(gl.CULL_FACE);

		gl.bindVertexArray(this.#vertexArray);

		steps.forEach((effect, index) => {
			const output = index == steps.length - 1
				? this.#canvas
				: this.#targets[effect.linear ? 'linear' : 'display'].find(target => target != input);

			effect.render(gl, input, output, context);

			// what was just written is the input of the next effect
			input = output;
		});

		gl.bindVertexArray(null);
	}

	// the enabled effects with conversions where the kind of color changes:
	// tone mapping from linear to display colors, linearize back, and tone mapping at the end, since the screen shows display colors
	#steps() {
		const steps = [];

		// the scene is drawn in linear colors
		let linear = true;

		for (const effect of this.effects.filter(effect => effect.enabled)) {
			if (effect.linear != linear) {
				steps.push(linear ? this.toneMapping : this.#linearize);
			}

			steps.push(effect);
			linear = effect.linear;
		}

		if (linear) {
			steps.push(this.toneMapping);
		}

		return steps;
	}
}

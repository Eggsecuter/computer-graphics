// a fullscreen pass: reads the previous result as uInput and writes its own
export class Effect {
	name;
	fragment;
	enabled;

	// uniform name → { label, value, min, max, step, pixels? }, min/max/step are for the ui
	parameters;

	constructor({ name, fragment, enabled = false, parameters = {} }) {
		this.name = name;
		this.fragment = fragment;
		this.enabled = enabled;
		this.parameters = parameters;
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

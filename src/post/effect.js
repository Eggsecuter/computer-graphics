// a fullscreen pass: reads the previous result as uInput and writes its own
export class Effect {
	name;
	fragment;
	enabled;

	// uniform name → { label, value, min, max, step }, min/max/step are for the ui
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
			program.setFloat(uniform, parameter.value);
		}
	}
}

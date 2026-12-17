import { Effect } from './effect.js';

// converts linear colors to display colors, always runs where the chain switches from linear to display colors
// disabled, colors above 1 are clipped, enabled, they are compressed smoothly (tone mapping) after scaling by the exposure
export class ToneMapping extends Effect {
	constructor() {
		super({
			name: 'Tone Mapping',
			fragment: new URL('../shaders/post/tone-mapping.frag.glsl', import.meta.url),
			enabled: true,
			parameters: {
				uExposure: { label: 'Exposure', value: 0, min: -3, max: 3, step: 0.1 }
			}
		});
	}

	setUniforms(program, context) {
		super.setUniforms(program, context);
		program.setInt('uToneMapping', Number(this.enabled));
	}
}

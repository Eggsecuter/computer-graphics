import { Effect } from '../effect.js';

export class PixelateEffect extends Effect {
	constructor() {
		super({
			name: 'Pixelate',
			fragment: new URL('../../shaders/post/pixelate.frag.glsl', import.meta.url),
			parameters: {
				uPixelSize: { label: 'Pixel Size', value: 8, min: 1, max: 64, step: 1 },
				uSamples: { label: 'Smoothing', value: 1, min: 1, max: 4, step: 1 }
			}
		})
	}

	setUniforms(program, context) {
		super.setUniforms(program, context);

		// the size is set in css pixels so blocks look the same on every screen, the canvas has devicePixelRatio times as many pixels
		// rounded, because with e.g. 7.5 pixels the blocks would alternate between 7 and 8 pixels wide
		program.setFloat('uPixelSize', Math.max(1, Math.round(this.parameters.uPixelSize.value * devicePixelRatio)))
	}
}

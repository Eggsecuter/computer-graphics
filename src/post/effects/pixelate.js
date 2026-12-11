import { Effect } from '../effect.js';

export class PixelateEffect extends Effect {
	constructor() {
		super({
			name: 'Pixelate',
			fragment: new URL('../../shaders/post/pixelate.frag.glsl', import.meta.url),
			parameters: {
				uPixelSize: { label: 'Pixel Size', value: 4, min: 1, max: 16, step: 1, pixels: true },
				uSamples: { label: 'Smoothing', value: 1, min: 1, max: 4, step: 1 }
			}
		})
	}
}

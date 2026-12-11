import { Effect } from '../effect.js';

export class PosterizeEffect extends Effect {
	constructor() {
		super({
			name: 'Posterize',
			fragment: new URL('../../shaders/post/posterize.frag.glsl', import.meta.url),
			parameters: {
				uLevels: { label: 'Levels', value: 4, min: 2, max: 16, step: 1 },
				uDither: { label: 'Dither', value: 0, min: 0, max: 1, step: 0.01 },
				uDitherSize: { label: 'Dither Size', value: 4, min: 1, max: 16, step: 1, pixels: true }
			}
		})
	}
}

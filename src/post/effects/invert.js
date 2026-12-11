import { Effect } from '../effect.js';

export class InvertEffect extends Effect {
	constructor() {
		super({
			name: 'Invert',
			fragment: new URL('../../shaders/post/invert.frag.glsl', import.meta.url),
			parameters: {
				uAmount: { label: 'Amount', value: 1, min: 0, max: 1, step: 0.01 }
			}
		})
	}
}

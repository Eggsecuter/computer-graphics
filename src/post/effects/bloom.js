import { linearFormat, RenderTarget } from '../../renderer/render-target.js';
import { Effect } from '../effect.js';
import { drawFullscreen, loadFullscreenProgram } from '../fullscreen.js';

// each level has half the size of the one above, the first one half the size of the input,
// always the same number of levels, so the glow covers the same part of the image on every screen
const levelCount = 8;

const passes = ['prefilter', 'downsample', 'upsample', 'composite'];

// bright parts glow: they are cut out (prefilter), blurred by shrinking them level by level (downsample)
// and enlarging them again (upsample), where every level adds a wider blur, then added to the image (composite)
export class BloomEffect extends Effect {
	#programs;

	// #up[i] has the size of #down[i], the lowest level is only downsampled
	#down;
	#up;

	constructor() {
		super({
			name: 'Bloom',
			linear: true,
			parameters: {
				uThreshold: { label: 'Threshold', value: 0.6, min: 0, max: 2, step: 0.01 },
				uIntensity: { label: 'Intensity', value: 1, min: 0, max: 3, step: 0.01 },
				uSpread: { label: 'Spread', value: 0.7, min: 0, max: 1, step: 0.01 }
			}
		});
	}

	async load(gl) {
		const programs = await Promise.all(passes.map(pass =>
			loadFullscreenProgram(gl, new URL(`../../shaders/post/bloom-${pass}.frag.glsl`, import.meta.url))
		));

		this.#programs = Object.fromEntries(passes.map((pass, index) => [pass, programs[index]]));

		// linear filtering does part of the blurring when sampling between pixels of a smaller level
		const format = linearFormat(gl);
		const createLevel = () => new RenderTarget(gl, { filter: gl.LINEAR, format });

		this.#down = Array.from({ length: levelCount }, createLevel);
		this.#up = Array.from({ length: levelCount - 1 }, createLevel);
	}

	render(gl, input, output, context) {
		const { prefilter, downsample, upsample, composite } = this.#programs;
		const setUniforms = program => this.setUniforms(program, context);

		this.#resize(input.width, input.height);

		drawFullscreen(gl, prefilter, this.#down[0], { uInput: input }, setUniforms);

		for (let level = 1; level < levelCount; level++) {
			drawFullscreen(gl, downsample, this.#down[level], { uInput: this.#down[level - 1] });
		}

		// from the smallest level up, each one mixes the enlarged blurrier level below into its own
		let lower = this.#down[levelCount - 1];

		for (let level = levelCount - 2; level >= 0; level--) {
			drawFullscreen(gl, upsample, this.#up[level], { uLevel: this.#down[level], uLower: lower }, setUniforms);
			lower = this.#up[level];
		}

		drawFullscreen(gl, composite, output, { uInput: input, uBloom: lower }, setUniforms);
	}

	// small inputs end up with levels of a single pixel, which only cost a few draws
	#resize(width, height) {
		for (let level = 0; level < levelCount; level++) {
			const scale = 2 ** (level + 1);
			const size = [Math.max(1, Math.floor(width / scale)), Math.max(1, Math.floor(height / scale))];

			this.#down[level].resize(...size);
			this.#up[level]?.resize(...size);
		}
	}
}

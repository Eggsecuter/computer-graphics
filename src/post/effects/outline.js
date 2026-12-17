import { Effect } from '../effect.js';

// draws lines where the geometry has edges: silhouettes, where the depth jumps, and creases, where the surface bends sharply
// found in the scene's depth and normals, so colors and textures don't cause lines
export class OutlineEffect extends Effect {
	constructor() {
		super({
			name: 'Outline',
			fragment: new URL('../../shaders/post/outline.frag.glsl', import.meta.url),
			parameters: {
				uThickness: { label: 'Thickness', value: 1, min: 1, max: 5, step: 1, pixels: true },
				uDepthThreshold: { label: 'Depth Threshold', value: 0.02, min: 0.005, max: 0.2, step: 0.005 },
				uCreaseAngle: { label: 'Crease Angle', value: 40, min: 5, max: 90, step: 1 },
				uStrength: { label: 'Strength', value: 1, min: 0, max: 1, step: 0.01 }
			}
		});
	}

	inputs(input, { scene }) {
		return { uInput: input, uDepth: scene.depth, uNormals: scene.normals };
	}

	// the depth buffer stores depth non-linearly, converting it back needs the camera's clipping planes
	setUniforms(program, context) {
		super.setUniforms(program, context);
		program.setFloat('uNear', context.camera.near);
		program.setFloat('uFar', context.camera.far);
	}
}

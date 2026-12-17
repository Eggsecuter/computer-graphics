import { OrbitControls } from './controls/orbit-controls.js';
import { fit } from './geometry/geometry.js';
import { loadGlb } from './geometry/glb.js';
import { multiply, perspective, rotationY } from './math.js';
import { BloomEffect } from './post/effects/bloom.js';
import { InvertEffect } from './post/effects/invert.js';
import { OutlineEffect } from './post/effects/outline.js';
import { PixelateEffect } from './post/effects/pixelate.js';
import { PosterizeEffect } from './post/effects/posterize.js';
import { PostProcessor } from './post/post-processor.js';
import { Model } from './renderer/model.js';
import { ShaderProgram } from './renderer/shader-program.js';
import { showAttribution } from './ui/attribution.js';
import { createEffectsPanel } from './ui/effects-panel.js';
import { showError } from './ui/error.js';
import { createFpsCounter } from './ui/fps-counter.js';
import { createModelSelection } from './ui/model-selection.js';

// glb models in the models folder are listed in models.json
const modelsUrl = new URL('../models/models.json', import.meta.url);

// in view space, so the lights move with the camera: a warm key light from the top left and a cool fill light from the right
const lights = [
	{ direction: [-1, 1, 1], color: [1.0, 0.92, 0.8] },
	{ direction: [1, -0.2, 0.3], color: [0.18, 0.25, 0.4] }
];

const ambientLight = [0.04, 0.04, 0.05];

// vertical field of view in radians, the clipping planes are also needed by effects reading the depth
const camera = { fieldOfView: Math.PI / 4, near: 0.1, far: 100 };

// the model turns counter clockwise around the vertical axis (y) when seen from above, in radians per second
const rotationSpeed = 0.3;

// applied in this order, each one can be toggled
const effects = [
	new InvertEffect(),
	new PixelateEffect(),
	new PosterizeEffect(),
	new OutlineEffect(),
	new BloomEffect()
];

async function loadModelList() {
	const response = await fetch(modelsUrl);

	if (!response.ok) {
		throw new Error(`could not load ${modelsUrl}: ${response.status}`);
	}

	return response.json();
}

async function loadModel(gl, file) {
	const { parts, attribution } = await loadGlb(new URL(file, modelsUrl));

	// models come in all sizes, scale them so they all fill the view the same way
	fit(parts.map(part => part.geometry), 1.1);

	return { model: new Model(gl, parts), attribution };
}

function resizeCanvas(canvas) {
	const width = Math.round(canvas.clientWidth * devicePixelRatio);
	const height = Math.round(canvas.clientHeight * devicePixelRatio);

	if (canvas.width != width || canvas.height != height) {
		canvas.width = width;
		canvas.height = height;
	}
}

async function main() {
	const canvas = document.getElementById('canvas');
	const gl = canvas.getContext('webgl2', { antialias: false });

	if (!gl) {
		throw new Error('WebGL2 is not supported by this browser');
	}

	const [program, postProcessor, entries] = await Promise.all([
		ShaderProgram.load(
			gl,
			new URL('./shaders/vertex.glsl', import.meta.url),
			new URL('./shaders/fragment.glsl', import.meta.url)
		),
		PostProcessor.load(gl, effects),
		loadModelList()
	]);

	createEffectsPanel(document.getElementById('effects'), effects, postProcessor.toneMapping);

	if (!entries.length) {
		throw new Error(`no models listed in ${modelsUrl}`);
	}

	const controls = new OrbitControls(canvas);

	// models are only loaded when they are first selected and kept afterwards
	const models = new Map();
	let currentModel = null;
	let selectedIndex = null;

	const selectModel = async index => {
		selectedIndex = index;
		markSelected(index);

		if (!models.has(index)) {
			models.set(index, loadModel(gl, entries[index].file));
		}

		const { model, attribution } = await models.get(index);

		// a different model may have been selected while this one was loading
		if (selectedIndex == index) {
			currentModel = model;
			showAttribution(document.getElementById('attribution'), attribution);
		}
	};

	const markSelected = createModelSelection(document.getElementById('models'), entries, index => selectModel(index).catch(showError));

	await selectModel(0);

	const countFrame = createFpsCounter(document.getElementById('fps'));

	// the scene is linear, the background is given as it appears on screen
	gl.clearColor(...[0.07, 0.07, 0.09].map(value => value ** 2.2), 1);

	const render = time => {
		countFrame(time);
		resizeCanvas(canvas);
		postProcessor.resize(canvas.width, canvas.height);

		// the scene is the input of the first effect
		postProcessor.beginScene();
		gl.enable(gl.DEPTH_TEST);
		gl.enable(gl.CULL_FACE);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		program.use();
		program.setMatrix4('uProjection', perspective(camera.fieldOfView, canvas.width / canvas.height, camera.near, camera.far));
		program.setMatrix4('uView', controls.viewMatrix);
		const modelMatrix = rotationY(time / 1000 * rotationSpeed);
		program.setMatrix4('uModel', modelMatrix);

		program.setVector3('uLightDirections', lights.flatMap(light => light.direction));
		program.setVector3('uLightColors', lights.flatMap(light => light.color));
		program.setVector3('uAmbientLight', ambientLight);

		currentModel?.draw(program, multiply(controls.viewMatrix, modelMatrix));

		postProcessor.render({ time, camera });

		requestAnimationFrame(render);
	};

	requestAnimationFrame(render);
}

main().catch(showError);

import { OrbitControls } from './controls/orbit-controls.js';
import { fit } from './geometry/geometry.js';
import { loadGlb } from './geometry/glb.js';
import { multiply, perspective, rotationY } from './math.js';
import { Model } from './renderer/model.js';
import { RenderTarget } from './renderer/render-target.js';
import { ShaderProgram } from './renderer/shader-program.js';

// glb models in the models folder are listed in models.json
const modelsUrl = new URL('../models/models.json', import.meta.url);

// in view space, so the lights move with the camera: a warm key light from the top left and a cool fill light from the right
const lights = [
	{ direction: [-1, 1, 1], color: [1.0, 0.92, 0.8] },
	{ direction: [1, -0.2, 0.3], color: [0.18, 0.25, 0.4] }
];

const ambientLight = [0.04, 0.04, 0.05];

// the model turns counter clockwise around the vertical axis (y) when seen from above, in radians per second
const rotationSpeed = 0.3;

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

// shows 'title by author, license' with links, the models are licensed under CC BY which requires crediting them
// the values come from the model file, so they are only ever set as text and only http(s) urls become links
function showAttribution(attribution) {
	const element = document.getElementById('attribution');
	element.replaceChildren();
	element.hidden = !attribution;

	if (!attribution) {
		return;
	}

	const link = (text, url) => {
		if (!url || !/^https?:\/\//.test(url)) {
			return text;
		}

		const anchor = document.createElement('a');
		anchor.textContent = text;
		anchor.href = url;
		anchor.target = '_blank';
		anchor.rel = 'noopener noreferrer';

		return anchor;
	};

	const parts = [];

	if (attribution.title) {
		parts.push(`"`, link(attribution.title, attribution.source), `"`);
	}

	if (attribution.author) {
		parts.push(parts.length ? ' by ' : 'by ', link(attribution.author.text, attribution.author.url));
	}

	if (attribution.license) {
		parts.push(parts.length ? ', ' : '', link(attribution.license.text, attribution.license.url));
	}

	element.append(...parts);
}

function resizeCanvas(canvas) {
	const width = Math.round(canvas.clientWidth * devicePixelRatio);
	const height = Math.round(canvas.clientHeight * devicePixelRatio);

	if (canvas.width != width || canvas.height != height) {
		canvas.width = width;
		canvas.height = height;
	}
}

// counts the frames rendered and shows the average frame rate every half second
function createFpsCounter() {
	const label = document.getElementById('fps');
	const interval = 500;

	let frames = 0;
	let start = performance.now();

	return time => {
		frames++;

		if (time - start >= interval) {
			label.textContent = `${Math.round(frames * 1000 / (time - start))} fps`;

			frames = 0;
			start = time;
		}
	};
}

function createModelSelection(entries, onSelect) {
	const navigation = document.getElementById('models');

	const buttons = entries.map((entry, index) => {
		const button = document.createElement('button');
		button.textContent = `${index + 1} ${entry.name}`;
		button.addEventListener('click', () => onSelect(index));

		navigation.append(button);

		return button;
	});

	addEventListener('keydown', event => {
		const index = Number(event.key) - 1;

		if (index >= 0 && index < entries.length) {
			onSelect(index);
		}
	});

	return selectedIndex => buttons.forEach((button, index) => button.setAttribute('aria-pressed', index == selectedIndex));
}

async function main() {
	const canvas = document.getElementById('canvas');
	const gl = canvas.getContext('webgl2', { antialias: false });

	if (!gl) {
		throw new Error('WebGL2 is not supported by this browser');
	}

	const [program, invertProgram, entries] = await Promise.all([
		ShaderProgram.load(
			gl,
			new URL('./shaders/vertex.glsl', import.meta.url),
			new URL('./shaders/fragment.glsl', import.meta.url)
		),
		ShaderProgram.load(
			gl,
			new URL('./shaders/post/fullscreen.vert.glsl', import.meta.url),
			new URL('./shaders/post/invert.frag.glsl', import.meta.url)
		),
		loadModelList()
	]);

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
			showAttribution(attribution);
		}
	};

	const markSelected = createModelSelection(entries, index => selectModel(index).catch(showError));

	await selectModel(0);

	const sceneTarget = new RenderTarget(gl, { depth: true });
	const emptyVertexArray = gl.createVertexArray();
	const countFrame = createFpsCounter();

	gl.clearColor(0.07, 0.07, 0.09, 1);

	const render = time => {
		countFrame(time);
		resizeCanvas(canvas);
		sceneTarget.resize(canvas.width, canvas.height);

		// the scene goes into the texture instead of the canvas
		sceneTarget.bind();
		gl.enable(gl.DEPTH_TEST);
		gl.enable(gl.CULL_FACE);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		program.use();
		program.setMatrix4('uProjection', perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100));
		program.setMatrix4('uView', controls.viewMatrix);
		const modelMatrix = rotationY(time / 1000 * rotationSpeed);
		program.setMatrix4('uModel', modelMatrix);

		program.setVector3('uLightDirections', lights.flatMap(light => light.direction));
		program.setVector3('uLightColors', lights.flatMap(light => light.color));
		program.setVector3('uAmbientLight', ambientLight);

		currentModel?.draw(program, multiply(controls.viewMatrix, modelMatrix));

		// post pass. the fullscreen triangle reads the scene texture and writes to canvas
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, canvas.width, canvas.height);

		// a single triangle covering the screen, nothing to sort or hide
		gl.disable(gl.DEPTH_TEST);
		gl.disable(gl.CULL_FACE);

		invertProgram.use();

		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, sceneTarget.texture);
		invertProgram.setInt('uInput', 0);

		gl.bindVertexArray(emptyVertexArray);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.bindVertexArray(null);

		requestAnimationFrame(render);
	};

	requestAnimationFrame(render);
}

function showError(error) {
	console.error(error);

	const message = document.getElementById('error');
	message.textContent = error.message;
	message.hidden = false;
}

main().catch(showError);

import { multiply, rotationX, rotationY, translation } from '../math.js';

// drag to rotate the camera around the origin, scroll to zoom
export class OrbitControls {
	yaw = 0.6;
	pitch = 0.4;
	distance = 4;

	minimumDistance = 1.5;
	maximumDistance = 20;

	#lastPointer = null;

	constructor(element) {
		element.addEventListener('pointerdown', event => {
			element.setPointerCapture(event.pointerId);
			this.#lastPointer = { x: event.clientX, y: event.clientY };
		});

		element.addEventListener('pointermove', event => {
			if (!this.#lastPointer) {
				return;
			}

			const speed = 0.01;

			this.yaw += (event.clientX - this.#lastPointer.x) * speed;
			this.pitch += (event.clientY - this.#lastPointer.y) * speed;

			// stop just before the poles so the camera never flips over
			this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));

			this.#lastPointer = { x: event.clientX, y: event.clientY };
		});

		const release = () => this.#lastPointer = null;

		element.addEventListener('pointerup', release);
		element.addEventListener('pointercancel', release);

		element.addEventListener('wheel', event => {
			event.preventDefault();

			this.distance *= Math.exp(event.deltaY * 0.001);
			this.distance = Math.max(this.minimumDistance, Math.min(this.maximumDistance, this.distance));
		}, { passive: false });
	}

	get viewMatrix() {
		return multiply(translation(0, 0, -this.distance), multiply(rotationX(this.pitch), rotationY(this.yaw)));
	}
}

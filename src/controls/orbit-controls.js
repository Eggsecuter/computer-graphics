import { multiply, rotationX, rotationY, translation } from '../math.js';

// looks at the origin from a fixed angle, scroll to zoom
export class OrbitControls {
	yaw = 0.6;
	pitch = 0.4;
	distance = 4;

	minimumDistance = 1.5;
	maximumDistance = 20;

	constructor(element) {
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

// counts the frames rendered and shows the average frame rate every half second
export function createFpsCounter(label) {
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

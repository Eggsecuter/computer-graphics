export class RenderTarget {
	#gl;
	#depthBuffer = null;

	framebuffer;
	texture;
	width = 0;
	height = 0;

	// only the scene needs depth, the post processing effects draw a single fullscreen triangle
	constructor(gl, { depth = false } = {}) {
		this.#gl = gl;
		this.framebuffer = gl.createFramebuffer();
		this.texture = gl.createTexture();

		gl.bindTexture(gl.TEXTURE_2D, this.texture);

		// nearest: effects read exact pixels, linear filtering would blur e.g. the edges of pixelation blocks
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

		// sampling slightly outside the image repeats the edge instead of wrapping around to the other side
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

		if (depth) {
			this.#depthBuffer = gl.createRenderbuffer();
		}
	}

	// (re)allocates the storage, cheap to call every frame since it only does work when the size changed
	resize(width, height) {
		if (width == this.width && height == this.height) {
			return;
		}

		const gl = this.#gl;
		this.width = width;
		this.height = height;

		gl.bindTexture(gl.TEXTURE_2D, this.texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

		gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);

		if (this.#depthBuffer) {
			gl.bindRenderbuffer(gl.RENDERBUFFER, this.#depthBuffer);
			gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
			gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.#depthBuffer);
		}

		const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);

		if (status != gl.FRAMEBUFFER_COMPLETE) {
			throw new Error(`render target is incomplete: 0x${status.toString(16)}`);
		}
	}

	// everything drawn afterwards goes into this target's texture
	bind() {
		this.#gl.bindFramebuffer(this.#gl.FRAMEBUFFER, this.framebuffer);
		this.#gl.viewport(0, 0, this.width, this.height);
	}
}

// storage formats as [internal format, format, type]
const formats = {
	// 8 bits per channel, for display colors between 0 and 1
	rgba8: gl => [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],

	// linear colors in 8 bits, encoded like the screen does so dark colors get finer steps, clamped to 1
	srgb8: gl => [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE],

	// half float, linear colors above 1 with fine steps everywhere, rendering into it needs EXT_color_buffer_float
	rgba16f: gl => [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]
};

// the format for linear (hdr) colors: half float where supported, otherwise srgb, which at least avoids banding
export function linearFormat(gl) {
	return gl.getExtension('EXT_color_buffer_float') ? 'rgba16f' : 'srgb8';
}

export class RenderTarget {
	#gl;
	#depthBuffer = null;
	#format;

	framebuffer;
	texture;
	width = 0;
	height = 0;

	// only the scene needs depth, the post processing effects draw a single fullscreen triangle
	// nearest filtering by default: effects read exact pixels, linear filtering would blur e.g. the edges of pixelation blocks,
	// linear is for targets of a different size than the one reading them, e.g. downsampled blur steps
	constructor(gl, { depth = false, filter = gl.NEAREST, format = 'rgba8' } = {}) {
		this.#gl = gl;
		this.#format = formats[format](gl);
		this.framebuffer = gl.createFramebuffer();
		this.texture = gl.createTexture();

		gl.bindTexture(gl.TEXTURE_2D, this.texture);

		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);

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

		const [internalFormat, format, type] = this.#format;

		gl.bindTexture(gl.TEXTURE_2D, this.texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, null);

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

// the canvas as a target to draw into, so effects don't need to know whether they write to the screen or a texture
// it has no texture, nothing can read from it
export class CanvasTarget {
	#gl;

	width = 0;
	height = 0;

	constructor(gl) {
		this.#gl = gl;
	}

	resize(width, height) {
		this.width = width;
		this.height = height;
	}

	bind() {
		this.#gl.bindFramebuffer(this.#gl.FRAMEBUFFER, null);
		this.#gl.viewport(0, 0, this.width, this.height);
	}
}

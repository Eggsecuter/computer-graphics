// storage formats as [internal format, format, type]
const formats = {
	// 8 bits per channel, for display colors between 0 and 1
	rgba8: gl => [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],

	// linear colors in 8 bits, encoded like the screen does so dark colors get finer steps, clamped to 1
	srgb8: gl => [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE],

	// half float, linear colors above 1 with fine steps everywhere, rendering into it needs EXT_color_buffer_float
	rgba16f: gl => [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],

	// 24 bit depth, readable by the effects unlike a renderbuffer
	depth24: gl => [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]
};

// the format for linear (hdr) colors: half float where supported, otherwise srgb, which at least avoids banding
export function linearFormat(gl) {
	return gl.getExtension('EXT_color_buffer_float') ? 'rgba16f' : 'srgb8';
}

export class RenderTarget {
	#gl;
	#textures = [];

	framebuffer;
	texture;
	width = 0;
	height = 0;

	// only with the depth or normals option, the scene is the only target that needs them
	depthTexture = null;
	normalTexture = null;

	// nearest filtering by default: effects read exact pixels, linear filtering would blur e.g. the edges of pixelation blocks,
	// linear is for targets of a different size than the one reading them, e.g. downsampled blur steps
	// normals: a second color attachment for view space normals, written by the scene shader as its second output
	constructor(gl, { depth = false, normals = false, filter = gl.NEAREST, format = 'rgba8' } = {}) {
		this.#gl = gl;
		this.framebuffer = gl.createFramebuffer();
		this.texture = this.#createTexture(gl.COLOR_ATTACHMENT0, format, filter);

		if (normals) {
			this.normalTexture = this.#createTexture(gl.COLOR_ATTACHMENT1, 'rgba8', gl.NEAREST);

			// draw buffers belong to the framebuffer, so this only has to be set once
			gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
			gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		}

		if (depth) {
			// depth can't be filtered
			this.depthTexture = this.#createTexture(gl.DEPTH_ATTACHMENT, 'depth24', gl.NEAREST);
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

		gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);

		for (const { texture, attachment, format: [internalFormat, format, type] } of this.#textures) {
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, null);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture, 0);
		}

		const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);

		if (status != gl.FRAMEBUFFER_COMPLETE) {
			throw new Error(`render target is incomplete: 0x${status.toString(16)}`);
		}
	}

	// everything drawn afterwards goes into this target's textures
	bind() {
		this.#gl.bindFramebuffer(this.#gl.FRAMEBUFFER, this.framebuffer);
		this.#gl.viewport(0, 0, this.width, this.height);
	}

	// the storage is allocated in resize, once the size is known
	#createTexture(attachment, format, filter) {
		const gl = this.#gl;
		const texture = gl.createTexture();

		gl.bindTexture(gl.TEXTURE_2D, texture);

		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);

		// sampling slightly outside the image repeats the edge instead of wrapping around to the other side
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

		this.#textures.push({ texture, attachment, format: formats[format](gl) });

		return texture;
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

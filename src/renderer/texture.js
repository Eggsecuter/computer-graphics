const cache = new WeakMap();

// 1x1 white texture, used while an image is loading and for materials without a texture
export function whiteTexture(gl) {
	return texture(gl, 'white', () => createWhiteTexture(gl));
}

// textures are cached per url, so models sharing an image only load it once
export function loadTexture(gl, url) {
	return texture(gl, url, () => {
		const handle = createWhiteTexture(gl);

		const image = new Image();

		image.onload = () => {
			gl.bindTexture(gl.TEXTURE_2D, handle);

			// images start at the top, texture coordinates at the bottom
			gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
			gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

			gl.generateMipmap(gl.TEXTURE_2D);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		};

		image.onerror = () => console.warn(`could not load texture ${url}`);
		image.src = url;

		return handle;
	});
}

function texture(gl, key, create) {
	if (!cache.has(gl)) {
		cache.set(gl, new Map());
	}

	const textures = cache.get(gl);

	if (!textures.has(key)) {
		textures.set(key, create());
	}

	return textures.get(key);
}

function createWhiteTexture(gl) {
	const handle = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, handle);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

	// without mipmaps the default filter would leave the texture incomplete, which samples as black
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

	return handle;
}

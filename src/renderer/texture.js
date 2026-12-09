const cache = new WeakMap();

// 1x1 white texture, used while an image is decoding and for materials without a texture
export function whiteTexture(gl) {
	return texture(gl, 'white', () => createWhiteTexture(gl));
}

// creates a texture from an encoded image (png, jpeg, ...), cached per blob so materials sharing an image only upload it once
export function loadTexture(gl, blob) {
	return texture(gl, blob, () => {
		const handle = createWhiteTexture(gl);

		// gltf texture coordinates start at the top left like images, so the image is uploaded as is
		createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
			.then(image => {
				gl.bindTexture(gl.TEXTURE_2D, handle);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
				image.close();

				gl.generateMipmap(gl.TEXTURE_2D);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			})
			.catch(error => console.warn(`could not decode ${blob.type} texture`, error));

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

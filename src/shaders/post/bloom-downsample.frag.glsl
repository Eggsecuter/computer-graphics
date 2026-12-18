#version 300 es
precision highp float;

in vec2 vUv;

// the level above, twice the size and linear filtered
uniform sampler2D uInput;

out vec4 fragColor;

void main() {
	vec2 texel = 1.0 / vec2(textureSize(uInput, 0));

	// an output pixel center lies on the corner between 2x2 input pixels, one pixel diagonally from it is the next corner,
	// where the linear filter averages another 2x2 pixels, so the four taps together average the 4x4 pixels around it
	vec3 sum = texture(uInput, vUv + texel * vec2(-1.0, -1.0)).rgb
		+ texture(uInput, vUv + texel * vec2(1.0, -1.0)).rgb
		+ texture(uInput, vUv + texel * vec2(-1.0, 1.0)).rgb
		+ texture(uInput, vUv + texel * vec2(1.0, 1.0)).rgb;

	fragColor = vec4(sum / 4.0, 1.0);
}

#version 300 es
precision highp float;

in vec2 vUv;

// the downsampled level of this size and the already upsampled, blurrier level below with half the size
uniform sampler2D uLevel;
uniform sampler2D uLower;

// 0 = only this level (tight glow), 1 = only the lowest level (wide glow)
uniform float uSpread;

out vec4 fragColor;

vec3 tap(vec2 texel, float x, float y) {
	return texture(uLower, vUv + texel * vec2(x, y)).rgb;
}

void main() {
	vec2 texel = 1.0 / vec2(textureSize(uLower, 0));

	// 3x3 tent filter, enlarging the lower level on its own would show its pixels as blocks
	vec3 lower = (
		tap(texel, -1.0, -1.0) + tap(texel, 1.0, -1.0) + tap(texel, -1.0, 1.0) + tap(texel, 1.0, 1.0)
		+ 2.0 * (tap(texel, 0.0, -1.0) + tap(texel, -1.0, 0.0) + tap(texel, 1.0, 0.0) + tap(texel, 0.0, 1.0))
		+ 4.0 * tap(texel, 0.0, 0.0)
	) / 16.0;

	fragColor = vec4(mix(texture(uLevel, vUv).rgb, lower, uSpread), 1.0);
}

#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uInput;

// levels per channel, at least 2 (black and white)
uniform float uLevels;

// 0 = hard steps between levels, 1 = full dithering
uniform float uDither;

// edge length of a dither
uniform float uDitherSize;

out vec4 fragColor;

// 4x4 bayer matrix: the order in which the 16 cells of a tile switch to the next level as the color rises,
// spread out so neighbors are as different as possible, which gives an even pattern instead of clumps
const float bayer[16] = float[16](
	0.0, 8.0, 2.0, 10.0,
	12.0, 4.0, 14.0, 6.0,
	3.0, 11.0, 1.0, 9.0,
	15.0, 7.0, 13.0, 5.0
);

void main() {
	vec4 color = texture(uInput, vUv);

	// with n levels there are n - 1 steps in between 0 and 1
	float steps = uLevels - 1.0;

	ivec2 cell = ivec2(floor(gl_FragCoord.xy / uDitherSize)) % 4;

	float threshold = (bayer[cell.y * 4 + cell.x] + 0.5) / 16.0 - 0.5;

	vec3 shifted = color.rgb + threshold * uDither / steps;
	vec3 quantized = floor(shifted * steps + 0.5) / steps;

	fragColor = vec4(clamp(quantized, 0.0, 1.0), color.a);
}

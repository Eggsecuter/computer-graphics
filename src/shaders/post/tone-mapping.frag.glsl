#version 300 es
precision highp float;

in vec2 vUv;

// linear colors, can be above 1
uniform sampler2D uInput;

// 0 = clip colors above 1, 1 = compress them with the exposure applied
uniform bool uToneMapping;

// in stops, every +1 doubles the brightness
uniform float uExposure;

out vec4 fragColor;

// Khronos PBR Neutral: leaves colors below 0.8 as they are and only compresses the highlights,
// so the image looks like before, just without clipped highlights
// https://github.com/KhronosGroup/ToneMapping/tree/main/PBR_Neutral
// without its toe, which darkens colors below 0.08 and would turn the dark background almost black
vec3 neutral(vec3 color) {
	const float startCompression = 0.8;
	const float desaturation = 0.15;

	float peak = max(color.r, max(color.g, color.b));

	if (peak < startCompression) {
		return color;
	}

	const float d = 1.0 - startCompression;
	float newPeak = 1.0 - d * d / (peak + d - startCompression);
	color *= newPeak / peak;

	// very bright colors fade towards white, like an overexposed photo
	float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);

	return mix(color, vec3(newPeak), g);
}

void main() {
	vec4 color = texture(uInput, vUv);
	vec3 rgb = color.rgb;

	if (uToneMapping) {
		rgb = neutral(rgb * exp2(uExposure));
	}

	// the screen expects gamma encoded colors
	fragColor = vec4(pow(clamp(rgb, 0.0, 1.0), vec3(1.0 / 2.2)), color.a);
}

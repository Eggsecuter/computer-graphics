#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uInput;

// 0 = unchanged, 1 = fully inverted
uniform float uAmount;

out vec4 fragColor;

void main() {
	vec4 color = texture(uInput, vUv);

	fragColor = vec4(mix(color.rgb, 1.0 - color.rgb, uAmount), color.a);
}

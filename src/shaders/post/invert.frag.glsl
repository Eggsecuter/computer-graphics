#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uInput;

out vec4 fragColor;

void main() {
	vec4 color = texture(uInput, vUv);

	fragColor = vec4(1.0 - color.rgb, color.a);
}

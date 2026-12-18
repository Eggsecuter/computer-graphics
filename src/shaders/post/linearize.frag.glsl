#version 300 es
precision highp float;

in vec2 vUv;

// display colors, gamma encoded
uniform sampler2D uInput;

out vec4 fragColor;

// undoes the gamma encoding of the tone mapping, for linear effects after display effects
void main() {
	vec4 color = texture(uInput, vUv);

	fragColor = vec4(pow(color.rgb, vec3(2.2)), color.a);
}

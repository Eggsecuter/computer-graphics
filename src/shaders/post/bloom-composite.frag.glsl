#version 300 es
precision highp float;

in vec2 vUv;

// linear colors
uniform sampler2D uInput;

// linear, half the size of the input
uniform sampler2D uBloom;

uniform float uIntensity;

out vec4 fragColor;

void main() {
	vec4 color = texture(uInput, vUv);

	// the glow is light, added on top
	fragColor = vec4(color.rgb + texture(uBloom, vUv).rgb * uIntensity, color.a);
}

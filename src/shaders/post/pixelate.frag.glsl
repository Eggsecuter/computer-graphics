#version 300 es
precision highp float;

uniform sampler2D uInput;
uniform vec2 uResolution;

uniform float uPixelSize;
uniform float uSamples;

out vec4 fragColor;

void main() {
	vec2 block = floor(gl_FragCoord.xy / uPixelSize);
	vec2 origin = block * uPixelSize;

	int samples = int(uSamples);
	vec4 sum = vec4(0.0);

	for (int y = 0; y < samples; y++) {
		for (int x = 0; x < samples; x++) {
			vec2 position = origin + (vec2(x, y) + 0.5) / float(samples) * uPixelSize;

			sum += texture(uInput, position / uResolution);
		}
	}

	fragColor = sum / float(samples * samples);
}

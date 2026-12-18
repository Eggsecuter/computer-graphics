#version 300 es
precision highp float;

uniform sampler2D uInput;

// brightness (linear, can be above 1) above which pixels start to glow
uniform float uThreshold;

out vec4 fragColor;

void main() {
	// the output has half the size, each pixel averages the 2x2 input pixels it covers
	// texelFetch, because the input is nearest filtered and sampling between pixels would only hit one of them
	ivec2 size = textureSize(uInput, 0);
	ivec2 origin = ivec2(gl_FragCoord.xy) * 2;
	vec3 sum = vec3(0.0);

	for (int y = 0; y < 2; y++) {
		for (int x = 0; x < 2; x++) {
			sum += texelFetch(uInput, min(origin + ivec2(x, y), size - 1), 0).rgb;
		}
	}

	vec3 color = sum / 4.0;

	// soft threshold: instead of a hard cut, which would make glowing parts pop in, the glow fades in quadratically
	// over a range (knee) around the threshold and is linear above it
	float brightness = max(color.r, max(color.g, color.b));
	float knee = uThreshold * 0.5;
	float soft = clamp(brightness - uThreshold + knee, 0.0, 2.0 * knee);
	soft = soft * soft / (4.0 * knee + 1e-4);

	float contribution = max(soft, brightness - uThreshold) / max(brightness, 1e-4);

	fragColor = vec4(color * contribution, 1.0);
}

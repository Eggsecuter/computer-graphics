#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uInput;

// the scene's depth buffer (0 = near plane, 1 = far plane or background) and view space normals mapped to 0..1
uniform sampler2D uDepth;
uniform sampler2D uNormals;

// the camera's clipping planes, to convert the depth back to distances
uniform float uNear;
uniform float uFar;

// how far away neighbors are compared, in pixels, so roughly the line width
uniform float uThickness;

// how far a pixel has to stand out in front of its neighbors to be a silhouette, relative to its distance
uniform float uDepthThreshold;

// minimum angle in degrees between the normals of neighbors to be a crease
uniform float uCreaseAngle;

// 0 = no lines, 1 = black lines
uniform float uStrength;

out vec4 fragColor;

// neighbors are compared in opposite pairs: left and right, below and above, and both diagonals
const ivec2 directions[4] = ivec2[4](ivec2(1, 0), ivec2(0, 1), ivec2(1, 1), ivec2(1, -1));

// distance from the camera, the depth buffer stores it non-linearly with more precision close to the camera
float viewDistance(float depth) {
	float ndc = depth * 2.0 - 1.0;

	return 2.0 * uNear * uFar / (uFar + uNear - ndc * (uFar - uNear));
}

vec3 normalAt(ivec2 position) {
	return normalize(texelFetch(uNormals, position, 0).xyz * 2.0 - 1.0);
}

void main() {
	vec4 color = texture(uInput, vUv);

	ivec2 size = textureSize(uDepth, 0);
	ivec2 center = ivec2(gl_FragCoord.xy);
	float centerDepth = texelFetch(uDepth, center, 0).r;

	// the background has nothing to outline, silhouettes are drawn on the side of the object
	if (centerDepth == 1.0) {
		fragColor = color;

		return;
	}

	float centerInverse = 1.0 / viewDistance(centerDepth);
	vec3 centerNormal = normalAt(center);
	float creaseCosine = cos(radians(uCreaseAngle));
	bool edge = false;

	for (int index = 0; index < 4; index++) {
		ivec2 offset = directions[index] * int(uThickness);
		ivec2 a = clamp(center + offset, ivec2(0), size - 1);
		ivec2 b = clamp(center - offset, ivec2(0), size - 1);

		float depthA = texelFetch(uDepth, a, 0).r;
		float depthB = texelFetch(uDepth, b, 0).r;

		// on a flat surface the inverse distance changes linearly across the screen, even when seen at an angle,
		// so it's exactly the average of the two neighbors, a pixel in front of what's behind its edge is nearer than that
		float expected = (1.0 / viewDistance(depthA) + 1.0 / viewDistance(depthB)) * 0.5;

		if ((centerInverse - expected) / centerInverse > uDepthThreshold) {
			edge = true;
		}

		// the background has no normals
		if (depthA < 1.0 && dot(centerNormal, normalAt(a)) < creaseCosine) {
			edge = true;
		}

		if (depthB < 1.0 && dot(centerNormal, normalAt(b)) < creaseCosine) {
			edge = true;
		}
	}

	fragColor = vec4(mix(color.rgb, vec3(0.0), edge ? uStrength : 0.0), color.a);
}

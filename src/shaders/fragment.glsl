#version 300 es
precision highp float;

#define LIGHT_COUNT 2

// must match the alpha modes in src/renderer/material.js
#define ALPHA_OPAQUE 0
#define ALPHA_MASK 1
#define ALPHA_BLEND 2

struct Material {
	vec3 diffuse;
	vec3 specular;
	vec3 emissive;
	float shininess;
	float opacity;
	int alphaMode;
	float alphaCutoff;
	sampler2D diffuseMap;
	sampler2D emissiveMap;
};

in vec3 vPosition;
in vec3 vNormal;
in vec2 vTexcoord;

uniform Material uMaterial;

// directions point towards the lights, in view space
uniform vec3 uLightDirections[LIGHT_COUNT];
uniform vec3 uLightColors[LIGHT_COUNT];
uniform vec3 uAmbientLight;

layout(location = 0) out vec4 fragColor;

// view space normal mapped from -1..1 to 0..1, for effects like outlines
layout(location = 1) out vec4 fragNormal;

void main() {
	// back faces are only drawn for double sided materials, their normal points away from the camera and is flipped to light them like front faces
	vec3 normal = normalize(gl_FrontFacing ? vNormal : -vNormal);
	vec3 eye = normalize(-vPosition);

	// the texture is stored as srgb, so sampling it already returns linear colors
	vec4 texel = texture(uMaterial.diffuseMap, vTexcoord);
	vec3 albedo = uMaterial.diffuse * texel.rgb;
	float alpha = uMaterial.opacity * texel.a;

	if (uMaterial.alphaMode == ALPHA_MASK && alpha < uMaterial.alphaCutoff) {
		discard;
	}

	vec3 diffuse = uAmbientLight * albedo;
	vec3 specular = vec3(0.0);

	// blinn-phong
	for (int index = 0; index < LIGHT_COUNT; index++) {
		vec3 light = normalize(uLightDirections[index]);
		vec3 halfway = normalize(light + eye);
		float lambert = max(dot(normal, light), 0.0);

		diffuse += uLightColors[index] * albedo * lambert;

		if (lambert > 0.0) {
			specular += uLightColors[index] * uMaterial.specular * pow(max(dot(normal, halfway), 0.0), uMaterial.shininess);
		}
	}

	// glows without light, the emissive map is stored as srgb like the diffuse map
	vec3 emissive = uMaterial.emissive * texture(uMaterial.emissiveMap, vTexcoord).rgb;

	vec3 color = diffuse + specular + emissive;

	// linear and not clamped, bright lights stay brighter than 1, the post processor converts it for the screen
	fragColor = vec4(color, uMaterial.alphaMode == ALPHA_BLEND ? alpha : 1.0);

	// blended parts don't write depth, with alpha 0 the blending also keeps the normal of what's behind, so depth and normals match
	fragNormal = vec4(normal * 0.5 + 0.5, uMaterial.alphaMode == ALPHA_BLEND ? 0.0 : 1.0);
}

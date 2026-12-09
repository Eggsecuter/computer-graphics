#version 300 es
precision highp float;

#define LIGHT_COUNT 2

struct Material {
	vec3 diffuse;
	vec3 specular;
	vec3 emissive;
	float shininess;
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

out vec4 fragColor;

void main() {
	// back faces are only drawn for double sided materials, their normal points away from the camera and is flipped to light them like front faces
	vec3 normal = normalize(gl_FrontFacing ? vNormal : -vNormal);
	vec3 eye = normalize(-vPosition);

	// the texture is stored as srgb, so sampling it already returns linear colors
	vec4 texel = texture(uMaterial.diffuseMap, vTexcoord);
	vec3 albedo = uMaterial.diffuse * texel.rgb;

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

	// lighting happens in linear space, the screen expects srgb
	fragColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0);
}

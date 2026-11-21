#version 300 es

// attribute locations are fixed so every mesh works with every shader program
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aTexcoord;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;

// lighting is done in view space, so the camera sits at the origin
out vec3 vPosition;
out vec3 vNormal;
out vec2 vTexcoord;

void main() {
	mat4 modelView = uView * uModel;
	vec4 position = modelView * vec4(aPosition, 1.0);

	vPosition = position.xyz;

	// valid as long as the model view matrix only rotates, translates and scales uniformly
	vNormal = mat3(modelView) * aNormal;
	vTexcoord = aTexcoord;

	gl_Position = uProjection * position;
}

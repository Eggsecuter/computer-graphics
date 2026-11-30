# HSLU Computer Graphics
Diving into WebGL Post-Processing Shaders


## Running
The shaders are loaded with `fetch`, so the page has to be served over HTTP (opening `index.html` directly won't work):

```sh
npm start
```

## Structure
- `index.html` — canvas, model buttons and entry point
- `src/main.js` — scene setup, model switching and render loop
- `src/math.js` — minimal 4x4 matrix helpers
- `src/renderer/shader-program.js` — loads, compiles and links a vertex/fragment shader pair, sets uniforms
- `src/renderer/mesh.js` — uploads a geometry to the GPU and draws it (independent of the shader program)
- `src/renderer/material.js`, `src/renderer/texture.js` — material uniforms and (cached) textures
- `src/renderer/model.js` — a list of parts with their own geometry and material
- `src/controls/orbit-controls.js` — fixed camera angle, scroll to zoom
- `src/geometry/` — geometry container and OBJ loader
- `src/materials/mtl.js` — MTL loader
- `src/shaders/vertex.glsl`, `src/shaders/fragment.glsl` — Blinn-Phong shading with two lights, textures and emission
- `assets/models/` — OBJ models with their MTL files and textures, listed in `models.json`

## Adding a model
1. Export the model from Blender as OBJ with materials (Wavefront `.obj`, check *Materials* and *Normals*, *UV Coordinates* when it has textures)
2. Put the `.obj`, `.mtl` and textures into their own folder, e.g. `assets/models/chair/`
3. Add it to `assets/models/models.json`: `{ "name": "Chair", "file": "chair/chair.obj" }`

Models are centered and scaled to the same size. Back faces are culled, so faces must point outwards (Blender's default). Every `usemtl` becomes its own part with its own material.

Supported MTL fields:

| Field | Meaning |
| --- | --- |
| `Kd` | diffuse color (multiplied with `map_Kd`) |
| `Ks` | specular color, tint it for metals |
| `Ns` | shininess, higher is a smaller and sharper highlight |
| `Ke` | emissive color, glows without light |
| `map_Kd` | diffuse texture, relative to the `.mtl` file |

`Ka` is ignored, the ambient light uses the diffuse color. Transparency (`d`, `Tr`) is not supported.

## Shaders
Shaders need `layout(location = 0) in vec3 aPosition`, `layout(location = 1) in vec3 aNormal` and `layout(location = 2) in vec2 aTexcoord`, so every mesh works with every shader program.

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
- `src/geometry/` — geometry container and GLB loader
- `src/shaders/vertex.glsl`, `src/shaders/fragment.glsl` — Blinn-Phong shading with two lights, textures and emission
- `models/` — GLB models, listed in `models.json`

## Adding a model
1. Export the model as binary glTF (`.glb`, in Blender: *File → Export → glTF 2.0*, format *glTF Binary*)
2. Put the `.glb` into `models/`
3. Add it to `models/models.json`: `{ "name": "Chair", "file": "chair.glb" }`

Models are centered and scaled to the same size. Back faces are culled, so faces must point outwards, except for materials marked as `doubleSided` (Blender: uncheck *Backface Culling* in the material settings), which are drawn from both sides. The default scene is loaded with all node transforms applied, every primitive becomes its own part with its own material.

Read from the file:

| Data | Source |
| --- | --- |
| geometry | `POSITION`, `NORMAL` (flat shaded when missing), `TEXCOORD_0` and indices of triangle primitives |
| albedo color | `baseColorFactor`, or `diffuseFactor` of `KHR_materials_pbrSpecularGlossiness` |
| double sided | `doubleSided`, disables culling for the material |
| transparency | alpha of the albedo color and texture, `alphaMode` (`OPAQUE`, `MASK` with `alphaCutoff`, `BLEND`) |
| emissive color | `emissiveFactor`, multiplied with `emissiveStrength` of `KHR_materials_emissive_strength` |
| emissive texture | `emissiveTexture`, embedded in the `.glb` |
| albedo texture | `baseColorTexture`, or `diffuseTexture` of `KHR_materials_pbrSpecularGlossiness`, embedded in the `.glb` |

The credits in `asset.extras` (`title`, `author`, `source`, `license`, as written by Sketchfab) or `asset.copyright` are shown in the bottom right corner. Models under a CC BY license must be credited, so keep these fields when re-exporting.

Everything else (metallic/roughness, normal maps, animations, skins) is ignored for now. Compressed geometry (Draco, meshopt), sparse accessors and external buffers or images are not supported.

## Shaders
Shaders need `layout(location = 0) in vec3 aPosition`, `layout(location = 1) in vec3 aNormal` and `layout(location = 2) in vec2 aTexcoord`, so every mesh works with every shader program.

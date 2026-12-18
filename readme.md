# HSLU Computer Graphics
Diving into WebGL Post-Processing Shaders


## Running
The shaders are loaded with `fetch`, so the page has to be served over HTTP (opening `index.html` directly won't work):

```sh
npm start
```

## Structure
- `index.html` — canvas, panels and entry point
- `src/main.js` — scene setup, effect list, model switching and render loop
- `src/math.js` — minimal 4x4 matrix helpers
- `src/renderer/shader-program.js` — loads, compiles and links a vertex/fragment shader pair, sets uniforms
- `src/renderer/mesh.js` — uploads a geometry to the GPU and draws it (independent of the shader program)
- `src/renderer/material.js`, `src/renderer/texture.js` — material uniforms and (cached) textures
- `src/renderer/model.js` — a list of parts with their own geometry and material
- `src/renderer/render-target.js` — framebuffer with a color texture (8 bit, sRGB or half float) to draw into, optionally with depth and normal textures, and the canvas as a target
- `src/controls/orbit-controls.js` — fixed camera angle, scroll to zoom
- `src/geometry/` — geometry container and GLB loader
- `src/shaders/vertex.glsl`, `src/shaders/fragment.glsl` — Blinn-Phong shading with two lights, textures and emission, outputs linear (HDR) colors and view space normals
- `src/post/post-processor.js` — runs the enabled effects in order, converts between linear and display colors where needed
- `src/post/effect.js`, `src/post/fullscreen.js` — effect base class and drawing a fullscreen pass
- `src/post/tone-mapping.js` — converts linear colors for the screen
- `src/post/effects/` — the effects (outline, invert, pixelate, posterize, bloom)
- `src/shaders/post/` — fullscreen vertex shader and the fragment shaders of the effects
- `src/ui/` — model buttons, effects panel, fps counter, attribution and error message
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

## Post-processing
The scene is drawn into a texture instead of the canvas, the enabled effects then run one after another, each reading the result of the one before, the last one draws to the canvas. The effects panel turns them on and off, sets their parameters and changes their order.

| Effect | Colors | Parameters |
| --- | --- | --- |
| Outline | display | thickness (css pixels), depth threshold, crease angle, strength |
| Bloom | linear | threshold, intensity, spread |
| Invert | display | amount |
| Pixelate | display | pixel size (css pixels), smoothing (samples per block) |
| Posterize | display | levels, dither, dither size (css pixels) |

### HDR and tone mapping
The scene is drawn in linear colors without clamping, so bright lights can be above 1 (half float, or sRGB without values above 1 where rendering to half float isn't supported). Effects declare which colors they work on:

- **linear** — light, can be above 1. For effects that add light, like bloom.
- **display** — gamma encoded, 0 to 1, what the screen shows. For effects that work on what you see, like posterize.

Where the kind of color changes, the post processor inserts a conversion: tone mapping from linear to display colors, linearize back. The canvas shows display colors, so a chain ending in linear colors gets a final tone mapping. With tone mapping enabled, colors are scaled by the exposure and highlights above 0.8 are compressed instead of clipped (Khronos PBR Neutral without its toe, so colors below 0.8 stay as they are). Disabled, colors above 1 are clipped.

### Bloom
Bright parts are cut out at half resolution (soft threshold), shrunk over 8 levels, each half the size of the one before, and enlarged again level by level with a tent filter, mixing every level into the one above (spread). The result is added to the image as light. The fixed number of levels makes the glow cover the same part of the image at every resolution.

### Scene depth and normals
Besides its colors, the scene shader writes the view space normals into a second texture, and the depth is kept in a texture too. Effects get both as `context.scene.depth` and `context.scene.normals`, together with `context.camera` (field of view, near and far plane, to convert the depth back to distances). They always show the scene as drawn, not the result of the effects before. Blended (transparent) parts write neither depth nor normals, so both show what's behind them.

### Outline
Lines are drawn where the geometry has edges, found in the scene's depth and normals, so colors and textures don't cause lines. Each pixel is compared with its neighbors in opposite pairs (left and right, below and above, both diagonals), thickness pixels away:

- **silhouettes** — the inverse distance changes linearly across a flat surface, even when seen at an angle, so on a surface a pixel's inverse distance is the average of its two neighbors. A pixel nearer than that by more than the depth threshold (relative to its distance) stands in front of what's behind its edge. The line is drawn on that nearer side only, so it doesn't spill onto the background.
- **creases** — the normals of the pixel and a neighbor differ by more than the crease angle.

### Adding an effect
1. Write a fragment shader in `src/shaders/post/`. It gets `in vec2 vUv` from the fullscreen vertex shader, the previous result as `uniform sampler2D uInput` and the output size in pixels as `uniform vec2 uResolution`.
2. Extend `Effect` in `src/post/effects/`, with the shader and its parameters. Each parameter is a float uniform with a slider (`{ label, value, min, max, step }`, `pixels: true` for sizes in css pixels). Pass `linear: true` if it works on linear colors.
3. Add it to the `effects` list in `src/main.js`.

Effects that need more than float uniforms override `setUniforms(program, context)`, effects that read more textures than the previous result, like the scene's depth, override `inputs(input, context)` (see `outline.js`). Effects with several passes (see `bloom.js`) override `load(gl)` to load their programs and `render(gl, input, output, context)` to draw them with `drawFullscreen` from `src/post/fullscreen.js`, using their own render targets in between.

# @automataframework/3d

Pass `openStage3D()` to the game shell as its stage opener. The stage tries WebGPU first and falls back to WebGL2. Each game keeps its own camera, drawing queue and render targets.

The default `automataLook3D` uses a whole-pixel grid, one-pixel ink, five light levels and a **provisional** 56-colour palette. Set `"look3D": "plain"` in `automata.json` for continuous lighting at screen resolution under the graphics cap.

Use `stage.look('plain')` or `stage.look('automata')` to switch between the built-in looks.

## Switch presets

The stage accepts a `FramePipeline3D` for each lighting model. [Vintage](../vintage-3d/README.md)
provides retro lighting and [Modern](../modern-3d/README.md) provides physical lighting.
The frozen `lookPresets3D` object holds both defaults.
Pass only the adapters your game uses. To compare both, open `/looks/` or set up the stage as follows.

```ts
import { lookSettings3D, openStage3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { modernLook3D } from '@automataframework/modern-3d'

const looks = [vintageLook3D(), modernLook3D()]
const look = lookSettings3D('vintage', { mood: 'dusk' })
const open = openStage3D({ looks, look })
```

To choose the initial preset in `automata.json`, omit `look` from the opener and set
`"look3D": "modern"` or `"look3D": { "preset": "vintage", "mood": "dusk" }`.
Read the current preset settings (`LookSettings3D`) with `stage.look3D()`. Call `stage.setLook3D({ textures: 'palette' })`
to select [prepared textures](../build-3d/README.md#prepare-a-picture).
Switch with `stage.setLook3D('modern')`. The next draw keeps the camera and actors in place.
Both presets share `mood`, `textures`, `textureFilter`, `filter`, `grade` and `lessMotion`.
Keep these display settings out of replay state.

## Write a look

For a package look, list the package in dependencies, set `look3D` to its name and pass its export to `openStage3D({ looks: [myLook] })`. Supply a WGSL fragment named `fragment` and a GLSL fragment with `main`. The stage declares `colourTarget`, `depthTarget`, `ownerTarget` and `frame`. Read whole texels at the fragment position. The frame supplies integer `size`, `near`, `far` and up to 64 extra floats in `values` (16 four-component vectors).

A look that owns the whole frame can provide a `FramePipeline3D` in the same list.
To handle a preset, set `lighting` to `'retro'` or `'physical'` and implement `configure(settings)`.
The stage calls the first matching adapter with validated settings.
Call `hooks.postSolid(targets, frame)` after the solid pass and `hooks.beforePresent(targets)` before presenting. The first hook draws faded objects through the active targets. Use `backend.native()` for device access and `backend.account(bytes)` on allocation, then subtract the same bytes on release. `backend.gpuBytes()` reports the net bytes registered this way.

## Draw shapes

Call these functions from the game's draw method.

```ts
import { camera3D, clear3D, drawBox3D, drawPlane3D } from '@automataframework/3d'

clear3D('#25344c')
camera3D({ position3D: { x: 0, y: 4, z: 10 }, target3D: { x: 0, y: 1, z: 0 } })
drawPlane3D({ position3D: { x: 0, y: 0, z: 0 }, scale3D: { x: 12, y: 1, z: 8 }, color: '#8cabc0' })
drawBox3D({ position3D: { x: 0, y: 0.5, z: 0 }, color: '#ff854c', owner: 2 })
```

The box and horizontal plane are one unit across. The capsule is one unit across and two tall. Shapes are centred on their position. Rotation uses a unit quaternion. Colours use six hexadecimal digits.

For tools, `stage.readTargets3D()` returns colour with lighting in alpha, depth from 0 to 1 and the owner number at each pixel, top row first. Reading back a frame can stall rendering. The `@automataframework/3d/scene` entry exposes the camera and matrix calculations in Node.

## Try the starter

Open `/sectors/` on the pull request preview to explore the hall and terrace. Open `/starter-3d/` to play. A shoulder camera follows the base figure through a sector room. Use the left stick or WASD to reach the gold cube three times. Turn with the arrow keys and press L to switch styles. The hint follows the cube because the game calls `hint` each tick with a world position in `at`.

From a workspace checkout, run `node packages/create-automata/src/bin.ts my-game --3d` with Node 24. Without the flag, choose **3D** at the prompt. Scripts without a terminal default to 2D. Installing the generated game from npm requires a published version of this package that matches the starter.

The [starter](../create-automata/template-3d/src/main.ts) loads the room and its light field, then opens one stage with both adapters. Its rules track movement on a floor plan. The draw method maps that plan onto the X and Z axes and uses Y for height.

## Load a scene

A format 1 file with `kind: "scene3D"` lists objects by ID. An object can name a parent, a model and a surface. Choose `mesh` for triangles or `splat` for splats. Both share the stage's depth and owner targets.

Import `scene3D` and `resolveScene3D` from `@automataframework/3d/scene`. Call `resolveScene3D(scene3D(data))` to expand prefabs and compute world transforms. Pass the resolved scene to `drawScene3D` during drawing. Use `writeScene3D` to save the source scene with its overrides.

In the built-in surface pipeline, opaque unskinned splats cover the Gaussian out to half maximum.
The quad extends to 1.18 standard deviations. Skinned splats use a unit extent and a smooth edge.
Both limit the projected radius to 0.35 in normalised device coordinates at close range.

## Draw a figure

List the figure JSON in `content` as `figure3D` and its model in `assets` as `model3D`. Figures draw as meshes by default. Set `"surface": "splat"` to read the matching `.splat.glb` beside the model.

Export a figure with its skin and embedded PNG base colour texture. Run `npx automata bake hero` for a figure with ID `hero`, or `npx automata bake` for all figures and plain splat models. A static triangle model with `"surface": "splat"` needs neither a skin nor a texture.

For `models/hero.glb`, the command writes `models/hero.splat.glb` beside it. Leave that generated file out of `automata.json`. Commit it or bake it during your build. Run `npx automata check` to catch missing files, changed settings and hand edits. Change the source or the figure's `bake` settings and bake again. Unchanged files keep their timestamps.

Open `/figure/` in the [preview](../../scripts/preview.ts) for both figures, `/figure/?surface=splat` for splats or `/figure/?surface=compare` for a side-by-side comparison. Press V to switch surfaces, Space to change camera and C to recenter.

After `stepFigures3D(world)` updates the poses, draw them from the game's draw method. Each pose already includes its world placement.

```ts
import { drawFigure3D } from '@automataframework/3d'
import { rig3D, pose3D } from '@automataframework/3d/scene'

for (const entity of world.query(rig3D, pose3D)) {
  drawFigure3D(entity.get(rig3D)!.figure, entity.get(pose3D)!)
}
```

A figure can use up to 128 joints on WebGL2 and WebGPU. The renderer keeps every joint, including those with no vertex weights.

For a custom pipeline, call `boneRowPool3D(backend)` once and `pool.begin()` before the first pass each frame. Pass the same `batch.joints` array to `pool.buffer` for all parts and passes of a figure. Keep the array unchanged until the next frame. Call `pool.close()` when releasing the pipeline.

`boneRows3D(order, matrices, into?)` packs the first three rows of each column-major pose matrix in skin order. Each row becomes a column of a shader `mat3x4`. Use `boneRowsGLSL` with the WebGL2 block named `BoneRows` or `boneRowsWGSL(group, binding)` with a free WebGPU binding. Each pooled buffer holds 128 × 48 bytes.

## Change a figure during play

After the stage opens, call `registerFigure3D(id, parts, rig)` with a mesh, a splat cloud or an array
of parts. Give each point four joint indices and weights. Pass `updateFigure3D(id, { part: 0, positions })`
with the original array length to move the first part. The stage combines repeated vertex edits into
one upload per dirty part per frame. Keep the geometry out of saves. Call `releaseFigure3D(id)` when done.

Give each part a `layer` from 0 to 31. The unsigned `layerMask` selects one bit per layer.
For a body on layer 0 and two markings on layers 1 and 2, use 1 for the body alone, 7 for both
markings and 3 or 5 for just one. Pass `{ layerMask, tag }` as the third argument to `drawFigure3D`
to override visibility and identify that draw in a pipeline.

[Paper Wings](../examples-3d/seams/src/main.ts) wraps the pipeline's `draw` method.
Use `isFigureBatch3D(batch)` to read a `FigureBatch3D` and check its `tag`. The optional
`regionBuffer` holds one byte per expanded corner or splat. Supply `regions` on live parts or
`_REGION` on GLB primitives. A baked splat inherits the corner with the largest barycentric weight.
Paper Wings uses these bytes to update vertex colours, then forwards the frame, shot and hooks.

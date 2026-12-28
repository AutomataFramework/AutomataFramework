# @automataframework/3d

Add `module3D({ looks: [plainLook()] })` to the game’s `modules` list and call `startGame(game)`. The stage tries WebGPU first and falls back to WebGL2. Each game keeps its own camera, drawing queue and render targets.

The built-in `automata` look uses a whole-pixel grid, one-pixel ink, five light levels and a **provisional** 56-colour palette. Set `"look3D": "plain"` in `automata.json` for continuous lighting at screen resolution under the graphics cap.

Get `stage` with `renderer.shared(render)`. Use `stage.look('plain')` or `stage.look('automata')` to switch between the built-in looks.

Pass a custom render node with `module3D({ looks: [plainLook()], nodes: [myNode] })`. The stage can call `myNode.build` again after a resize, quality change or look switch. Reset per-build callbacks there. Use `shutdown` to clear per-run state between games and `destroy` to release resources when the stage closes.

## Choose how a draw takes light

Materials use `lit` by default. Set `shading` on the material file or override it for one placement, figure or scene `material3D` component.

```ts
import { drawModel, drawBox, drawFigure } from '@automataframework/3d'
drawModel(renderer, 'lamp', { position3D, material: 'brass' })
drawBox(renderer, { position3D, material: 'sign', shading: 'unlit' })
drawFigure(renderer, 'guide', pose, { shading: 'raw' })
```

The sign casts a shadow and keeps the fog and tone of the scene. The guide keeps its picture colours wherever the scene leaves it visible. Screen filters cover all three.

## Place a sprite at its feet

List the picture as an image in the manifest. A 32-pixel figure at 16 pixels per unit stands two metres tall.

```ts
import { drawSprite3D } from '@automataframework/3d'
drawSprite3D(renderer, 'courier', {
  position3D,
  pixelsPerUnit: 16,
  pivot: [0.5, 1],
  billboard: 'y',
  shading: 'lit',
  castsShadow: true,
})
```

Use `free` for a poster with a fixed rotation, `y` for an upright figure or `camera` for a marker parallel to the screen. The default is `free`. Sprites default to unlit, nearest sampling and a cutout of 0.5. Clear texels leave the owner behind them visible. Set `cutout: 0` to blend and order sprites by scene layer, then `order`, then far to near.

A scene object's `sprite3D` component takes `picture` and the same options. The object supplies the position and rotation. List `sortingLayers` on the scene from back to front. For an animated entity, add the `sprite3D` trait and call `playClip2D` from core. See the [night library](examples/hd2d/src/room.ts).

## Blend hair over an outline

For a skinned figure, keep the scalp and main locks solid. Register the wisps and lashes as
`FigureMesh` parts with `afterFinish: true`. Give each part a positive `layer`, starting with the
innermost wisp. The renderer uses that number as its draw order. Pass `owner` and, if needed,
`sortingLayer` to `drawFigure`. A splat cloud cannot draw as a card.

For sprites, set `"afterFinish": true` in the `hair` material file. Give each card the same owner as its figure.

```ts
import { drawSprite3D } from '@automataframework/3d'
drawSprite3D(renderer, 'fringe', { position3D, material: 'hair', owner: 42, order: 1 })
drawSprite3D(renderer, 'wisp', { position3D, material: 'hair', owner: 42, order: 2 })
```

Soft alpha covers the ink, and a closer wall hides the cards. Cards leave depth and picking IDs intact and cast no shadow. Each sorting layer draws owners from far to near using the figure root. Within an owner, lower `order` values draw first. If there is no figure, the first card locates the owner. A card without an owner uses its own position.

## Check clothing layers

```ts
import { findLayerLeaks } from '@automataframework/3d/bake'

const leaks = findLayerLeaks(meshBytes, splatBytes, { poses: ['rest', 'leftLowerArm.z.least', 'rightLowerArm.z.least'] })
for (const { pose, direction, inner, outer, pixels } of leaks)
  console.log(pose, direction, inner, 'shows through', outer, pixels)
```

The two elbow poses bend the forearms forward on both supplied rigs.
Pass a dressed GLB as a `Uint8Array`. Omit the second argument to check only the mesh.
The browser export runs this check without a graphics device. The default picture is 256 × 512.
For a close look at a single pose, pass `{ poses: ['rest'], width: 512, height: 1024 }` as the third argument.
Omit `poses` to check rest and both ends of every limit in `bendLimits`. Each pose has six axial
and eight diagonal views. Pass `boneMap` to match custom names, for example `{ leftLowerArm: 'forearm' }`.
Use `checkPoses(rig, boneMap)` to get the same names and local rotations in rig order.
A tail or other non-human joint turns 30 degrees each way around each axis.
The ten old bend names remain valid filters for one release.

A `LayerLeak` names the exposed and covering slots, the surface (`mesh` or `splats`) and a point
in metres. Four edge-connected pixels inside the silhouette make one finding. An outer garment
within 4 cm should cover the inner one. The check also tests enclosed holes against the rim depth.
It compares layer order even when colours match. The splat check sums front-to-back cover by region.

In Node, `bakeModel` keeps the bytes in `result.value`. Read `result.layerLeaks` alongside them.
If the pose reader cannot inspect a baked rig, `result.layerReportError` explains why.
Use `{ width: 'auto' }` for the same picture size as authoring, baking and template validation.
The automatic check halves both dimensions down to 64 × 128 for a full human rig.
Compare pixel counts only at the same size. Reports never reject a figure.

## Props and kits

A [prop](../../docs/examples/prop3D.json) names a model asset. Its `materials` map assigns a `material3D`
file id to each model slot you want to change. Supply that kind in your game when you use the map.
The optional collider is a box or sphere. Each socket has an id, a local position in metres and an
optional unit quaternion for rotation.

`module3D` registers props and [kit blueprints](../world-builder/README.md#kit-blueprints).
Import `sceneKinds` from `@automataframework/3d/scene` to check these files without a graphics device.

## Pose and clip files

`figureKinds` in `@automataframework/3d/scene` includes [pose3D](../../docs/examples/pose3D.json) and
[clip3D](../../docs/examples/clip3D.json). A pose gives local position, quaternion rotation or scale by joint name.
A clip names the model asset and GLB clip and records its frame rate, loop setting and event markers.
Joint curves stay in the GLB. The schema also checks optional property tracks and their frame order.
Playback of those tracks is deferred to A-28a.

## Switch presets

[Vintage](vintage.md)
provides retro lighting and [Modern](modern.md) provides physical lighting.
The frozen `lookPresets` object holds both defaults.
Pass only the adapters your game uses. To compare both, open `/looks/` or set up the stage as follows.

```ts
import { module3D } from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { modernLook } from '@automataframework/3d/modern'

const looks = [vintageLook(), modernLook()]
const modules = [module3D({ looks, look: 'vintage' })]
```

To choose the initial preset in `automata.json`, omit `look` from the module and set
`"look3D": "modern"` or `"look3D": { "preset": "vintage", "mood": "dusk" }`.
Read the current preset settings (`LookSettings`) with `stage.look3D()`. Call `stage.setLook3D({ textures: 'palette' })`
to select [prepared textures](../world-builder/README.md#prepare-a-picture).
Switch with `stage.setLook3D('modern')`. The next draw keeps the camera and actors in place.
Both presets share `mood`, `textures`, `textureFilter`, `filter`, `grade` and `lessMotion`.
Keep these display settings out of replay state.

## Recolour a figure

Set `beforeDraw3D` on the module to inspect `draws.camera` and `draws.figures` after submission.
For each tagged figure, use `regions` to choose the colours and call `setColours` before presentation.
Cache by layer and check both the region buffer and tint. A morph can replace the regions without changing the tint.
See [Paper Wings](../examples-3d/seams/src/main.ts).

## Draw shapes

Call these functions in `onPrepare(simulation, renderer)`.

```ts
import { camera, clear3D, drawBox, drawPlane } from '@automataframework/3d'

clear3D(renderer, '#25344c')
camera(renderer, { position3D: { x: 0, y: 4, z: 10 }, target3D: { x: 0, y: 1, z: 0 } })
drawPlane(renderer, { position3D: { x: 0, y: 0, z: 0 }, scale3D: { x: 12, y: 1, z: 8 }, color: '#8cabc0' })
drawBox(renderer, { position3D: { x: 0, y: 0.5, z: 0 }, color: '#ff854c', owner: 2 })
```

The box and horizontal plane are one unit across. The capsule is one unit across and two tall. Shapes are centred on their position. Rotation uses a unit quaternion. Colours use six hexadecimal digits.

For tools, `stage.readTargets3D()` returns colour with lighting in alpha, depth from 0 to 1 and the owner number at each pixel, top row first. Reading back a frame can stall rendering. The `@automataframework/3d/scene` entry exposes the camera and matrix calculations in Node.

## Follow a camera rail

List a `cameras3D` file called `view` and a `path3D` called `bridge` in the game's manifest. Start the view from a copy of `cameraPresets.isometric`. The preset label is descriptive, so copy the fields into the file as well. The orthographic height is in metres. Negative pitch looks down. For example, `{ mode: 'orbit', pitch: -20 }` places the camera above its target, just like `orbit.pitch: -20`.

```ts
import type { Simulation } from '@automataframework/core'
import { cameraRig3D, useCamera3D, releaseCamera3D } from '@automataframework/3d/scene'

function followBridge(simulation: Simulation, tickOnBridge: number, crossing: string) {
  if (tickOnBridge === 0) {
    crossing = useCamera3D(simulation, { rail: { id: 'bridge', ticks: 120 } })
  }
  if (tickOnBridge === 120) releaseCamera3D(simulation, crossing, { blendTicks: 12 })
  return { crossing, pose: cameraRig3D(simulation, 'view').pose }
}
```

Call `followBridge` after moving the player each tick. Keep the returned request id in the game's state and pass the latest pose to `camera(renderer, pose)` in draw.

A rail counts points from zero. Use `{ id: 'bridge', at: 1.5 }` to stop midway between the second and third points, or `at: 'follow'` with a request target. Both use the rig’s blend duration unless you set `blendTicks` or exceed the cut distance. A timed ride starts immediately by default. The highest priority wins and the newest wins ties. A save includes the requests, camera arm and progress through the active shot. Supply a world query as the third argument of `cameraRig3D` to test walls. Read opacity by object path from `cameraFades(simulation)`.

## Draw a camera rig

Open [the camera example](../examples-3d/camera/public/config/follow.json) at `/camera/?rig=follow`. Walk across the courtyard and turn the camera. The [rig](src/cameras/drawing/adapter.ts) follows the guard with damping. Use the saved yaw for movement and picking even while the picture catches up.

Name the pieces you want in a format 3 `cameras3D` file. Leave all three fields out for the original camera and shake.

| Field | Name | What it draws |
| --- | --- | --- |
| `body` | `OrbitFollowBody` | Damped orbit or shoulder tracking. The shoulder recenter time sets the damping. |
| `body` | `SplineDollyBody` | A ride at the saved place on a `path3D`. |
| `aim` | `HardLookAtAim` | Face the target of the shot or rail. |
| `aim` | `PanTiltAim` | Turn by the saved yaw and pitch in first person. |
| `extensions` | `["FollowZoomExtension"]` | Keep the width seen at the target when the rig first draws. |
| `extensions` | `["ConfinerExtension"]` | Stay in the active scene camera’s box or sphere region, or the region of the object named by the rig id. |

Call `cameraRig3D` each tick. The renderer prepares the picture automatically for an opted-in rig. Supply `cameraQuery3D: worldQuery3D` to `module3D` for collision and wall sweeps on the drawn pose. The automatic scene draw uses those wall opacities. For custom materials, read `drawnCameraFades(renderer)` in `onPrepare`. The feel table's camera trauma supplies the impulse and seeded noise. Both stop under reduced motion.

## Try the starter

Open `/sectors/` on the pull request preview to explore the hall and terrace. Open `/starter-3d/` to play. A shoulder camera follows the base figure through a sector room. Use the left stick or WASD to reach the gold cube three times. Turn with the arrow keys and press L to switch styles. The hint follows the cube because the game calls `hint` each tick with a world position in `at`.

From a workspace checkout, run `node packages/create-automata/src/bin.ts my-game --3d` with Node 24. Without the flag, choose **3D** at the prompt. Scripts without a terminal default to 2D. Installing the generated game from npm requires a published version of this package that matches the starter.

The [starter](../create-automata/template-3d/src/game.ts) loads the room and its light field, then opens one stage with both adapters. Its rules track movement on a floor plan. The prepare system maps that plan onto the X and Z axes and uses Y for height.

## Load a scene

For a runtime switch, await `loadScene(assets, 'yard')` before replacing the current scene.
It resolves prefab files, loads each model once and follows `material3D.material` and `sound.sound`
on components. Material files may name a `texture` and a `normal` image. The result holds `content`,
`models`, `materials`, `textures` and `sounds`. Call its `release()` after the next scene takes over.

A format 2 file with `kind: "scene3D"` lists objects by ID. Each collision shape in a `body3D` has an ID too. An object can name a parent, a model and a surface. Choose `mesh` for triangles or `splat` for splats. Both share the stage's depth and owner targets.

Import `scene3D` and `resolveScene` from `@automataframework/3d/scene`. Call `resolveScene(scene3D(data))` to expand prefabs and compute world transforms. Pass the resolved scene to `drawScene` during drawing. Use `writeScene` to save the source scene with its overrides, in the standard form of a content file. If the scene has components, pass your own kind from `sceneKind3D` as the second value.

In a running game, pass `module3D({ scene: 'yard' })`. Then import `scene3D`, `placeOf3D` and `changeObject3D` from
`@automataframework/3d`. `placeOf3D(simulation.content(scene3D, 'yard'), 'coin')` returns where the file puts a thing.
`changeObject3D(simulation, 'coin', { position3D: { x: 1, y: 0, z: 2 } })` changes it in this run and saves the change with the game.

In the built-in surface pipeline, opaque unskinned splats cover the Gaussian out to half maximum.
The quad extends to 1.18 standard deviations. Skinned splats use a unit extent and a smooth edge.
Both limit the projected radius to 0.35 in normalised device coordinates at close range.

### Share a prefab

List the [lamp](../../docs/examples/prefab3D.json) as a `prefab3D` file in `automata.json` to use it in several scenes.
You can also describe the same lamp in code.

```ts
import { prefab, resolveScene, scene3D } from '@automataframework/3d/scene'

const lamp = prefab({
  format: 1,
  kind: 'prefab3D',
  id: 'lamp',
  objects: [
    { id: 'post' },
    { id: 'bulb', parent: 'post', position3D: { x: 0, y: 2, z: 0 }, tags: ['glass'] },
  ],
})
const yard = scene3D({
  format: 2,
  kind: 'scene3D',
  id: 'yard',
  objects: [
    { id: 'east', prefab: 'lamp', overrides: { bulb: { position3D: { y: 3 } } } },
    { id: 'west', prefab: 'lamp' },
  ],
})
const { objects } = resolveScene(yard, undefined, { lamp })
```

The east bulb keeps its height when the lamp changes. Both bulbs follow the lamp's x and z coordinates.
Read `fields['position3D.y']` on each resolved bulb to see `overridden` or `inherited`.
Components follow the same rule. A list such as `tags` changes as a whole.

An inline prefab in `yard.prefabs` takes precedence in that scene. A file prefab names other files by id.
For a nested lamp, use a path such as `post/bulb` in `overrides`. Loops are errors.
Pass the same `{ components }` to `sceneKind3D` and `prefabKind` when the game defines components.
Use `writeContent(sceneKinds.prefab3D, lamp)` from the core writer to save the lamp.

## Draw a figure

List the figure JSON in `content` as `figure3D` and its model in `assets` as `model3D`. Figures draw as meshes by default. Set `"surface": "splat"` to read the matching `.splat.glb` beside the model.

Export a figure with its skin and embedded PNG base colour texture. Run `npx automata bake hero` for a figure with ID `hero`, or `npx automata bake` for all figures and plain splat models. A static triangle model with `"surface": "splat"` needs neither a skin nor a texture.

For `models/hero.glb`, the command writes `models/hero.splat.glb` beside it. Leave that generated file out of `automata.json`. Commit it or bake it during your build. Run `npx automata check` to catch missing files, changed settings and hand edits. Change the source or the figure's `bake` settings and bake again. Unchanged files keep their timestamps.

Open `/figure/` in the [preview](../../scripts/preview.ts) for both figures, `/figure/?surface=splat` for splats or `/figure/?surface=compare` for a side-by-side comparison. Press V to switch surfaces, Space to change camera and C to recenter.

After `stepFigures(world)` updates the poses, draw them in `onPrepare`. Each pose already includes its world placement.

```ts
import { drawFigure } from '@automataframework/3d'
import { rig, pose } from '@automataframework/3d/scene'

for (const entity of world.query(rig, pose)) {
  drawFigure(renderer, entity.get(rig)!.figure, entity.get(pose)!)
}
```

A figure can use up to 128 joints on WebGL2 and WebGPU. The renderer keeps every joint, including those with no vertex weights.

`boneRows(order, matrices, into?)` packs the first three rows of each column-major pose matrix in skin order. Each row becomes a column of a shader `mat3x4`.

## Change a figure during play

After the stage opens, call `registerFigure(renderer, id, parts, rig)` with a mesh, a splat cloud or an array
of parts. Give each point four joint indices and weights. Pass `updateFigure(renderer, id, { part: 0, positions })`
with the original array length to move the first part. The stage combines repeated vertex edits into
one upload per dirty part per frame. Keep the geometry out of saves. Call `releaseFigure(renderer, id)` when done.

Give each part a `layer` from 0 to 31. The unsigned `layerMask` selects one bit per layer.
For a body on layer 0 and two markings on layers 1 and 2, use 1 for the body alone, 7 for both
markings and 3 or 5 for just one. Pass `{ layerMask, tag }` as the third argument to `drawFigure`
to override visibility and identify that draw in a pipeline.

[Paper Wings](../examples-3d/seams/src/main.ts) wraps the pipeline's `draw` method.
Use `isFigureBatch(batch)` to read a `FigureBatch` and check its `tag`. The optional
`regionBuffer` holds one byte per expanded corner or splat. Supply `regions` on live parts or
`_REGION` on GLB primitives. A baked splat inherits the corner with the largest barycentric weight.
Paper Wings uses these bytes to update vertex colours, then forwards the frame, shot and hooks.

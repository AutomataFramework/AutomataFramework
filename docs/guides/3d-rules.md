# 3D rules and hidden gems

![Two characters standing in front of a doorway in Lantern Hall](pictures/3d-rules.png)

## Place a character on the floor

- Use metres. Up is +Y, east is +X and north is −Z. Camera yaw starts at north and turns clockwise in degrees. At yaw 0, `moveDirection({ x: 0, y: -1 }, 0)` points north. Pass the current yaw to turn stick input into a horizontal world vector.
- Write sector points as `[x, z]`. Give `loop2D` positive signed area, counterclockwise in the coordinate pair. Try `[[0,0],[4,0],[4,3],[0,3]]`. Reverse the winding for each ring in `holes2D`. With north at the top of a map, +Z points down, so the example looks clockwise on screen.
- For a walkable `open` or `door` portal, keep the bottom within 0.5 m of both floors at both ends. The bottom includes the sill. A `step` portal builds a ramp with a run twice the rise. All three need walkable sectors, at least 0.6 m of width and 1.7 m of height.
- Spawn a floating capsule at its centre. Place the figure at `capsuleFeet(simulation, capsule)`. The feet sit `height / 2 + hoverHeight` below the centre, or 1.1 m with the defaults of 1.2 m and 0.5 m. On a level floor at Y = 0, start the body at Y = 1.1.

## Keep the subject in view

Import `capsuleFeet` and `capsuleCameraTarget` from `@automataframework/physics`. Use `capsuleCameraTarget(simulation, capsule)` for a floating capsule. It carries the body ID, feet, facing, velocity, support, stride phase and landing speed on the impact tick. For a grounded subject without a body, use `followTarget(feet, facing, velocity)`. Velocity defaults to zero and uses metres per second.

Import `followTarget`, `moveDirection` and the rig helpers below from `@automataframework/3d/scene`.

- **Walls.** After moving the subject, resolve `cameraRig3D(simulation, 'view', query)` with your `cameras3D` file ID and world query. Read `cameraFades(simulation)[path] ?? 1` for the opacity of a scene path. If your draw callback receives a numeric mesh owner, map it to the path first.
- **Rails.** List a `path3D` named `bridge`. Once at entry, save the ID from `useCamera3D(simulation, { rail: { id: 'bridge', ticks: 120 } })`. Resolve the rig each tick. Return control with `releaseCamera3D(simulation, id, { blendTicks: 12 })`. To hold halfway between points 1 and 2, replace `ticks: 120` with `at: 1.5`. [Follow a camera rail](../../packages/3d/README.md#follow-a-camera-rail).
- **Photos.** With `module3D`, run the `photo.open` action with `{}` to request photo mode and pause running scenes. Its optional `priority` defaults to 0. Pair it with `photo.close` and `{}` to release the request and resume the same scenes. Scenes already paused stay paused.

## Build and light the scene

- **Terrain.** Import `createMeshHeightmap` from `@automataframework/3d`. The call `createMeshHeightmap([[0, 0], [0, 1]], 2)` returns triangle `positions` and `indices`. Columns advance along X, rows along Z and values set Y. Use a rectangular grid at least 2 by 2. Spacing defaults to 1.
- **Clothes.** Use `buildOutfit(mesh, recipe.outfit)` and `buildHair(mesh, recipe.hair)` from `@automataframework/characters/author` on the same sculpted mesh. Pass their results to `bindCloth(garment, hair)`. For a fitted coat, try `"cut": "tailored"` and list layers from skin outwards. [Fit clothing and hair](../../packages/characters/README.md#fit-clothing-and-hair).
- **Figures outside the browser.** From `@automataframework/3d/scene`, call `const result = await loadFigures(manifest, read)`. Supply the manifest's `assets` and `content` and an async reader that returns a `Uint8Array` for each path relative to the public folder. If `result.ok` is false, inspect `result.problems`. Otherwise call `giveFigures(result.value, host)` on the simulation's own host before spawning or stepping figures.
- **Sparks.** Save the burst's start tick and origin. Sample `particlesAt3D` from `@automataframework/core` with the emitter and `{ startTick, tick, tickProgress }`. Add the returned offsets in metres to the origin. [Replay a burst of sparks](../examples/emitters.md).
- **Decals.** Prefix a marking's material ID with `decal-`, as in `decal-arrow`. Modern excludes it from shadow casters, Vintage draws it in a separate pass and the world baker skips it for occlusion. Keep the solid wall as the caster.
- **Materials.** In `material3D`, `roughness`, `metallic` and `opacity` range from 0 to 1. The two `repeat` values are tiles per metre. `normalStrength` scales relief. For `maps.normal`, encode each tangent-space direction component as `round(128 + 127 * component)`. Flat is RGB (128, 128, 255). In a custom `BuiltMesh`, keep `normals` and `tangents` as XYZ float triples. Baked sky directions use two signed bytes per vertex in `bentNormals`, with `[0, 127]` for up. See the [sky encoder](../../packages/world-builder/src/light/sky.ts).
- **Lights.** In `light3D`, use `lux` for the sun, `lumens` and a `range` in metres for local lights. A spot uses a `direction3D` vector and half-angle cosines for `cone.inner` and `cone.outer`. The inner cosine must be at least the outer one.

Next, [test the route and replay it](testing-with-automata.md).

[Reproduce](../guides.md#reproduce-a-picture) state [`3d-rules`](states.json) from [`sectors`](../../packages/examples-3d/sectors/src/main.ts)
with `automata shot --tick 31 --size computer --file 3d-rules.png`.

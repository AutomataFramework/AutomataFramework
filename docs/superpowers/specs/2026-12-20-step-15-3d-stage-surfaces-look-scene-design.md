# Step 15, M1: the 3D stage, surfaces, the look and the scene file

This spec covers the first 3D milestone, **M1**: roadmap rows `15`, `15-surf`, `15-look`, `15-hint` and `15-scene`
([roadmap, 3D](../roadmap-details.md#3d)). It is ready for an independent spec audit. Rows `15-bake`, `15a` and
everything from `16` on are out of scope and are named only where M1 leaves them a hook.

Base: `main` at `14cdb25904d995f7aae94a32318ebf05db310856`. Reference: the saved implementation of #72 at
`8218c93f3fddd8d3fdbbc646a47f296210af27b7`, read with `git show`, never checked out. M1 ports only what each row needs.

The owner's standing rule is that design questions are asked before a spec is written. This spec was written under
the overnight approval, so its questions are answered here and listed for the owner in
[Decisions taken under overnight auto-approval](#decisions-taken-under-overnight-auto-approval). Five of them are for
the owner to confirm: D2 and D3 before M1-3 is built, D16 before M1-6, and D5 and D7 before the look's golden pictures
are approved (3D-32). None of them stops a unit from being built on the decision as written.

## Outcome

A game can be 3D. It hands the shell a 3D stage, draws boxes, glTF models and splats with plain calls from `draw`, and
picks its look with one line in `automata.json`. Meshes and splats share one colour, depth and owner picture on WebGPU
and on WebGL2, so they hide each other correctly and the look treats their pixels alike. A hint sits over a thing in
the 3D world. A scene is one small versioned JSON file, or the same data written in code, and both give the same game.
A 2D game downloads none of it.

## What was checked

Checked on 2026-12-20 against the repository at the base commit, the saved #72 commit, and the public repository
`siliconjungle/shapeshift-labs-ink-studio` read through the GitHub API. Nothing was installed or run from Ink Studio.

### This repository

| Fact | Where |
|---|---|
| The shell imports `openStage2D`, `frameStats` and `rendererName2D` from `@automataframework/2d` in four files | `shell/src/features/{start/start,api/api,play/session,debug/wire}.ts` |
| The stage the shell uses has `canvas`, `background`, `fit`, `view`, `uncovered`, `seen`, `resolution`, `limitPixelRatio`, `draw`, `pointAt` and `timeUpdate` | `2d/src/features/stage/stage.ts` |
| Six shell features read `hints.view()` and place things on the page with their own sums. The sixth, `goal-marks/GoalMarks.svelte`, is on `main` at `d553e562`, after this branch's base | `hint-list/reader.ts`, `hit-marks`, `sound-marks`, `goal-marks`, `notice-lane`, `subtitle-room` |
| The fit rule (`viewOf`, `insideView`, `fitScale`) is pure and lives in the 2D package | `2d/src/features/renderer/fit.ts`, 98 lines |
| Core has `Vector2D` and no `Vector3D` | `core/src/features/maths/` |
| A content file's `kind` and every `id` must match `^[a-z][a-z0-9-]*$`, so `scene3D` is refused today | `core/src/features/manifest/manifest.ts` |
| A manifest asset is `image`, `sound` or `font` | the same file |
| A package hands its kinds to `automata check` from a Node-safe entry found beside the game | `tools/src/features/check/shell.ts` |
| A game hands optional pieces in through `startGame`; the manifest only names them | `shell/src/features/extension-start/` |
| Line budgets count `src/` only, by part, and a part is a list of `src/features/` folders | `scripts/check-line-budgets.ts` |
| A layer test lets a feature import only `lib/` and lower features, and knows a fixed list of entry files | `tests/lib/layers.ts` |
| `tests/no-content.test.ts` refuses pictures, sounds and fonts under `packages/`; `.glb` is not in its list | `tests/no-content.test.ts` |
| Copied third-party code sits in a `vendor/` folder with a `SOURCE.md` naming the commit and each file's sha256 | `packages/art/vendor/unfake/SOURCE.md` |
| CI's Chromium runs software WebGPU behind `--enable-unsafe-webgpu`; a screenshot of a WebGPU canvas is blank | `2d/tests/features/run/webgpu.spec.ts` |
| The starter shows 3D as a disabled choice | `create-automata/src/bin.ts` |
| The Automata 56 colours are named in the owner rules and the roadmap; their values are in no file | a search of the repository |

### The saved implementation (#72)

It drew through PixiJS 8 with one colour target and a depth buffer, imported `createStats` from the 2D package, and
read static `.glb` meshes in one 229-line file (positions, normals, vertex colours, base colour, node transforms). It
had no owner target, no textures or UVs, no splats, no look pass and no scene file. Its names break today's rules:

| In #72 | In M1 | Rule |
|---|---|---|
| `openStage3d`, `stage3d`, `run3d`, `camera3d`, kind `level3d` | `openStage3D` (it takes `stage3d`'s options), `run3D`, `camera3D`, kind `scene3D` | uppercase `3D` |
| `drawBox`, `drawPlane`, `drawPlayer`, `drawModel`, `drawLevel` | `drawBox3D`, `drawPlane3D`, `drawCapsule3D`, `drawModel3D`, `drawScene3D` | a name with a 2D and a 3D form says which |
| `rendererName`, `readGlb`, `Shape`, `Piece` | `rendererName3D`, `readGlb3D`, `Geometry3D`, `Drawn3D` | the same |
| `Mat4`, `Vec3`, `Quat`, `M` | `Matrix4`, `Vector3D`, `Quaternion3D` | full words |
| `at`, `turn`, `size` on a 3D thing | `position3D`, `rotation3D`, `scale3D` (`size3D` for a box's own size) | full words, `3D` |
| locals `l`, `p`, `m`, `i`, `k`, `px`, `qx` | `renderer`, `problem`, `matrix`, `index`, `column`, and named fields | full words |

`screenSize` and `FrameStats` stay bare: the first is flat pixels and the second moved to core in M0. `Matrix4` joins
the dimension-free list in `tests/dimension-names.test.ts`: a 4 by 4 matrix is the same thing in 2D and 3D.
`controls3d` is not ported in M1; it returns with the cameras of step 17 as `controls3D`.

### Ink Studio

| Fact | Evidence |
|---|---|
| Commit to pin | `508850a873306b981fa2159a014d49a29307da8d`, the head of `main`, committed 2026-12-14 22:54 UTC |
| Package | `@shapeshift-labs/ink-studio` 0.1.0, MIT, `"private": true`, not on npm, no `dependencies`, no `exports` map |
| Language and build | Plain JavaScript (`.mjs` and CommonJS `.js`), no TypeScript and no type files. `dist/` is not committed; `prepare` runs `node scripts/build.js`. The two browser entries import `src/` directly and need no build |
| Size | 6,039 files and about 44 MB; `files` ships `examples/`, `docs/`, `demos/` and `lab/` |
| WebGPU entry | `webgpu.mjs` exports `createGaussianSplatRenderer(device, { format = 'rgba8unorm', pointAdapter, contours, chunkArenaBytes, opaqueDepthCull })` from `src/webgpu/gaussian-renderer.mjs`. It takes the caller's device and draws into the caller's single-sampled `rgba8unorm` or `bgra8unorm` texture |
| WebGPU and a shared depth | A frame may pass `opaqueDepth`, which must be a single-sampled `depth24plus` render target of the same size (`src/webgpu/opaque-depth.mjs`), with `cameraSnapshot`. The colour is then loaded, not cleared, and the depth is bound read-only. The splats are sorted and blended. They write no depth and no owner. `contours` gives a packed depth target but cannot be combined with `opaqueDepth` |
| WebGL2 entries | `webgl.mjs` exports `createRenderer(canvas, { toolkit, ... })`, which makes its own `webgl2` context with `depth: false` and needs Ink's toolkit object, and `createSplatPipeline(gl, ...)`, which takes the caller's context and gives shader programs, one of them a sort-free `opaque` variant |
| WebGL2 targets | Its own: `RGBA8` colour attachments, a `DEPTH_COMPONENT16` renderbuffer, and owner and depth packed into `RGBA8` (`src/webgl/targets.mjs` and its packed depth helper) |
| Splat files it reads | `decodeGaussianSplat` reads PLY and SPZ (versions 1 to 4) into `{ format, count, degree, positions, scales, rotations, opacity, dc, sh }`. `gaussianGltfWorld` reads glTF with `KHR_gaussian_splatting`, and needs the whole toolkit |
| Skinned splats | The glTF reader takes `JOINTS_0` and `WEIGHTS_0` as `VEC4`, exactly four a point, and refuses `JOINTS_1` |
| "Splat interchange 1.0" | No file, name or schema by that name is in the repository. "Interchange" there means the glTF and MaterialX round trips |

Two things follow. First, neither Ink Studio renderer writes into a colour, depth and owner picture shared with
meshes: the WebGPU one only tests against a mesh depth, and the WebGL2 one owns its context and its own targets. The
roadmap's rule for `15-surf` and the look's outline both need splat pixels in the shared depth and owner. Second, a
published npm package cannot sensibly depend on a private 44 MB git repository with no types. D2 and D3 settle both.

## Seams M1 assumes from Pre-15 (M0)

M0 lands before M1-1. M1 builds on these and changes none of their meaning. If M0 lands a seam under another name,
M1-1 takes M0's name and nothing else in this spec changes.

- **`Stage` and `OpenStage` in core** (Strategy). `Stage` has the eleven members listed above plus `stats()` and
  `toPage`. `OpenStage` is `(options: { manifest, pixelArt, parent, canvas?, read }) => Promise<Stage>`, the options
  `openStage2D` takes today. The 3D stage reads no content file itself, so it needs no `files`; it ignores
  `pixelArt`, because its look decides the grid. The shell's `startGame(game, { stage })` takes an opener and
  defaults to the 2D one handed in by the game's own import, so `packages/shell` imports nothing from
  `@automataframework/2d`.
- **The two names stay bare.** `stage` is in the `bothForms` list of `tests/dimension-names.test.ts`, so M0 adds
  `Stage` and `OpenStage` to that test's `dimensionFree` list with the reason: one interface every stage, 2D or 3D,
  fulfils.
- **`FrameStats` and `createStats` in core.** A stage owns its counter and `stats()` returns it with `renderer`.
- **The parts registry in core**, per context: `step`, `save`, `load` and `stop`, called from `tick`, `serialize`,
  `restoreState`, `reset` and `release`. M1 registers no part. It is named so the audit can see M1 needs none.
- **One `toPage`**. `Stage.toPage(place)` returns `{ x, y, visible }` in page pixels for a place in the game, and
  `host.hints.toPage` is the only caller in the shell. The 2D stage always answers `visible: true`.
- **The sums are out of Svelte.** The hit marks, the sound marks, the goal marks and the notice lane take their
  page points from that one `toPage` in `.ts` files, and `ActionHints.svelte` already hides a marker and its ring
  when `visible` is false. So M1 edits no `.svelte` file.

M1 needs one thing M0's list does not name: the fit rule in core. If M0 has not moved `fit.ts`, M1-1 moves it to
`core/src/features/stage/fit.ts` unchanged, the 2D package imports it from core, and core's own layer list in
`packages/core/tests/architecture.test.ts` gains the `stage` folder if M0 did not add it.

## Design

Patterns are named from Game Programming Patterns where one fits.

### Packages and what a 2D game pays

`@automataframework/3d` is new and MIT. It depends on `@automataframework/core` and `zod`, both at the pins the other
packages use, and on nothing else. It does not depend on `@automataframework/2d` or `pixi.js`.

It has two entries:

- `@automataframework/3d` is the stage, the drawing calls, the surfaces and the looks. It needs a browser.
- `@automataframework/3d/scene` is pure and Node-safe: the scene file, the `.glb` reader, the maths, the camera sums
  and the kinds `automata check` reads. It touches no DOM and no GPU.

A 2D game never imports either. Core gains only names and types (below), and the shell gains nothing that imports
3D: a 3D game hands `openStage3D` to `startGame`. Three tests hold this (3D-4 to 3D-6).

Core changes, all Node-safe:

- `maths/vector-3d.ts`: `Vector3D = { x, y, z }` with `add3D`, `subtract3D`, `dot3D`, `cross3D`, `length3D` and
  `normalize3D`, written like `vector-2d.ts` (an optional `into`, `Math.sqrt`, never `Math.hypot`).
- `manifestSchema`: `look3D: z.string().min(1).optional()`; the asset kind `model3D` with optional
  `surface: 'mesh' | 'splat'` and `role: 'figure' | 'piece'`; and a kind name may end in `2D` or `3D` (D8).
- `Hint.at` and the marks take a 3D place (see [The hint](#the-hint-over-a-3d-thing-15-hint)).

### One renderer, two backends (Strategy)

M1 owns its renderer. `GraphicsBackend3D` is the interface, `webgpuBackend3D` and `webgl2Backend3D` are its two
implementations, and `openBackend3D(canvas)` picks one: it asks for a WebGPU adapter and device first, and only when
both arrive does it take the canvas's `webgpu` context. Otherwise it takes `webgl2`. With neither it throws a
plain-words error the shell already shows. `rendererName3D()` is `'webgpu'` or `'webgl2'`.

```ts
export type GraphicsBackend3D = {
  name: 'webgpu' | 'webgl2'
  /** Colour, depth and owner at this size. They are made again only when the size changes. */
  resize(width: number, height: number): void
  createGeometry(description: GeometryDescription3D): Geometry3D
  createTexture(source: TextureSource3D): Texture3D
  createProgram(source: ProgramSource3D): Program3D
  /** One pass into the three targets: clear, then each draw. Depth test `less`, depth write on, no blending. */
  drawSurfaces(frame: SurfaceFrame3D): void
  /** One full-screen triangle that reads the three targets and writes the canvas. */
  drawLook(program: Program3D, uniforms: LookUniforms3D): void
  /** The three targets as numbers, top row first. For tests and tools, never per frame. Depth comes packed. */
  readTargets(): Promise<Targets3D>
  /** The canvas's own pixels, RGBA, top row first. */
  readFrame(): Promise<Uint8Array>
  /** Fills the three targets by drawing them, for tests: a depth target cannot be copied into on WebGPU. */
  writeTargets(targets: Targets3D): void
  release(): void
}
export type Targets3D = {
  width: number
  height: number
  colour: Uint8Array // 4 a pixel
  depth: Float32Array // 0 to 1, in steps of 1 / 16,777,215
  owner: Uint16Array
}
```

The three targets are the same on both backends:

| Target | WebGPU | WebGL2 | Holds | Cleared to |
|---|---|---|---|---|
| Colour | `rgba8unorm` | `RGBA8` | red, green, blue: the surface's own colour, display-referred. Alpha: how lit it is, 0 to 1 | the background colour, alpha 255 |
| Depth | `depth24plus` | `DEPTH_COMPONENT24` texture | window depth, 0 near to 1 far | 1 |
| Owner | `r16uint` | `R16UI` | which drawn thing owns the pixel, 1 to 65,535; 0 is nothing | 0 |

- The depth is a texture on both, never a renderbuffer, because the look reads it. `depth24plus` is also the format
  Ink Studio's WebGPU renderer takes as `opaqueDepth`, which keeps D2's later door open.
- WebGL2 needs no extension: `RGBA8` with `R16UI` as two draw buffers and a sampled depth texture are core. The owner
  is cleared with `clearBufferuiv` and read through `usampler2D`. WebGPU reads it as `texture_2d<u32>` and the depth as
  `texture_depth_2d`, both with `textureLoad`.
- **A depth target cannot be read back directly on either backend.** WebGPU refuses `depth24plus` as the source of a
  copy to a buffer, and WebGL2 refuses `readPixels` on a depth attachment; a float target would need
  `EXT_color_buffer_float`. So `readTargets` draws one full-screen pass, on both backends, that loads each depth
  and writes `round(depth * 16777215)` as three bytes into a spare `RGBA8` target, red lowest, with alpha 255. That
  is the packing Ink Studio's WebGL2 renderer uses, and it needs no extension. The colour, the packed depth and the
  owner are then read the ordinary way: `copyTextureToBuffer` on WebGPU, and on WebGL2 `readPixels` as `RGBA` bytes
  for the two `RGBA8` targets and as `RGBA_INTEGER` with `UNSIGNED_INT` for the owner. `Targets3D.depth` is the
  packed number divided by 16,777,215.
- Nothing is multisampled and nothing blends. An integer owner cannot be resolved or blended, and every surface in M1
  is solid.
- The stored depth is the same number on both backends. WebGPU uses a 0-to-1 clip depth and WebGL2 a -1-to-1 one, so
  each backend gets its own projection matrix from the same camera, and both store
  `far / (far - near) - far * near / ((far - near) * viewDistance)`. One sum turns it back into a distance.
- A surface writes colour, lit and owner in one pass. The alpha channel is free because nothing blends, so it carries
  the light. That is how the look, not the surface, owns the number of light steps.
- The shell copies `stage.canvas` for saved pictures right after it calls `stage.draw`. Both backends allow that
  copy in the same task, so neither sets `preserveDrawingBuffer`. A look with a grid counts as pixel art for saved
  pictures and videos under the owner's 2026-12-19 rule: they are grown by a whole number, the longer side at most
  1,920.

The owner number is the draw call's `owner` option when the game gives one, otherwise the call's place in the frame,
starting at 1. A scene object keeps its place in the scene's resolved order plus 1. Past 65,535 it stays 65,535.

### The headless seam

Tests need the targets as numbers, not as screenshots, and a blank WebGPU screenshot makes that a rule. Three layers:

1. **`referenceBackend3D`**, in `packages/3d/tests/lib/`, is a third `GraphicsBackend3D` in plain TypeScript. It fills
   triangles and splat ellipses into the three arrays at the pixel centre, with the sums the shaders use. It runs in
   Node under `bun test`, is never shipped and is not in a line budget. It is the answer the GPU backends are
   compared with.
2. **`readTargets3D()`** on the 3D stage returns `Targets3D` from the live backend's `readTargets`, depth through
   the packing pass above. Playwright specs call it through `window.__automata3D`, which `run3D` sets.
3. **Each look has a reference twin** in `tests/lib/reference-looks.ts`: the same integer sums in TypeScript.

What is exact and what has a tolerance is fixed here, so no test is tuned to pass:

- A look given the same targets writes **exactly** the same frame on WebGPU, WebGL2 and the reference. The test fills
  the targets with `writeTargets`, reads them back with `readTargets` and compares `readFrame` with the look's
  reference twin run on what was read. Light and palette are whole-number sums over bytes, so nothing rounds. The
  outline compares distances as 32-bit floats, and the depth read back is packed to 24 bits while the card may keep
  more, so these targets keep every depth step at least a hundred packed steps clear of the outline's threshold.
- The surface pass is compared with the reference **with a tolerance on edge pixels only**. Triangle and ellipse edges
  may fall a pixel apart between rasterisers. A pixel counts as an edge when any of its eight neighbours has another
  owner in the reference. Every other pixel must have the same owner, a depth within `1 / 4096`, and a colour and
  lit value within 1 of 255.
- A software renderer never proves speed. `automata smooth` reports "not measured" on one, as today.

### Surfaces: meshes and splats behind one interface (`15-surf`)

`Surface3D` is the Strategy. `meshSurface3D` and `splatSurface3D` are its two implementations, and each is also the
Adapter that turns one kind of file into what the backend draws.

```ts
export type Surface3D = {
  name: 'mesh' | 'splat'
  /** Reads what this surface draws out of a `.glb`, or says in plain words what is missing. */
  prepare(backend: GraphicsBackend3D, model: Model3D, file: string): Result<Prepared3D>
  /** Adds this frame's draws of one prepared asset to the surface pass. */
  draw(frame: SurfaceFrame3D, prepared: Prepared3D, placements: readonly Placement3D[]): void
}
```

**One word chooses.** A model is a manifest asset:

```json
{ "id": "statue", "kind": "model3D", "path": "models/statue.glb", "role": "figure", "surface": "splat" }
```

The surface is the first of these that is set: the scene object's `surface`, the asset's `surface`, then the default
for its `role`. A `figure` defaults to `splat` and a `piece` to `mesh`. `role` is `piece` when left out. Nothing else
in the game changes: `drawModel3D('statue', placement)` and a scene object's `"model": "statue"` work for both.

One `.glb` may hold triangles, splats or both. A surface that finds nothing to draw says so through `automata check`
and at start, in plain words with the fix. For example: "statue.glb has no splats in it. Bake it into splats, or set
"surface": "mesh" for statue in automata.json." Until `15-bake` lands, a figure with only triangles gets exactly that
sentence.

**Lighting is the same sum for both.** `lit = ambient + (1 - ambient) * max(dot(normal, sunDirection), 0)`, with
`light3D({ sunDirection3D, ambient })` called from `draw`. The defaults are #72's: the direction
`(0.42, 0.82, 0.38)` at length 1 and `ambient` 0.38. Colours are multiplied as display-referred values. M1 does no
linear-light maths; Beautify (rows `22-t`, `22-effects`) owns that.

#### `meshSurface3D` and the `.glb` reader

The reader is #72's, split into parts and extended. It stays hand-written and Node-safe: no dependency joins.

- `readGlb3D(file, bytes)` reads the 12-byte header and the JSON and binary chunks and Zod-checks the document. It
  returns a `Model3D`: the checked document, an accessor reader, and the lists below. Every mistake names the file
  and the fix, as #72's did.
- **Triangles** (`mode` 4): `POSITION`, `NORMAL`, `TEXCOORD_0`, `COLOR_0`, indices, and the material's
  `baseColorFactor` and `baseColorTexture`. New over #72: `VEC2` accessors, `TEXCOORD_0` as float or normalised
  unsigned, images held in a buffer view (`image/png` or `image/jpeg`), and the sampler's wrap modes. A primitive
  keeps its material, so one model can have several textures. Node transforms are baked into positions and normals
  for an unskinned primitive, as #72 did.
- **A texture stays bytes in Node.** `Model3D` holds `{ mimeType, bytes }`. Only `meshSurface3D.prepare`, in a
  browser, decodes it with `createImageBitmap` (`colorSpaceConversion: 'none'`, `premultiplyAlpha: 'none'`) and
  uploads it. Filtering is linear with no mip levels in M1.
- **Refused in plain words, never ignored:** a required extension the reader does not know, a `.gltf` with outside
  files, Draco or meshopt data, `TEXCOORD_1`, and a `KHR_texture_transform` on the base colour.
- **Hooks for `15a`, parsed and kept but not used in M1:** `skins`, `JOINTS_0` and `WEIGHTS_0` (on triangles and on
  splats, four a point) and `animations` stay in the checked document with their accessors readable. A skinned
  primitive is not baked into world space; M1 draws it in its bind pose. `15a` adds `gltf-skins` and `gltf-clips` as
  new parts beside `gltf-meshes` and changes no M1 file's meaning.

#### `splatSurface3D`

**The splat file** (D2). A splat asset is a `.glb` whose point primitives carry the Khronos extension
`KHR_gaussian_splatting`, laid out as Ink Studio's reader at the pinned commit accepts it:

| Part of the primitive | What M1 reads |
|---|---|
| `mode` | 0 (points) |
| `extensions.KHR_gaussian_splatting` | `kernel: "ellipse"`; `colorSpace` `srgb_rec709_display` or `lin_rec709_display`; `projection` `perspective` when given; `sortingMethod` `cameraDistance` when given |
| `POSITION` | `VEC3` float: the centre |
| `KHR_gaussian_splatting:ROTATION` | `VEC4`, float or normalised signed: a quaternion, x y z w |
| `KHR_gaussian_splatting:SCALE` | `VEC3`, float or unsigned: the three sizes of the ellipsoid, read as stored |
| `KHR_gaussian_splatting:OPACITY` | scalar, float or normalised unsigned: 0 to 1, read as stored |
| `KHR_gaussian_splatting:SH_DEGREE_0_COEF_0` | `VEC3` float: the colour is `clamp(0.5 + 0.28209479177387814 * value)`, turned to display values when the colour space is linear |
| `SH_DEGREE_1_*` to `SH_DEGREE_3_*` | accepted and not used in M1: a splat has one colour from every side |
| `JOINTS_0`, `WEIGHTS_0` | `VEC4`, exactly four a point; kept for `15a`. `JOINTS_1` is refused |

"Read as stored" for `SCALE` and `OPACITY` is inferred from the component types the pinned reader allows (unsigned
ones, which a logarithm or a logit could not use). M1-3 confirms it once by reading the fixture with a clone of the
pinned commit, and the build reports the result (3D-22).

**Drawing** (D3). M1 draws splats solid and without sorting, into the same three targets as meshes:

- Each splat is one instanced quad. The vertex shader turns the ellipsoid into its ellipse on the screen (the usual
  projection of its covariance) and sizes the quad to cover it.
- A pixel is kept when `opacity * exp(-0.5 * distance)` is at least 0.5, where `distance` is the pixel centre's
  squared distance from the splat's centre measured in the ellipse's own sizes. A splat with opacity under 0.5 is
  never drawn. There is no dither and no blend, so the result does not depend on draw order.
- A kept pixel writes the splat's colour, its lit value, its owner, and the depth of the splat's centre. Its normal
  is the ellipsoid's shortest axis, turned to face the camera.
- Depth test and depth write are on, exactly as for meshes. A crate in front of a statue hides it and the other way
  round, on both backends, with no extra pass.

Ink Studio's own blended renderers are not used in M1. They stay one step away for soft things (16c's trees and sky):
the WebGPU one already takes this spec's `depth24plus` target as `opaqueDepth`. That is a later draw mode inside
`splatSurface3D`, not a change to games.

### The look (`15-look`)

After the surface pass, a `Look3D` reads the three targets and writes the frame. It is a Strategy with one shader
pair, and it is the only thing that knows the pixel grid, the light steps, the outline and the palette.

```ts
export type Look3D = {
  /** `automata`, `plain`, or the name of the package the look comes from. */
  name: string
  /** A pixel grid: rows across the part always seen. Left out, the look draws at the screen's own pixels. */
  grid?: { rowsLeast: number; rowsMost: number }
  /** The fragment stage for WebGPU and for WebGL2. Each reads the three targets by whole pixel. */
  wgsl: string
  glsl: string
  /** Extra numbers for this frame, at most 64 floats, the same on both backends. */
  uniforms?(frame: { width: number; height: number; near: number; far: number }): Float32Array
}
```

**The shader contract.** The stage draws one full-screen triangle and supplies the vertex stage. The look's fragment
stage gets, with the same names on both backends:

| Name | WGSL | GLSL ES 3.00 | Value |
|---|---|---|---|
| `colourTarget` | `texture_2d<f32>` | `sampler2D` | red, green, blue and lit |
| `depthTarget` | `texture_depth_2d` | `highp sampler2D` | window depth, 0 to 1 |
| `ownerTarget` | `texture_2d<u32>` | `highp usampler2D` | owner |
| `frame` | a uniform struct | uniforms | `size` (two whole numbers), `near`, `far`, then the look's own floats |

It reads them with `textureLoad` or `texelFetch` at whole pixels, never with a filter, and returns one opaque colour.
A look may read any pixel, so it can compare neighbours. It runs at the targets' size, one fragment a pixel.

**Choosing a look.** `automata.json` takes `"look3D": "automata" | "plain" | "<package name>"`. Left out, it is
`automata`. `openStage3D({ looks })` takes the looks a game hands in, as extensions are handed in: a bundler cannot
load a package named only in JSON. A look from a package has the package's name as its `name`. A private look lives
in a private package and never in this repository.

- `automata check` fails a `look3D` that is neither built-in nor a dependency in the game's `package.json`, and a
  `look3D` in a game that does not depend on `@automataframework/3d`.
- At start, a named look that was not handed in stops the game with: `automata.json asks for the look "<name>", but
  the game did not hand it in. Pass it to openStage3D({ looks: [...] }).`

#### `automataLook3D`: Neo-Retro 3D Pixel

The owner locked this look on 2026-12-18: one pixel grid, a 1 px ink outline, five steps of light and the Automata 56
palette. The light and palette rules are whole-number arithmetic on bytes, so all three implementations agree
exactly.

**The grid** (D5). The targets are drawn at the grid's size, the look runs at the grid's size, and the canvas's own
pixels are the grid. The page grows it with `image-rendering: pixelated`. The grid is `rowsLeast: 240` and
`rowsMost: 288`: a standing figure framed at a third of the height of the part always seen is 80 to 96 rows tall.

The stage picks one whole number, `cell`, the device pixels a grid pixel is shown with:

1. `keep` is the height of the part always seen in device pixels: the fit rule's scale times the manifest's height
   times the device pixel ratio.
2. `cell` is the whole number, at least 1, for which `keep / cell` is nearest 264. A tie takes the larger `cell`.
3. The canvas is `ceil(shown width in device pixels / cell)` by the same for its height, and is shown at
   `cell / devicePixelRatio` CSS pixels a grid pixel. It may run up to one grid pixel past the box, which clips it.

The grid is anchored to the canvas's top left corner and the camera's lens covers the whole canvas, so a wider or
taller screen shows more of the world and never a bar (step 10c). Rows across the part always seen stay inside 240 to
288 whenever `keep` is 1,200 device pixels or more, and at 720, 1,080, 1,440 and 1,536. In the gaps between the
ranges of small `cell` values (a 1,170-pixel phone gives about 292) the nearest whole `cell` wins: a crisp grid
comes before the range. The graphics setting's pixel-ratio cap does not change a look with a grid.

**Five steps of light.** With `lit` the alpha byte, `step = (lit * 5) >> 8`, from 0 to 4. Each channel becomes
`(channel * level[step] + 127) / 255` with whole-number division and `level = [92, 140, 186, 224, 255]`.

**The palette.** The shaded colour becomes the nearest of the 56 by the whole-number "redmean" distance, with
`mean = (red1 + red2) >> 1`:
`(((512 + mean) * dRed * dRed) >> 8) + 4 * dGreen * dGreen + (((767 - mean) * dBlue * dBlue) >> 8)`.
The lowest index wins a tie. The 56 colours are a uniform array, not a texture. `automata-56.ts` holds them as 56
`#rrggbb` strings in the palette's own order, with a test that there are 56 and no two are the same. The owner's
56 values are in no file yet (D7), so M1-4 ships 56 distinct **provisional** Neo-Retro values, marked provisional in
the file's first comment and in the look's README line. Everything else is built and proven on them: the two
backends matching, the outline and the five steps. Swapping in the owner's values later changes that one file and
regenerates the goldens, because nearest-colour matching changes with the values. Only the owner's approval of the
pictures in 3D-32 waits on the final values.

**The outline.** Depth is first turned into a distance: `near * far / (far - depth * (far - near))`. A pixel is ink
when either rule holds for one of its four neighbours, taken at the border from the border pixel itself:

1. **A depth step.** The neighbour is nearer by more than `0.05 * neighbour distance + 0.02`, whoever owns either.
   Ink goes on the farther side of every step, between two things and inside one thing. The background has owner 0
   and the far distance, so a figure gets its outline on the pixels just outside it and keeps all of its own.
2. **An owner seam.** Neither pixel is a depth step from the other, both owners are not 0, they differ, and this
   pixel's owner is the higher number. Two things that touch get one line of ink where they meet. Pieces meant to
   read as one thing, such as floor tiles, are drawn with the same `owner`.

The ink is one palette entry, `inkIndex`, one of the look's own numbers. Each rule marks one side of a boundary
only, so the ink is one grid pixel wide.

The five levels, the outline's two numbers and `inkIndex` are the look's tuning. They are set against the locked
board, with the final palette, before the goldens are shown to the owner, and nothing else in this contract changes
to do it.

#### `plainLook3D`

No grid. It writes `colour * lit` for each pixel (whole-number: `(channel * lit + 127) / 255`) and nothing else: no
steps, no outline, no palette. It draws at the screen's pixels under the graphics setting's cap, as the 2D stage
does. Edges are not smoothed in M1.

### The camera and the stage

`camera3D({ position3D, target3D, up3D, fieldOfView, near, far })` is called from `draw`. `fieldOfView` is in
degrees, top to bottom of **the part always seen**, default 50; `near` 0.1; `far` 400; `up3D` is +y. Steps 17 to 19
build camera modes that end in this same call. With no call, the camera looks at the origin from `(0, 4, 10)`.

The lens is off-axis so that the fit rule's `view` maps to the screen exactly. With the game's size `width` by
`height` and `tangent = tan(fieldOfView / 2)`, a game pixel `(x, y)` sits, one unit in front of the camera, at
`((x - width / 2) * tangent / (height / 2), (height / 2 - y) * tangent / (height / 2))`, and the lens runs from
`view.left`, `view.top` to `view.right`, `view.bottom`. The part always seen keeps its field of view wherever the
shell puts it, and the room around it shows more world.

`openStage3D(options?: { looks?: readonly Look3D[]; now?: () => number })` returns an `OpenStage`. Its `Stage` keeps
every member the shell uses with the 2D meaning (`fit`, `view`, `seen`, `pointAt` and the rest work in the game's own
pixels), and adds `project3D` and `readTargets3D`. `run3D(game, options)` is the bare loop for the framework's own
tests, as `run` is for 2D. The frame cap of #72 is not ported: the graphics setting owns it.

The drawing calls, immediate as in 2D and pooled as in #72 (Object Pool, Dirty Flag):

| Call | Draws |
|---|---|
| `clear3D(color)` | the background colour |
| `camera3D(shot)`, `light3D(light)` | this frame's camera and light |
| `drawBox3D`, `drawPlane3D`, `drawCapsule3D` | built-in shapes, each `{ position3D, rotation3D?, scale3D?, color?, owner? }` |
| `drawModel3D(asset, placement)` | a `model3D` asset through its surface |
| `drawScene3D(resolved)` | every object of a resolved scene that has a model |

### The hint over a 3D thing (`15-hint`)

```ts
export type Projected3D = { x: number; y: number; visible: boolean }
project3D(position3D: Vector3D): Projected3D
```

`x` and `y` are in the game's own pixels, the space 10a's `hint` already takes. It uses the camera of the last frame
drawn, so a marker sits on the picture the player sees. The sum is pure and lives in the Node-safe `camera` part:

1. `clip = viewProjection * (x, y, z, 1)`, with the 0-to-1 depth matrix whatever the backend.
2. **In front** (`clip.w > 0.000001`): `across = clip.x / clip.w`, `up = clip.y / clip.w`. `visible` is true when
   both are within -1 to 1 and `clip.z` is within 0 to `clip.w`.
3. **In front but outside left, right, top or bottom:** both are divided by `max(|across|, |up|)`, which puts the
   point on the edge along the line from the centre. `visible` is false. Past the far plane only `visible` changes.
4. **Behind or level with the camera** (`clip.w <= 0.000001`): `across = clip.x`, `up = clip.y` (so a thing behind
   and to the left stays left), divided by `max(|across|, |up|)`; when both are 0 the point is the bottom middle.
   `visible` is false.
5. `x = view.left + (across + 1) / 2 * (view.right - view.left)` and
   `y = view.top + (1 - up) / 2 * (view.bottom - view.top)`.

Before the first frame it returns the middle of the part always seen with `visible: false`.

**Wiring.** A place is `Vector2D | Vector3D`. M0's one `toPage` already returns `{ x, y, visible }` in page pixels;
M1 widens what it takes from a `Vector2D` to a place, on the `Stage` type and so on both stages. The 2D stage maps a
`Vector2D` as today. Given a `Vector3D` it has no camera to place it with, so it answers the page point of the
game's `(0, 0)` with `visible: false`: nothing is drawn, and nothing is guessed from `x` and `y`. The 3D stage does the
same for a `Vector2D` and sends a `Vector3D` through `project3D` first. In core, `Hint.at` takes a place; `marker`
and `hitMark` (`hints.ts`, `haptics/feedback.ts`) and a sound (`audio/audio.ts`, `audio/position.ts`) take
`position3D` where they take `position2D` today. A sound at a `position3D` carries the place to its mark and plays
centred at full reach: panning and fading by a 3D listener is not in M1, and core's 2D listener sums do not change.
In the shell, the readers M0 left use `visible` this way:

- **Action hints (10a):** the marker and ring are drawn only when `visible`. The buttons, Next and the hold ring are
  10a's and do not change; a thing in reach but out of sight keeps its buttons.
- **Goal marks, sound marks and hit marks:** they already clamp to the screen's edge. They now get the edge point
  from `project3D`, so a goal behind the camera points the right way. Their chrome does not change.

A hint's `box` on a 3D place is in world units and faces the camera: it is drawn `box.width * scale` by
`box.height * scale` game pixels, with `scale = (game height / 2) / (tangent * distance)` and `distance` the point's
distance along the camera's forward. No Svelte component's markup or style changes in M1 (3D-33).

### The scene file (`15-scene`)

One shape, two ways to write it. A scene is the plain data below. In JSON it is a content file of kind `scene3D`. In
code it is the same object passed to `scene3D(data)`, which is typed, checks it with the same schema and returns it.
There is no second builder to keep in step (D9): parity is by construction, and one resolver reads both.

```json
{
  "format": 1,
  "id": "courtyard",
  "kind": "scene3D",
  "prefabs": {
    "lamp": {
      "objects": [
        { "id": "post", "model": "lamp-post" },
        { "id": "bulb", "parent": "post", "position3D": { "x": 0, "y": 2, "z": 0 }, "model": "lamp-bulb" }
      ]
    }
  },
  "objects": [
    { "id": "floor", "model": "floor-tile", "scale3D": { "x": 8, "y": 1, "z": 8 } },
    {
      "id": "crate",
      "parent": "floor",
      "position3D": { "x": 1, "y": 0.5, "z": 0 },
      "rotation3D": { "x": 0, "y": 0.3826834, "z": 0, "w": 0.9238795 },
      "model": "crate"
    },
    {
      "id": "lamp-east",
      "prefab": "lamp",
      "position3D": { "x": 3, "y": 0, "z": 0 },
      "overrides": { "bulb": { "position3D": { "x": 0, "y": 2.2, "z": 0 } } }
    },
    { "id": "doorway", "region": { "shape": "box", "size3D": { "x": 1.2, "y": 2, "z": 0.4 } }, "tags": ["door"] }
  ]
}
```

**The schema, format 1.** Objects are strict: an unknown field is a mistake with its line.

| Field | On | Meaning |
|---|---|---|
| `format` | the file | 1. It is the version |
| `id`, `kind` | the file | as every content file; `kind` is `scene3D` |
| `prefabs` | the file | optional; a name to `{ objects }`, a reusable group |
| `objects` | the file, a prefab | a list; order is kept |
| `id` | an object | required, unique in its list, `^[a-z][a-z0-9-]*$`. It never changes when the object moves in the list |
| `parent` | an object | optional; the `id` of another object in the same list |
| `position3D` | an object | optional `{ x, y, z }`, default 0, 0, 0, local to the parent |
| `rotation3D` | an object | optional quaternion `{ x, y, z, w }`, default 0, 0, 0, 1, of length 1 within 0.001 |
| `scale3D` | an object | optional `{ x, y, z }`, default 1, 1, 1, none of them 0 |
| `model` | an object | optional; the `id` of a `model3D` asset |
| `surface` | an object | optional `mesh` or `splat` for this object |
| `region` | an object | optional `{ shape: "box", size3D }` or `{ shape: "sphere", radius }`, centred on the object |
| `visible`, `tags` | an object | optional; `true` and `[]` when left out |
| `prefab`, `overrides` | an object | optional; makes the object an instance (below). Not with `model` or `region` |
| `components` | an object | optional; a name to data, for later steps (below) |

**Parents.** An object's own matrix is position times rotation times scale, and its world matrix is its parent's
world matrix times its own. A
`parent` that names nothing, or a chain that comes back to itself, is refused with both ids.

**Prefabs and overrides** (Prototype, Type Object). An instance draws its prefab's objects under itself: the
instance's own transform is their parent. Each gets the path `<instance id>/<object id>` as its id, and so on down.
`overrides` maps a path inside the prefab to the fields that differ for this instance: any of `position3D`,
`rotation3D`, `scale3D`, `model`, `surface`, `visible`, `tags` and `components`. Everything not overridden follows
the prefab, so changing the original changes every instance and leaves each overridden value alone. A prefab may hold
instances of other prefabs. A prefab that reaches itself, an unknown prefab and an override path that names nothing
are refused, each with the names.

**Later steps add fields without breaking files.** `components` is the one door. Each name in it is checked by a
schema handed to `sceneKind3D({ components })`, a parameter with no global state. M1 hands in none, so in M1 any
component name is refused with "nothing in this game reads `<name>`". Step 16 hands in `body3D`, steps 17 to 19
`camera3D` and `rail3D`, and 14-director `actions`, each with its own schema and each optional on every object. Adding
an optional field or component keeps `format` at 1. The scene schema accepts exactly `format: 1`, so a newer file
is refused by the schema itself. M1 writes no upgrade. What a later `format` number means, and how an older file is
read forward, is row `9-data`'s to define, and the scene file follows it (D16).

**In the game.** The file is never copied into the state. The state holds only what changed:

```ts
export type SceneState3D = { scene: string; changes: Record<string, SceneChange3D> }
openScene3D(file): SceneState3D // { scene: file.id, changes: {} }
changeObject3D(sceneState, path, fields): void // records the fields for that object's path
resolveScene3D(file, sceneState?): ResolvedScene3D // pure, the same order every time
writeScene3D(file): string // the one canonical JSON text
```

`SceneState3D` is plain JSON the game keeps in its own state, so core saves, hashes and replays it with no new part.
`resolveScene3D` applies prefab, then override, then the state's change, and returns objects depth first in file
order with their world matrices. It is where a load, a replay and a changed file meet: move a parent in the state,
change a prefab in the file, reload, and every world position follows while the one overridden value stays.
`writeScene3D` writes keys in the table's order, leaves defaults out and prints numbers as JavaScript does, so a
scene made in code and saved equals its JSON file byte for byte.

**`automata check`.** The tools find `@automataframework/3d/scene` beside the game, as they find the shell's kinds,
and take `sceneKinds3D` from it. A game without the 3D package that lists a `scene3D` file is told to add the
package. The checks, each a plain sentence with the file, the line and the fix: the schema; unknown and looping
parents; unknown and looping prefabs; override paths that name nothing; a `model` that is not a `model3D` asset; a
`surface` the model's file cannot draw; and a `.glb` that cannot be read. Tools read `.glb` files with the same
Node-safe reader the stage uses.

**Ahead of `9-data`** (D16). The roadmap has `15-scene` wait on `9-data`, which is still waiting. `9-data` adds three
things: what each `format` number means, ids for records inside a file, and references checked across files by one
content registry. M1-6 goes first so step 15 and the 3D game are not held up, and it is shaped so the move is small:

- `scene-check` is the only part that walks references. It lists them as its own rows,
  `{ from, field, to, kind }`, for parents, prefabs, override paths and models. It hands core one `LinkCheck`, the
  check object extensions hand in today (`kind`, `locate` and `problems`): `locate` records each row's line, and
  `problems` is built from the rows, one `Problem` for each broken one.
- When `9-data` lands, a follow-up unit (M1-6b, touching only `scene-check` and the tools' 3D check file) hands
  those rows to its registry and deletes `scene-check`'s own walkers. Object ids take `9-data`'s rule for record
  ids; M1's pattern is the pattern `id` has today, so no file changes. 3D-41 and 3D-46 are that unit's regression
  tests: the same mistakes must still be caught, each with its file, line and fix.
- Until then nothing in M1-6 defines a second `format` number or a registry of its own.

### Parts, budgets and layers

`packages/3d` is parted in `scripts/check-line-budgets.ts` from its first commit. A part is one feature folder, and
the list below is also the layer order for `packages/3d/tests/architecture.test.ts`, lowest first: a feature imports
only features above it in this table. The last column says which entry may reach it. `scene-check` sits after the
`.glb` readers because it asks them what a model's file can draw, and `assets` sits under `draw` because
`drawModel3D` draws what `assets` prepared.

| # | Part and folder | Budget | Holds | Entry |
|---|---|---|---|---|
| 1 | `maths` | 250 | `Matrix4`, `Quaternion3D`, compose, multiply, the lens | scene |
| 2 | `scene-schema` | 200 | the Zod schema, `scene3D`, `sceneKind3D` | scene |
| 3 | `scene-resolve` | 250 | prefabs, overrides, loops, `SceneState3D`, `writeScene3D` | scene |
| 4 | `glb` | 250 | the container, the document schema, the accessor reader | scene |
| 5 | `gltf-meshes` | 250 | triangles, UVs, materials, textures as bytes | scene |
| 6 | `gltf-splats` | 150 | `KHR_gaussian_splatting` points | scene |
| 7 | `scene-check` | 150 | the cross-file checks for `automata check`, with the `.glb` readers | scene |
| 8 | `camera` | 200 | the shot, the two projections, `project3D`'s sum | scene |
| 9 | `grid` | 60 | the `cell` rule | scene |
| 10 | `backend` | 150 | `GraphicsBackend3D` and its types | main |
| 11 | `backend-webgpu` | 300 | the WebGPU backend | main |
| 12 | `backend-webgl2` | 300 | the WebGL2 backend | main |
| 13 | `backend-open` | 60 | `openBackend3D` | main |
| 14 | `surfaces` | 80 | `Surface3D`, choosing by the one word | main |
| 15 | `mesh-surface` | 250 | the mesh shader pair, geometry and texture upload | main |
| 16 | `splat-surface` | 300 | the splat shader pair, instance upload | main |
| 17 | `look` | 150 | `Look3D`, choosing by `look3D`, the shared vertex stage | main |
| 18 | `plain-look` | 60 | `plainLook3D` | main |
| 19 | `automata-look` | 300 | `automataLook3D`, `automata-56.ts` | main |
| 20 | `shapes` | 120 | box, plane and capsule geometry | main |
| 21 | `assets` | 150 | loading `model3D` assets through their surface | main |
| 22 | `draw` | 200 | the drawing calls and their pool | main |
| 23 | `stage` | 300 | `openStage3D`, fit, the frame, `project3D`, `readTargets3D` | main |
| 24 | `run` | 60 | `run3D` | main |
| 25 | `rest` | 100 | `index.ts` and `scene.ts` | |

That is 4,640 lines over 25 parts, none over 300. A part that outgrows its budget is split, never raised. The entry
`scene.ts` joins the entry list in `tests/lib/layers.ts`, and the architecture test adds two rules of its own: every
file `scene.ts` reaches is in parts 1 to 9, and no file in parts 1 to 9 names `document`, `window`, `navigator`,
`GPU` or `WebGL`. `create-automata/template-3d` gets its own row of 700, as the 2D template has.

### The starter's 3D choice

`npm create automata my-game` asks "2D or 3D?" and `--3d` skips the question. The disabled "3D (coming soon)" choice
becomes "3D", with the hint "with depth, like a diorama". `templates` gains `'3d': '../template-3d'`. With nobody to
ask, the game is still 2D. The 3D template is the 2D one's files with three differences: `src/main.ts` hands
`openStage3D()` to `startGame`, `src/game.ts` draws a floor, a box and a capsule that walks by the stick with a hint
over the box, and `package.json` adds `@automataframework/3d`. It ships no model, picture, sound or font, and its
one English words file needs one more line in the allowed list of `tests/no-content.test.ts`.

`@automataframework/3d` publishes nothing until the owner's first publish and trusted publisher. Until then the
template is checked from the workspace's source, as `scripts/preview.ts` checks the 2D starter, and
`npm create automata --3d` from npm is the owner's step, listed in the M1-7 report.

## Units

Each unit is one pull request that can be checked alone. A unit starts when the units it waits on are merged.

| Unit | Rows | Waits on | Result |
|---|---|---|---|
| M1-1 | `15` | M0 | A 3D stage on both backends: built-in shapes into the three targets, shown plainly |
| M1-2 | `15` | M1-1 | `.glb` models with textures as meshes |
| M1-3 | `15-surf` | M1-2 | Splats and the one-word switch; the mixed scene |
| M1-4 | `15-look` | M1-3 | `Look3D`, `automataLook3D`, `plainLook3D`, the manifest slot |
| M1-5 | `15-hint` | M1-1 | `project3D` through the one `toPage` |
| M1-6 | `15-scene` | M1-2; ahead of `9-data` (D16) | the scene file, in code and in JSON |
| M1-6b | `15-scene` | M1-6 and `9-data` | `scene-check`'s rows handed to `9-data`'s registry; its own walkers deleted. Tracked here, built when `9-data` lands, and nothing in M1 waits on it |
| M1-7 | `15` | M1-4, M1-5, M1-6 | the starter's 3D choice, the fixture as a preview route, the feature map |

M1-5 starts when M1-1 is merged and M1-6 when M1-2 is merged: M1-6 needs the `model3D` asset kind and the `.glb`
reader. Both can then run beside M1-3 and M1-4, with which they share only `maths`, `camera` and the readers.

### M1-1: the stage and the three targets

Adds: `packages/3d/{package.json,tsconfig.build.json,README.md}`; `src/index.ts`, `src/scene.ts`;
`src/features/{maths,camera,grid,backend,backend-webgpu,backend-webgl2,backend-open}/**`;
`src/features/{surfaces,mesh-surface,shapes,draw,stage,run}/**`;
a pass-through present inside `stage` (the same sum as `plainLook3D`, replaced in M1-4);
`tests/architecture.test.ts`, `tests/lib/{reference-backend,fixture}.ts`, `tests/features/**`,
`tests/fixtures/blockout/**` (a floor, boxes and a capsule, in code); `core/src/features/maths/vector-3d.ts`.

Changes: `core/src/index.ts` (exports), `core/src/features/stage/fit.ts` and `2d/src/features/renderer/fit.ts` (the
move, only if M0 did not make it), `scripts/check-line-budgets.ts` (the `3d` parts), `tests/lib/layers.ts` (the
`scene.ts` entry), `tests/dimension-names.test.ts` (`Matrix4` joins `dimensionFree`, and the test reads `scene.ts`
as well as `index.ts`), `packages/core/tests/architecture.test.ts` (the `stage` folder, only with the fit move),
`tsconfig.json` (the `@automataframework/3d/scene` path), `knip.json` and `playwright.config.ts`
(the new package's entries and specs), `scripts/select-browser-tests.ts` (3d's tests follow core and 3d),
`pnpm-lock.yaml` (workspace links only).

Verify: 3D-1 to 3D-13.

### M1-2: glTF models as meshes

Adds: `src/features/{glb,gltf-meshes,assets}/**`; `tests/lib/glb.ts` (writes fixture `.glb` files in the test, with a
2 by 2 texture made from bytes); `tests/features/{glb,gltf-meshes}/**`; `tests/fixtures/models/**` (broken files, as
#72 kept).

Changes: `core/src/features/manifest/manifest.ts` (the `model3D` asset kind, `surface`, `role`),
`mesh-surface` (textures), `draw` (`drawModel3D`), `tools/src/features/check/` (one new file: the 3D package's kinds
and model checks, found beside the game).

Verify: 3D-14 to 3D-19.

### M1-3: splats and the one word

Adds: `src/features/{gltf-splats,splat-surface}/**`; the splat writer in `tests/lib/glb.ts`; the mixed-scene fixture
(a mesh crate and a splat statue made of a few hundred points in code); `tests/features/{gltf-splats,splat-surface}/**`;
`tests/journeys/mixed-scene.spec.ts`.

Changes: `surfaces` (the choice), `assets`, the reference backend (ellipses).

Verify: 3D-20 to 3D-26.

### M1-4: the look

Adds: `src/features/{look,plain-look,automata-look}/**`; `tests/lib/reference-looks.ts`;
`tests/goldens/*.txt` (frames as palette indexes, one character pair a pixel, never a picture file);
`tests/features/look/**`; `tests/journeys/look.spec.ts`.

Changes: `core/src/features/manifest/manifest.ts` (`look3D`), `stage` (the grid, the look pass in place of the
pass-through), the tools check file from M1-2 (`look3D`).

Verify: 3D-27 to 3D-32. The unit merges on the provisional palette; the owner's approval of the pictures beside the
locked board follows once D5 and D7 are answered, with the goldens made again from the final values.

### M1-5: the hint

Adds: `tests/features/camera/project.test.ts`, `tests/journeys/hint.spec.ts`.

Changes: `camera` (the sum), `stage` (`project3D`, `toPage`); `core/src/features/hints/hints.ts`,
`core/src/features/haptics/feedback.ts` and `core/src/features/audio/{audio,position}.ts` (a place may be 3D);
`core/src/index.ts` (the place type); `2d/src/features/stage/stage.ts` (its `toPage` takes a place and answers
`visible: false` for a `Vector3D`); the `.ts` file of the shell's one `toPage` reader from M0 (its place type).

Verify: 3D-33 to 3D-37.

### M1-6: the scene file

Adds: `src/features/{scene-schema,scene-resolve,scene-check}/**`; `tests/features/scene/**`;
`tests/fixtures/scenes/courtyard.{json,ts}` (the same scene twice).

Changes: `core/src/features/manifest/manifest.ts` (a kind name may end in `2D` or `3D`), `draw` (`drawScene3D`),
the tools check file (scene kinds and checks), the blockout fixture (drawn from the scene).

Verify: 3D-38 to 3D-46.

### M1-7: the starter, the preview and the feature map

Adds: `packages/create-automata/template-3d/**`; `packages/create-automata/tests/` cases for `--3d`.

Changes: `create-automata/src/bin.ts`, `tests/no-content.test.ts` (one allowed words file),
`scripts/check-line-budgets.ts` (the template's row), `scripts/preview.ts` (build the blockout fixture into
`<folder>/3d` and the 3D starter into `<folder>/starter-3d`, and add both links to the preview comment),
`docs/superpowers/features.md` (rows for the 3D stage, surfaces, looks, the hint and the scene file),
`packages/3d/README.md`.

Verify: 3D-47 to 3D-50. The public example lands in the Examples repository after the package's first publish; it is
not part of this repository's units.

## Acceptance criteria

Each is a test or a measured number. "Node" is `bun test`; "browser" is Playwright on software WebGL2 and, for the
specs marked both, software WebGPU with `--enable-unsafe-webgpu`.

**M1-1, the stage and the targets**

- **3D-1.** Node: `packages/3d` builds, and `bun scripts/check-line-budgets.ts` prints one row for each of the 25
  parts, none over its budget.
- **3D-2.** Node: `packages/3d/tests/architecture.test.ts` passes with the layer order of the parts table.
- **3D-3.** Node: every name `packages/3d/src/index.ts` and `src/scene.ts` export ends in `3D` or is in the
  dimension-free list (`tests/dimension-names.test.ts`, extended to read `scene.ts`); the full-words lint passes.
- **3D-4.** Node: no file under `packages/3d` imports `@automataframework/2d` or `pixi.js`, and `package.json` lists
  only `@automataframework/core` and `zod` under `dependencies`. Dev dependencies are not counted (D15).
- **3D-5.** Node: no file under `packages/{core,2d,shell,extensions,rooms,art}/src` imports `@automataframework/3d`.
- **3D-6.** Node: every file reachable from `src/scene.ts` is in parts 1 to 9, and none names a DOM or GPU global.
  Importing `@automataframework/3d/scene` in plain Node succeeds.
- **3D-7.** Every existing 2D and shell journey and golden passes untouched, and the built 2D test game holds no
  module from `packages/3d` (read from the build's module list).
- **3D-8.** Node: the reference backend draws the blockout fixture; a box in front of another has the nearer one's
  owner where they overlap, in either draw order.
- **3D-9.** Browser, both backends: `readTargets3D()` on the blockout fixture matches the reference within the
  tolerance of [The headless seam](#the-headless-seam), and `rendererName3D()` names the backend the spec asked for.
  Depth is read through the packing pass on both; the WebGL2 run turns on no extension.
- **3D-10.** Browser: with WebGPU switched off, the game starts on WebGL2 and draws the same owners. With neither, it
  shows the plain-words error.
- **3D-11.** Node: the stored depth for one point is the same number from the WebGPU and the WebGL2 projection.
- **3D-12.** Browser, on the phone, tablet and computer profiles: the part always seen keeps its field of view, and a
  wider box shows more world on both sides with no bar. A point at the edge of the part always seen projects to that
  edge in each.
- **3D-13.** Browser: two 3D games on one page each have their own backend and camera.

**M1-2, glTF meshes**

- **3D-14.** Node: a fixture `.glb` with two primitives, UVs and a texture reads to the positions, normals, UVs,
  indices and image bytes the writer put in.
- **3D-15.** Node: each broken fixture (cut short, not a model, no mesh, an old version, a required extension, an
  outside file) gives one sentence naming the file and the fix.
- **3D-16.** Node: a file with a skin and a clip reads, keeps both in its document, and draws in its bind pose.
- **3D-17.** Browser, both backends: a textured crate's colour, packed depth and owner, read with `readTargets3D()`,
  match the reference within the tolerance.
- **3D-18.** Node: `automata check` on a game whose `model3D` asset is missing or broken prints that sentence with
  `automata.json`'s line.
- **3D-19.** Node: a 2D game's `automata check` output is unchanged.

**M1-3, splats**

- **3D-20.** Node: the splat reader reads a small fixture: the count, centres, rotations, sizes, opacity and colours
  the writer put in, for float and for normalised types.
- **3D-21.** Node: a splat primitive with `JOINTS_0` and `WEIGHTS_0` keeps them; one with `JOINTS_1` is refused in
  plain words; a kernel other than `ellipse` is refused.
- **3D-22.** Once, by hand, reported in the pull request: the fixture file is read by a clone of Ink Studio at
  `508850a873306b981fa2159a014d49a29307da8d` with the same count and centres, or the report says "not run".
- **3D-23.** Node: the mixed scene (a mesh crate, a splat statue) on the reference backend: with the crate in front
  the overlap has the crate's owner, with the statue in front the statue's, and the order of the two draw calls
  changes nothing.
- **3D-24.** Browser, both backends: the mixed scene's depth order and owner target are the same on WebGPU and on
  WebGL2: each matches the reference within the tolerance, and the two agree with each other on every pixel that is
  not an edge, in owner exactly and in packed depth within `1 / 4096`.
- **3D-25.** Browser: changing only `"surface"` for one asset from `mesh` to `splat` changes which surface owns its
  pixels and no line of the game's code. Leaving it out gives `splat` for a `figure` and `mesh` for a `piece`.
- **3D-26.** Node: a `splat` surface on a file with no splats, and a `mesh` surface on a file with no triangles,
  each give the sentence with the fix, from `automata check` and at start.

**M1-4, the look**

- **3D-27.** Browser, both backends, and Node: with targets filled by `writeTargets` and read back by `readTargets`
  (depth packed), `automataLook3D` writes exactly the frame its reference twin writes from what was read, pixel for
  pixel, and the two backends' frames are equal. The same for `plainLook3D`.
- **3D-28.** Node: on hand-made targets, light steps fall at the five byte ranges; every output pixel is one of the
  56 colours or the ink; ink is on the farther side of a depth step, one pixel wide, between two owners and inside
  one; a flat wall has none.
- **3D-29.** Browser: changing only `look3D` from `automata` to `plain` switches the look; leaving it out gives
  `automata`; a look handed in from a package is chosen by its name; a name not handed in gives the sentence.
- **3D-30.** Browser, both backends: in the mixed scene a mesh pixel and a splat pixel with the same colour, lit
  value and neighbours come out the same colour, and the outline runs unbroken round a mesh and round a splat.
- **3D-31.** Node: the `cell` rule gives rows inside 240 to 288 at the listed sizes, the stated value in each gap,
  and a whole `cell` always. Browser, three profiles: the canvas's pixels are grown by that whole number.
- **3D-32.** Browser: the fixture's frames equal the committed goldens exactly on both backends, on the provisional
  palette. The pull request shows the same frames as pictures at phone, tablet and computer sizes. The owner's
  approval beside the locked board is the one thing that waits on D5 and D7: with the final values the goldens are
  made again and shown again.

**M1-5, the hint**

- **3D-33.** Node: no `.svelte` file changes in M1-5 (M0 left the sums in `.ts` files and `ActionHints.svelte`
  already handles `visible: false`), and the action hint journeys of the 2D test game pass untouched.
- **3D-34.** Node: `project3D` for a point in view, off each edge, past the far plane, behind the camera to the left
  and to the right, exactly on the camera, and before the first frame, gives the stated `x`, `y` and `visible`.
- **3D-35.** Browser, three profiles: a hint on a box sits within 1 px of the box's projected centre while the camera
  moves, and its buttons and ring are where 10a puts them.
- **3D-36.** Browser: with the box behind the camera the marker is hidden and the buttons stay; a goal marker for it
  sits on the screen's edge on the side the box is on.
- **3D-37.** Node: a hint, a marker, a hit mark and a sound given a `position3D` change neither the state's hash nor a
  replay. The 2D stage's `toPage` given a `Vector3D` answers the page point of `(0, 0)` with `visible: false`.

**M1-6, the scene file**

- **3D-38.** Node: the courtyard written in code and read from JSON resolve to the same objects, in the same order,
  with the same world matrices, and `writeScene3D` of the code one equals the JSON file byte for byte.
- **3D-39.** Node: move a parent through `changeObject3D`, save, load: every child's world position follows, in the
  code scene and in the JSON scene, with the same state hash.
- **3D-40.** Node: change a prefab's original and reload: every instance follows, and the one overridden value stays.
- **3D-41.** Node: each of these is refused with one sentence naming the ids and the line: a parent that is not
  there, a parent loop, a prefab that is not there, a prefab that reaches itself, an override path that names
  nothing, two objects with one id, a rotation not of length 1, a scale of 0, an unknown field, an unknown component.
- **3D-42.** Node: ids are stable: reordering `objects` changes the order of the resolved list and no id, no parent
  and no world matrix.
- **3D-43.** Node: a recorded play that moves scene objects replays to the same hash from the code scene and from the
  JSON scene.
- **3D-44.** Node: `sceneKind3D({ components: { body3D: schema } })` accepts that component and checks its data; with
  none handed in the same file is refused. A format 1 file with no components reads the same under both.
- **3D-45.** Browser, both backends: the same `.glb` drawn from the code scene and from the JSON scene gives the same
  colour, packed depth and owner from `readTargets3D()`, value for value.
- **3D-46.** Node: `automata check` on a game with a broken scene prints each sentence of 3D-41 with `public/` paths,
  and tells a game that lists a `scene3D` file without the 3D package to add it.

**M1-7, the starter and the preview**

- **3D-47.** Node: `create-automata --3d` copies the 3D template; with a person it asks and takes "3D"; with nobody to
  ask it makes a 2D game; the made game passes `automata check`.
- **3D-48.** Node: `tests/no-content.test.ts` passes with the one new allowed file, and a planted picture in the 3D
  template is still caught.
- **3D-49.** `node scripts/preview.ts build <folder>` writes `<folder>/3d` and `<folder>/starter-3d`; both load, and
  the preview comment links both.
- **3D-50.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the reached
  browser tests pass. A walk on a real phone and on a machine with a real GPU on each backend is run and shown in
  the report, or written "not tested".

## Decisions taken under overnight auto-approval

For the owner to keep or overrule on waking. Each is reversible before its unit is built.

| # | Decision | Why | To overrule |
|---|---|---|---|
| D1 | M1 owns a small WebGPU and WebGL2 renderer. PixiJS is not used in `@automataframework/3d` | Three shared targets with an integer owner, a sampled depth and a look pass are outside what #72's PixiJS meshes gave, and the 3D package must not pull the 2D one in | Say PixiJS stays: the targets then need its render-target internals on both backends, to be proven first |
| D2 | The splat file is a `.glb` with `KHR_gaussian_splatting`, laid out as Ink Studio's reader at the pinned commit accepts it, four joints a point. No format named "Splat interchange 1.0" exists in the public repository | It is a public layout the framework and Ink Studio both read, it carries skins for `15a`, and one `.glb` reader serves meshes and splats | **Owner:** if Splat interchange 1.0 is a different layout, share its schema. Its reader is one more part beside `gltf-splats`; nothing else moves |
| D3 | M1 draws splats solid and unsorted with the framework's own shader pair. Ink Studio is pinned (`508850a8…`) as the format's reference and takes no code into the shipped package | Neither Ink Studio renderer writes depth and owner into targets shared with meshes, and the outline needs both. A private, untyped, 44 MB git package cannot be a dependency of a published one | **Owner, before M1-3:** this departs from the rule that names Ink Studio's WebGPU and WebGL2 renderers as the two backends of `splatSurface3D`. Say they must draw: splats then blend over meshes with no splat outline and no splat owner, on WebGPU only until its WebGL2 renderer can take a shared context. Its soft splats can still join later through `opaqueDepth` |
| D4 | The colour target's alpha is the light; the look turns it into steps | One contract makes mesh and splat pixels alike and lets a look choose its own steps | Add a fourth target for light |
| D5 | "80–96 px grid" is read as a figure's height. The part always seen is 240 to 288 rows, a figure framed at a third of it | The 2026-12-16 draft's "64 px grid" was written as "a figure about 64 pixels tall". The other reading, 80 to 96 rows for the whole screen, makes a figure about 30 rows tall | **Owner:** if the whole screen is 80 to 96 rows, change `rowsLeast` and `rowsMost` to 80 and 96 and the target to 88. One line; the rule is the same |
| D6 | A whole `cell` comes before the row range | A crisp grid is the look. Rows leave the range by a few only in the gaps listed | Allow a fractional cell |
| D7 | `automata-56.ts` ships 56 distinct provisional Neo-Retro values, marked provisional, behind the same uniform array. The owner's values, the five light levels and the outline's numbers are set from the locked board afterwards | The 56 colours are in no file in this repository, and the look, both backends and M1-7 should not wait on a list of colours | **Owner:** hand over the 56 values. Swapping them in changes one file and regenerates the goldens. Only 3D-32's approval waits |
| D8 | A content kind's name may end in `2D` or `3D` (`scene3D`) | The naming rule; today's pattern refuses a capital | Name the kind `scene-3d` |
| D9 | The code-first API is the same typed data through `scene3D(data)`, not a fluent builder | Two builders drift; one shape cannot | Add a builder that only produces this data |
| D10 | The state keeps a scene's changes, never a copy of the scene | It is what makes "change the original and reload" keep world positions and the one overridden value | Copy the scene into the state |
| D11 | Later steps add scene data through `components`, each with a schema handed in | Strict objects catch typos now and still let 16, 17 to 19 and 14-director add fields at format 1 | Make objects loose |
| D12 | A custom look is handed in through `openStage3D({ looks })` and named in `automata.json` | A bundler cannot load a package named only in JSON; extensions already work this way | None found that works in a bundled game |
| D13 | No smoothing of edges in `plainLook3D`, no frame cap in the stage, spherical harmonics above degree 0 unused | Each is outside the five rows. Beautify, the graphics setting and a later look own them | Name the one to bring in |
| D14 | Goldens are text grids of palette indexes; pictures are shown in the pull request, not committed | `tests/no-content.test.ts` refuses pictures under `packages/` | Allow a goldens folder in that test |
| D15 | If the pinned TypeScript's DOM types lack WebGPU, `@webgpu/types` joins as a dev dependency at an exact version | Types only, nothing shipped | Hand-write the few types |
| D16 | M1-6 is built ahead of `9-data`, which the roadmap has `15-scene` wait on. It accepts exactly `format: 1`, writes no upgrade, and keeps every reference walk in `scene-check`, which hands core one `LinkCheck` (`locate` and `problems`) whose `problems` is built from its own `{ from, field, to, kind }` rows | `9-data` is still waiting; step 15 and the 3D game should not stall on it. The move to its registry is one small unit (M1-6b) with 3D-41 and 3D-46 as its regression tests | **Owner:** hold M1-6 until `9-data` lands. M1-1 to M1-5 are not affected; M1-7's fixture then draws from code only |

## Boundaries

- Not in M1: skins and clips (`15a`), baking (`15-bake`), physics (`16`), worlds (`16c`), camera modes (`17` to
  `19`), cutscenes (`20`), Beautify. M1 leaves each the hook this spec names and builds nothing for it.
- No new runtime dependency. One possible dev dependency (D15).
- Only the files each unit lists. `docs/queue.md`, the roadmap and the owner rules are updated outside feature
  branches, as the 2026-12-19 rule says.
- No `.svelte` file, mockup-approved screen or 10a chrome changes.
- The roadmap row for `15-scene` still says it waits on `9-data`. That line is the owner's to change with D16.

## Risks

- **Software WebGPU in CI may lose its device.** Then a both-backend spec reports "not measured" for WebGPU and the
  unit's report says so. It is never a pass. The real-GPU walk in 3D-50 covers it.
- **Edges differ between rasterisers.** The tolerance is fixed in this spec and applies to edge pixels only. A
  failure off an edge is a bug.
- **A fractional device pixel ratio** (1.5, 2.625) can make the browser snap a grown grid unevenly. `cell` is whole
  in device pixels, which is the most the page can ask for. The profile pictures in 3D-32 show it.
- **`KHR_gaussian_splatting` is a young extension.** The reader is one part, and the layout it reads is pinned to a
  commit, so a change touches `gltf-splats` and its writer only.
- **The owner's splat files may not be this layout** (D2). The cost of being wrong is one reader part.
- **M0 may land its seams under other names.** M1-1 takes M0's names. The assumed list above is what to compare.

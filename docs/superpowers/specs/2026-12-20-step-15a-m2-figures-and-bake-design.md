# Step 15a, M2: figures and the splat bake

This spec covers the second 3D milestone, **M2**: roadmap rows `15a` and `15-bake`
([roadmap, 3D](../roadmap-details.md#3d)). It is ready for an independent spec audit. It builds on the audited M1
spec, [the 3D stage, surfaces, the look and the scene file](2026-12-20-step-15-3d-stage-surfaces-look-scene-design.md),
and keeps its types, its layer order, its splat file and its decisions D2, D3, D5, D7 and D16. Rows `16` onward are out
of scope and are named only where M2 leaves them a hook.

Base: `main` at `da7f9074203eb11bd3f405c51fabe9a1152b2763`. Neither Pre-15 (M0) nor M1 is built at that commit:
`packages/3d` does not exist and core has no `Stage` type. M2 is written against the two specs, not against code.

The owner's standing rule is that design questions are asked before a spec is written. This spec was written under
the overnight approval, so its questions are answered here and listed for the owner in
[Decisions taken under overnight auto-approval](#decisions-taken-under-overnight-auto-approval). Six are for the
owner to confirm: E2, E5, E9, E12, E13 and E14. None of them stops units M2-1 to M2-7 from being built on the
decision as written. Only M2-8 (the final figures) and M2-9 (the example) wait on the owner.

## Outcome

A game has figures. A figure is one small file that names its model, its surface and its rig. Its clips play into a
pose the same way in a browser and in plain Node, so a pose can move play and a replay stays exact. The same figure
is drawn as a mesh or as splats by changing one word in its file. `automata bake` turns a figure's `.glb` into the
splat file M1 reads, and the same model always gives the same bytes. Every unit is built and proven on a tiny figure
written in code, so nothing waits on the final `automataBase3D` files; those arrive as an asset swap behind a gate.

## What was checked

Checked on 2026-12-20 against the repository at the base commit and the public repository
`siliconjungle/shapeshift-labs-ink-studio` read through the GitHub API. Nothing was installed or run from Ink Studio.

### This repository

| Fact | Where |
|---|---|
| A check across files is `LinkCheck = { kind: string; locate(file, lineOf): void; problems(content): Problem[] }`, with `content` being `{ manifest, files }` | `core/src/features/extensions/extensions.ts` |
| A `Problem` is `{ file, line, message, fix }`. There is no warning level: a problem fails `automata check` | `core/src/lib/result.ts` |
| `update` "runs in plain Node", and `automata play`, `record` and `replay` load a game with `loadGame`, which reads text files only | `core/src/features/game/game.ts`, `tools/src/features/commands/play.ts` |
| A package keeps data for one game with `partOf(key, make, target)`. `reset` keeps it and `release` clears it | `core/src/features/context/context.ts` |
| A named Koota trait is `trait(name, schema)` from core. A snapshot writes each value with `structuredClone` as plain JSON | `core/src/features/world/{traits,snapshot}.ts` |
| Play runs at `ticksPerSecond = 60` | `core/src/features/timers/timers.ts` |
| Core's seeded `random(state)` needs a whole game state; it reads and writes only `state.seed` | `core/src/features/game/random.ts` |
| The tools' commands are one list; the command line and the MCP server are both built from it | `tools/src/features/commands/registry.ts` |
| `tools` is counted whole: 2,558 lines of 3,000 today. Its layers are `keys`, `github`, `check`, `browser`, `commands` | `bun scripts/check-line-budgets.ts`, `tools/tests/architecture.test.ts` |
| The layer test knows the entry files `index.ts`, `bin.ts`, `browser.ts`, `vite.ts`, `kinds.ts`, `kit.ts`, `live.ts` | `tests/lib/layers.ts` |
| `tests/dimension-names.test.ts` reads each package's `src/index.ts` only | the same file |
| `tests/no-content.test.ts` refuses pictures, sounds and fonts under `packages/`. `.glb` is not in its list | the same file |
| The `use-the-tools` skill names every command and is copied into the starter twice | `tools/skills/use-the-tools/SKILL.md`, `create-automata/template/.{claude,agents}/skills/` |
| No `.glb`, no figure and no joint list of `automataBase3D` is in the repository | a search of the repository |

### Ink Studio, at M1's pinned commit `508850a873306b981fa2159a014d49a29307da8d`

| Fact | Evidence |
|---|---|
| The facts in M1's table still hold: MIT, `"private": true`, not on npm, plain JavaScript with no types, about 44 MB | M1 spec, "Ink Studio" |
| The tree lists 6,346 paths. Three files were opened for this spec, their top-level names only | the tree and `contents` API |
| `cli/glb-mesh.js` exports one function, `meshWriter(doc, mesh, rig, kit, options)`: it writes a `.glb` from Ink Studio's own mesh. It is not a reader of someone else's glTF | its `module.exports` |
| `cli/glb-bake.js` exports `bake(mesh, faces, uvs, normals, size, padding, ...)`: it bakes a texture onto a UV grid. It does not make splats | the same |
| `cli/splat-sampling.js` exports `footprint`, `exportOffsets`, `coverageOffsets` and `sampledDepth`: screen footprints for drawing, not points on triangles | the same |
| No path in the tree names a step that turns a skinned glTF's triangles into splats with joints and weights | a search of the 6,346 paths for `mesh` beside `splat` or `gaussian` |

Two honest limits. The other files were not read, so a mesh-to-splat step may exist under another name. And the
owner's own figure builder is private and was not read: its "area sampling" is taken from the roadmap's one sentence.
E2 follows from both: M2 writes its own small baker and takes no Ink Studio code.

## Seams M2 assumes from M0 and M1

M2 starts after the M1 units named in [Units](#units). If M0 or M1 lands a seam under another name, the first M2
unit that touches it takes that name and nothing else in this spec changes.

- **From M0.** `Stage` and `OpenStage` live in core and are in the `dimensionFree` list of
  `tests/dimension-names.test.ts`. `OpenStage` is `(options: { manifest, pixelArt, parent, canvas?, read })`. The 3D
  stage ignores `pixelArt`, because its look decides the grid. M2 changes none of this.
- **From M1, the package.** `@automataframework/3d` has two entries, the browser one and the Node-safe
  `@automataframework/3d/scene`. Its `dependencies` are `@automataframework/core` and `zod` only.
- **From M1, the reader.** `readGlb3D(file, bytes)` returns a `Model3D`. It keeps `skins`, `animations`, `JOINTS_0`
  and `WEIGHTS_0` in the checked document with their accessors readable, on triangles and on splats, and it does not
  bake a skinned primitive's node transform into its positions.
- **From M1, the surfaces.** `Surface3D` with `meshSurface3D` and `splatSurface3D`; the manifest asset kind `model3D`
  with `surface` and `role`; the three targets; `GraphicsBackend3D` with `drawSurfaces`, `readTargets` (depth through
  the `RGBA8` packing pass, no WebGL2 extension) and `writeTargets`; the reference backend in `tests/lib/`.
- **From M1, the splat file (D2).** A `.glb` whose point primitives carry `KHR_gaussian_splatting`, with `JOINTS_0`
  and `WEIGHTS_0` as `VEC4`, exactly four a point. `SCALE` and `OPACITY` are read as stored.
- **From M1, drawing splats (D3).** Solid, unsorted, depth-tested, with the framework's own shader pair.
- **From M1, the look (D5, D7).** `automataLook3D` on its grid, with a provisional palette. M2's own tests compare
  the owner and depth targets, never palette frames, so swapping in the owner's 56 colours regenerates no M2 golden.
- **From M1, the scene file (D16).** A kind name may end in `3D`; the tools find the 3D package's kinds beside the
  game in one check file; a file accepts exactly `format: 1`; references are walked as rows and handed to core as one
  `LinkCheck` with `kind`, `locate` and `problems`.
- **The pixel-art rule for saved files.** A look with a grid counts as pixel art, so a saved picture or video of a
  figure is grown by a whole number, the longer side at most 1,920 (owner, 2026-12-19). M2 adds nothing to it.

M2 needs one thing neither list names: **a way for `update` to reach a figure's rig and clips in plain Node.** They
are binary, and `loadGame` reads text. M2-3 adds it inside the 3D package with core's existing `partOf`, and one
call in the tools ([Figures in play](#figures-in-play)). Core does not change in M2.

## Design

Patterns are named from Game Programming Patterns where one fits.

### The figure file (`15a`)

A figure is a content file of kind `figure3D`. In code it is the same data passed to `figure3D(data)`, which is
typed, checks it with the same schema and returns it, as `scene3D(data)` does in M1.

```json
{
  "format": 1,
  "id": "hero",
  "kind": "figure3D",
  "model": "hero-model",
  "surface": "splat",
  "rig": { "names": "humanoid" },
  "clips": [
    { "name": "walk", "clip": "Walk_Loop" },
    { "name": "wave", "clip": "Wave", "model": "shared-clips", "loop": false }
  ],
  "bake": { "seed": 1, "count": 20000, "density": { "face": 4, "hands": 3 } }
}
```

**The schema, format 1.** The object is strict: an unknown field is a mistake with its line.

| Field | Meaning |
|---|---|
| `format` | 1. It is the version; the schema accepts exactly 1 and M2 writes no upgrade (as D16) |
| `id`, `kind` | as every content file; `kind` is `figure3D` |
| `model` | the `id` of a `model3D` asset whose `.glb` has triangles, one skin and a base colour texture |
| `surface` | optional `mesh` or `splat`. Left out, it is `splat` |
| `rig` | optional. `names` is `humanoid` (the default) or `own`. `joints` maps a joint's name in the file to its name in the rig, for the few a game renames |
| `clips` | optional list. `name` is what the game calls the clip; `clip` is the animation's name in the `.glb`; `model` is the asset to read it from (the figure's own when left out); `loop` is `true` when left out. With no list, every animation in the figure's model is a clip under its own name |
| `bake` | optional. `seed` (a whole number, default 1), `count` (100 to 262,144, default 20,000), `density` (`face` and `hands`, each 1 to 16, defaults 4 and 3) |

**One field switches the surface.** `surface` in this file is the only thing a figure's drawing reads. The model
asset's own `surface` and `role` still decide `drawModel3D`; a figure does not consult them. The game calls
`drawFigure3D` either way, and no line of its code changes.

- `mesh` draws the triangles of the model's `.glb`.
- `splat` draws the baked file. Its path is the model's path with `.glb` replaced by `.splat.glb`
  (`models/hero.glb` gives `models/hero.splat.glb`). The baked file is not listed in `automata.json`.

### The bone-name map, `rig3D` and `pose3D`

**One map reads both files.** `boneNames3D(names, joints)` turns a joint's name as a file writes it into its name in
the rig. The same function reads the model's skin and the baked file's skin, so a joint called `hand_l` in one and
`LeftHand` in another is the rig's `handLeft` in both. The rule, in order:

1. An entry in the figure's own `rig.joints` wins.
2. With `names: "humanoid"`, the name is normalised (lower case, a leading `mixamorig` and any digits right after it removed, so `mixamorig1:Hips` reads as `hips`,
   then every character that is not a letter or a digit removed) and looked up in `humanoidBoneNames3D`, the table below.
3. Otherwise, and always with `names: "own"`, the joint keeps the name the file gives it.

Two joints of one skin that come out with the same rig name are refused with both names.

| Rig name | Normalised names it reads |
|---|---|
| `hips` | `pelvis`, `hips` |
| `spineLower`, `spineMiddle`, `spineUpper` | `spine01`, `spine`; `spine02`, `spine1`; `spine03`, `spine2` |
| `neck`, `head` | `neck01`, `neck`; `head` |
| `shoulderLeft`, `upperArmLeft`, `lowerArmLeft`, `handLeft` | `claviclel`, `leftshoulder`; `upperarml`, `leftarm`; `lowerarml`, `leftforearm`; `handl`, `lefthand` |
| `upperLegLeft`, `lowerLegLeft`, `footLeft`, `toesLeft` | `thighl`, `leftupleg`; `calfl`, `leftleg`; `footl`, `leftfoot`; `balll`, `lefttoebase` |
| the eight `…Right` names | the same with `r` and `right` |

Those are 22 rig names: the landmarks play and the bake need to find. The first name in each cell is the UE5
mannequin's, which `automataBase3D` follows; the second is the common Mixamo one. Every other joint (fingers, the
extra spine joints) keeps its file name, which is the same in a model and in the file baked from it.

**`Rig3D`** is read once from the model's skin and never changes (Flyweight: every figure of one kind shares it).

```ts
export type RigJoint3D = {
  name: string
  /** The joint's parent in `joints`, or -1. A parent always comes before its children. */
  parent: number
  /** The joint at rest, local to its parent joint. */
  position3D: Vector3D
  rotation3D: Quaternion3D
  scale3D: Vector3D
  inverseBind: Matrix4
  /** The inverse of `inverseBind`, kept so a joint's own place in the world is one multiply. */
  bind: Matrix4
}
export type Rig3D = { joints: readonly RigJoint3D[] }
```

- Joints keep the skin's order, moved only as far as needed to put each parent before its children; ties keep the
  skin's order. A joint's parent is its nearest ancestor node that is also a joint.
- Plain nodes above a joint or between two joints (an exporter's `Armature` with its scale and turn) are folded into
  the rest transform of the joint below them. A clip that moves such a node is refused, naming the node.
- A rig has at most 64 joints, the WebGL2 limit the owner's rule names. A skin with more is refused: "hero.glb has 87
  joints and a figure can have 64. Remove the joints that move no point, such as twist and IK joints."
- `readRig3D(model, file, names)` returns `Result<Rig3D>`. `remapJoints3D(rig, model, file, names)` returns, for any
  `.glb` with a skin, the rig joint for each of that file's joints, or a sentence naming a joint the rig lacks. Both
  surfaces use it, so a baked file whose skin lists joints in another order still follows the same pose.

**The traits.** All three are named Koota traits made with core's `trait`, so saves, hashes and replays keep them
with no new code, and all three live in the Node-safe entry.

```ts
/** Which figure an entity is, and its rig's joints by name, in the rig's order. */
export const rig3D = trait('rig3D', () => ({ figure: '', joints: [] as string[] }))
/** Where the figure stands, and one bind-to-world matrix a joint: 16 numbers each, column by column. */
export const pose3D = trait('pose3D', () => ({ root: identity16(), matrices: [] as number[] }))
/** What is playing, bottom layer first. */
export const clips3D = trait('clips3D', () => ({ layers: [] as ClipLayer3D[] }))
export type ClipLayer3D = {
  clip: string
  /** Whole ticks played so far. */
  ticks: number
  /** 1 is the clip's own speed. 0 holds it still. Never below 0. */
  speed: number
  /** 0 to 1: how far this layer moves the pose below it towards its own. */
  weight: number
  loop: boolean
  /** A rig joint's name: the layer moves that joint and everything under it, and nothing else. */
  mask?: string
}
```

`pose3D.matrices[joint]` is `root * world(joint) * inverseBind(joint)`: it takes a point of the model as the file
stores it straight to the world. That is the row's "one bind-to-world matrix a joint", and it is exactly what a
skinning shader multiplies by, so drawing needs no placement of its own. `root` is the one thing a game sets:
`placeFigure3D(entity, { position3D, rotation3D?, scale3D? })` composes it with M1's maths. Step 16's controller
will set the same field.

`rig3D` and `pose3D` are written by the pose step and read by everything else. `clips3D` and `pose3D.root` are the
state a game changes. A save made before a figure's file changed still loads: the next step writes the new rig's
joint names and a pose of the new length.

### Skins and clips in the `.glb` reader

Two new parts sit beside `gltf-meshes` and `gltf-splats`, as M1 promised. No M1 reader file changes its meaning.

**`gltf-skins`** reads, from the checked document M1 keeps:

- the one skin a figure's primitives use: its joint nodes, their names, their parents and `inverseBindMatrices`
  (identity when the accessor is left out);
- `JOINTS_0` (unsigned byte or unsigned short) and `WEIGHTS_0` (float, or normalised unsigned byte or short) for a
  triangle primitive and for a splat primitive, as four numbers a point. Weights are divided by their sum, so they
  add up to 1.

Refused in plain words, never ignored: a figure's model with no skin ("hero.glb has no skin, so the figure cannot
move. Export it with its armature."); primitives of one figure that use two different skins; `JOINTS_1`; a joint
index outside the skin; a point whose four weights are all 0.

**`gltf-clips`** reads `animations` into raw clips: for each channel the target node, the path (`translation`,
`rotation` or `scale`), the key times and the values, with `LINEAR` or `STEP` between keys. Refused in plain words: a
`CUBICSPLINE` sampler ("Export the clip with sampled keys."), a `weights` channel (morph targets are not in M2), key
times that do not rise, and a clip with no keys.

**`clips`** binds a raw clip to a rig: `bindClip3D(raw, rig, model, file, names)` returns a `Clip3D` whose tracks name
rig joints, through the same bone-name map. That is how a clip from another file (`"model": "shared-clips"`) plays
on any figure with the same rig names. A channel on a node the rig does not have is refused with the node's name.

```ts
export type Clip3D = { name: string; seconds: number; loop: boolean; tracks: readonly ClipTrack3D[] }
export type ClipTrack3D = {
  joint: number
  path: 'position3D' | 'rotation3D' | 'scale3D'
  times: Float32Array
  values: Float32Array
  step: boolean
}
```

### Playing clips into the pose: both, layered

The owner's answer for clips and the procedural solver was "Both, layered". M2 builds the layering now, with clips
as its first user, so row `16b` adds a layer and changes nothing.

```ts
/** One joint's place local to its parent: 3, 4 and 3 numbers a joint, in the rig's order. */
export type LocalPose3D = { positions: number[]; rotations: number[]; scales: number[] }
/** One layer. It reads and changes `local` in place. `root` is where the figure stands. */
export type PoseLayer3D = (local: LocalPose3D, rig: Rig3D, root: Matrix4) => void

poseFigure3D(rig: Rig3D, layers: readonly PoseLayer3D[], root: Matrix4, into: number[]): void
clipLayer3D(clips: ReadonlyMap<string, Clip3D>, playing: readonly ClipLayer3D[]): PoseLayer3D
jointWorld3D(rig: Rig3D, matrices: readonly number[], joint: string, into: Matrix4): Matrix4
```

`poseFigure3D` is a pure pipeline (Update Method, with the layers as a small Chain of Responsibility):

1. `local` starts as the rig at rest.
2. Each layer runs in order. Clips are one layer; `16b`'s solver is the next, and a game may add its own.
3. Each joint's world matrix is its parent's times its own local one, with `root` above the joints that have no
   parent, and `into` gets `world * inverseBind` for each joint.

`clipLayer3D` is the clips' layer. For each entry of `playing`, bottom first:

- The time is `ticks * speed / 60` seconds. A looping clip uses `seconds - floor(seconds / length) * length`; any
  other holds its last key once past the end.
- Each track is sampled: before the first key the first value, after the last the last, between two keys the earlier
  one for `STEP` and a blend for `LINEAR`. Positions and scales blend straight. A rotation blends as a normalised
  straight blend along the shorter way: the second quaternion is negated when the dot product is below 0, the four
  numbers are blended, and the result is divided by its length (E4).
- The sampled value moves the joint's current local value towards itself by `weight`, with the same two blends. A
  joint the clip has no track for is left alone. With a `mask`, only that joint and the joints under it are touched.

**Exact everywhere.** Every sum in `clips`, `pose` and `rig` uses only add, subtract, multiply, divide, `Math.sqrt`
and `Math.floor` on doubles, which give the same bits on every engine. `Math.sin`, `Math.cos`, `Math.acos`,
`Math.pow` and `Math.hypot` do not, so they are not used: that is why a rotation is not blended with a true
spherical sum. A Node test reads the three parts' source and fails on any other `Math.` name (FIG-13).

### Figures in play

`update` runs in plain Node and may let a pose move play: a hand reaching a switch, a foot on a step. So the rig and
the clips must be there without a browser.

```ts
export type Figure3D = { id: string; surface: 'mesh' | 'splat'; model: string; rig: Rig3D; clips: ReadonlyMap<string, Clip3D> }
export type Figures3D = ReadonlyMap<string, Figure3D>

readFigure3D(file: FigureFile3D, models: Readonly<Record<string, Model3D>>, paths: Readonly<Record<string, string>>): Result<Figure3D>
loadFigures3D(manifest: LoadedManifest, read: (path: string) => Promise<Uint8Array>): Promise<Result<Figures3D>>
giveFigures3D(figures: Figures3D, into?: Context): void
stepFigures3D(world: World, more?: (entity: Entity, figure: Figure3D) => readonly PoseLayer3D[]): void
spawnFigure3D(world: World, figure: string, placement?: FigurePlacement3D): Entity
playClip3D(entity: Entity, clip: string, options?: Partial<Omit<ClipLayer3D, 'clip'>>, layer?: number): void
placeFigure3D(entity: Entity, placement: FigurePlacement3D): void
export type FigurePlacement3D = { position3D: Vector3D; rotation3D?: Quaternion3D; scale3D?: Vector3D }
```

- `spawnFigure3D` makes an entity with the three traits, its rig's joint names and one clip layer list, empty.

- `loadFigures3D` reads every `figure3D` file the manifest lists and each `.glb` it names, with the reader M1's
  `assets` part and the tools already use. It reads rigs and clips only, never triangles or splats, and touches no
  DOM and no GPU.
- `giveFigures3D` keeps them for one game with core's `partOf` under a private symbol, so two games on a page each
  have their own and nothing is global. `reset` keeps them; `release` drops them. A second call replaces the first
  whole, so nothing from an earlier load is left behind. The stage and the tools call it on every load, with an
  empty map for a game that lists no figure, so a long-running `automata mcp` never steps a game with another
  game's figures, or its own from before a file changed.
- **In a browser** the 3D stage calls `loadFigures3D` with its own `read` while it opens and gives the result into
  the context it was opened under.
- **In Node** `automata play`, `record` and `replay` do the same from disk: after `loadGame`, when the manifest lists
  a `figure3D` file, the tools import `@automataframework/3d/scene` from beside the game, as M1's check file does,
  and call `loadFigures3D` and `giveFigures3D`. That is one call in `tools/src/features/commands/play.ts`.
- `stepFigures3D(world)` is what a game calls from `update`. For each entity with `rig3D`, `pose3D` and `clips3D`,
  in creation order: every layer's `ticks` goes up by 1 (a clip that does not loop stops at its last tick), then the
  pose is written from `[clipLayer3D(...), ...more(entity, figure)]`. An entity whose figure is not among those
  given stops it with: "This game steps the figure "hero", but it was not loaded. List its figure3D file in
  automata.json."
- `more` is the door for `16b`: its solver is handed in as a layer after the clips. It is a parameter, not a
  registry.

### Drawing a figure on both backends

```ts
drawFigure3D(figure: string, pose: { matrices: readonly number[] }, options?: { owner?: number; color?: number }): void
```

It is called from `draw`, beside M1's calls, with the entity's `rig3D.figure` and its `pose3D`. The surface is the
figure file's.

**The joints reach the shader the same way on both backends.** A skinned draw in `SurfaceFrame3D` carries one more
member, `joints: Float32Array`: three rows of four numbers for each of the file's joints, at most 64 joints, 768
floats. The rows are the top three of `pose3D`'s matrix, reordered from the rig to the file by `remapJoints3D`.

| | WebGPU | WebGL2 |
|---|---|---|
| Joints | a uniform buffer, `array<vec4f, 192>`, one 3,072-byte slot a skinned draw | `uniform vec4 jointRows[192]` |
| A point's joints and weights | two vertex attributes, `vec4<u32>` and `vec4f`; per instance for a splat | the same, `uvec4` through `vertexAttribIPointer` and `vec4` |

WebGL2 promises only 256 uniform vectors in a vertex stage. Rows of three use 192 of them, where whole matrices would
use all 256 and leave none for the camera. A Node test counts the uniform vectors each skinned GLSL vertex stage
declares and fails above 256 (FIG-21). No extension is turned on.

- `skin-shaders` holds the one shared piece of WGSL and of GLSL: the `jointRows` declaration and
  `skinMatrix(joints, weights)`, the weighted sum of four joints' rows.
- **A skinned mesh point** is `skinMatrix * position`. Its normal is the matrix's upper three by three times the
  normal, made length 1. Joints are assumed not to shear, so no inverse transpose is taken.
- **A skinned splat** moves its centre by `skinMatrix`, and its ellipsoid by the upper three by three, `L`: the
  covariance M1 projects becomes `L * covariance * transpose(L)`. Its normal is M1's shortest axis, taken after `L`.
- An unskinned draw is M1's, unchanged: the skinned stage is a second program a surface picks when the prepared
  file has a skin and the draw has `joints`.
- The reference backend skins on the CPU with the same sums before it fills triangles and ellipses.
- A figure whose baked file is missing stops at start with: "hero has "surface": "splat", but models/hero.splat.glb
  is not there. Run `automata bake`, or set "surface": "mesh" in figures/hero.json."

### The bake (`15-bake`)

`automata bake` turns a model's triangles into the splat file M1 reads (D2). It is the framework's own code (E2):
pure functions in the 3D package behind a third, Node-only entry, `@automataframework/3d/bake`, and one thin command
in the tools. Nothing from Ink Studio is copied, and nothing private or untyped joins a published package.

```ts
bakeModel3D(file: string, bytes: Uint8Array, options: BakeOptions3D): Result<Uint8Array>
bakeProblems3D(file: string, bytes: Uint8Array, baked: Uint8Array | undefined, options: BakeOptions3D): Problem[]
export type BakeOptions3D = { seed: number; count: number; density: { face: number; hands: number }; names: RigNames3D }
```

`RigNames3D` is the figure file's `rig` field as data: `{ names: 'humanoid' | 'own'; joints?: Record<string, string> }`.

**What it bakes.** `automata bake` with no argument bakes every `figure3D` file's model, and every `model3D` asset
whose surface resolves to `splat` and whose `.glb` has triangles and no splats (M1's statue). `automata bake hero`
bakes the one id. Each writes `<path without .glb>.splat.glb` beside its model, and M2-6 teaches M1's `assets` part
the same path rule for a plain model. A figure's model must have a skin and a texture; a plain model needs neither.

**The sampling, step by step.** Everything is in the file's own bind space, on doubles read from the file's floats.

1. **Triangles** are taken in file order: meshes, then primitives, then triangles by index. One with no area is
   skipped.
2. **A triangle's weight** is its area times its density factor. A vertex's factor is the sum, over its joints, of
   the joint's weight times the joint's region factor; a triangle's is the mean of its three vertices'. A joint is
   in the region `face` when it is the rig's `head` or under it, in `hands` when it is `handLeft` or `handRight` or
   under one, and its factor is then `density.face` or `density.hands`. Every other joint, and every vertex of a
   model with no skin, has factor 1.
3. **A running total** of the weights is kept in that order.
4. **Point `index`** of `count` draws three numbers, in order, from a 32-bit seeded generator (the sum core's
   `random` uses, started from `seed`; E7). The first picks a place in the running total,
   `(index + first) / count * total`, and the triangle is the first whose running total is greater. This is
   stratified, so the points are spread evenly and still follow the seed.
5. **Where in the triangle:** with `root = sqrt(second)`, the three shares are `1 - root`, `root * (1 - third)` and
   `root * third`.
6. Points are written in `index` order.

**What each splat gets.**

| Attribute | Value |
|---|---|
| `POSITION` | the three corners blended by the shares |
| `KHR_gaussian_splatting:ROTATION` | the quaternion that turns +z onto the triangle's face normal `n`: `(-n.y, n.x, 0, 1 + n.z)` made length 1, or `(1, 0, 0, 0)` when `n.z` is below -0.999999 |
| `KHR_gaussian_splatting:SCALE` | `(size, size, size / 10)`, with `size = 1.274 * sqrt(3) * sqrt(total / (count * factor * pi))`. The sqrt(3) coverage factor triples disc area to close gaps between random samples. The file stores the final radii so every viewer uses the same scale. |
| `KHR_gaussian_splatting:OPACITY` | 1 |
| `KHR_gaussian_splatting:SH_DEGREE_0_COEF_0` | from the colour below as bytes: `(byte / 255 - 0.5) / 0.28209479177387814`, so M1's reader gives the same byte back |
| `JOINTS_0`, `WEIGHTS_0` | the three corners' weights blended by the shares and added up by joint; the four largest are kept (a tie keeps the lower joint), divided by their sum, largest first; an unused slot is joint 0 with weight 0 |

Every attribute is stored as 32-bit floats except `JOINTS_0`, which is unsigned bytes. The extension object is
`{ "kernel": "ellipse", "colorSpace": "srgb_rec709_display" }`.

**The colour** is the model's base colour texture read at the blended UV with no filtering: the sampler's wrap mode
is applied, then `x = min(width - 1, floor(u * width))` and the same for `y`. Each channel is multiplied by
`baseColorFactor` and `COLOR_0` when the file has them and rounded with `floor(value * 255 + 0.5)`. The texel's
alpha is not read: every splat is solid. The baker reads PNG textures with its own small reader (8 bits a channel,
not interlaced, any PNG colour type) over `node:zlib`. A JPEG texture is refused: "hero.glb's texture is a JPEG. Save
it as a PNG and export again." (E5).

**The file that comes out** is written by `glb-write`, a deterministic writer: one buffer, attributes in the order of
the table, each padded to four bytes with zeros, the JSON with a fixed key order and numbers printed as JavaScript
prints them, padded with spaces. It holds:

- one point primitive, with `POSITION`'s `min` and `max`;
- the skin copied from the model: the same joint nodes with their names, parents and rest transforms, the folded
  nodes above them, and the same inverse bind matrices, so the baked file's joints map to the rig by name;
- no animation and no texture. Clips are read from the model;
- **the mark**: `asset.generator` is `"automata bake"`, and `asset.extras.automataBake` is
  `{ "format": 1, "source": <sha256 of the model's bytes>, "seed", "count", "density", "rig", "points": <sha256 of the binary chunk> }`.
  `rig` is the figure file's `rig` field as the bake used it, `names` and `joints` with its keys sorted, because
  renaming a joint to or from `head` or a hand changes which triangles are dense.

There is no time, no machine name and no path in it. The sums use add, subtract, multiply, divide, `Math.sqrt` and
`Math.floor` on doubles, the constant `Math.PI`, `Math.fround` when a number is stored, and, in the generator only,
`Math.imul` and 32-bit shifts and exclusive-ors as core's `random` has them. Each of those gives the same bits on
every engine, so the same model and options give the same bytes on any machine (BAKE-9). BAKE-10 scans the five
bake parts for any other `Math.` name.

**Made, never hand-edited.** `bakeProblems3D` is what `automata check` and `automata bake` share:

| What it finds | The sentence |
|---|---|
| A figure's model with no base colour texture | "hero.glb has no texture, so its splats would have no colour. Export it with its base colour texture." |
| `surface` is `splat` and there is no baked file | "models/hero.splat.glb is not there. Run `automata bake`." |
| The mark's `source`, `seed`, `count`, `density` or `rig` differs from the model's bytes or the figure file | "models/hero.splat.glb was baked from an older hero.glb or older settings. Run `automata bake`." |
| The binary chunk's sha256 is not the mark's `points`, or there is no mark | "models/hero.splat.glb was changed by hand. It is a made file: run `automata bake` and change hero.glb instead." |

`automata bake` writes a file only when its bytes would change, and says one line a model: "Baked hero: 20,000
splats into models/hero.splat.glb." or "hero is already baked." A game may commit its baked files or bake in its
build; either way `automata check` fails on a missing, old or changed one.

A missing skin is not in that table. It belongs to `figureModelProblems3D` alone, which both commands run first, so
the sentence "hero.glb has no skin, so the figure cannot move. Export it with its armature." is printed once, never
twice. For a model with no skin `bakeProblems3D` reports only what it owns, and `automata bake` writes nothing for a
figure that either function faults.

**`automata check` and `LinkCheck`.** Two kinds of check, kept apart because they read different things:

- `figure-check` hands core one `LinkCheck` with `kind: 'figure3D'`. Its `locate(file, lineOf)` records the line of
  `model` and of each clip's `model`; its `problems({ manifest, files })` is built from its own rows,
  `{ from, field, to, kind }`, and gives one `Problem` for each `model` that is not a `model3D` asset. It reads JSON
  only, as a `LinkCheck` can.
- What needs a `.glb`'s bytes is not a `LinkCheck`. M1's tools check file reads each figure's `.glb` files from disk
  and calls `figureModelProblems3D` (from `/scene`: the skin, the 64 joints, each clip found and bound, the baked
  file's joints mapping to the rig) and `bakeProblems3D` (from `/bake`: the table above).

When `9-data` lands, the follow-up M2-3b hands `figure-check`'s rows to its registry, as M1-6b does for scenes.

### `automataBase3D`: the seam and the owner's gate

`automataBase3D` is the framework's own public base figure: two figures, female and male, with skins and clips. The
owner locked its requirements on 2026-12-18. Recorded here exactly, each with how it is held:

| Locked requirement | Held by |
|---|---|
| Female and male glTF figures, bald and barefoot, in seamless, skin-tight undergarments | the owner's eye on the pull request's pictures (BASE-5) |
| A UE5-compatible rig: 87 joints, 63 with active weights | the gate: joint names read through `humanoidBoneNames3D`, all 22 landmarks found |
| Before a public commit, the 24 zero-weight twist, IK and root joints are pruned, leaving 63 weighted joints, inside the WebGL2 renderer's 64-joint limit | the prepare script removes every unweighed joint, `root` included, by its four rules; the gate counts exactly 63 and fails any joint no point weighs |
| The 4K textures are downscaled to 1K–2K with UV-gutter dilation | the prepare script downscales by a whole factor and dilates; the gate checks the size and the gutter |
| The third-party generator's licence permits commercial use and redistribution | the owner's written confirmation, quoted in `SOURCE.md` (E12). No file is committed without it |
| The metadata is clean | the gate: no `extras`, no `copyright`, no generator name, no unused nodes, images or buffers |

**The seam** is a new package, `@automataframework/base-3d` (E13). It holds content and almost no code:

- `figures/automata-base-female.json` and `figures/automata-base-male.json`, two `figure3D` files;
- `models/automata-base-{female,male}.glb` and the two baked `.splat.glb` files;
- `src/index.ts`, which exports `automataBase3D`: the two figure ids and the files each needs, as plain data;
- `SOURCE.md`: where the figures came from, the licence confirmation, and each file's sha256, as
  `packages/art/vendor/unfake/SOURCE.md` does;
- `tests/gate.test.ts`, which runs the gate below on the committed files.

A game uses it by copying those files into its `public/` and listing them in `automata.json`; the package's README
says how. It has no `dependencies`. A 2D game and a 3D game that does not want the base figure download none of it.

**Two repository scripts make the drop a swap.** Both are built and tested on the code-made fixture in M2-7, before
any real file exists.

- `scripts/prepare-base-figure-3d.ts <source.glb> <out.glb>` reads a source figure from outside the repository and
  writes the public one. It downscales each texture by a whole factor with a box filter to the largest size of
  2,048 or less. It dilates: each texel no triangle's UVs cover takes the mean of its covered neighbours, eight
  times over. It drops `extras`, `copyright`, the generator name and anything unused. And it prunes joints by the
  four rules below.
  1. **Every joint that no point weighs is removed**, wherever it sits: a twist or IK joint at the end of a chain,
     and equally UE5's `root`, which sits above `pelvis`. Having weighed joints under it does not save a joint.
  2. **A removed joint with kept joints under it is folded into them.** Its rest transform is multiplied into the
     rest transform of each nearest kept joint below it, so every kept joint's place in the world, and so every
     inverse bind matrix, is unchanged. The kept joint's parent becomes the removed joint's nearest kept ancestor.
  3. **A clip channel on a removed joint is dropped** when the joint has no kept joint under it (it moved no point),
     or when all its keys equal the joint's rest value within `1 / 65536` (it moved nothing).
  4. **Root motion is refused, not guessed.** A channel that does move a removed joint with kept joints under it
     stops the script with: "Walk moves root, which no point weighs, and pelvis sits under it. Key that motion on
     pelvis and export again." Folding moving keys into another joint's keys would mean resampling both tracks.
- `scripts/check-base-figure-3d.ts <figure.glb>` is the gate. It prints one plain sentence for each requirement the
  file breaks and exits 1: the joint count is not 63; a joint no point weighs; a landmark is missing; a texture's
  longer side is under 1,024 or over 2,048; a texel within 8 of a UV edge was never painted; any metadata; a baked
  file that `bakeProblems3D` faults.

**Unblocking.** Every M2 unit is built on **bendy**, a figure written in code by `tests/lib/figure-fixture.ts`. It is
original, MIT with the rest of the repository, and no binary file: the test writes the `.glb` with M1's
`tests/lib/glb.ts`.

| Part of bendy | What it is | What it proves |
|---|---|---|
| Skin | seven joints with UE5 names: `pelvis`, `spine_01`, `head`, `upperarm_l`, `hand_l`, `upperarm_r`, `hand_r`, under a plain `Armature` node scaled by a half | the map, the fold, parents first |
| Mesh | six boxes (body, head, two arms, two hands): 72 triangles. Each vertex has at most two joints and each triangle at most four | skinning; a bake with no weight dropped |
| Texture | one 4 by 4 PNG made from bytes, sixteen colours, each box face on one texel | colour sampling to the byte |
| Clips | `Wave` (one second: `LINEAR` keys on `upperarm_r` and `pelvis`, `STEP` keys on `head`) and `Nod` (half a second) | sampling, looping, layering |
| `bendyMixamo` | the same figure with Mixamo names, one of them written `mixamorig1:Hips` | the map on a second naming |
| `bendyHeavy` | bendy with 24 more joints no point weighs and a 4,096-pixel texture: an unweighed `root` above `pelvis`, lifted one unit, and 23 twist and IK joints at the ends of chains. `Wave` also has keys on `ik_hand_r` and keys on `root` that all equal its rest. A variant, `bendyHeavyMoving`, moves `root` in `Wave` | the four pruning rules |
| `bendyFull` | a 63-joint figure with UE5 names: the 22 landmarks, `spine_04`, `spine_05`, `neck_02`, eight metacarpals and thirty finger joints, each weighing at least one small box, with a 1,024-pixel texture and `Wave`. `bendyFull87` adds the same 24 unweighed joints as `bendyHeavy` | the gate's pass; the 64-joint limit; the pose-step timing |

Key times and values are exact binary fractions, so expected numbers in tests are written out, not recomputed.
M2-8 then swaps files and changes no source file outside the new package. M2-9 is the example.

### The example, "One figure, two ways"

Touch first, one thing shown: one figure, a `Wave` clip, and a switch between "Mesh" and "Splats". It lands in the
Examples repository, as M1's example does, and follows the standing rules: mockups at real device sizes approved
before any of it is built (E14), separate from other examples, real screenshots on a phone, a tablet and a computer.
Its saved pictures follow the pixel-art rule above. In this repository M2-6 adds only a preview route of bendy with
no controls of its own (`?surface=mesh` or `splat`), which needs no mockup.

### Parts, budgets and layers

The table is the whole of `packages/3d` after M2: M1's 25 parts with M2's 16 new ones in place. It is also the layer
order for `packages/3d/tests/architecture.test.ts`, lowest first: a feature imports only features above it in this
table. M1's parts keep their order among themselves and their budgets to the line.

| # | Part and folder | Budget | From | Holds | Entry |
|---|---|---|---|---|---|
| 1 | `maths` | 250 | M1 | `Matrix4`, `Quaternion3D`, compose, multiply, the lens | scene |
| 2 | `scene-schema` | 200 | M1 | the scene's Zod schema | scene |
| 3 | `scene-resolve` | 250 | M1 | prefabs, overrides, `SceneState3D` | scene |
| 4 | `glb` | 250 | M1 | the container, the document schema, the accessor reader | scene |
| 5 | `gltf-meshes` | 250 | M1 | triangles, UVs, materials, textures as bytes | scene |
| 6 | `gltf-splats` | 150 | M1 | `KHR_gaussian_splatting` points | scene |
| 7 | `gltf-skins` | 200 | M2 | the skin, `JOINTS_0` and `WEIGHTS_0` | scene |
| 8 | `gltf-clips` | 150 | M2 | `animations` as raw clips | scene |
| 9 | `scene-check` | 150 | M1 | the scene's cross-file checks | scene |
| 10 | `bone-names` | 120 | M2 | `boneNames3D`, `humanoidBoneNames3D` | scene |
| 11 | `rig` | 200 | M2 | `Rig3D`, `readRig3D`, `remapJoints3D`, the trait `rig3D` | scene |
| 12 | `clips` | 200 | M2 | `Clip3D`, `bindClip3D`, sampling | scene |
| 13 | `pose` | 250 | M2 | `PoseLayer3D`, `poseFigure3D`, `clipLayer3D`, the traits `pose3D` and `clips3D` | scene |
| 14 | `figure-schema` | 120 | M2 | the figure's Zod schema, `figure3D`, `figureKinds3D` | scene |
| 15 | `figure-read` | 200 | M2 | `readFigure3D`, `loadFigures3D`, `giveFigures3D`, `stepFigures3D`, the entity helpers | scene |
| 16 | `figure-check` | 200 | M2 | the figure's `LinkCheck` and `figureModelProblems3D` | scene |
| 17 | `camera` | 200 | M1 | the shot, the projections, `project3D`'s sum | scene |
| 18 | `grid` | 60 | M1 | the `cell` rule | scene |
| 19 | `png` | 200 | M2 | the PNG reader over `node:zlib` | bake |
| 20 | `bake-sample` | 200 | M2 | weights, the running total, the generator, the shares | bake |
| 21 | `bake-splats` | 200 | M2 | each splat's attributes, colour and four joints | bake |
| 22 | `glb-write` | 200 | M2 | the deterministic `.glb` writer | bake |
| 23 | `bake` | 200 | M2 | `bakeModel3D`, the mark, `bakeProblems3D` | bake |
| 24 | `backend` | 150 | M1 | `GraphicsBackend3D` and its types | main |
| 25 | `backend-webgpu` | 300 | M1 | the WebGPU backend | main |
| 26 | `backend-webgl2` | 300 | M1 | the WebGL2 backend | main |
| 27 | `backend-open` | 60 | M1 | `openBackend3D` | main |
| 28 | `skin-shaders` | 100 | M2 | `jointRows` and `skinMatrix`, in WGSL and GLSL | main |
| 29 | `surfaces` | 80 | M1 | `Surface3D`, choosing by the one word | main |
| 30 | `mesh-surface` | 250 | M1 | the mesh shader pair, geometry and texture upload | main |
| 31 | `splat-surface` | 300 | M1 | the splat shader pair, instance upload | main |
| 32 | `look` | 150 | M1 | `Look3D`, the shared vertex stage | main |
| 33 | `plain-look` | 60 | M1 | `plainLook3D` | main |
| 34 | `automata-look` | 300 | M1 | `automataLook3D`, `automata-56.ts` | main |
| 35 | `shapes` | 120 | M1 | box, plane and capsule geometry | main |
| 36 | `assets` | 150 | M1 | loading `model3D` assets through their surface | main |
| 37 | `draw` | 200 | M1 | the drawing calls and their pool | main |
| 38 | `figures` | 200 | M2 | loading a figure's drawn files, `drawFigure3D` | main |
| 39 | `stage` | 300 | M1 | `openStage3D`, the frame | main |
| 40 | `run` | 60 | M1 | `run3D` | main |
| 41 | `rest` | 100 | M1 | `index.ts`, `scene.ts` and `bake.ts`: M2 adds at most 45 lines | |

**The totals, summed by script from this table before the commit.** M1's 25 parts are 4,640 lines, as M1 says. M2's
16 new parts are 2,940. `packages/3d` is 7,580 lines over 41 parts, none over 300. No budget that exists on `main`
and no M1 budget is raised: `core`, `tools`, `create-automata` and every M1 part keep their numbers. The one new
package, `base-3d`, gets a whole-package row of 60 for its `src/`.

| Set | Rows | Lines |
|---|---|---|
| M1 parts, unchanged | 1–6, 9, 17, 18, 24–27, 29–37, 39–41 | 4,640 |
| M2 parts in the Node-safe entry | 7, 8, 10–16 | 1,640 |
| M2 parts in the bake entry | 19–23 | 1,000 |
| M2 parts in the browser entry | 28, 38 | 300 |
| `packages/3d` after M2 | 41 parts | 7,580 |

Rules that hold the layers:

- **A part that outgrows its budget is split, never raised.** M2 changes eight M1 parts by a few lines each (listed
  in the units). The two with real new code already have their split named: the skinned shader text lives in
  `skin-shaders`, and everything about a figure's drawn files lives in `figures`. If an M1 part still has no room
  when its M2 unit starts, the unit moves its M2 lines into a new part of at most 100 lines above it and reports it.
- **`tools` stays inside 3,000.** M2 adds at most 170 lines there: `commands/bake.ts` (90), one registry line, the
  figures call in `play.ts` (15) and the figure checks in M1's check file (60). All the work is in the 3D package.
  If M1 left less room than that, M2-6 first moves `tools` from a whole budget to parts that add up to exactly 3,000.
- **Three entries, three sets.** M1's architecture test named its Node-safe parts by number; M2-1 changes it to name
  them, because the numbers move. Every file `scene.ts` reaches is a part marked "scene". Every file `bake.ts`
  reaches is marked "scene" or "bake". No file `index.ts` reaches is marked "bake". Only "bake" parts import a
  `node:` module, and no "scene" or "bake" part names `document`, `window`, `navigator`, `GPU` or `WebGL`.
- `bake.ts` joins the entry list in the repository's own `tests/lib/layers.ts` and the files its
  `tests/dimension-names.test.ts` reads.
- **`rest` has the room, counted.** M2 adds at most 45 lines to it: `bake.ts` is at most 20 lines of exports, and
  `index.ts` and `scene.ts` gain at most 25 between them. So M2 fits whenever M1's two entries are 55 lines or
  fewer. If they are longer, the unit that finds it gives each part an `index.ts` inside its own folder and makes
  the three entries one `export * from` line a part: at most 41 lines of exports in all, with room to spare in 100.
  Those part files count in their own parts. No entry file moves and `rest` stays 100.

### Dependencies

| Package | `dependencies` | `devDependencies` |
|---|---|---|
| `@automataframework/3d` | unchanged: `@automataframework/core` and `zod`. Its traits come from core's `trait`, so `koota` is not added. `node:zlib` and `node:crypto` are Node's own and are reached only from `/bake` | none added |
| `@automataframework/tools` | unchanged. It finds the 3D package beside the game and does not depend on it | none added |
| `@automataframework/base-3d` (M2-8) | none | none |
| the repository root | none | none added |

No runtime dependency and no dev dependency joins in M2. `package.json` of `packages/3d` gains only the `./bake`
export.

## Units

Each unit is one pull request that can be checked alone. A unit starts when every unit it waits on is merged, and
may run beside any unit it does not wait on.

| Unit | Row | Waits on | Result |
|---|---|---|---|
| M2-1 | `15a` | M1-3 | skins, clips and the bone-name map read into a `Rig3D`; bendy |
| M2-2 | `15a` | M2-1 | clips bound to a rig and played, layered, into a pose, in Node |
| M2-3 | `15a` | M2-2, M1-6 | the `figure3D` file, the traits in play, `automata check`, figures in Node replays |
| M2-3b | `15a` | M2-3 and `9-data` | `figure-check`'s rows handed to `9-data`'s registry. Tracked here; nothing in M2 waits on it |
| M2-4 | `15a` | M2-3, M1-4 | a figure drawn as a mesh and as splats on both backends, from one word |
| M2-5 | `15-bake` | M2-1 | the baker as a library: the same bytes twice |
| M2-6 | `15-bake` | M2-3, M2-4, M2-5, M1-7 | `automata bake`, the made-file checks, the baked figure following a clip like the mesh |
| M2-7 | `15a` | M2-2, M2-5 | the prepare script and the gate for the base figure, proven on bendy |
| M2-8 | `15a` | M2-6, M2-7, and the owner (E12, E13) | `@automataframework/base-3d` with the final figures. An asset swap |
| M2-9 | `15a` | M2-8, and the owner's mockup approval (E14) | the example "One figure, two ways", in the Examples repository |

M2-5 waits only on M2-1, so it runs beside M2-2, M2-3 and M2-4. M2-7 waits on M2-2 and M2-5, because BASE-2 poses
a figure before and after pruning with `bindClip3D`, `clipLayer3D` and `poseFigure3D`; it waits on nothing else, so
it runs beside M2-3, M2-4 and M2-6. M2-6 waits on M1-7 because it edits the 3D starter's skill copies and the
preview routes M1-7 adds.

**How paths are written below.** A path that starts with `<root>/` is from the top of the repository. A path that
starts with `packages/` is too. Every other path is under `packages/3d/`, except in M2-8, where it is under
`packages/base-3d/`.

### M2-1: skins, clips and the rig

Adds: `src/features/{gltf-skins,gltf-clips,bone-names,rig}/**`; `tests/lib/figure-fixture.ts` (bendy, `bendyMixamo`, `bendyHeavy`,
`bendyHeavyMoving`, `bendyFull` and `bendyFull87`);
`tests/features/{gltf-skins,gltf-clips,bone-names,rig}/**`.

Changes: `src/scene.ts` (exports), `tests/architecture.test.ts` (the four parts in the layer list; the entry sets by
name), `<root>/scripts/check-line-budgets.ts` (four parts), `<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over
one new part's budget is caught).

Verify: FIG-1 to FIG-8.

### M2-2: clips into the pose

Adds: `src/features/{clips,pose}/**`; `tests/features/{clips,pose}/**`; `tests/journeys/pose-numbers.spec.ts` and
its page under `tests/fixtures/pose-numbers/**`.

Changes: `src/scene.ts`, `tests/architecture.test.ts`, `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`; `src/features/maths/**` only to move a function that needs `sin`,
`cos` or `tan` (the lens) into a file of its own, if M1 left one beside the sums play uses, changing no export;
`<root>/playwright.config.ts` and `<root>/scripts/select-browser-tests.ts` only if M1 listed specs one by one.

Verify: FIG-9 to FIG-14.

### M2-3: the figure file and figures in play

Adds: `src/features/{figure-schema,figure-read,figure-check}/**`; `tests/features/{figure-schema,figure-read,figure-check}/**`;
`tests/fixtures/figures/bendy.{json,ts}` (the same figure twice); `tests/fixtures/figure-game/**` (a game whose
`update` steps bendy and scores when a hand passes a point; its `.glb` is written by the test);
`packages/tools/tests/features/commands/figures.test.ts`.

Changes: `src/scene.ts`, `tests/architecture.test.ts`, `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`, `packages/tools/src/features/commands/play.ts` (the figures call),
M1's 3D check file under `packages/tools/src/features/check/` (`figureKinds3D`, the figure `LinkCheck`,
`figureModelProblems3D`).

Core does not change: `packages/core/src/index.ts`, `packages/core/tests/architecture.test.ts` and the manifest are
untouched, because the kind comes from the 3D package and the kind-name rule is M1-6's.

Verify: FIG-15 to FIG-20.

### M2-3b: the rows to `9-data`

Changes: `src/features/figure-check/**` and the tools' 3D check file only. FIG-16 and FIG-17 are its regression
tests: the same mistakes are still caught, each with its file, line and fix.

### M2-4: a figure on both backends

Adds: `src/features/{skin-shaders,figures}/**`; `tests/features/{skin-shaders,figures}/**`;
`tests/journeys/figure.spec.ts`; a hand-made skinned splat fixture in `tests/lib/figure-fixture.ts` (one splat a
vertex, written with M1's splat writer, saved in the test as `bendy.splat.glb`).

Changes: `src/index.ts`; `src/features/backend/**` (`joints` on a draw); `src/features/{backend-webgpu,backend-webgl2}/**`
(binding the rows; the two integer and float attributes); `src/features/{mesh-surface,splat-surface}/**` (the
skinned program beside the plain one); `src/features/stage/**` (loading and giving figures at open);
`tests/lib/reference-backend.ts` (skinning on the CPU); `tests/architecture.test.ts`;
`<root>/scripts/check-line-budgets.ts`; `<root>/tests/scripts/check-line-budgets.test.ts`; `<root>/playwright.config.ts` and
`<root>/scripts/select-browser-tests.ts` only if M1 listed specs one by one.

Verify: FIG-21 to FIG-27.

### M2-5: the baker

Adds: `src/bake.ts`; `src/features/{png,bake-sample,bake-splats,glb-write,bake}/**`;
`tests/features/{png,bake-sample,bake-splats,glb-write,bake}/**`.

Changes: `package.json` (the `./bake` export; no dependency), `tsconfig.build.json` (`bake.ts` is built, with
Node's types for its `node:zlib` and `node:crypto` imports), `<root>/tsconfig.json` (the
`@automataframework/3d/bake` path, beside M1's `/scene` one), `<root>/knip.json` (the entry), `<root>/tests/lib/layers.ts`
(`bake.ts` in the entry list), `<root>/tests/dimension-names.test.ts` (it reads `bake.ts` too), `tests/architecture.test.ts`,
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`.

Verify: BAKE-1 to BAKE-10.

### M2-6: `automata bake` and the made file

Adds: `packages/tools/src/features/commands/bake.ts`; `packages/tools/tests/features/commands/bake.test.ts`;
`tests/journeys/baked-figure.spec.ts`.

Changes: `packages/tools/src/features/commands/registry.ts` (`{ name: 'bake', tool: 'bake_figures' }`);
`packages/tools/tests/features/commands/registry.test.ts`; M1's 3D check file (`bakeProblems3D`);
`packages/tools/skills/use-the-tools/SKILL.md` and its copies under `packages/create-automata/template/` and
`packages/create-automata/template-3d/` (`.claude/skills/` and `.agents/skills/` in each); `src/features/assets/**` (a plain model with no
splats reads its `.splat.glb`, and M1's sentence now says "Run `automata bake`"); `<root>/scripts/preview.ts` (the bendy
route under `<folder>/3d-figure`, baked in the build, and its link); `<root>/docs/superpowers/features.md` (rows for
figures, clips and the bake); `README.md`.

Verify: BAKE-11 to BAKE-19.

### M2-7: the prepare script and the gate

Adds: `<root>/scripts/prepare-base-figure-3d.ts`, `<root>/scripts/check-base-figure-3d.ts`,
`<root>/tests/scripts/{prepare-base-figure-3d,check-base-figure-3d}.test.ts`.

Changes: nothing else. The scripts import the 3D package's `/scene` entry (the readers, `bindClip3D`, `clipLayer3D`
and `poseFigure3D` from M2-2) and its `/bake` entry (the PNG reader and the `.glb` writer from M2-5). `scripts/` is not in a line
budget.

Verify: BASE-1 to BASE-3.

### M2-8: the final figures (owner-gated)

Adds: `package.json`, `tsconfig.build.json`, `README.md`, `SOURCE.md`, `src/index.ts`, `figures/*.json`,
`models/*.glb` and `tests/gate.test.ts`, all under `packages/base-3d/`.

Changes: `<root>/scripts/check-line-budgets.ts` (`'base-3d': 60`), `<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/knip.json`,
`<root>/pnpm-lock.yaml` (workspace links only), `<root>/tests/no-content.test.ts` (a comment and a test that `.glb` files under
`packages/` sit only in `packages/base-3d/models/` and in test fixture folders), `<root>/docs/superpowers/features.md`.

It publishes nothing: the first publish and the trusted publisher are the owner's steps.

Verify: BASE-4 to BASE-6.

### M2-9: the example (owner-gated)

In the Examples repository, after the mockups are approved. In this repository it changes only
`<root>/docs/superpowers/features.md` (the example's link).

Verify: BASE-7.

## Acceptance criteria

Each is a test or a measured number. "Node" is `bun test`. "Browser" is Playwright on software WebGL2 and, for specs
marked both, software WebGPU with `--enable-unsafe-webgpu`. Browser tests read the targets as numbers through
`readTargets3D()`, with depth through M1's `RGBA8` packing pass; none takes a screenshot of a canvas. "The tolerance"
is M1's, from its headless seam: edge pixels only.

**M2-1, skins, clips and the rig**

- **FIG-1.** Node: `gltf-skins` reads bendy's seven joints, their names, parents and inverse bind matrices, and each
  vertex's four joints and weights adding up to 1, equal to what the fixture wrote.
- **FIG-2.** Node: each of these is refused with one sentence naming the file and the fix: no skin, two skins on one
  figure, `JOINTS_1`, a joint index outside the skin, four weights of 0, 65 joints.
- **FIG-3.** Node: `gltf-clips` reads `Wave` and `Nod`: channels, paths, key times and values as written, `STEP` and
  `LINEAR` told apart. A `CUBICSPLINE` sampler, a `weights` channel, falling key times and an empty clip are each
  refused in one sentence.
- **FIG-4.** Node: `boneNames3D` gives the same 22 landmark names for the UE5 names and for the Mixamo names in the
  table, keeps an unknown joint's own name, obeys `rig.joints`, changes nothing under `names: "own"`, and refuses
  two joints that come out the same.
- **FIG-5.** Node: `readRig3D` on bendy and on `bendyMixamo` gives the same joint names, parents and rest
  transforms. Every parent comes before its children. The `Armature` node's half scale is in `hips`'s rest transform.
- **FIG-6.** Node: the rig read from bendy's skin and the joints of a splat `.glb` whose skin lists the same joints
  in reverse order map, through `remapJoints3D`, to the same rig joints. A splat file with a joint the rig lacks
  gives the sentence with that joint's name.
- **FIG-7.** Node: M1's criteria 3D-14 to 3D-16 and 3D-20 to 3D-21 pass untouched: a file with a skin and a clip
  still reads through M1's parts and draws in its bind pose with `drawModel3D`.
- **FIG-8.** Node: `bun scripts/check-line-budgets.ts` prints a row for each new part, none over its budget, and no
  row that existed before has a larger budget than on the unit's base commit. The architecture test passes with the
  entry sets named. Every new export of `scene.ts` ends in `3D`.

**M2-2, clips into the pose**

- **FIG-9.** Node: `Wave` sampled at ticks 0, 15, 30, 45 and 60 gives the written-out local values for each track:
  the first key before the first time, the last after the last, the earlier key for `STEP`, the straight blend for
  `LINEAR`, and a rotation of length 1 along the shorter way.
- **FIG-10.** Node: a looping clip at tick 75 equals tick 15. A clip with `loop: false` at tick 600 equals its last
  key. `speed: 0` holds a pose; `speed: 2` at tick 15 equals speed 1 at tick 30.
- **FIG-11.** Node: `poseFigure3D` with no layer gives `root` for every joint, because bendy's rest is its bind
  pose: a point of the model stays where the file put it, moved only by `root`. With `root` moved two units along
  x, every matrix moves a point two units along x.
- **FIG-12.** Node: layering. `Wave` at weight 1 under `Nod` at weight 0.5 with `mask: "head"` changes `head` and
  nothing else from `Wave` alone. A layer at weight 0 changes nothing. A hand-written third `PoseLayer3D` that lifts
  `handRight` runs after the clips and its change is in the matrices: the door `16b` uses.
- **FIG-13.** Node: the source of `rig`, `clips` and `pose`, and every file of M1's `maths` they import from,
  directly or through another file, names no `Math.` function other than `sqrt` and `floor`. M2-3 adds `figure-read`
  to the scan, which holds `stepFigures3D` and `placeFigure3D` (FIG-20).
- **FIG-14.** Node and browser: the same clip, ticks and root give the same 112 numbers twice in one run and equal
  a list of numbers committed in the test. `bun test` proves it on JavaScriptCore only, so
  `tests/journeys/pose-numbers.spec.ts` loads the Node-safe entry in a page, computes the same 112 numbers in
  Chromium (V8) and in each other browser the Playwright projects run, and compares them with the same committed
  list, number for number with `Object.is`.

**M2-3, the figure file and figures in play**

- **FIG-15.** Node: bendy's figure written in code and read from JSON are the same data. Leaving `surface` out gives
  `splat`. Each unknown field, a `format` of 2, a `count` of 50 and a `density.face` of 0 is refused with its line.
- **FIG-16.** Node: the figure `LinkCheck` has `kind: 'figure3D'`, a `locate` that records the lines of `model` and
  of each clip's `model`, and `problems` that gives one `Problem`, with that line and a fix, for a `model` that is
  not a `model3D` asset. A good file gives none.
- **FIG-17.** Node: `automata check` on the figure game prints one sentence, with `public/` paths, for each of: a
  model with no skin; a model with 65 joints; a clip name the `.glb` does not have; a clip channel on a node the
  rig lacks. A game that lists a `figure3D` file without the 3D package is told to add it. A 2D game's output is
  unchanged.
- **FIG-18.** Node: in the figure game, `stepFigures3D` moves the hand; the game scores on the tick the hand passes
  the point; a recorded play replays to the same hash; and `automata replay` on it passes in plain Node, with no
  browser started.
- **FIG-19.** Node: save in the middle of `Wave`, load, step ten ticks: the state's hash equals the unbroken run's.
  Two games in two contexts each step their own figures. Stepping with none given stops with the sentence.
- **FIG-20.** Node: a save whose `rig3D` lists other joints than the figure's file now has loads, and after one step
  `rig3D.joints` and `pose3D.matrices` are the file's. FIG-13's scan now covers `figure-read` and passes. Giving
  figures twice leaves only the second set; giving an empty map after a full one leaves none.

**M2-4, a figure on both backends**

- **FIG-21.** Node: each skinned GLSL vertex stage declares at most 256 uniform vectors, 192 of them `jointRows`.
- **FIG-22.** Node: the reference backend draws bendy as a mesh at `Wave` ticks 0, 15, 30 and 45; the raised hand's
  owner pixels move up between ticks as the clip says, and the body's do not move.
- **FIG-23.** Browser, both backends: bendy as a mesh at those four ticks matches the reference within the
  tolerance: owner exactly, depth within `1 / 4096`, colour and lit within 1 of 255, off edge pixels.
- **FIG-24.** Browser, both backends: the same for bendy as splats, from the hand-made `bendy.splat.glb`.
- **FIG-25.** Browser, both backends: changing only `"surface"` in bendy's figure file from `mesh` to `splat`
  changes which surface owns its pixels. The game's code is the same file in both runs. Leaving the field out draws
  splats.
- **FIG-26.** Browser, WebGL2: the spec wraps `getExtension` before the stage opens and it is never called with a
  name that turns an extension on; depth comes back through the packing pass.
- **FIG-27.** Browser, both backends: a skinned figure in front of M1's mesh crate hides it and the other way round.
  Two games on one page each draw their own figure. A figure with `splat` and no baked file shows the sentence.

**M2-5, the baker**

- **BAKE-1.** Node: `png` reads the fixture's 4 by 4 texture and one of each PNG colour type to the bytes written.
  An interlaced file, a 16-bit file and a JPEG are each refused in one sentence.
- **BAKE-2.** Node: `bakeModel3D` on bendy twice, in one process and in two, gives the same bytes.
- **BAKE-3.** Node: seed 2 gives other bytes than seed 1; `count` 400 gives 400 points; the output has no time, no
  path and no machine name (the JSON chunk is compared whole with a committed text).
- **BAKE-4.** Node: M1's `readGlb3D` and `gltf-splats` read the baked file back: one point primitive, the extension
  object, every attribute of the table with its type, exactly four joints a point, weights adding up to 1.
- **BAKE-5.** Node: area sampling. With densities of 1, each box of bendy gets its share of the points by area,
  within one point for each of its triangles. Every point lies on its triangle, within `1 / 65536`.
- **BAKE-6.** Node: density. With `face` 4 and `hands` 3, points a unit of area on the head are 4 times those on the
  body and on a hand 3 times, each within 5 in 100. A triangle between the body and an arm gets the mean factor.
- **BAKE-7.** Node: colour. Every point's colour, read back through M1's reader, is the byte of the texel its UV
  falls in, for `repeat`, `clamp` and `mirror` wrap modes, with and without `baseColorFactor`.
- **BAKE-8.** Node: weights. Every point of bendy carries its triangle's joints, blended by its shares, to within
  `1 / 16777216`. On a triangle given five joints the smallest is dropped, the rest add up to 1, largest first.
- **BAKE-9.** Node: the sha256 of bendy's bake at seed 1 and `count` 2,000 equals a hash committed in the test. CI
  runs it on Linux and the unit's report names a second machine it passed on, or says "one machine".
- **BAKE-10.** Node: no file `index.ts` or `scene.ts` reaches is in a bake part or imports `node:`; importing
  `@automataframework/3d/bake` in plain Node succeeds; the five bake parts name no `Math.` member other than `sqrt`,
  `floor`, `fround`, `imul` and `PI`; `packages/3d/package.json` lists the same two `dependencies`
  as before.

**M2-6, `automata bake` and the made file**

- **BAKE-11.** Node: `automata bake` in the figure game writes `bendy.splat.glb` beside the model and says the
  line; run again it says "already baked" and the file's bytes and modified time are unchanged.
- **BAKE-12.** Node: `automata bake` with a model that has no skin, and with one that has no texture, prints the
  sentence for each and writes nothing. `automata check` prints the same two sentences with `public/` paths. A
  model with neither gets each sentence exactly once from each command: the skin's from `figureModelProblems3D`,
  the texture's from `bakeProblems3D`.
- **BAKE-13.** Node: `automata check` prints the right sentence when the baked file is missing, when the model
  changed after the bake, when `bake.seed` changed after the bake, when `rig.joints` gained an entry that names
  another joint `head` after the bake, and when one byte of the baked file was changed
  by hand. After `automata bake` it prints none of them.
- **BAKE-14.** Node: the command list and the MCP tool list both hold `bake` and `bake_figures`; the
  `use-the-tools` skill names it in every copy, and `automata check --fix` puts a changed copy back.
- **BAKE-15.** Node: a plain `model3D` statue with `surface: "splat"` and only triangles is baked with no skin and
  no texture needed, and M1's criterion 3D-26 passes with the new sentence.
- **BAKE-16.** Node: the baked figure follows the clip like the mesh. For every point of bendy's bake, at `Wave`
  ticks 0, 15, 30 and 45, its skinned centre equals the skinned place of the same shares on its mesh triangle, within
  `1 / 65536` of a unit. Bendy has at most four joints a triangle, so no weight was dropped and nothing is tuned.
- **BAKE-17.** Browser, both backends: bendy at 88 grid rows tall, at the same four ticks, drawn as a mesh and then
  from its bake with the same owner. Every mesh-owned pixel that is not an edge pixel is owned in the baked picture
  (no holes), and every baked-owned pixel is within 2 pixels of a mesh-owned one (not fat). The two backends'
  baked owner targets agree on every pixel that is not an edge. WebGL2 turns on no extension.
- **BAKE-18.** `node scripts/preview.ts build <folder>` writes `<folder>/3d-figure`, baked in that build; it loads
  with `?surface=mesh` and with `?surface=splat`, and the preview comment links it.
- **BAKE-19.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the
  reached browser tests pass. `tools` is at or under 3,000. A walk on a real phone and on a machine with a real GPU
  on each backend is run and shown in the report, or written "not tested". The time `stepFigures3D` takes for eight
  `bendyFull` figures (63 joints) with two layers is measured on that machine and reported; it is a number, not a pass.

**M2-7, the prepare script and the gate**

- **BASE-1.** Node: the gate passes `bendyFull`, baked, and prints one sentence, and exits 1, for each of:
  `bendyFull87`'s 87 joints; a joint no point weighs; a missing landmark; a 4,096-pixel texture; a 512-pixel texture; an
  unpainted texel within 8 of a UV edge; an `extras` field; a `copyright` string; an old baked file.
- **BASE-2.** Node: the prepare script turns `bendyHeavy` (31 joints, 24 unweighed with `root` above `pelvis`, a
  4,096-pixel texture, a `copyright`) into a file the gate passes on every count but the joint total: exactly 7
  joints with `root` gone, `pelvis` with no parent and `root`'s lift in its rest transform, 2,048 pixels, a dilated
  gutter, no metadata. `Wave` is intact: every channel on a kept joint has the keys it had, and the channels on
  `ik_hand_r` and on `root` are gone. Every point's skinned place at `Wave` ticks 0, 30 and 45 is the same before
  and after, within `1 / 65536`. `bendyFull87` comes out with exactly 63 joints and passes the gate whole.
  `bendyHeavyMoving` is refused with the root-motion sentence and nothing is written. Run twice, the script writes
  the same bytes.
- **BASE-3.** Node: neither script reads or writes outside the two paths it is given, and neither is reached from
  any package's entry.

**M2-8 and M2-9, owner-gated**

- **BASE-4.** Node: `packages/base-3d/tests/gate.test.ts` runs the gate on both committed figures and both pass:
  63 joints, every one weighed, 22 landmarks, textures of 1,024 to 2,048, a painted gutter, clean metadata, fresh
  bakes. `SOURCE.md` lists each file's sha256 and the test compares them.
- **BASE-5.** Owner: `SOURCE.md` quotes the owner's written confirmation that the generator's licence permits
  commercial use and redistribution, with its date. The pull request shows both figures as a mesh and as splats, on
  a phone, a tablet and a computer, for the owner's eye on "bald, barefoot, seamless undergarments". The unit does
  not merge without both.
- **BASE-6.** Node: the diff of M2-8 touches no file under `packages/3d/src` or `packages/tools/src`: it is a swap.
  FIG-23 to FIG-25 and BAKE-16 to BAKE-17 pass again with each base figure in bendy's place.
- **BASE-7.** Owner, then browser: the example's mockups are approved at real device sizes before it is built. Built,
  it switches one figure between mesh and splats by touch, keyboard and gamepad, with screenshots shown inline for a
  phone, a tablet and a computer in each supported orientation, compared with the mockups.

**Criteria to units and tests**

| Criteria | Unit | Kind of test |
|---|---|---|
| FIG-1 to FIG-8 | M2-1 | Node |
| FIG-9 to FIG-13 | M2-2 | Node |
| FIG-14 | M2-2 | Node (JavaScriptCore) and browser (V8) |
| FIG-15 to FIG-20 | M2-3 | Node |
| FIG-21, FIG-22 | M2-4 | Node |
| FIG-23 to FIG-27 | M2-4 | Browser, WebGPU and WebGL2 (FIG-26 WebGL2 only) |
| BAKE-1 to BAKE-10 | M2-5 | Node |
| BAKE-11 to BAKE-16 | M2-6 | Node |
| BAKE-17 | M2-6 | Browser, WebGPU and WebGL2 |
| BAKE-18, BAKE-19 | M2-6 | the preview build; the whole suite and a real-device walk |
| BASE-1 to BASE-3 | M2-7 | Node |
| BASE-4, BASE-6 | M2-8 | Node, after the owner's files |
| BASE-5 | M2-8 | Owner: licence and pictures |
| BASE-7 | M2-9 | Owner: mockups; then browser |

## Decisions taken under overnight auto-approval

For the owner to keep or overrule on waking. Each is reversible before its unit is built. "Owner" marks the six to
confirm; none of them holds M2-1 to M2-7.

| # | Decision | Why | To overrule |
|---|---|---|---|
| E1 | The figure's own `surface` field is the one switch, default `splat`. A figure does not read its model asset's `surface` or `role` | The row asks for one switch in the figure's file. Two places to set it would disagree | Fall back to the asset's `surface` when the figure leaves it out |
| E2 | The baker is the framework's own code in `@automataframework/3d/bake`. Nothing from Ink Studio is copied or depended on | The row says "built on Ink Studio's mesh import", but no such step was found at the pinned commit (three files opened, the rest searched by name), and M1's D3 already keeps its private, untyped, 44 MB code out of published packages | **Owner:** name the Ink Studio file the bake should follow. It then becomes the reference `bake-sample` is checked against, by hand, once; no code moves |
| E3 | `pose3D` is bind-to-world with the figure's place inside it (`root`). `drawFigure3D` takes no placement | It is the row's wording, it is what the shader needs, and `16b` solves feet in the world | Make the pose bind-to-figure and pass a placement to the draw |
| E4 | Rotations blend as a normalised straight blend, not a spherical one. Only add, subtract, multiply, divide, `sqrt` and `floor` are used in play | `sin` and `acos` may differ between engines, and a pose that moves play must be the same bits in every browser and in Node for saves, replays and rollback. Between keys sampled 30 or 60 times a second the two blends are closer than a pixel | Use the spherical blend and accept that poses must not decide play across engines |
| E5 | The baker reads PNG textures only. A JPEG is refused with the fix | A PNG reader is small over `node:zlib`; a JPEG reader is a dependency or a few hundred lines. `automataBase3D`'s textures are re-saved by the prepare script anyway | **Owner:** allow one JPEG decoder as a dependency of `@automataframework/3d`, reached only from `/bake` |
| E6 | `CUBICSPLINE` clips and morph-target channels are refused in plain words | UE5 and Blender both export sampled keys. Refusing keeps M1's rule: never ignored | Add the cubic sampler to `clips`, about 40 lines |
| E7 | The baker has its own eight-line copy of core's seeded sum | Core's `random` takes a whole game state. Changing core for a build tool is the wrong way round | Give core a `randomFrom(seed)` and use it |
| E8 | Density is by joint: `head` and everything under it is the face, each hand and everything under it the hands, factors 4 and 3. No vertex groups | glTF has no vertex groups; joints are what every skinned file has. A bald head is nearly all face | Add a painted mask texture as a second way |
| E9 | The baked file sits beside its model as `<name>.splat.glb`, is not listed in `automata.json`, and carries a mark. `automata check` fails on a missing, old or hand-changed one. A game may commit it or bake in its build | "Made, never hand-edited" needs a mark the check can read. Leaving the choice to the game keeps the starter small | **Owner:** say baked files are never committed. The check stays; `.gitignore` in the 3D starter gains one line |
| E10 | Default `count` is 20,000, most 262,144 | A figure is 80 to 96 grid rows tall (D5), a few thousand pixels. 20,000 leaves no holes at four times that | Change the default; it is one number |
| E11 | Rigs and clips reach `update` through `loadFigures3D` and `giveFigures3D`, kept with core's `partOf`. The tools give them in Node before a play or a replay. Core does not change | `update` runs in plain Node and `loadGame` reads text only. `partOf` is core's existing per-game store | Bake rigs and clips into a JSON content file instead; larger files, no new call |
| E12 | No `automataBase3D` file is committed until the owner confirms in writing that the generator's licence permits commercial use and redistribution. The confirmation is quoted in `SOURCE.md` | The owner's 2026-12-18 rule. The repository holds neither the files nor the licence | **Owner:** send the two source figures and the confirmation. M2-8 is then one pull request |
| E13 | The base figure ships as its own package, `@automataframework/base-3d`, holding content and a small index. Its licence is MIT unless the generator's terms say otherwise | Megabytes of figures do not belong in every 3D game's install, and assets may carry other terms than code | **Owner:** ship it inside `@automataframework/3d`, or only in the Examples repository. The gate and the scripts do not change |
| E14 | The example "One figure, two ways" waits for mockups approved at real device sizes, and is built in the Examples repository. Until then the preview shows bendy with no controls | The owner's standing rule for new UI | **Owner:** approve the mockups when shown. Nothing else waits on them |
| E15 | Pruning and texture work are a repository script run once on the owner's source files, not a step of `automata` | They are how one asset is prepared for a public commit, not something every game does. The gate makes the result checkable either way | Make it `automata prepare`, in the tools |
| E16 | A rig has at most 64 joints and a point four joints. A skinned draw sends rows of three | The owner's 64-joint WebGL2 limit; M1's four joints a point; 192 uniform vectors fit WebGL2's promised 256 with room for the camera | Send joints in a texture: more joints, one more texture fetch a point |
| E17 | `rig3D` and `pose3D` are written by the pose step and saved like any trait, 16 numbers a joint | It is the row's shape, and a hash that covers the pose proves determinism. `clips3D` and `root` are the state that matters; the rest is made again each tick | Keep the pose out of saves; then a hash does not cover it |

## Boundaries

- Not in M2: physics and the character controller (`16`, `16a`), the procedural solver (`16b`; M2 leaves it the
  `more` parameter and `PoseLayer3D`), worlds (`16c`), camera modes, cutscenes, Beautify, smooth drawing between
  ticks (`8-i` owns it; `drawFigure3D` draws the pose it is given).
- Not in M2: morph targets, cubic keys, more than one skin a figure, more than 64 joints, blended or sorted splats,
  spherical harmonics above degree 0, JPEG textures in the bake.
- No runtime or dev dependency joins. No Ink Studio code joins.
- Only the files each unit lists. `docs/queue.md`, the roadmap and the owner rules are updated outside feature
  branches, as the 2026-12-19 rule says. This spec changes none of them.
- No `.svelte` file and no mockup-approved screen changes in M2-1 to M2-8.
- The roadmap row for `15-bake` still says "built on Ink Studio's mesh import". That line is the owner's to change
  with E2.

## Risks

- **M1 may land a seam under another name, or leave a part with no room.** The first M2 unit to touch it takes M1's
  name. A full part gets the split named under the totals, never a raised budget.
- **Software WebGPU in CI may lose its device.** Then a both-backend spec reports "not measured" for WebGPU and the
  unit's report says so. It is never a pass. The real-GPU walk in BAKE-19 covers it.
- **The stage may not open inside the game's context.** Then `giveFigures3D` at open would give to the wrong game.
  FIG-27's two games on one page catch it, and the fix is to pass the context the shell holds.
- **Saved poses are large.** A 63-joint figure saves about a thousand numbers a tick. BAKE-19 reports the cost. If
  rollback cannot afford it, E17's overrule keeps the pose out of saves and changes no file format.
- **The owner's rig may not read as UE5 names.** The gate's landmark check says which joint is missing; the fix is
  an entry in the figure's own `rig.joints`, with no code change.
- **A normalised blend is not the spherical one glTF describes.** Widely spaced keys turn at an uneven speed between
  them. The prepare script and the README say to export sampled keys; E4 says how to overrule.
- **A baked figure may show holes close to the camera.** BAKE-17 proves the default at a figure's framed size; a
  game that goes closer raises `count`.
- **Skinned normals assume no shear.** A joint scaled unevenly lights a little wrong. The base figure has none.

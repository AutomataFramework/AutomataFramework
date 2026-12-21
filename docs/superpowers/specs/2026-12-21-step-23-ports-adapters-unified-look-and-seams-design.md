# Step 23 amendment: ports and adapters, one configurable look and five public seams

This spec amends [Step 23](2026-12-20-step-23-3d-reset-builders-and-modern-design.md) and adds one refactor
phase to it. The phase runs after R5-6 and ends before R5-7 rebuilds Lantern Yard. It moves palette conversion
into the art pipeline, makes Vintage and Modern two presets of one configurable look, writes down the parametric
grade, replaces the live cloth solver with stitched garment panels and light secondary motion, and opens five
public seams so a game outside this repository can plug in its own renderer, rig, point data and costumes. It is
ready for an independent design review and the owner's approval. No code is written before both.

Base: `main` at `7b8bf62fe7412b4014145b585acd7981c40c567f`. `main` has since gained R4-9, the two character
skills, at `11eafd1e`. R5-5 is being built and R5-6 follows it, and both land before this phase starts. Every
count here is refreshed in RF-1, after R5-6. Where this spec and Step 23 disagree, this spec wins, and
[What this spec supersedes](#what-this-spec-supersedes) lists each place. Everything Step 23 says that is not
listed there still stands, its gates and K-decisions among them.

The owner's standing rule is that design questions are asked before a spec is written. The owner answered them
as six decisions, recorded in [Locked owner decisions](#locked-owner-decisions). What this spec had to decide
beyond them is in [Decisions for the owner](#decisions-for-the-owner).

## Outcome

A game picks its look as one settings value. `"vintage"` and `"modern"` are two ready values of it, and a game
may change any knob: the lighting model, shadow cascades, resolution, texture filtering, the grade and which
prepared copy of its textures it draws. A game that hands in one lighting adapter bundles none of the other.

A palette is a property of the art, not of the screen. `asset prepare`, the character compiler and
`environment build` convert colours to Resurrect 64 or to any palette a game supplies, and the converted art
draws under both presets. No pass quantises the frame.

A character wears stitched garments in layers that a game hides, shows and swaps one by one. Garments are draped
once, when the figure is authored. At run time at most 128 nodes sway hair, hems and soft regions and keep cloth
clear of bent joints, and none of them is in the game's state. Hands curl finger by finger, and eyes, lids and
brows take their own intents.

A game outside this repository draws a rig of up to 128 joints, carries one byte of its own meaning on every
point, registers and changes a figure while the game runs, and receives every figure batch whole in its own
`FramePipeline3D`. It edits no engine file to do so.

The deterministic kernel does not change. Core, physics, replay and saves stay concrete, and a play recorded
under one look, one costume and one palette replays to the same hash under any other.

## Locked owner decisions

Step 23 holds L1 to L7. These continue the list.

| # | Decision | Where this spec holds it |
|---|---|---|
| L8 | Palette conversion is an art-pipeline texture conversion at texture-prepare and character-author time, for Resurrect 64 or any game-supplied palette. The display-stage palette pass is removed. Converted art works under both looks | [Palette conversion in the art pipeline](#palette-conversion-in-the-art-pipeline) |
| L9 | Vintage and Modern are quick-select presets, `"vintage"` and `"modern"`, over one configurable 3D look. Adapter boundaries and tree-shaking stay, so a game that uses one preset bundles no pass of the other | [One configurable look](#one-configurable-look) |
| L10 | The grade is parametric and replaces colour lookup tables: basic photo-grading controls, brilliance, lift, gamma and gain, ACES and AgX, contrast-adaptive sharpening, opt-in vignette and grain that default to 0 and obey Less motion, six filters, five moods, and specular occlusion from the ambient occlusion pass. Motion blur stays in Phase 7 | [The parametric grade](#the-parametric-grade) |
| L11 | Stitched parametric garment panels replace the live cloth solver: `nu × nv` panels, named seams, an author-time static drape, joint-flexion envelopes, layered clothing slots with independent hide, show and swap, secondary motion of at most 128 nodes applied as GPU offsets outside `state.game`, full finger articulation, and eye, lid, brow and gaze intents | [Garments, layers and motion](#garments-layers-and-motion) |
| L12 | The simulation kernel stays concrete and pure. Ports and adapters are tightened for renderers, environments, characters, assets, audio and extensions, and five generic public 3D seams are specified | [Ports and adapters](#ports-and-adapters), [The five public seams](#the-five-public-seams) |
| L13 | Pull request preview builds may use coarse lightmap sampling. They keep the full lightmap UV layout and its 2-texel gutters. Default `environment build` and `environment light` bakes stay at 64 samples | [The preview bake profile](#the-preview-bake-profile) |

## What was checked

Checked on 2026-12-21 against the repository at the base commit. Every count is from
`bun scripts/check-line-budgets.ts` at that commit. Nothing was installed, and no browser or device was run.

- **A figure can have 64 joints.** `readRig3D` in `3d/rig` refuses a 65th and tells the maker to remove joints.
  `3d/skin-shaders` declares `jointRows` as 192 `vec4`, three a joint, and `3d/webgpu-skin` makes a 3,072-byte
  buffer for them. `vintage-3d` and `modern-3d` copy the same rows into their own uniform arrays from vector 20.
  The prepare script keeps the 63 joints that move a point, of the 87 in each base figure (RST-4).
- **A default-block uniform array cannot grow much.** WebGL2 promises 256 vertex uniform vectors. 64 joints take
  192 of them. 85 joints would take 255 and leave one for the projection, the light and the look's own values.
- **No point carries game data.** `readSplats3D` in `3d/gltf-splats` reads positions, rotations, scales, opacity,
  colours, joints, weights and the three `_CLOTH_*` attributes. `GeometryDescription3D` in `3d/backend` holds
  `vertices`, `skin`, `texture`, `cutout` and `program`.
- **Figures come only from the manifest.** `loadFigureDraws3D` in `3d/figures` prepares each `figure3D` file once,
  when the stage opens. Nothing registers or changes a figure afterwards.
- **`FigureBatch3D` is declared twice.** `vintage-3d/settings` and `modern-3d/material-settings` each alias it to
  `DrawList3D['solid']['draws'][number]`. A batch holds `geometry`, `joints` and `uniforms`.
- **The palette table is written three times.** `characters-3d/palette` (`palette3D`), `vintage-3d/palette`
  (`resurrect64`) and `build-3d/picture-vintage` each hold the 64 colours. Two of them pick the nearest colour by
  a weighted RGB distance and one by Oklab. `vintage-3d/palette` quantises the lit frame in its `quantise` shader
  function, and `nativeGrid3D` changes the grid when the palette is on.
- **The grade is already parametric.** `modern-3d/tone-map` holds `Grade3D` with seventeen controls, `filters3D`
  with six filters, `moods3D` with five moods, `Film3D`, the tone function with ACES and AgX, and `sharpenWGSL`.
  It is 140 of 150 lines. `Film3D` and `filmData3D` also hold `HeightFog3D`, the water and the camera, which are
  Modern's own. No lookup table part exists. Step 23 plans one, `colour-tables`, in Phase 7.
- **Vintage grades in its scene pass.** `gradeGLSL` and `gradeWGSL` in `vintage-3d/atmosphere` apply the haze,
  the night tint and a highlight shoulder to each lit fragment. Its display stage, `screenShaders3D` in
  `vintage-3d/hybrid-screen`, scales the native frame, adds the bloom and runs the optional reconstruction.
- **The live cloth is already small.** `cloth3D` in `characters-3d/cloth` refuses more than 128 particles, while
  `3d/figures` accepts a lattice of 256 and Step 23 says 256. `distanceConstraint3D` in `characters-3d/xpbd` is
  exported and called by nothing. `cloth3D` settles for 30 silent steps after a reset.
- **Seven example files under `src/` import another package's source by a relative path**, in 11 import lines.
  Three of them reach into `build-3d/src/features/plan-schema/schema.ts`: `examples-3d/camera`, `modern` and
  `troupe`. They do so because `@automataframework/build-3d` is Node only and its one entry cannot load in a
  browser. Three more files outside any `src/` folder cross a package in five import lines:
  `examples-3d/camera/browser.ts`, `sample-3d/make-assets.ts` and `sample-3d/vite.config.ts`.
- **Previews already bake coarsely.** `scripts/environment-examples.ts` hands `testBakeProfile3D`
  (`{ seed: 7, samples: 2, spacing: 8 }`) to `buildEnvironment3D` for tests and for previews. With 4 samples or
  fewer, `build-3d/lightmaps` traces one sample for each 12-texel cell. `build-3d/lightmap-unwrap` packs with a
  gutter of 2 texels under every profile. The default is 64 samples and a spacing of 2. The `environment build`
  command hands in no profile. The `environment light` command reads the manifest beside the built files and
  bakes with the test profile again when the manifest records `"profile": "test"`.
- **The shell.** `3d/controls` declares `look-drag` with no key and no pad input, and `shell/banner-hints` prints
  a dash for it. `shell/hint-pages` starts `lastWidth` at the line's current width. `shell/formats` accepts
  `"controlsBanner": "paged"`, and only a browser journey tests it. The `/physics/` counter's label is the message
  `"Bodies"`.
- **Examples are counted by their `src/` folder.** `scripts/check-line-budgets.ts` gives each example 120 lines
  of `src/`. `/figure/` and `/troupe/` are at 120 and `/modern/` is at 119. `/looks/` has a `palette` flag and a
  `dusk-palette` station. `tests/examples-3d-shell.test.ts` holds every example to the public shell.
- **Not yet on `main` at the base.** `modernLook3D`, the `modern-3d/look` part and the live toggle are R5-5's.
  `/modern/` opens `modernPhase1aPipeline3D` today.

## What this spec supersedes

| Step 23 says | Now |
|---|---|
| Vintage has a colour palette pass with an anchored dither, and `palette` is a look setting | No pass quantises the frame. A palette is chosen when art is prepared and authored. The Vintage stage rows "Colour palette pass" and the palette half of "Display" are removed |
| With the palette on, the display is scaled by crisp whole-number pixels (RST-26) | The display is scaled one way. `textureFilter: 'nearest'` keeps a converted texel's exact colour at its centre |
| `vintageLook3D` and `modernLook3D` are two looks with their own settings | They are the two lighting adapters of one `LookSettings3D`. `"vintage"` and `"modern"` are presets of it |
| 3D colour lookup tables, 16 and 32 cube, in Phase 7, in a `colour-tables` part | Removed. The parametric grade is the only colour control, and it is in Phase 1 |
| Specular occlusion from bent normals, Medium and above, Phase 3 | Kept. High and Ultra also take specular occlusion from the ambient occlusion pass, from Phase 1 |
| XPBD cloth on a lattice of at most 256 particles, stepped each drawn tick, settled for 30 steps after a reset | Garments are draped when authored. At most 128 nodes move at run time, with no constraint solve, no collision and no settle |
| A garment is one closed shell from `sections` | A garment is stitched `nu × nv` panels with named seams, and a recipe holds an `outfit` of several |
| One material and one draw a character | One atlas and one material a character, and one draw for each visible layer |
| "Layered outfits with pieces removed one by one" is not in the first version | It is in, through `layerMask` |
| A figure has at most 64 joints | A figure has at most 128, and nothing prunes a joint to fit |
| R5-5 delivers `modernLook3D`, the live toggle and the `choose-a-look` skill, and R5-6 adds Modern to `/looks/`, finishes `/modern/` and rebuilds the starter | Both land as Step 23 wrote them. RF-9 then moves all six onto the `LookSettings3D` presets |

Nothing else of Step 23 changes. The base figures keep their 63 joints and their bytes, and `base-3d` is not
prepared again. The bake's formats 1 and 2 keep their bytes.

## Design

### Ports and adapters

A port is a type that one package declares and others implement. An adapter is one implementation. The rule of
this phase is that a package reaches another only through that package's published entries, and that everything
a first-party adapter needs is something a game's own adapter can also import.

**The kernel has no ports and gains none.** `@automataframework/core`'s rules, commands, world, rollback and
saves, `@automataframework/physics` and the replay are concrete code. They are pure, seeded and Node-safe, and
they import no renderer, look, palette or audio player. This phase edits none of them.

| Area | Port | Declared in | Adapters |
|---|---|---|---|
| The stage | `Stage`, `OpenStage` | `core/stage` | the 2D stage, the 3D stage |
| The GPU | `GraphicsBackend3D`, with `native()` and `account` | `3d/backend` | `backend-webgpu`, `backend-webgl2` |
| Renderers | `FramePipeline3D` | `3d/frame-pipeline` | `framePipeline3D(look)` for a plain look, `vintage-3d`, `modern-3d`, a game's own |
| Surfaces | `Surface3D` | `3d/surfaces` | `mesh-surface`, `splat-surface` |
| Environments | the built files: `world.json`, `shell.glb`, `anatomy.glb`, `colliders.json`, `light.bin` | read by `3d/built-scene` and `worlds/built-world` | `build-3d` writes them. Any tool that writes the same files is an adapter |
| Characters | `Rig3D`, `BoneNames3D`, `PoseLayer3D` | `3d/rig`, `3d/bone-names`, `3d/pose` | clip layers, `proceduralLayer3D`, a game's own layer and rig |
| Figures | `FigureBatch3D`, `registerFigure3D` | `3d/draw-list`, `3d/figure-live` | manifest figures, authored figures, a game's own |
| Assets | the prepared files and their manifests | `build-3d`'s asset door | `asset prepare` for models, pictures and sounds |
| Audio | `listenFrom3D`, `placeSound3D`, `Listener3D` | `core/audio-3d` | whatever plays the sound reads them with `takeListener3D` |
| Extensions | `Extension` | `core/extensions` | `@automataframework/extensions` and a game's own |

**No relative import crosses a package.** The 11 import lines in `examples-3d` change to package names:
`@automataframework/physics`, `@automataframework/worlds`, `@automataframework/characters-3d` and
`@automataframework/extensions/paths`. The three that need the `sectors3D` kind in a browser import a new entry:

```ts
// @automataframework/build-3d/kinds: the content kinds only. It imports no `node:` module.
export { sectorsKinds3D } from './features/plan-schema/schema.ts'
```

The entry is three edits: the file `packages/build-3d/src/kinds.ts`, a `"./kinds"` row in the `exports` of
`packages/build-3d/package.json`, and its path in the root `tsconfig.json`, beside the paths of
`characters-3d/author` and `characters-3d/draw`. `tsconfig.build.json` already includes `src`, so the build
emits it with no change.

A test, `tests/package-boundaries.test.ts`, reads every import of every file under a `src/` folder of
`packages/` and fails on a relative specifier that leaves its own package and on any specifier that names
another package's `src/` (RST-97). An example's `src/` folder is in it, and one example may import another,
because `examples-3d` is one package.

**Out of its scope until R5-7.** The test does not read `packages/sample-3d/`, and this phase edits no file
there. It does not read files outside a `src/` folder, so `examples-3d/camera/browser.ts`, each package's
`tests/` and the repository's `scripts/` are outside it. R5-7 rebuilds `sample-3d` and brings it in.

**The looks import as a game does.** `vintage-3d` and `modern-3d` import `@automataframework/3d` by its entries
only, which they already do. RST-103 holds the other half: a pipeline written in a test folder, with those same
entries and nothing else, draws everything the two adapters draw.

**Nothing seen is in the state.** The look settings, the preset, the tier, exposure, temporal history, the grade,
a figure's layer mask, registered figures and every secondary node live in the stage. `state.game` holds none of
them, and RST-46 walks the state for each.

### One configurable look

One value describes a look. It is in a new part of the 3D package, `look-settings`:

```ts
// `Mood3D`, `Filter3D` and `Grade3D` are types of the `grade` part, described below.
type SharedLook3D = {
  mood: Mood3D
  /** Which prepared copy of each picture is drawn. `palette` falls back to `source` where no copy exists. */
  textures: 'source' | 'palette'
  textureFilter: 'nearest' | 'bilinear'
  filter: Filter3D
  grade: Grade3D
  lessMotion: boolean
}
export type RetroLook3D = SharedLook3D & {
  lighting: 'retro'
  edges: boolean
  hybridScreen: boolean
  bloom: boolean
}
export type PhysicalLook3D = SharedLook3D & {
  lighting: 'physical'
  /** `tier` takes the count of the quality tier. A number is capped by the tier and never raises it. */
  shadowCascades: 'tier' | 1 | 2 | 3 | 4
  /** `dynamic` follows the frame time inside the tier's range. A number from 0.5 to 1 holds one scale. */
  resolutionScale: 'dynamic' | number
  toneMap: 'ACES' | 'AgX'
}
export type LookSettings3D = RetroLook3D | PhysicalLook3D
export type LookPreset3D = keyof typeof lookPresets3D

export const lookPresets3D = {
  vintage: { lighting: 'retro', mood: 'day', textures: 'source', textureFilter: 'bilinear', filter: 'natural',
    grade: { sharpness: 0 }, lessMotion: false, edges: false, hybridScreen: false, bloom: true },
  modern: { lighting: 'physical', mood: 'day', textures: 'source', textureFilter: 'bilinear', filter: 'natural',
    grade: {}, lessMotion: false, shadowCascades: 'tier', resolutionScale: 'dynamic', toneMap: 'ACES' },
} satisfies Record<string, LookSettings3D>

export function lookSettings3D(base: LookPreset3D | LookSettings3D, changes?: LookChanges3D): LookSettings3D
```

- **`lighting` is the knob that decides the adapter.** `retro` is the native 640 × 360 grid, baked sky light, 32
  point lights and one sun shadow map, drawn by `vintage-3d`. `physical` is the tiered forward renderer drawn by
  `modern-3d`. The type is a union on `lighting`, so a retro look cannot hold a cascade count and a physical look
  cannot hold a hybrid screen.
- **A preset is data.** `lookPresets3D` holds two frozen values. Nothing else in the framework knows the words
  "vintage" and "modern" as settings. The `vintage` preset is Step 23's approved default look, value for value.
  It sets `sharpness` to 0, because the approved Vintage pictures are not sharpened.
- **A preset switch keeps the shared knobs.** Choosing a preset by name changes `lighting` and the knobs only
  that lighting model has. `mood`, `textures`, `textureFilter`, `filter`, `grade` and `lessMotion` stay as the
  game set them, so a night scene is still night after the toggle.
- **`lookSettings3D` is the one place a change is checked.** `LookChanges3D` is a partial of either member. A
  change that names a knob the lighting model lacks, or a number outside its range, throws one sentence that
  names the knob. Nothing is clamped silently.

**The port gains two optional members.** `FramePipeline3D` in `3d/frame-pipeline` becomes:

```ts
export type FramePipeline3D = {
  name: string
  /** Set by an adapter of the configurable look. A plain look and a game's own pipeline leave it out. */
  lighting?: LookSettings3D['lighting']
  /** Takes the settings before the first frame and again whenever a knob changes. */
  configure?(settings: LookSettings3D): void
  grid?: Look3D['grid']
  open(backend: GraphicsBackend3D, scene: BuiltScene3D | null, quality: QualityTier3D): void
  draw(frame: DrawList3D, shot: Shot3D, hooks: FrameHooks3D): void
  targets(): FrameTargets3D
  resize(width: number, height: number): void
  close(): void
}
```

**The adapters stay where they are.** `vintageLook3D(options)` in `vintage-3d` and `modernLook3D(options)` in
`modern-3d` each return a `FramePipeline3D` with its `lighting` set. Their options hold only what is not a look
knob: the scene's lamps, light field, materials, water and timing hooks. A game hands in the adapters it wants:

```ts
openStage3D({ looks: [vintageLook3D(), modernLook3D()], look: 'vintage' })
```

- `look` is a `LookPreset3D` or a whole `LookSettings3D`. Left out, it is the manifest's `look3D`, as today.
  The manifest's `look3D` may be a preset name or `{ "preset": "vintage", ...changes }`, so an example sets a
  knob in a JSON file and adds no line of code.
- The 3D stage gains two members: `look3D(): LookSettings3D` and
  `setLook3D(change: LookPreset3D | LookChanges3D): void`. Core's `Stage.look?(name)` calls `setLook3D(name)`
  for a preset name, and still chooses a plain look or a game's own pipeline by its `name`. `core/stage` does
  not change.
- A change of `lighting` closes one pipeline and opens the other on the next frame, as Step 23's live toggle
  does. Any other change calls `configure` on the open pipeline and costs no reopen.
- Settings that ask for a lighting model nobody handed in fail when they are set, in one sentence: `The look asks
  for "physical" lighting, but the game did not hand in modernLook3D. Pass it to openStage3D({ looks: [...] }).`
- **Tree-shaking is the adapter boundary.** `look-settings` is types, two small objects and one checking
  function. It imports the `grade` part for the filter names and imports neither adapter and no shader.
  `vintage-3d` never imports `modern-3d`, and `modern-3d` never imports `vintage-3d`. A game that hands in only
  `vintageLook3D` bundles no Modern module, and a game with only a plain look bundles no grade shader (RST-45).
- **The settings row is still K14's.** Until that mockup is approved, an example switches presets with
  `?look=modern` and its `look` action, as Step 23 says.

**What each knob does under each lighting model.**

| Knob | Retro | Physical |
|---|---|---|
| `mood` | the atmosphere table: sky colour, haze, rain streaks, wet floors | the sun, the height fog and the mood's grade |
| `textures` | binds `<id>.palette.png` where `asset prepare` wrote one, else `<id>.vintage.png` | binds `<id>.palette.png` where one exists, else `<id>.png` or `<id>.q1.png` by tier |
| `textureFilter` | `bilinear` with mipmaps, or `nearest` with the mip that matches one texel a pixel | `bilinear` with mipmaps, or `nearest` |
| `filter`, `grade` | the shared tone function in the display stage, with exposure 1 and no tone curve | the shared tone function in the composite pass after exposure, with the tone curve |
| `shadowCascades` | not a knob: one sun shadow map | the tier's count or fewer |
| `resolutionScale` | not a knob: the native grid | dynamic inside the tier's range, or one held scale |
| `edges`, `hybridScreen`, `bloom` | as Step 23's Vintage stages | not knobs: bloom follows the tier |

### Palette conversion in the art pipeline

One part holds the palette: a new part of `build-3d`, `picture-palette`.

```ts
export const resurrect64: readonly string[]
/** 1 to 256 colours, each `#rrggbb`, with no colour twice. */
export type Palette3D = readonly string[]
/** Takes the name `resurrect64`, an array of colours, `{ colours }`, or the JSON text of either. */
export function readPalette3D(input: unknown, file?: string): Result<Palette3D>
export function nearestColour3D(palette: Palette3D, hex: string): string
export function convertPicture3D(picture: Picture, palette: Palette3D, options?: { dither?: boolean }): Picture
```

- **Any palette.** A game's palette is a JSON file that holds an array of `#rrggbb` strings, or
  `{ "colours": [...] }`. `readPalette3D` refuses a malformed colour, a repeated colour, an empty list and a
  257th colour, each as a `Problem` with its line.
- **One distance.** The nearest colour is the nearest in Oklab, as `characters-3d/palette` computes it today, and
  a tie keeps the earlier colour of the list. The two weighted RGB copies are deleted.
- **The dither is ordered and anchored to the texel.** `dither` is on by default for a picture and uses the 4 × 4
  table `picture-vintage` uses today, indexed by the texel's own column and row. A picture gives the same bytes
  on any machine, and nothing about it depends on the screen.
- **Pictures.** `asset prepare --palette <name or file>` writes `<id>.palette.png` beside the prepared picture,
  at the texel density of the Vintage copy. `--palette` no longer needs `--vintage`. `picture-vintage` keeps the
  pre-filter and loses its table and its quantising.
- **Characters.** A recipe's `colours` becomes `'custom'`, `'resurrect64'` or `{ "palette": "<file>" }`. With a
  palette, `validateAppearance3D` refuses a colour outside it in a sentence that names the nearest colour, and
  the atlas the compiler paints holds only palette colours. `"colours": "automata"` is read as `'resurrect64'`.
  `characters-3d/palette` keeps `appearanceSchema3D`, `validateAppearance3D` and `appearance3D`. Its table and
  its distance move to `picture-palette`, and `palette3D` and `nearestPalette3D` stay exported as the Resurrect
  64 forms of the new functions.
- **Materials.** A sectors plan may name a `palette`. `environment build` then samples each material the plan
  uses through `sampleMaterial3D`, converts the sample and writes `materials/<name>.palette.png` under
  `public/built/<id>/`. Both adapters bind those copies through the inputs they already have:
  `VintageSettings3D['textures']` and `Material3D['texture']`.
- **Both looks draw the same bytes.** A converted picture is one file. The retro adapter and the physical adapter
  bind that file, light it by their own model and grade it by the shared function. The frame is lit palette art.
  It is not a palette-exact frame, and nothing claims it is.

**What leaves `vintage-3d`.** The `palette` part is deleted: its table, `palette3D`, `quantise` in both
dialects and the dither. `VintageSettings3D['palette']`, `paletteScale3D` and the third parameter of
`nativeGrid3D` go with it. `gridOffset3D` moves to `hybrid-screen`, whose `screenData3D` is the only function
that takes its result. The silhouette edge
darkens a figure's edge pixel to 0.65 of its colour, which is what it does today with the palette off. Vintage
still costs three passes.

### The parametric grade

The grade is look-independent, so the grade alone moves out of `modern-3d/tone-map` into two new parts of the
3D package. The 3D package imports nothing from `modern-3d`, so what is Modern's own stays where it is.

```ts
// 3d/grade: data only. It imports no shader and no adapter.
export type Mood3D = 'day' | 'dusk' | 'night' | 'rain' | 'fog'
export type Grade3D = Partial<Record<GradeControl3D, number>>
export const filters3D: Record<'natural' | 'vivid' | 'warm' | 'cool' | 'dramatic' | 'noir', Grade3D>
export type Filter3D = keyof typeof filters3D
export const moodGrades3D: Record<Mood3D, { filter: Filter3D; grade: Grade3D }>
/** Twenty floats: vectors 0 to 4 of the layout `filmData3D` uses today. The last float is left 0. */
export function gradeData3D(grade: Grade3D, options?: GradeOptions3D, into?: Float32Array): Float32Array
export type GradeOptions3D = { exposure?: number; toneMap?: 'ACES' | 'AgX'; lessMotion?: boolean; time?: number }

// 3d/grade-shaders: the two functions as text. Each adapter says where its uniform is.
export type GradeSlot3D = { uniform: string; group: number; binding: number }
export function toneGLSL3D(uniform: string): string
export function toneWGSL3D(slot: GradeSlot3D): string
export function sharpenGLSL3D(uniform: string, image: string): string
export function sharpenWGSL3D(slot: GradeSlot3D, image: string): string
```

- **`3d/grade`** holds the seventeen controls, the six filters, the five moods' filters and grades, and the
  packing of vectors 0 to 4. It holds no fog, no water and no camera.
- **`3d/grade-shaders`** holds the tone function and the sharpening function in both dialects. Each takes the
  name of the uniform array, and in WGSL its group and binding, as `boneRowsWGSL` does. It declares nothing an
  adapter did not ask for.
- **`modern-3d/tone-map` stays** and keeps what is Modern's: `Film3D`, `HeightFog3D`, `filmData3D` and `moods3D`.
  `filmData3D` calls `gradeData3D` for vectors 0 to 4, then writes the manual-exposure flag, the fog, the eye,
  the clip transform, the water and the jitter as today. `moods3D` joins each `moodGrades3D` entry to its fog.
  `toneShader3D` and `sharpenWGSL` are deleted, and `temporal-aa` calls the new functions with binding 9.
- **`vintage-3d`** imports both parts and neither of Modern's.

**The controls.** Every control is a number, and every default leaves the picture as it was.

| Control | Range | Default | What it does |
|---|---|---|---|
| `exposure` | stops, any number | 0 | multiplies scene light by 2 to its power, before everything else |
| `brilliance` | -1 to 1 | 0 | lifts dark detail and holds bright detail, around a middle grey of 0.18 |
| `contrast` | -1 to 1 | 0 | steepens or flattens around the display middle, after the tone curve |
| `highlights` | -1 to 1 | 0 | moves the bright half only |
| `shadows` | -1 to 1 | 0 | moves the dark half only |
| `whites` | -1 to 1 | 0 | moves the brightest tones, by the square of the tone |
| `blacks` | -1 to 1 | 0 | moves the darkest tones, by the square of one less the tone |
| `temperature` | -1 to 1 | 0 | cool to warm: scales red against blue |
| `tint` | -1 to 1 | 0 | green to magenta: scales green |
| `vibrance` | -1 to 1 | 0 | saturates muted colours more than vivid ones |
| `saturation` | -1 to 1 | 0 | -1 is grey |
| `lift` | any number | 0 | added before gamma |
| `gamma` | 0.01 or more | 1 | after lift, colour is raised to the power of 1 over gamma |
| `gain` | any number | 1 | multiplied after gamma |
| `sharpness` | 0 to 1 | 0.24 | the strength of contrast-adaptive sharpening. 0 is off |
| `vignette` | 0 to 1 | 0 | opt-in: darkens toward the corners. It does not move, so Less motion leaves it |
| `grain` | 0 to 1 | 0 | opt-in: animated noise. Less motion sets it to 0 |

**The order.** Exposure, temperature and tint, brilliance with highlights, shadows, whites and blacks, then lift,
gamma and gain, all on scene-linear colour. Then the tone curve, `ACES` or `AgX`, which `PhysicalLook3D['toneMap']`
chooses. Then contrast, vibrance and saturation on display colour, then vignette and grain.

**Sharpening** is contrast-adaptive: five taps in a cross, weighted by the square root of the local minimum over
the local maximum, so a flat area and a hard edge are both left alone. It reads the image before the tone
function runs on it.

**Which pass runs it.** Neither lighting model gains a pass.

| Lighting | Sharpening, the tone function, vignette and grain run in | Notes |
|---|---|---|
| Physical, Medium and above | the composite pass, in `temporal-aa`, where they run today | the tone curve is on |
| Physical, Low and WebGL2 | the forward pass's surface shader for the tone function, vignette and grain, as today | no sharpening. `sharpness` is read as 0 |
| Retro, both backends | the display stage, `screenShaders3D` in `hybrid-screen`, once for each display pixel: after the scale and the bloom, and before the optional reconstruction | exposure 1 and no tone curve, because retro light is already display-referred. Sharpening takes its five taps from the native frame |

Vintage's scene pass keeps `gradeGLSL` and `gradeWGSL` in `atmosphere` as they are. They are the mood's haze and
tint, they need each fragment's place in the world, and they are not look knobs.

**Six filters.** A filter is a named grade. A look's own `grade` is applied on top of it, control by control.

| Filter | Grade |
|---|---|
| `natural` | nothing |
| `vivid` | `vibrance` 0.36, `contrast` 0.12, `brilliance` 0.28 |
| `warm` | `temperature` 0.32, `tint` 0.06 |
| `cool` | `temperature` -0.32 |
| `dramatic` | `contrast` 0.36, `shadows` -0.28, `highlights` -0.2 |
| `noir` | `saturation` -1, `contrast` 0.32 |

**Five moods.** `Mood3D` is one type for both lighting models. The retro adapter realises a mood with its
atmosphere table alone, so the approved Vintage pictures do not change. The physical adapter realises it with
the filter and grade below, which are `moodGrades3D` in `3d/grade`, and with a sun from `moodSun3D` and a height
fog, which stay in `modern-3d`:

| Mood | Filter | Grade | Fog density | Fog colour | Fog falloff |
|---|---|---|---|---|---|
| `day` | `natural` | nothing | 0 | 0.58, 0.74, 0.96 | 0.55 |
| `dusk` | `warm` | `exposure` -0.45, `brilliance` 0.38, `vibrance` 0.24 | 0.065 | 1, 0.37, 0.18 | 0.55 |
| `night` | `cool` | `exposure` -1.9, `temperature` -0.72, `contrast` 0.16 | 0.11 | 0.05, 0.12, 0.36 | 0.55 |
| `rain` | `dramatic` | `exposure` -0.6, `saturation` -0.34, `temperature` -0.3 | 0.16 | 0.19, 0.29, 0.36 | 0.55 |
| `fog` | `natural` | `brilliance` 0.5, `saturation` -0.45 | 0.35 | 0.47, 0.59, 0.68 | 1.65 |

Under physical lighting a look's `filter` and `grade` are applied on top of its mood's. Under retro lighting
they are applied alone.

**No lookup tables.** The row "3D colour lookup tables" leaves Step 23's capability matrix, and the planned
`colour-tables` part leaves Phase 7. A game that wants a graded look sets numbers. It needs no picture exported
from another program.

**Specular occlusion from ambient occlusion.** At High and Ultra the forward pass already reads the ambient
occlusion of the frame before. It now also scales the specular image-based light by

```
specularOcclusion = saturate(pow(NdotV + ao, exp2(-16 × roughness - 1)) - 1 + ao)
```

with `ao` the reprojected visibility. With `ao` at 1 the term is 1. It is a term in `pbr-shaders`, costs no pass
and changes no set that RST-48 asserts. Medium keeps Step 23's baked bent-normal form, in Phase 3. Low has none.

**Phase 7 keeps motion blur.** Depth of field, motion blur, the physical camera, flare, temporal upscale and
SMAA stay in Phase 7 with Step 23's rules. This phase adds nothing to them.

### The five public seams

Each seam is a type or a function that `@automataframework/3d` or `@automataframework/characters-3d` exports.
None knows what a game uses it for. A game may use regions for damage decals and layers for costumes, and the
engine reads neither.

#### Seam 1: bone rows as `mat3x4`

A new part of the 3D package, `bone-rows`, owns how a pose reaches a shader.

```ts
export const jointLimit3D = 128
/** One joint is twelve floats: the top three rows of its skinning matrix, row by row. */
export type BoneRows3D = Float32Array<ArrayBuffer>
export function boneRows3D(order: readonly number[], matrices: readonly number[], into?: BoneRows3D): BoneRows3D
export const boneRowsGLSL: string
export function boneRowsWGSL(group: number, binding: number): string
export type BoneRowPool3D = {
  /** Call once a frame, before the first draw. */
  begin(): void
  /** The buffer that holds `rows`. It is uploaded the first time `rows` is seen in a frame. */
  buffer(rows: BoneRows3D): GPUBuffer | WebGLBuffer
  close(): void
}
export function boneRowPool3D(backend: GraphicsBackend3D): BoneRowPool3D
```

- **One joint is one `mat3x4`.** Its three columns are the three rows of the joint's skinning matrix, so a joint
  is 48 bytes on both backends and the bytes are the same.

  ```glsl
  layout(std140) uniform BoneRows { mat3x4 boneRows[128]; };
  ```

  ```wgsl
  // boneRowsWGSL(0, 3), as the 3D package's own skinned surfaces ask for it.
  @group(0) @binding(3) var<uniform> boneRows: array<mat3x4f, 128>;
  ```

- **Each pipeline picks its own slot.** `boneRowsWGSL` takes the group and the binding, and the GLSL block is
  bound by name. The 3D package's own surfaces use binding 3. An adapter passes whichever binding its layout
  has free, so the chunk never collides with the texture an adapter binds for its secondary offsets.

- **WebGL2 uses a uniform block.** A block is outside the 256 vertex uniform vectors. WebGL2 promises a block of
  16,384 bytes and 12 vertex blocks, and 128 joints take 6,144 bytes. No extension is turned on.
- **WebGPU uses the uniform buffer it has**, grown from 3,072 to 6,144 bytes. WebGPU promises a uniform binding
  of 65,536 bytes.
- **128 joints, and nothing pruned.** `readRig3D` and `remapJoints3D` accept up to `jointLimit3D` joints. A 129th
  is refused in one sentence that gives both numbers. The engine never drops, merges or reorders a joint to fit.
  The owner asked for at least 85.
- **Both adapters read the block.** `vintage-3d`'s `figure-shaders` and `figure-splats` and `modern-3d`'s
  `skinned-pbr` and `skinned-splats` drop their copies of the rows from vector 20 of their own arrays and include
  the chunk. Modern binds a second block for the rows of the frame before, which its motion vectors read.
- **One upload a figure a frame.** `boneRowPool3D` owns the buffers on both backends. It keeps one 6,144-byte
  buffer for each rows array it sees in a frame, uploads it on first use and hands the same buffer back for every
  later part of that figure, so a figure of five layers uploads its rows once. `drawFigure3D` already builds one
  rows array a figure a draw.
- **The pool accounts its bytes.** Each buffer it makes is added through `account`, and `close` takes them all
  back. The 3D package's backends and both adapters use the pool, so no rows buffer is counted twice or missed.
- **`backend-webgl2` does not grow.** Its one `uniform4fv` line becomes one line that binds the pool's buffer.
  `webgpu-skin` gives up its own slots and takes the pool's.

#### Seam 2: one region byte a point

- **The attribute.** A mesh or a splat primitive may carry `_REGION`: a scalar accessor of unsigned bytes, not
  normalised, one a point. glTF asks that a custom attribute's name start with an underscore.
- **Reading.** `gltf-splats` adds `regions?: Uint8Array` to `Splats3D`, and `gltf-meshes` adds it to a mesh
  primitive. An accessor of another type, count or component type is refused as "has invalid _REGION data".
- **Carrying.** `GeometryDescription3D` gains `regions?: Uint8Array<ArrayBuffer>`, in the geometry's own point
  order. `glb-write` writes the attribute. `bake-splats` gives each splat the region of the heaviest vertex of
  its source triangle, and writes format 1 or 2 exactly as before when no vertex has a region.
- **No meaning.** The engine draws a figure the same with and without regions. A missing attribute and a region
  of 0 are the same thing to it. Every value from 0 to 255 is the game's.

#### Seam 3: registering and changing a figure while the game runs

A new part of the 3D package, `figure-live`:

```ts
type FigurePoints3D = {
  /** Four joint indices a point, into the rig handed to `registerFigure3D`. */
  joints: Uint16Array
  /** Four weights a point, adding up to 1. */
  weights: Float32Array
  regions?: Uint8Array
  /** 0 to 31. Left out, the part is layer 0. */
  layer?: number
}
export type FigureMesh3D = FigurePoints3D & {
  kind: 'mesh'
  positions: Float32Array
  normals: Float32Array
  uvs?: Float32Array
  /** Four bytes a vertex. */
  colors?: Uint8Array
  indices?: Uint32Array
  texture?: TextureSource3D
}
export type FigureCloud3D = FigurePoints3D & {
  kind: 'cloud'
  positions: Float32Array
  rotations: Float32Array
  scales: Float32Array
  opacity: Float32Array
  colors: Uint8Array
}
export type FigurePart3D = FigureMesh3D | FigureCloud3D
export type FigureUpdate3D = {
  /** Which part the arrays belong to. Left out, part 0. */
  part?: number
  positions?: Float32Array
  /** A mesh part only. Left out, the part keeps the normals it has. */
  normals?: Float32Array
  /** A cloud part only. Each left out keeps what the part has. */
  rotations?: Float32Array
  scales?: Float32Array
  opacity?: Float32Array
  colors?: Uint8Array
  regions?: Uint8Array
  /** An unsigned 32-bit whole number. */
  layerMask?: number
}

export function registerFigure3D(id: string, parts: FigurePart3D | readonly FigurePart3D[], rig: Rig3D): void
export function updateFigure3D(id: string, changes: FigureUpdate3D): void
export function releaseFigure3D(id: string): void
```

- **A registered figure is drawn as any other.** `drawFigure3D(id, pose, options)` queues it. A mesh part goes
  through `mesh-surface` and a cloud part through `splat-surface`, and an adapter draws either with its own
  figure parts.
- **It lives in the stage.** The registry is in the stage's own context, beside the manifest's figure draws. It
  is never in `state.game`, and a save does not hold it. The game registers again after a load, from data it
  owns.
- **The rig is plain data.** A game makes a `Rig3D` in play or reads one with `readRig3D`, solves its pose with
  the exported pose functions and hands the matrices to `drawFigure3D`.
- **Counts are fixed when a figure is registered.** An update array must have the registered length. Another
  length throws a `RangeError` that names the figure, the array and both lengths. A game that changes its point
  count releases the figure and registers it again.
- **Updates land on the next draw.** `updateFigure3D` copies what it is given and uploads it once, before the
  next frame, however many times it was called. `layerMask` is the figure's default mask from then on.
- **An update changes only what it names.** New `positions` leave a mesh's normals and a cloud's rotations and
  scales as they were. A game that moves points far enough to turn a surface sends `normals` with them. An array
  that the part's kind lacks, `normals` for a cloud or `scales` for a mesh, throws one sentence.
- **`figure-live` lands before the layer and region seams.** RF-7 registers and updates positions and colours.
  RF-5 adds `layer` and `layerMask` to these types, and RF-6 adds `regions`.
- **Refusals.** An `id` that a manifest figure or a registered figure already has, a rig over `jointLimit3D`, a
  joint index outside the rig and a `layer` outside 0 to 31 each throw one sentence. So does an update or a
  release of an unknown `id`.
- **Memory is counted.** Every buffer is accounted through `account`. `releaseFigure3D` frees them, and closing
  the stage frees every figure still registered.

#### Seam 4: the whole figure batch reaches any pipeline

`FigureBatch3D` moves into `3d/draw-list`, and the two aliases in `vintage-3d` and `modern-3d` are deleted.

```ts
export type FigureBatch3D = Batch3D & {
  /** The figure's id, from the manifest or from `registerFigure3D`. */
  figure: string
  joints: BoneRows3D
  /** The part's region bytes, in the geometry's point order. */
  regionBuffer?: Uint8Array<ArrayBuffer>
  /** The part's own layer, 0 to 31. */
  layer: number
  /** The figure's mask for this draw, from 0 to 2³² − 1. Bit `n` set means layer `n` is shown. */
  layerMask: number
  /** Whatever the game passed to `drawFigure3D`. The engine never reads it. */
  tag?: unknown
}
export function isFigureBatch3D(batch: Batch3D): batch is FigureBatch3D
```

- `Batch3D` already holds `geometry` and `uniforms`. A figure batch stays in `DrawList3D['solid']['draws']`, in
  the order and with the owner it has today, so a pipeline that ignores the new members draws what it drew.
- `drawFigure3D`'s options gain `layerMask?: number` and `tag?: unknown`. A mask given to a draw wins over the
  figure's default for that draw, so two characters of one figure may wear different layers.
- **A mask is an unsigned 32-bit whole number**, from 0 to 2³² − 1. The engine stores it as `mask >>> 0` and
  tests a layer with `(mask >>> layer) & 1`, so layer 31 never makes the number negative. A mask that is not a
  whole number in that range throws one sentence.
- **The stage skips a part whose layer bit is clear.** It still hands the mask to the pipeline, because a
  renderer may use it with regions, for example to drop body points that a visible layer covers.
- **`tag` is typed `unknown` on purpose.** A pipeline narrows it before use. It is the one channel for a game's
  own per-draw data, and it costs the engine nothing.
- **Any pipeline gets the same batch.** A game's own `FramePipeline3D` receives exactly what `vintage-3d` and
  `modern-3d` receive, through the entries they import (RST-103).

#### Seam 5: garments, layers and intents

`@automataframework/characters-3d` exports the garment types, the layer rules and the wider intent, described
under [Garments, layers and motion](#garments-layers-and-motion). A game with its own base figure and rig uses
them unchanged: the compiler reads landmarks through `BoneNames3D`, and the runtime rotates the joints a rig has.

### Garments, layers and motion

#### Format 2 of the recipe: an outfit of stitched panels

`appearance3D` becomes `"format": 2`. Its `garment` field is replaced by `outfit`, a list of 1 to 30 garments,
ordered from the skin out. The schema is in a new part, `outfit-schema`.

```json
"outfit": [
  {
    "id": "signal", "slot": "torso", "worn": true, "thickness": 0.006, "pattern": "stripe",
    "fabric": { "shell": "#484a77", "lining": "#ffffff", "trim": "#f9c22b" },
    "panels": [
      { "id": "front", "on": "torso", "around": [-0.25, 0.25], "nu": 8, "nv": 12,
        "along": [{ "at": "pelvis", "ease": 0.015 }, { "at": "spine_04", "ease": 0.025 },
          { "at": "neck_01", "ease": 0.01 }] },
      { "id": "back", "on": "torso", "around": [0.25, 0.75], "nu": 8, "nv": 12,
        "along": [{ "at": "pelvis", "ease": 0.015 }, { "at": "spine_04", "ease": 0.025 },
          { "at": "neck_01", "ease": 0.01 }] },
      { "id": "sleeve", "on": "arm-left", "around": [0, 1], "nu": 8, "nv": 6,
        "along": [{ "at": 0, "ease": 0.02 }, { "at": 0.67, "ease": 0.015 }] }
    ],
    "seams": [
      { "id": "side-left", "join": ["front.u1", "back.u0"] },
      { "id": "side-right", "join": ["back.u1", "front.u0"] },
      { "id": "underarm", "join": ["sleeve.u0", "sleeve.u1"], "trim": true }
    ]
  }
]
```

| Field | Holds |
|---|---|
| `slot` | a lowercase name. Garments that share a slot are alternatives, and a game swaps between them |
| `worn` | whether the garment's layer is in the figure's default mask. At most one garment of a slot is `worn` |
| `panels` | 1 to 16 panels. A panel is a grid of `nu` by `nv` vertices, each from 2 to 32 |
| `on` | the part of the body the panel wraps: `torso`, `head`, or `arm`, `hand`, `leg` or `foot` with `-left` or `-right` |
| `around` | where the panel starts and ends around that part's axis, in turns. 0 is the front |
| `along` | two or more stations from the first row to the last. On the torso `at` is a spine landmark. On a limb it is a share of the limb from 0 to 1. `ease` is the gap to the body in metres |
| `seams` | named joins of two panel edges. An edge is `<panel>.u0`, `.u1`, `.v0` or `.v1`. `trim` paints the seam in the trim colour |

- **A seam welds.** The two edges of a seam must have the same number of vertices. The compiler makes them one
  row of vertices, in a new part, `garment-seams`. A seam that names an unknown panel or edge, joins edges of
  different lengths or uses an edge twice is a `Problem` with its line.
- **An edge in no seam is free.** Hems, cuffs, collars and open fronts are free edges. Nothing else marks them.
- **Format 1 is not read.** `validateAppearance3D` refuses a format 1 recipe in one sentence that names `outfit`.
  The recipes of this repository are rewritten in the unit that lands format 2. The packages are at 0.0.1 and
  their descriptions say that formats may change.

#### The compiler: fit, stitch, drape, bind

1. **Fit** (`garment-fit`, rewritten inside its budget). Each panel vertex is placed on the body's surface at its
   `around` and `along`, and moved out along the surface normal by the ease at its row plus half the thickness.
2. **Stitch** (`garment-seams`). Seamed edges are welded, and normals are averaged across each weld.
3. **Drape** (`garment-drape`, new). The stitched garment is relaxed once in the rest pose, for a fixed 120
   iterations: gravity, a distance constraint on every grid edge, and a push out of the body's capsules to the
   ease. Free edges hang. Seams and the first row of each panel are pinned. The distance constraint and the
   capsule test are the two functions `characters-3d/xpbd` holds today. They move into this part and run in Node
   only. Every sum uses the deterministic operations, so the same recipe drapes to the same bytes (RST-110).
4. **Bind** (`cloth-bind`). Each garment and hair vertex is bound to at most four secondary nodes with four
   weights, in the `_CLOTH_PARTICLES` and `_CLOTH_WEIGHTS` attributes Step 23 defined. The names stay, so the
   bake's format 2 and `gltf-skins`, `gltf-splats` and `glb-write` keep their bytes and their code.

The drape is the garment's rest shape. Nothing solves cloth after the figure is authored.

#### Layers

- **A layer is one part of the figure.** The body is layer 0. Garments take layers 1 to 30 in `outfit` order.
  Hair is layer 31. The compiler, in a new part `outfit`, writes each layer as its own primitive with
  `extras.automataLayer` and `extras.automataSlot`, and `3d/figures` reads them into each part's `layer`.
- **`layerMask` is 32 unsigned bits.** The default mask has the body, the hair and every `worn` garment. A game
  hides a layer by clearing its bit, shows it by setting it and swaps two garments of a slot by doing both. A
  game that builds a mask with `|` or `<<` ends with `>>> 0`.
- **One atlas, one material, one draw a visible layer.** A hidden layer costs no draw. A figure's draws count
  against the tier's draw-call cap like any others.
- **The mask is the game's to keep.** A game whose rules read what a character wears holds that in its own state
  and passes the mask to `drawFigure3D`. The engine stores no mask in `state.game`.

#### Secondary motion: at most 128 nodes

The live solver is replaced. `characters-3d/xpbd` and `characters-3d/cloth` are deleted, and `secondary` holds
the whole run-time step.

```ts
type Triple = [number, number, number]
type Quad = [number, number, number, number]
export type SecondaryNode3D =
  | { kind: 'spring'; region: 'hair' | 'hem' | 'soft'; parent: number; pinned: boolean; position: Triple;
      joints: Quad; weights: Quad }
  | { kind: 'flexion'; joint: number; direction: Triple; gain: number }
export function secondaryMotion3D(source: Pick<FigureCloth3D, 'particles' | 'order' | 'rig'>): {
  offsets: Float32Array
  step(rows: BoneRows3D, tick: number, wind?: number): Float32Array
  reset(): void
}
```

- **A spring node** follows its skinned rest place and lags by 0.45 of its parent's lag, with the stiffness and
  damping `secondary` uses today for hair and soft regions. A `hem` node is one of a free edge's vertices, and
  its region is new.
- **A flexion node is a joint-flexion envelope.** Its offset is `direction × gain × bend`, where `bend` runs from
  0 at the joint's rest angle to 1 folded flat, read from the joint's and its parent's rows. The compiler places
  one on the outside of each elbow, knee, shoulder and hip that a garment covers, in a new part, `flexion`, and
  binds the garment's vertices near that joint to it with a weight that falls to 0 at the envelope's radius. The
  cloth is pushed clear of the crease as the joint folds, with no collision test.
- **At most 128 nodes a figure**, springs and flexion nodes together. The compiler refuses the 129th in one
  sentence that says which panel or hair setting to lower. `3d/figures` accepts a lattice of 128.
- **One pass, no solve.** A step visits each node once. It runs no constraint iteration and no capsule test, and
  it does not settle: after a load, a seek or a look change, every node starts at its rest place at rest.
- **Offsets are applied on the GPU.** A figure's offsets are one `rgba32float` texture of 128 by 1, written once
  a drawn tick and read with `texelFetch` or `textureLoad` by the adapter's own figure parts. No WebGL2 extension
  is needed.
- **Outside the state.** `secondaryMotion3D` is in the `./draw` entry. No node, offset or bend is in
  `state.game`, and the hash is the same with secondary motion on, off or reset (RST-39).
- **`clothDraw3D` keeps its name and its signature.** It is what a game calls, and it now steps
  `secondaryMotion3D`. No example changes a line for it.

#### Fingers, eyes, lids and brows

The motion intent widens. Every new field is optional, and a game that sets none gets the pose it gets today,
to the bit.

```ts
export type Finger3D = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'
export type Sides3D = { left: number; right: number }
export type HandIntent3D = {
  target3D?: Vector3D
  orientation3D?: Quaternion3D
  grip: number
  /** A curl from 0 to 1 for each finger named. A finger left out follows `grip`. */
  fingers?: Partial<Record<Finger3D, number>>
  /** -1 fingers together, 1 fingers fanned. */
  spread?: number
}
export type FaceIntent3D = {
  blink: number
  brows: number
  mouth: number
  gaze: { x: number; y: number }
  /** Each lid, 0 open to 1 closed. Left out, both follow `blink`. */
  lids?: Sides3D
  /** Each brow, -1 lowered to 1 raised. Left out, both follow `brows`. */
  browLift?: Sides3D
  /** The share of the gaze the eyes take before the neck and head turn, 0 to 1. Left out, 0. */
  eyeLead?: number
}
```

- **Fingers.** `hands` rotates the three joints of each finger by its own curl, with the angles it uses for
  `grip` today, and fans the first joints by `spread`. That is 15 joints a hand. The `point` action still holds
  the right index finger straight.
- **Eyes, lids and brows.** `face-motion` solves a gaze for the eyes, an opening for each lid and a lift for each
  brow, and rotates `eye_l`, `eye_r`, `lid_upper_l`, `lid_upper_r`, `brow_l` and `brow_r` where the rig, read
  through `BoneNames3D`, has them. The automatic blink still closes both lids.
- **A rig without those joints loses nothing.** The solved values are in the `motion3D` trait's face either way,
  where an adapter's shading or a game's own renderer reads them.
- **In play.** These are intents, so they are in the state, deterministic, saved and replayed, as Step 23's
  intent is.

### The preview bake profile

`testBakeProfile3D` is renamed `coarseBakeProfile3D`, with the same three numbers, and a built manifest records
`"profile": "coarse"` in place of `"test"`. The rename changes no line count.

- **Who uses it.** Playwright's `globalSetup`, and `scripts/preview.ts build` for a pull request's preview. Both
  already do.
- **What it keeps.** The lightmap UV set, its atlas layout and its 2-texel gutters are the same under every
  profile, so a preview shows production UVs with coarser light. Geometry, colliders, the nav graph and every
  owner are the same bytes as a default build.
- **What it lowers.** 2 samples in place of 64, one traced sample for each 12-texel cell, and probes every 8
  metres in place of every 2.
- **`environment build` bakes the default.** The command takes no profile flag and hands none in, so a fresh
  production build is 64 samples and a spacing of 2.
- **`environment light` follows the manifest.** It bakes light again for files that are already built, and it
  reads their manifest: `"profile": "coarse"` bakes with the coarse profile, and anything else bakes the default.
  That is today's behaviour under the new name. It keeps a coarse build coarse, so its `light.bin` still matches
  its manifest.
- **A coarse build cannot ship by mistake.** A build made with the coarse profile fails `checkBuiltEnvironment3D`
  under the default profile, which is what `automata check` asks.
- **No alias, and old manifests are stale.** `testBakeProfile3D` is not kept as a second name. Its callers are in
  this repository and move in the same unit. A manifest that still records `"profile": "test"` is stale: the
  check says so and the next build replaces it. No built file is tracked, so no tracked file changes.
- **The time.** A cold preview build of every example bakes inside 60 seconds on the CI runner (RST-86).

### Shell polish

Four small faults found in previews. Each is fixed in the part that owns it.

- **A hint with no input on the shown device is left out of the controls banner.** Today `look-drag` shows as
  "Drag –" on a keyboard and on a pad. `banner-hints` drops a hint whose every input for the shown device is
  empty. The controls screen still lists the row with its dash, because there the dash says it can be bound.
- **`hint-pages` measures on its first resize.** `lastWidth` starts at `-1` in `pages.ts`, so the first
  `ResizeObserver` call always measures. Today that call is skipped when the width has not changed since the
  line mounted.
- **`"controlsBanner": "paged"` gets a format test** in `shell/tests/features/formats/page.test.ts`, beside the
  tests for `true`, `false` and a wrong value.
- **The `/physics/` counter reads `Bodies: 10`**, as the status beside it reads `Last: Restarted`. The example's
  message becomes `"Bodies:"` (K34).

### Parts, budgets and layers

Step 23's rules hold: every line sits in a part with its own budget, no budget on `main` is raised, no new part
is over 300, and a part that outgrows its budget is split and the unit says so.

**New parts.**

| Package | New part | Budget | Holds |
|---|---|---|---|
| `3d` | `bone-rows` | 150 | `jointLimit3D`, the packing, the block in both dialects, the buffer pool and its accounting |
| `3d` | `figure-live` | 200 | `registerFigure3D`, `updateFigure3D`, `releaseFigure3D` and their refusals |
| `3d` | `look-settings` | 150 | `LookSettings3D`, `lookPresets3D`, `lookSettings3D` and its sentences |
| `3d` | `grade` | 150 | `Grade3D`, `Mood3D`, `filters3D`, `moodGrades3D`, `gradeData3D` |
| `3d` | `grade-shaders` | 120 | the tone function and the sharpening function, in both dialects, with their slot parameters |
| `build-3d` | `picture-palette` | 150 | Resurrect 64, reading a game's palette, the nearest colour, the anchored dither |
| `characters-3d` | `outfit-schema` | 200 | garments, panels, stations and seams, and their plain-word mistakes |
| `characters-3d` | `garment-panels` | 250 | the `nu × nv` grids, their UVs and triangles |
| `characters-3d` | `garment-seams` | 150 | welding named seams, free edges |
| `characters-3d` | `garment-drape` | 250 | the author-time drape: constraints, capsules, pins, 120 iterations |
| `characters-3d` | `outfit` | 150 | layers, slots, the default mask, one primitive a layer |
| `characters-3d` | `flexion` | 120 | the bend of a joint, and placing flexion nodes |
| `vintage-3d` | `adapter` | 120 | `LookSettings3D` to the retro pipeline's settings, and `configure` |
| `examples-3d` | `seams` | 120 | the `src/` folder of the `/seams/` example |

`modern-3d`'s `look` part, 200 lines, is R5-5's. It holds `modernLook3D` and gains `lighting` and `configure`.

| Package | New parts | New budget lines | Largest |
|---|---|---|---|
| `3d` | 5 | 770 | 200 |
| `build-3d` | 1 | 150 | 150 |
| `characters-3d` | 6 | 1,120 | 250 |
| `vintage-3d` | 1 | 120 | 120 |
| `examples-3d` | 1 | 120 | 120 |
| In all | 14 | 2,280 | 250 |

**Parts that are deleted.** Their rows leave `scripts/check-line-budgets.ts` in the unit that deletes them.

| Part | Budget | Where its work goes |
|---|---|---|
| `characters-3d/xpbd` | 150 | the constraint and the capsule test move to `garment-drape`. `scaled3D` and `Particle3D` move to `secondary` |
| `characters-3d/cloth` | 300 | `secondary` |
| `vintage-3d/palette` | 150 | `build-3d/picture-palette`. `gridOffset3D` moves to `hybrid-screen` |
| `modern-3d/colour-tables` | 150, planned | nothing. It was never made |

The phase adds 2,280 budget lines and removes 600 that exist, a net of 1,680. `modern-3d/tone-map` stays and
shrinks.

**Existing parts the phase changes, each inside its budget.** Each count is at the base commit, before R5-5 and
R5-6. Those two units edit `3d/stage`, `3d/frame-pipeline`, `vintage-3d/look`, `modern-3d/look`, the starter and
every example, so RF-1 measures those rows again after R5-6 and corrects this table in its own pull request. A
row that then has no room is split, as the rule says.

| Part | At the base | The phase adds at most | Why |
|---|---|---|---|
| `3d/rig` | 145 of 200 | 0 | the limit is `jointLimit3D`, and the sentence gives it |
| `3d/skin-shaders` | 39 of 100 | 12 | `skinMatrix` reads the block |
| `3d/webgpu-skin` | 28 of 100 | 0 | it gives up its own buffers and takes the pool's |
| `3d/backend-webgl2` | 299 of 300 | 0 | one line becomes one line |
| `3d/backend` | 129 of 150 | 6 | `regions` and `layer` on `GeometryDescription3D` |
| `3d/gltf-splats` | 116 of 150 | 14 | reading `_REGION` |
| `3d/gltf-meshes` | 209 of 250 | 14 | reading `_REGION` |
| `3d/glb-write` | 144 of 200 | 16 | writing `_REGION` and the layer extras |
| `3d/bake-splats` | 106 of 200 | 12 | each splat's region |
| `3d/draw-list` | 24 of 120 | 30 | `FigureBatch3D` and its guard |
| `3d/draw` | 193 of 200 | 5 | `queueFigure3D` carries the mask and the tag |
| `3d/figures` | 154 of 200 | 24 | layers, the mask, the tag, the 128-node lattice |
| `3d/frame-pipeline` | 93 of 150, measured again at RF-1 | 20 | `lighting`, `configure`, choosing an adapter by lighting |
| `3d/stage` | 266 of 300, measured again at RF-1 | 16 | `look3D` and `setLook3D` |
| `3d/rest` | 91 of 100 | 7 | the new exports |
| `build-3d/picture-vintage` | 76 of 150 | 0 | it loses its table and its quantising |
| `build-3d/materials` | 20 of 250 | 50 | the palette copies of the plan's materials |
| `build-3d/picture-classes` | 248 of 250 | 0 | nothing. The palette copy is written by `picture-palette` |
| `build-3d/commands` | 298 of 300 | 0 | `--palette` hands its raw value to `readPalette3D`, and `light` reads `coarse` |
| `build-3d/build` | 250 of 250 | 0 | the rename, line for line |
| `build-3d/rest` | 54 of 80 | 6 | the `kinds` entry |
| `characters-3d/motion-intent` | 50 of 150 | 30 | the finger and face fields |
| `characters-3d/hands` | 22 of 150 | 30 | a curl a finger, and spread |
| `characters-3d/face-motion` | 24 of 150 | 60 | eyes, each lid, each brow |
| `characters-3d/secondary` | 32 of 200 | 110 | the node step, flexion offsets, reset |
| `characters-3d/cloth-draw` | 34 of 150 | 10 | `clothDraw3D` calls `secondaryMotion3D` |
| `characters-3d/cloth-bind` | 49 of 150 | 60 | binding to spring and flexion nodes |
| `characters-3d/garment-fit` | 249 of 300 | 0 | rewritten: a panel vertex on the body with its ease |
| `characters-3d/garment-pattern` | 11 of 150 | 30 | patterns and seam trim by panel UV |
| `characters-3d/appearance-schema` | 197 of 250 | 15 | the wider `colours` in RF-8, then format 2 and `outfit` in RF-10 |
| `characters-3d/palette` | 80 of 80 | 0 | it loses its table and its distance |
| `characters-3d/atlas` | 110 of 200 | 30 | one atlas region a panel |
| `characters-3d/author` | 223 of 250 | 20 | the four compiler steps in order |
| `characters-3d/commands` | 248 of 250 | 0 | no new command and no new flag |
| `characters-3d/rest` | 30 of 80 | 4 | the new exports |
| `vintage-3d/settings` | 79 of 150 | 0 | `palette` and `paletteScale3D` leave |
| `vintage-3d/hybrid-screen` | 227 of 250 | 20 | `gridOffset3D` moves in, the crisp palette scaling leaves, and the display stage calls the tone and sharpening functions |
| `vintage-3d/pipeline` | 250 of 250 | 0 | the palette resize branch leaves, and the pool's bind takes its lines |
| `vintage-3d/figure-shaders` | 146 of 200 | 10 | the block |
| `vintage-3d/figure-splats` | 144 of 250 | 10 | the block |
| `vintage-3d/look` | 150 of 150, measured again at RF-1 | 0 | `vintageLook3D` calls `adapter` |
| `modern-3d/tone-map` | 140 of 150 | 0 | the grade and both shader functions leave. `Film3D`, `filmData3D` and `moods3D` stay |
| `modern-3d/temporal-aa` | 136 of 250 | 4 | it calls the two functions with its own slot |
| `modern-3d/pbr-shaders-low` | 141 of 250 | 2 | it calls `toneGLSL3D` with its own uniform |
| `modern-3d/pbr-shaders` | 207 of 300 | 14 | specular occlusion |
| `modern-3d/tier-table` | 69 of 150 | 3 | `specularOcclusion` by tier |
| `modern-3d/skinned-pbr` | 120 of 150 | 8 | the two blocks |
| `modern-3d/skinned-splats` | 144 of 250 | 8 | the two blocks |
| `modern-3d/material-settings` | 186 of 200 | 0 | its `FigureBatch3D` alias leaves |
| `modern-3d/look` | R5-5's, of 200, measured at RF-1 | 20 | `lighting` and `configure` |
| `shell/banner-hints` | 158 of 160 | 0 | the dash branch becomes the omission |
| `shell/hint-pages` | 62 of 100 | 0 | one value |
| `create-automata/template-3d` | 435 of 700, measured again at RF-1 | 0 | RF-9: its look knobs move from the adapter's options into `look`, line for line |

**Every example the phase touches, and none grows past 120.** An example's budget counts its `src/` folder only.
Recipes, plans, manifests, messages and screens are JSON under `public/` and `messages/`, outside it. Everything
new about panels, seams and layers is shown in `/seams/` or in those JSON files.

| Example | `src/` at the base | Adds at most | Which units, and how |
|---|---|---|---|
| `camera`, `capsule`, `orbit`, `world` | 108, 100, 95, 107 of 120 | 0 | RF-1: import specifiers. RF-9: look knobs move from the adapter's options into `look`, line for line |
| `modern` | 119 of 120 | 0 | RF-1 and RF-9, the same two edits |
| `looks` | 113 of 120 | 0 | RF-8: the `palette` flag and the `dusk-palette` station leave, and its plan names a palette. RF-9: the freed lines hold the `textures` knob |
| `figure` | 120 of 120 | 0 | RF-9, line for line. RF-10: its two recipes in `public/content` become format 2. RF-11: `clothDraw3D` keeps its name and its call |
| `troupe` | 120 of 120 | 0 | RF-1 and RF-9, line for line. RF-10 and RF-11 as `figure` |
| `pose` | 75 of 120 | 20 | RF-9, line for line. RF-12: one hand's fingers and one face set by intent |
| `sectors`, `props` | 116, 114 of 120 | 0 | RF-9, line for line |
| `physics` | 112 of 120 | 0 | RF-9, line for line. RF-2 edits `messages/en.json` only |
| `seams` | new | 120 | RF-7 stands it up. RF-5 and RF-6 add to it |

`core`, `physics`, `worlds` and `sample-3d` are not in the tables, because the phase edits no file of theirs.

## Units

Each unit is one pull request that can be checked alone. **The phase starts from `main` after R5-6.** R5-5 and
R5-6 land first, as Step 23 wrote them. A unit that changes what a player sees links its example first, as Step
23's rule says.

| Unit | Waits on | Result |
|---|---|---|
| RF-1 | R5-6 | the 11 import lines use package names; `@automataframework/build-3d/kinds` with its file, its `exports` row and its `tsconfig.json` path; `tests/package-boundaries.test.ts`; the rule in `REVIEW.md`; the budget table of this spec measured again |
| RF-2 | R5-6 | the four shell fixes |
| RF-3 | R5-6 | `coarseBakeProfile3D`, the manifest's `"coarse"`, `environment light` reading it, and the preview's 60-second bake limit |
| RF-4 | RF-1 | `bone-rows` with its pool; 128 joints on both backends and under both adapters; the limit's sentence |
| RF-7 | RF-4 | `figure-live`; stands up `/seams/` on the public shell with a code-made figure that is registered and changed while running |
| RF-5 | RF-7 | `FigureBatch3D` in `draw-list`, `tag`, `layer` and `layerMask`; adds to `/seams/` a game-side pipeline that wraps the Vintage pipeline, and two layers of the registered figure that hide, show and swap |
| RF-6 | RF-5 | `_REGION` read, carried, written and baked; adds a recolour by region to `/seams/` and finishes it |
| RF-8 | RF-1 | `picture-palette`; `asset prepare --palette`; the recipe's `colours`; the plan's `palette`; `vintage-3d/palette` and the display quantise deleted; `/looks/` loses its `palette` flag and station, and its plan names a palette |
| RF-9 | RF-8 | `grade` and `grade-shaders` in the 3D package; `look-settings`; `lighting` and `configure` on both adapters; `look3D` and `setLook3D`; specular occlusion. It moves R5-5's `modernLook3D`, live toggle and `choose-a-look` skill, and R5-6's `/looks/`, `/modern/` and `create-automata/template-3d`, onto the `LookSettings3D` presets. `/looks/` gains the `textures` knob |
| RF-10 | RF-5, RF-8 | format 2 recipes: `outfit-schema`, `garment-panels`, `garment-seams`, `garment-drape`, `outfit`. In the same pull request: every recipe in the repository, `docs/examples/appearance3D.json` and the `author-a-character` skill in `packages/tools/skills`, synced to both starters. `/figure/` shows the stitched garments from its content files |
| RF-11 | RF-10 | `secondaryMotion3D`, `flexion`, the 128-node lattice; `xpbd` and `cloth` deleted; the cloth part of `author-a-character` updated; shown on `/figure/` and `/troupe/` with no line of theirs changed |
| RF-12 | RF-4 | finger curls and spread, eyes, lids and brows; the `direct-a-performance` skill updated; shown on `/pose/` |
| RF-13 | RF-6, RF-9, RF-11, RF-12 | the feature map and the package READMEs updated; one `reflect` pass |
| **Gate RF** | RF-2, RF-3, RF-13 | the owner looks at `/seams/`, `/looks/` in both presets with source and palette textures, `/modern/`, `/starter-3d/`, `/figure/` and `/pose/` |

**The seams run in this order: RF-4, RF-7, RF-5, RF-6.** RF-5 shows two layers of a code-made figure in a
browser, and a figure made in code reaches the stage through `registerFigure3D`, so `figure-live` comes first.
The unit numbers are kept so that they match the review of this spec.

**No unit leaves a skill or an example behind.** RF-10 waits on RF-8 because both edit `appearance-schema`. A
unit that changes a format changes every file of that format, the example under `docs/examples` and the skill
that teaches it, in its own pull request. `main` never holds a skill that describes a format it no longer reads.

**What runs beside what.** RF-1, RF-2 and RF-3 start together once R5-6 is in. After RF-1, two lines run side by
side: the seams (RF-4, RF-7, RF-5, RF-6) and the look (RF-8, RF-9). The garments (RF-10, RF-11) start when RF-5
and RF-8 are both in. RF-12 needs only RF-4.

**Where the phase stops.** It ends at Gate RF. R5-5 and R5-6 are already in. R5-7 waits on Gate RF, R5-6 and the
owner (K12, K24). This phase rebuilds no part of Lantern Yard and edits no file under `packages/sample-3d`.

## Verification criteria

Step 23's meanings hold. "Node" is `bun test`. "Browser" is Playwright on software WebGL2 and, where marked
both, software WebGPU. Browser tests read targets as numbers. "Device" is a real phone in the unit's report, or
the words "not measured". Nothing in this phase is a device criterion.

**Amended criteria.** Each keeps its number.

- **RST-22.** Browser, both backends: Vintage draws the `/sectors/` hall on a 640 × 360 native grid in landscape
  and 360 × 640 in portrait, in true colour with bilinear filtering. The grid does not change with any look
  setting. WebGL2 and WebGPU agree off edge pixels. The sentence about `palette: 'resurrect64'` is removed.
- **RST-25.** Browser: each of `day`, `dusk`, `night`, `rain` and `fog` changes the frame's mean value and hue in
  the direction a committed table says, under retro lighting and under physical lighting. `rain` darkens the
  floor under both.
- **RST-26.** Browser: with `hybridScreen` on, the picture's mean colour is within 4 of 255 of the same frame
  with it off. No source file of `vintage-3d` holds a function named `quantise`, and Vintage draws in three
  passes with every look setting.
- **RST-39.** Node: a recorded play replays to the same hash at every tick with secondary motion on, with it
  off, and with it reset every 60 ticks. No node, offset, bend or layer mask is in `state.game`.
- **RST-43.** Browser, both backends: under each adapter the offsets reach a mesh and a splat figure through the
  adapter's own buffers. With every offset zero the frame equals the frame with secondary motion off. The
  lattice never exceeds 128 nodes. After a reset the first step's offsets are the same as a fresh figure's.
- **RST-45.** Node: no file of `vintage-3d` imports `modern-3d` and none of `modern-3d` imports `vintage-3d`.
  `3d/look-settings`, `3d/grade` and `3d/grade-shaders` import neither, `3d/look-settings` does not import
  `3d/grade-shaders`, and no file of the 3D package imports `modern-3d` or `vintage-3d`. A game that hands in
  one adapter bundles no module of the other. A game with only a plain look bundles no `grade-shaders` module.
  The test reads the bundle's module list for each of the three games.
- **RST-46.** Node and browser: the recorded play gives the same hash at every tick in the `vintage` preset at
  Low, in the `modern` preset at Low, Medium and High, with the preset switched every 30 ticks, with
  `textures` switched between `source` and `palette`, and with a layer hidden. `state.game` holds no look
  setting, preset, tier, exposure, history, grade, layer mask, registered figure or secondary node. It runs on
  `/looks/` in this phase and on Lantern Yard from R5-7.
- **RST-60.** Browser: with Less motion on, `grain` is 0 under both lighting models whatever the grade says, and
  `vignette` is unchanged. Step 23's sentence stands beside this one.
- **RST-77.** Node: `--vintage` writes a copy pre-filtered to Vintage's texel density with its colours not
  quantised. `--palette resurrect64` writes `<id>.palette.png`, with or without `--vintage`, and every texel of
  it is one of the 64 colours. `--palette <file>` does the same with a code-made palette of 5 colours. Two runs
  of each give the same bytes.
- **RST-86.** Node and browser: Step 23's text stands, with `coarseBakeProfile3D` as the profile's name. Added:
  `scripts/preview.ts build` uses the coarse profile, and its environment builds together take 60 seconds or
  less cold on the CI runner. A coarse build and a default build of one plan have the same `shell.glb` UV sets
  and the same atlas size, and each chart keeps a gutter of 2 texels. The default profile's settings are 64
  samples and a spacing of 2. The `environment build` command writes a manifest with `"profile": "default"`
  and takes no flag that lowers them. The `environment light` command bakes with the coarse profile beside a
  manifest that records `"coarse"` and with the default beside any other, and a manifest that records `"test"`
  is reported stale. `build-3d` exports no `testBakeProfile3D`.

**New criteria.**

- **RST-97.** Node: `tests/package-boundaries.test.ts` finds no relative import that leaves its package and no
  specifier that names another package's `src/`, in any file under a `src/` folder of `packages/`. It skips
  `packages/sample-3d/` until R5-7 and says so in one committed line. Planted in a made-up file, each of the two
  is caught. The unit that lands it changes no file under `packages/sample-3d/`.
- **RST-98.** Node: the module graph of `@automataframework/build-3d/kinds` holds no `node:` module, and the
  entry exports `sectorsKinds3D`.
- **RST-99.** Browser: with a keyboard, and with a pad, the controls banner of `/camera/` holds no hint whose
  input is a dash, and the controls screen still lists `look-drag`. A line that has its final width when it
  mounts pages its hints after one resize callback. The `/physics/` counter's text is `Bodies:`, a space and
  its number.
- **RST-100.** Node: a page file with `"controlsBanner": "paged"` loads, beside the tests for `true` and `false`.
- **RST-101.** Browser, both backends, both adapters and the plain look: a code-made figure of 128 joints, each
  moving one vertex, draws every vertex where its own joint puts it, within one pixel. The code-made 87-joint
  figure of RST-4, read with no pruning, does the same. WebGL2 turns on no extension, and the test that fails
  on `getExtension` still passes.
- **RST-102.** Node: a rig of 129 joints is refused in one sentence that holds both numbers. `boneRows3D` writes
  twelve floats a joint in the stated order, and the 48 bytes of a joint are the same for both dialects' blocks.
- **RST-103.** Browser, both backends: a `FramePipeline3D` written in a test folder, importing only
  `@automataframework/3d` and its `scene` entry, receives a figure batch with its `geometry`, `joints`,
  `regionBuffer`, `layer`, `layerMask` and the `tag` object the game passed, the same object by identity. It
  draws a figure pixel with the right owner. The test file imports neither look package.
- **RST-104.** Node: `_REGION` survives a round trip through `glb-write` and `gltf-meshes`, and through
  `glb-write` and `gltf-splats`, byte for byte. A baked splat has the region of its triangle's heaviest vertex.
  A figure with no region bakes to the bytes it bakes to today. A `_REGION` accessor of floats is refused.
- **RST-105.** Browser: a frame of a figure with regions equals the frame of the same figure without them, under
  both adapters.
- **RST-106.** Browser, both backends: a mesh figure and a cloud figure registered after the stage opened draw
  through `drawFigure3D`. After `updateFigure3D` with new positions, the next frame's owner pixels move and the
  frame before does not. With positions alone, a mesh's normals and a cloud's rotations and scales read back
  unchanged. An update of another length throws a `RangeError` with both lengths. `normals` for a cloud, a
  second registration of an `id`, and an `id` the manifest has, each throw.
- **RST-107.** Browser: registering a figure raises the backend's byte count by its buffers' sizes, a hundred
  updates do not raise it further, and `releaseFigure3D` returns it to within 1 KB of the count before. Closing
  the stage with a figure registered frees it. On both backends a figure registered with three parts uploads
  its bone rows once a frame, counted by a planted counter, and its one 6,144-byte rows buffer is in the backend's
  byte count once.
- **RST-108.** Browser: clearing a layer's bit removes that layer's owner pixels and no others, costs one draw
  fewer, and setting it restores the frame. Two draws of one figure with two masks show two outfits in one
  frame. Swapping two garments of a slot changes no pixel outside their union. A mask with layer 31 set reads
  back from the batch as a number of 2³¹ or more, never a negative one. A mask of -1, of 2³² and of 1.5 each
  throw.
- **RST-109.** Node: `readPalette3D` reads Resurrect 64, an array and a `{ colours }` file, and refuses a
  malformed colour, a repeated colour, an empty list and a 257th colour, each with its line. `nearestColour3D`
  gives the Oklab-nearest colour and keeps the earlier of a tie. Exactly one source file in the repository holds
  the 64 colours.
- **RST-110.** Node: a recipe with a palette refuses a colour outside it and names the nearest. Its atlas holds
  only palette colours. `authorFigure3D` twice gives the same bytes, drape included, under Node and under Bun.
- **RST-111.** Browser: with `textures: 'palette'`, both adapters bind the same bytes for a converted picture,
  the test hashes what each binds. With `textures: 'source'` neither binds a palette copy. A picture with no
  palette copy draws from its source under `palette`.
- **RST-112.** Node: `lookSettings3D('vintage')` and `lookSettings3D('modern')` equal the committed presets. A
  change that gives `shadowCascades` to a retro look, or `hybridScreen` to a physical look, throws one sentence
  that names the knob. So does a `resolutionScale` of 0.4.
- **RST-113.** Browser: `setLook3D('modern')` from `vintage` takes effect by the next frame and keeps the camera,
  the scene and every entity. A change of `grade` alone does not reopen the pipeline, the test counts `open`
  calls. Settings that ask for physical lighting with only the retro adapter handed in throw the stated
  sentence.
- **RST-114.** Browser, both lighting models: a neutral grade with `natural` changes no pixel by more than 1 of
  255 against the frame with the grade function skipped. Each control, moved alone, moves the frame's mean
  value, hue or saturation in the direction a committed table says. `filters3D` and the moods' grades equal the
  committed tables. `vignette` and `grain` are 0 by default, and `sharpness: 0` equals the unsharpened frame.
  Under retro lighting the `vintage` preset's frame equals the frame of the commit before RF-9 within 1 of 255,
  and Vintage still draws in three passes with `vignette`, `grain` and `sharpness` all above 0.
- **RST-115.** Browser on WebGPU at High: a crevice whose ambient occlusion is under 0.5 reflects less
  image-based specular light than the same material in the open, and with ambient occlusion forced to 1 the two
  frames are equal. The render graph's sets in RST-48 are unchanged, by name and count. `modern-3d` has no
  `colour-tables` part and no lookup table texture.
- **RST-116.** Node: a panel of `nu` by `nv` has `nu × nv` vertices before stitching. A seam of two edges of `n`
  vertices leaves `n` fewer. A seam between edges of different lengths, a seam on an unknown edge and an edge in
  two seams are each a `Problem` with its line. A format 1 recipe is refused in one sentence that names
  `outfit`.
- **RST-117.** Node: after the drape, every garment vertex lies outside the body by its ease within 1 mm, at
  2,000 sampled points in the rest pose and in ten committed poses, with each elbow and knee folded to 120
  degrees among them. With flexion nodes turned off the same test fails at a folded elbow, which shows the
  envelope is what holds it.
- **RST-118.** Node: a recipe that needs 129 secondary nodes is refused in one sentence. `secondaryMotion3D`
  visits each node once a step, counted by a planted counter, and calls no constraint and no capsule test.
- **RST-119.** Node: with `fingers` giving one finger a curl of 1, only that finger's three joints differ from
  the rest pose. With `lids` and `browLift` set by side, the two sides solve to different values. With none of
  the new fields set, the committed pose numbers of RST-36 are unchanged, compared with `Object.is`.
- **RST-120.** Node: `bun scripts/check-line-budgets.ts` prints the 14 new rows, prints no row for the three
  deleted parts, prints no row with a larger budget than on the base commit, and prints 120 or fewer for every
  example.
- **RST-121.** Node and browser: `/seams/` opens from its pull request's first link, draws a code-made figure
  through a game-side pipeline, recolours points by region, hides, shows and swaps two layers and changes a
  registered figure while running. The recolour is done on the CPU: the pipeline reads each batch's
  `regionBuffer` and calls `updateFigure3D` with new colours, so the example holds no shader. Its `src/` is 120
  lines or fewer. It passes `tests/examples-3d-shell.test.ts` as every example does: `startGame` from
  `@automataframework/shell`, `messages/en.json`, the seven page, controls and screen JSON files, an
  `index.html` of 15 lines or fewer and no `.css` file. It names no private file.

**Criteria to units**

| Criteria | Units | Kind |
|---|---|---|
| RST-97, RST-98 | RF-1 | Node |
| RST-99, RST-100 | RF-2 | Node and browser |
| RST-86 | RF-3 | Node and browser |
| RST-101, RST-102 | RF-4 | Node and browser |
| RST-103, RST-108 | RF-5, RF-10 | Browser |
| RST-104, RST-105, RST-121 | RF-6 | Node and browser |
| RST-106, RST-107 | RF-7 | Browser |
| RST-22, RST-26, RST-77, RST-109, RST-110, RST-111 | RF-8 | Node and browser |
| RST-25, RST-45, RST-46, RST-60, RST-112 to RST-115 | RF-9 | Node and browser |
| RST-116, RST-117 | RF-10 | Node |
| RST-39, RST-43, RST-118 | RF-11 | Node and browser |
| RST-119 | RF-12 | Node |
| RST-120 | every unit | Node |

## Decisions for the owner

The six locked decisions are settled. These are what this spec chose beyond them, each with its default. They
continue Step 23's list.

| # | Default | Why | The other way |
|---|---|---|---|
| K25 | The joint limit is 128 | It is over the 85 asked for, it holds an 87-joint figure whole, and its 6,144 bytes are inside what both backends promise | 96, the smallest round number over 87 |
| K26 | A layer is a whole part of a figure, with 32 layers at most | Hiding a layer then costs no draw and needs no per-point data | A layer byte on every point, masked in the shader |
| K27 | Recipes move to format 2 and format 1 is not read. RF-10 changes every recipe, `docs/examples/appearance3D.json` and the `author-a-character` skill in one pull request | The packages are at 0.0.1, one reader is one thing to keep true, and `main` never holds a skill for a format it does not read | Read format 1 as an outfit of one garment |
| K28 | The `_CLOTH_*` attribute names and the bake's format 2 stay | Every existing bake keeps its bytes | Rename them for secondary nodes, with a format 3 |
| K29 | The grade's data and its two shader functions move into the 3D package. `Film3D`, `filmData3D` and `HeightFog3D` stay in `modern-3d` | Both adapters use the grade, neither may import the other, and the 3D package may import neither | Keep it all in `modern-3d` and give Vintage its own |
| K30 | `lighting` decides the adapter, and a look's settings are a union on it | A retro look then cannot hold a physical knob | One flat settings type with every knob optional |
| K31 | `releaseFigure3D` exists beside register and update | A registered figure holds GPU memory, and something must free it before the stage closes | Free only when the stage closes |
| K32 | The grade's controls are named by what they do, and no editor or vendor is named | Step 23's boundary: no vendor is named or credited | none |
| K33 | `testBakeProfile3D` is renamed `coarseBakeProfile3D`, with no alias. A manifest that records `"test"` is stale and is rebuilt | Previews use it, so "test" is the wrong word. Its callers are all in this repository, and no built file is tracked | Keep `testBakeProfile3D` exported as a deprecated second name |
| K34 | The `/physics/` counter reads `Bodies: 10`. The example's message becomes `"Bodies:"` | It then matches `Last: Restarted` beside it | none. The owner's review settled it |
| K35 | A new example, `/seams/`, shows the seams on a code-made figure, on the public shell, in 120 lines of `src/`, with the recolour done on the CPU | The owner's rule: a separate public example for each thing. No existing example has room | Show them on `/figure/`, which is at 120 of 120 |
| K36 | `colour-tables` leaves Phase 7 and lookup tables leave the capability matrix | L10 replaces them | Keep the part as an optional import |
| K37 | R5-5 and R5-6 land first, as Step 23 wrote them. RF-9 then moves their work onto the `LookSettings3D` presets | R5-5 is already being built, and stopping it would hold Modern back for a refactor | Fold R5-5 into RF-9 and build the look once |

K27, K33, K34 and K35 change what a maker or a player sees. K37 sets the order of the work. The rest are
internal.

## Boundaries

- Step 23's boundaries hold, with one change: layered outfits are now in.
- The kernel is not edited. No file of `core`, `physics` or `worlds` changes in this phase.
- No file under `packages/sample-3d` changes in this phase, and no test of this phase reads it.
- No vendor, generator, editor or paid service is named, called, credited or required.
- No private file, palette, catalogue, rig or name is read or carried over. The seams are generic, and the public
  example uses a code-made figure and a code-made palette.
- No dependency joins. No workflow file changes.
- `base-3d` is not prepared again. The base figures keep 63 joints.
- Lantern Yard is not rebuilt here. That is R5-7.
- Phase 7 is not started. Motion blur, depth of field and the physical camera stay there.
- No `.svelte` file changes. The settings row for the look waits on K14.
- `docs/queue.md`, the roadmap and the owner rules are updated outside feature branches.

## Risks

- **Lit palette art is not a palette-exact frame.** A game that wanted every screen pixel to be one of 64 colours
  loses that. L8 chose it, and `textureFilter: 'nearest'` with the `natural` filter is the closest a look comes.
- **A static drape cannot follow every pose.** Flexion nodes cover elbows, knees, shoulders and hips. A long
  skirt in a deep crouch may still clip. RST-117 samples ten poses, and a recipe that clips is fixed by its ease
  or its panel count, with no code change.
- **Hems sway less than simulated cloth did.** A hem is a chain of springs with no collision. That is the trade
  L11 made for a step with no solve.
- **A uniform block per figure is more data each frame.** 6,144 bytes a figure, and twice that under Modern, is
  393 KB a frame for Ultra's 32 figures. It is inside every promise, and the first measurement after RF-4 says
  what it costs. Real-device performance was not measured for this spec.
- **Format 2 breaks every existing recipe.** The repository's own are rewritten in RF-10, with
  `docs/examples/appearance3D.json` and the `author-a-character` skill in the same pull request. A game outside
  it gets one sentence that names what to change (K27).
- **RF-9 rewrites code that R5-5 and R5-6 have just landed.** That is the cost K37 accepts. The counts in this
  spec were read before those two units, so RF-1 measures them again, and RST-114 holds the frames still.
- **Two shader dialects now share more code.** The tone function and the bone block are each written once and
  included by both adapters, so a fault in either shows under both looks. RST-101 and RST-114 run under both.
- **`backend-webgl2`, `vintage-3d/pipeline` and three other parts have no free lines, and the `figure` and
  `troupe` examples are at 120 of 120.** Each edit there must be line for line. A unit that cannot hold that
  splits the part and says so. An example is never split and never raised: what does not fit goes to `/seams/`
  or to a JSON file.
- **The 60-second preview bake is a limit, not a measurement.** RF-3's report gives the real times. If the
  examples outgrow it, a plan lowers its own density before the limit is raised.
- **`tag` is `unknown`.** A game's pipeline must narrow it. That is deliberate, and the example shows one way.

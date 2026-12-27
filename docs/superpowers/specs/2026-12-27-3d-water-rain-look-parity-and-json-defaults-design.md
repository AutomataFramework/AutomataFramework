# LP: 3D water, rain, Vintage and Modern parity, and every look value in JSON

Status: **Revision 1**, written in one pass, not yet audited. Base: `origin/main` at `f3417f63c1757f68b1fe8d87c9ea5406c452d614`.
Parent specs: Spec A (`docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md`, sections 1.3, 5 and 10.5).
Stacks on: [M4A.0](2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md) Revision 2. Runs before: [M4B](2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md) Revision 2. Section 9 says what each of the two gives this spec and takes from it.

Every fact is labelled. *Measured* was read in a file at the base commit or run there on 2026-12-27. *Inferred* follows from measured code but was not run. *Planned* is a design choice of this spec that its unit must prove. *From M4A* and *from M4B* name a thing that those specs plan and that does not exist at the base commit. Line counts were measured with `bun scripts/check-line-budgets.ts` at the base commit. No browser was run for this spec, so it holds no picture and no frame time. Every picture it names is made by a unit.

**Names.** The units are `LP-0a` to `LP-5f`, for "look parity". Code names are those of the base commit: `PassSettings`, `LookDefinition`, `FrameLook3D`, `sky3D`, `skyClear3D`, `localLights`, `surfaceMaps`. Content kinds keep their suffix (`look3D`, `atmosphere3D`, `material3D`), and the two new kinds follow them: `lookStyle3D` and `waterStyle3D`. Spelling is that of the code: `colour`, `metre`.

**Process note.** `AGENTS.md` asks for design questions before a spec. This revision was written in one unattended pass under four directives that the owner locked on 2026-12-27:

1. Water, rain and the parity faults are one spec.
2. Every existing default value is kept and moves into JSON that the editor can show. No value that a designer could want to change stays in TypeScript or in a TSL shader.
3. An approved picture does not move where its values are kept. The pictures that move on purpose are named: the natural bay water, falling rain under Modern, and each fixed parity fault.
4. `AGENTS.md` holds for every file, commit and pull request.

The questions that a design round would have asked are answered as locked decisions `D1` to `D16` in section 12.2, each with the other answer and what it costs to take later. The review model is that of M4A.0 section 1.3 and its `D12`: an independent visual review before each merge, every picture recorded as provisional, and one batch for the owner. No unit waits for the owner.

---

## 1. Outcome and preservation boundary

### 1.1 Outcome

When `LP-5f` merges, five things are true.

1. **No look value is written in code.** Every colour, strength, threshold, tint, speed, density and width that shapes a 3D picture is a field of a Zod schema with `field()` metadata and has its stock value in a committed JSON file. A repository test fails when a new one is written into a look shader.
2. **The bay has natural water under every look and tier.** Modern High and Medium, Modern Low and Vintage read one `waterStyle3D` file. The water mirrors the sky of the atmosphere, carries fine ripples and raindrop rings, has broken foam at the shore, clears with depth, and darkens the stone at its edge. Vintage no longer shows a dry basin.
3. **Rain falls under both looks.** Its amount follows `atmosphere.rain` from 0 to 1, it slants with `atmosphere.wind`, it stands still under "less motion", and it stops under a roof. Rings on water and the puddles of M4A.0g stop under the same roof, from one shared grid.
4. **The two looks agree where they should.** Section 2.3 lists 14 faults where one look reads a setting and the other does not. Section 7 fixes each in a unit with a test that fails before it.
5. **The editor shows it all.** A project can copy a stock style, change one number and see it in the next frame, with no shader rebuilt.

### 1.2 What stays untouched

- **Pictures.** A unit that only moves a value from code to JSON holds every recorded frame (section 1.4 says what "holds" means). Section 10.3 lists, unit by unit, which frames move and why.
- **The 11 stock atmosphere files keep every value they have.** Five gain a `sun` block that holds the numbers of today's fallback (section 7.9). No file gets wind, and no file gets a new `lightKey` (`D9`).
- **Bakes.** No bake input, digest or `light.bin` changes. `tests/characterization/digests.snap` is not edited.
- **The lamp contract.** Contract C1 to C11 of M4A.0 section 1.5 is not edited. The lamp row keeps its four rows of four floats, and the two reserved floats stay with `RL-5`.
- **The `lights` block of Modern.** It is 16,208 B at 240 lamps (*measured*, section 3.6). Nothing is appended to it.
- **Dependencies and workflows.** No package is added and no workflow file changes.
- **`docs/queue.md`.** This spec does not edit it. `LP-0a` adds the 25 units to it in its first commit, between the last unit of M4A.0 and `M4B.0a` (`D1`).

### 1.3 Scope that is left out

- More than one body of water in a scene. The film rows hold one today (*measured*, `modern/post/frame.ts:38`), and one stays. M4B.5d's scene component is the path to more.
- Reflections of things in water. The water mirrors the sky. Planar reflections come with M4B.5d and probes with M4B.2 (section 9.2).
- Snow, clouds, fog volumes and wetness of every surface. They are M4B.1.
- Splashes where a drop meets the ground. A streak ends at the ground or at a roof and leaves a ring only on water and in a puddle.
- Lamp light on water. The glint is the sun's alone.

### 1.4 What "holds" means for a picture

A unit that claims a frame holds must show it is equal byte for byte to the record on the machine that made the record. One exception is allowed and must be listed. When a number moves from a literal to a uniform, a shader compiler may no longer fold it with a neighbour, and one pixel in many can move by one step of 8 bits (*inferred*, risk K1). Such a frame is recorded as `held within one step`: no channel of any pixel differs by more than 1, and fewer than 0.5 % of pixels differ at all. The unit lists every such frame with its count. A frame outside that bound has moved, and goes through the review of a moved frame.

---

## 2. What exists at the base commit

All *measured* at `f3417f63`. Paths are under `packages/3d/src` unless they start with `packages/`.

### 2.1 Water

| What | Where | State |
| --- | --- | --- |
| The body of water | `modern/water-low/pond.ts` (`Water = { bounds, height, flow?, depth? }`) | An option of the Modern look alone (`ModernLookOptions.water`, `modern/look/look.ts:88`) |
| Its defaults | `modern/post/frame.ts:38` | `flow ?? [0.1, 0.04]`, `depth ?? 0.6`, written in code |
| The stone rim | `modern/post/basin.ts` | A lathe profile of six points and the material `stone`, written in code |
| High and Medium water | `shaders/modern/water/surface.ts`, node `clear-and-water` | 119 lines. Reflection is `vec3(0.46, 0.71, 0.94)` times the diffuse light, whatever the sky |
| Low water | `shaders/modern/water/waves.ts` (`pondWaves`, `pondColour`), `shaders/modern/forward/scene.ts:154` (`modernPond`) | Its own second set of colours and strengths. Drawn only when `passes.refraction` is off (`modern/surface/scene.ts`) |
| Vintage water | Nothing | `git grep -il water` finds no file under `vintage/` or `shaders/vintage/` |
| The example | `packages/examples-3d/modern/src/main.ts:26,32` | `modern.basin(water, 2001)` joins the shared mesh list, so Vintage draws the rim around nothing |

The two Modern paths disagree on every number they share:

| Value | High and Medium (`surface.ts`) | Low (`waves.ts`) |
| --- | --- | --- |
| Shallow colour | `(0.09, 0.57, 0.53)` | `(0.15, 0.53, 0.51)` |
| Deep colour | `(0.005, 0.09, 0.18)` | `(0.01, 0.13, 0.21)` |
| Fade with depth | `exp(-5 thickness)` | `1 - exp(-3 depth)` |
| Fresnel | `0.85 (1 - n·v)^5 + 0.025` | `0.8 (1 - n·v)^5 + 0.04` |
| Sun glint | power 68, times 5 | power 108, times 3 |
| Foam edge | `smoothstep(0.025, 0.12, ...)`, wobble `sin(54 x + 40 z + t) 0.016` | `smoothstep(0.01, 0.06, ...)`, wobble `0.008` |
| Foam colour | `0.92` of the diffuse light | the same |
| Reflection | `(0.46, 0.71, 0.94)` | the same |
| Caustics | cell `17 xz + 28 wave + t`, colour `(0.36, 0.94, 0.83)`, `exp(-12 focus - 2 thickness)` | none |
| Refraction | `0.22 thickness`, at most `0.06` | none |
| Shore | test `-0.3`, fade `smoothstep(-0.045, 0.26)`, slope step `0.012` | fade `smoothstep(0, 0.22)` |
| Waves | angle `0.64 + 1.73 i`, `k = 6 + 5 i`, amplitude `0.155 / k`, speed `sqrt(9.81 k)` | two waves: `(0.8, 0.6)`, 6, `0.026` and `(-0.6, 0.8)`, 11, `0.014` |
| Ambient | `(0.14, 0.2, 0.27)` (`waterLight`) | the same |

### 2.2 Rain and shelter

| What | Where | State |
| --- | --- | --- |
| Rain streaks | `shaders/vintage/scene/rain.ts` (44 lines), `vintage/scene/rain.ts` (19 lines) | Vintage alone. 3,100 particles, span 18 m, height 10 m, speed `0.858 + 0.21 seed` heights a second (8.6 to 10.7 m/s), streak `0.15` m, width `0.003` of the clip width, opacity `0.32 - 0.23 tip`, near fade `smoothstep(0.45, 1.6, depth)`, colour `vec4(0.63, 0.82, 1, opacity)` |
| The amount | `vintage/look/nodes.ts:154-155`, `vintage/figures/order.ts:78` | On or off: drawn when `atmosphere.rain > 0`, and the scene row holds `Number(rain > 0)` |
| Wind | `atmospheres/*.json` | `wind` is `{ direction: 0, speed: 0 }` in all 11 files. No shader reads it |
| Less motion | `vintage/look/nodes.ts:155` | The rain clock is 0, so the streaks stand |
| The grid | `vintage/settings/grid.ts` (117 lines): `shellWalls3D`, `shellRoofs3D`, `environment(meshes, settings)` | At most 32 by 32 cells. Walls from meshes with a `lightmapRegion`, roofs from `settings.sectors` (use not `outside`) or from faces whose normal has `y < -0.7`, doors from `settings.doors()` |
| Its shader half | `shaders/vintage/light/environment.ts` (117 lines): `sheltered`, `blocked`, `hitsWall`, `hitsDoor` | Read by the Vintage lamps (`light.ts:73`), the rain, and the puddles and panes (`finish.ts:70`) |
| Who passes sectors and doors | `VintageSettings.sectors`, `.doors` (`vintage/settings/settings.ts:32-37`) | Options of the Vintage look alone. `packages/examples-3d/sectors` passes them |
| Modern | Nothing | No falling rain, no grid, no shelter |

### 2.3 Faults of parity

Each row is one setting or field that one look reads and the other does not.

| # | What | Reads it | Does not | Where |
| --- | --- | --- | --- | --- |
| P1 | The cone of a `spot` lamp | Vintage (`lampLight`, `shaders/vintage/light/light.ts`) | Modern: `localLights` reads `positionRange`, `colourScale` and `shadowSlot` and never `pointLight.cone` | `shaders/modern/lighting/light.ts:217-247` |
| P2 | Walls and doors between a lamp and a surface | Vintage (`blocked`) | Modern, for every lamp without a shadow slot | the same lines |
| P3 | `atmosphere.sky` | Vintage screen, for the backdrop | Modern `sky3D` (zenith and ground written in code), `skyClear3D` (`0.44, 0.65, 0.98`), `hemi` (`light.ts:251`), and Vintage `skyLight` (`shaders/vintage/scene/scene.ts:34-40`) | `modern/sky/sky.ts` |
| P4 | `atmosphere.lightKey` and a blended `{ from, to, mix }` | Vintage (`probe3D`), and `irradianceAt` takes one (`light/field.ts:102`) | Modern: `probeBinding3D` takes `sunKeys.indexOf('day')`, `corridorLightmap` takes `'day'`, `modern/surface/scene.ts:56` passes no key, and `configure` drops `frame.key` | `modern/baked-light/field.ts:32`, `atlas.ts:34` |
| P5 | `geometry.cutout` | Vintage (`figure.ts:105`) | Modern `modernMesh` has no discard, and `modern/figures/mesh.ts` does not write the slot | `shaders/modern/figures/figure.ts` |
| P6 | The slots `sunWeight` and `glow` of a figure | Written for both (`figure-draw/render/pass.ts:63`) | Modern `figureResult` reads neither | the same file |
| P7 | `look.ditherFades` | Vintage | Modern: mesh fades always dither (`opacity < 0.99`, `shaders/modern/forward/scene.ts`), and splat fades always blend (`modern/figures/splats.ts`) | `look/notes.ts` says so |
| P8 | A draw with `opacity <= 0` | Vintage skips it (`vintage/figures/order.ts:56`) | Modern draws it | `modern/look/nodes.ts:193` |
| P9 | `gains.exterior`, `gains.interior`, `gains.bloom` | Modern (`modern/lights/lights.ts`) | Vintage reads `gains.emission` alone. The example works round it by hand | `vintage/settings/adapter.ts` |
| P10 | `material.metallic` | Modern | Vintage packs id, wear, colour, roughness, bump, glow and transparency, and no metal | `vintage/materials/resources.ts` |
| P11 | `look.toneMap` | Modern | Vintage writes `-1` | `vintage/screen/screen.ts:16` |
| P12 | `sun.kelvin` | Modern (`temperature(kelvin)^2.2`) | Vintage `lightColour(light, 'vintage')` | `materials/light.ts:35-41` |
| P13 | `atmosphere.figureRim` | Modern, for jointed batches, with the colour `[0.46, 0.72, 1]` written in code (`modern/figures/mesh.ts:25-26`) | Vintage | `vintage/figures/mesh.ts` |
| P14 | The six pictures of `material3D.maps` | Both read `colour`, `normal`, `roughness` | Neither reads `metallic`, `emissive`, `occlusion` | `render-graph/geometry/maps.ts` (`surfaceMaps`) |

One more fact belongs here. The five `vintage-*.json` files have no `sun`. Vintage then takes a sun written in code: direction `(-0.58, 0.76, 0.45)`, strength `0.43`, tint `[1, 0.92, 0.8]`, shadow radius 8 (`vintage/light/sun.ts:38-41`).

### 2.4 Values written in code

A scan of `packages/3d/src` on 2026-12-27 counted, in the look and shader modules, **1,535 numeric literals other than 0 to 4** and **30 `vec3` calls whose three arguments are all literals**. Of the 30, 23 are colours or tints of a look and 7 are mathematics: two sets of luminance weights, each used twice, the studio direction used twice, and one cluster index.

| Module | Literal triples | Other literals |
| --- | ---: | ---: |
| `shaders/modern/water` | 8 | 79 |
| `shaders/vintage/scene` | 8 | 188 |
| `shaders/modern/lighting` | 4 | 63 |
| `shaders/vintage/light` | 3 | 52 |
| `shaders/surface` | 2 | not split out |
| `shaders/modern/screen` | 2 | not split out |
| `modern/sky` | 0 in TSL, 3 in TypeScript | 52 |
| `materials`, `modern/materials` | 0 | 167 and 128. Both tables leave with M4A.0f2 (*from M4A*) |

The count is an upper bound of the work, not its size. Many of the 1,535 are row numbers, loop counts and kernel weights. Section 3.4 says how the guard tells them apart.

### 2.5 Uniform blocks

| Block | Look | Rows of four floats | Bytes |
| --- | --- | ---: | ---: |
| `film` | Modern | 16 (`filmLength`, `shaders/modern/frame/layout.ts`) | 256 |
| `lights` | Modern | `21 + 240 × 4 + 32` = 1,013 at `pointLimit` | **16,208** |
| `draw` | Modern | 32 (`forward/surface.ts:13`) | 512 |
| `lights` | Vintage | `32 × 4 + 4 + 2 + 16 × 2` = 166 (`shaders/vintage/light/layout.ts`) | 2,656 |
| `draw` | Vintage | 24 | 384 |

On WebGL2 every uniform array is a std140 block of its own, and a block holds at most 16,384 B. The Modern `lights` block has 176 B left.

### 2.6 How a value reaches the editor today

- `field(schema, meta)` (`packages/core/src/fields/field.ts`) attaches `{ label, help?, unit?, unitless?, step?, min?, max?, group?, control?, reference? }`. A number must name a `unit` or a `unitless`. It is called last: a later `.optional()` or `.default()` makes a schema without it.
- A content kind is `kind({ name, format, path, schema, check? })`. The editor's inspector (`packages/core/src/edits/inspector.ts`) builds its controls from the schema of a kind.
- Stock files are JSON under `src`, imported with `with { type: 'json' }` and listed in a `files.ts`: `atmospheres/files.ts` (11 files, 503 lines of JSON) and `look-presets/files.ts` (8 files, 210 lines). `look3D.atmosphere` is a union of the stock ids and a reference to a project's `atmosphere3D` (`appearance/schema.ts:82-88`).
- `tests/fixtures/schema-defaults.txt` lists every Zod default of every kind (308 lines). A changed default needs a new format and an upgrade.
- `scripts/check-line-budgets.ts` counts `.json` under `src` toward a module. `packages/3d/presets/` holds the 22 stock materials and their pictures and is not counted.

---

## 3. The architecture: one schema, one file, one block, one guard

### 3.1 Two kinds, and where each value lives

A value belongs to the thing that a designer changes when they want it different.

| Owner | Kind | Stock files | Holds |
| --- | --- | --- | --- |
| The weather of a moment | `atmosphere3D` (exists) | `atmospheres/*.json` | `sky`, `fog`, `rain`, `wind`, `sun`, `gains`, `figureRim`, `lowSun`, `lightKey`. **No field is added.** |
| The feel of a look | **`lookStyle3D`** (new) | `look-styles/{plain,vintage,modern}.json` | Every strength, tint and threshold of the shaders of one lighting: rain streaks, ambient tints, grade, outline, bloom, occlusion, surfaces, puddles, glass, figures, lamps |
| A body of water | **`waterStyle3D`** (new) | `water/bay.json` | Colours, clarity, foam, caustics, waves, ripples, the shore and the rim. One file for every look and tier |
| What a device can afford | `look3D.passes` (exists) | `look-presets/*.json` | Counts and switches by quality level. One line is added: `lampBlocking` |
| A material | `material3D` (exists) | `packages/3d/presets/materials/*.json` | Nothing new |

`look3D` gains one optional field, in the form of `atmosphere`:

```ts
// packages/3d/src/appearance/schema.ts
style: field(
  z.union([z.enum(styles.map((file) => file.id)), field(id, { label: 'Project style', reference: 'lookStyle3D' })]).optional(),
  { label: 'Style' },
),
```

Left out, the style is the stock file of the look's lighting: `plain`, `vintage` for `retro`, `modern` for `physical`. The eight stock presets write it out. `look3D` stays at format 1, because the field is optional and has no default.

### 3.2 `lookStyle3D`

The kind is a union on `lighting`, so a style holds only what its shaders read, and the editor shows only that.

```ts
// packages/3d/src/look-style/schema.ts
const number = (label: string, unitless: string, min = 0, max = 4) =>
  field(z.number().min(min).max(max), { label, unitless, control: 'slider', min, max })
const metres = (label: string, max = 100) =>
  field(z.number().min(0).max(max), { label, unit: 'metre', control: 'number', min: 0, max })
const range = (label: string, unit: 'metre' | 'share') =>
  field(z.tuple([z.number(), z.number()]), { label, unit, control: 'vector2D' })

const rain = z.strictObject({
  colour: colour('Streak colour'),
  skyTint: field(share, { label: 'Tint from the sky', unit: 'share', control: 'slider' }),
  opacity: field(share, { label: 'Opacity at the head', unit: 'share', control: 'slider' }),
  tailFade: field(share, { label: 'Fade toward the tail', unit: 'share', control: 'slider' }),
  speed: number('Fall speed', 'Heights each second', 0, 4),
  speedSpread: number('Spread of fall speed', 'Heights each second', 0, 1),
  streakLength: metres('Streak length', 2),
  streakWidth: number('Streak width', 'Share of the picture width', 0, 0.02),
  density: field(z.int().min(0).max(16384), { label: 'Streaks at full rain', unit: 'count' }),
  span: metres('Width of the rain box'),
  height: metres('Height of the rain box'),
  nearFade: range('Fade near the camera', 'metre'),
  windSlant: field(share, { label: 'Slant taken from the wind', unit: 'share', control: 'slider' }),
})

const retro = z.strictObject({
  ...envelope('lookStyle3D', 1, id),
  lighting: z.literal('retro'),
  rain, ambient: retroAmbient, grade: retroGrade, outline, halo, occlusion: retroOcclusion,
  surfaces, puddles, rings, glass, figures: retroFigures, lamps: retroLamps, sun: retroSun,
})
const physical = z.strictObject({
  ...envelope('lookStyle3D', 1, id),
  lighting: z.literal('physical'),
  rain, ambient: physicalAmbient, sky, outline, bloom, occlusion: physicalOcclusion,
  surfaces, puddles, rings, glass, figures: physicalFigures, lamps: physicalLamps,
})
const plain = z.strictObject({ ...envelope('lookStyle3D', 1, id), lighting: z.literal('plain'), cel })

export const lookStyle = kind<LookStyle>({
  name: 'lookStyle3D',
  format: 1,
  path: 'content/{id}.json',
  schema: z.discriminatedUnion('lighting', [plain, retro, physical]),
})
```

Rules of the schema, all *planned*:

- **No `.default()`.** Every field is required. The stock file is the default, in one place, so `tests/fixtures/schema-defaults.txt` gains no line from either new kind. A project that wants one number different copies the stock file and edits it. `automata check` names a missing field.
- **Every leaf has `field()` metadata** with a label, a unit or a `unitless`, a control and a range. A test walks both kinds and fails on a leaf without them.
- **The helpers `linear`, `colour` and `share`** move from `appearance/schema.ts` to `look-style/fields.ts`, and `appearance` imports them, so the three kinds describe a colour one way.
- **A group arrives with its readers.** `LP-0b` ships the kind with the group `cel` alone. Each later unit adds the groups whose values it lifts, in the same pull request as the shader that reads them. No field exists that nothing reads, and the key walk of `look/notes.ts` (M4A.0q1) has a row for every field.
- **The `check` of `look3D`** fails a look whose `lighting` differs from that of its style.
- **Growth after the run.** The 3D package has never been published, so the kind stays at format 1 while `LP` runs. After `LP-5f`, a new field is a new format with an upgrade that writes the stock value into every older file, which is the rule the defaults fixture already states.

Section 8 lists the groups and their stock values.

### 3.3 From the file to the shader, with nothing written twice

```
look-styles/modern.json ──parse once──▶ LookStyle ──adaptLook3D──▶ FrameLook3D.style
                                                                        │
                          walk(schema) ──▶ slots ──▶ TSL reads ◀── pack(style) ──▶ uniform `style`
```

- **Parse.** `look-styles/files.ts` imports the three files and parses each with the schema when the module loads, as `atmospheres/files.ts` does. A stock file that fails its schema fails every test that imports the package.
- **Resolve.** `adaptLook3D(look, level, lessMotion, files, weather)` already resolves a project atmosphere through `files`. It resolves `look.style` the same way and returns it as `FrameLook3D.style`.
- **Walk.** `look-style/walk.ts` walks the schema of one lighting in key order. A number takes one float. A colour takes three. A range takes two. They are packed into rows of four floats (`uniformRow`). An integer, a boolean, an enum and a string are not packed: they are read on the processor (a particle count, the profile of the rim).
- **Slots.** The same walk returns an object of the schema's shape whose leaves are TSL nodes, `style.element(row).xyz` and so on. A shader writes `slots.rain.colour`. It never writes a row number.
- **Pack.** The same walk writes a `Float32Array` from a parsed style. It runs when the style changes, compared by identity, not each frame.
- **One table is written by hand:** the first row and the row count of each group, so that a new field in one group moves no slot of another and `shaders.snap` changes only where a unit works. A test fails when a group outgrows its rows.

So a field is written once, in the schema, and its value once, in the file. There is no slot table, no default object and no second list of names. A change in the editor reaches the next frame through `stage.setLook({ style })` and one buffer write. A value that is read on the processor rebuilds its buffer.

`waterStyle3D` goes the same way through `water/walk.ts`, into a block of its own.

### 3.4 The guard

`tests/look-literals.test.ts` (*planned*, `LP-0a`) parses every TypeScript file of the look modules with `parseSync` of `rolldown/utils`, the parser that `scripts/check-line-budgets.ts` already uses, and applies two rules.

**In a shader file** (every file under `packages/3d/src/shaders/`), a numeric literal is an offence unless it is one of these:

- one of `-1`, `0`, `0.5`, `1`, `2`, `3`, `4`
- an argument of `uniformRow`, `element`, `int`, `uint` or `Loop`, or an index: a place in a layout or a count
- inside `shaders/shared/constants.ts`, the one file of named mathematics and physics. It holds the luminance weights, the studio direction, `9.81`, the Bayer table and each kernel. Every entry has a doc line that says why no designer would change it. A reviewer who can imagine a designer changing it sends it to a style.

**In a processor file of a look** (`modern/`, `vintage/`, `weather/`, `water/`, `shelter/`, `render-graph/passes/`, `light/lamps.ts`), an offence is a numeric literal that is not an integer, or an array literal of three or four numbers of which one is not an integer. Such a number is a colour, a direction, a strength or a scale. Integers pass, because they are sizes, limits and counts. This rule misses an integer that is a look value, such as a count of pixels. The review and the list of section 8.9 catch those, and the spec says so rather than claim more.

**The ratchet.** `tests/characterization/look-literals.snap` holds the count of offences for each file. The test fails when a count rises, when a file with offences is missing from the record, and when a count falls without the record being lowered. `LP-0a` writes the record from the tree as M4A.0 leaves it. Each unit lowers it. `LP-5f` deletes the record, and from then on the test allows no offence at all.

The guard checks the code. Two more tests check the data: every leaf of both kinds has a slot or a processor reader (the walk), and every field has a row in the trace (`packages/3d/tests/features/look/notes.test.ts`).

### 3.5 Three small blocks

All *planned*. Each is a uniform array of its own.

| Block | Rows | Bytes | Written by | Read by |
| --- | ---: | ---: | --- | --- |
| `air` | 6 | 96 | `weather/uniforms.ts`, once a frame | Both looks: sky tints, rain, water, puddles |
| `style` | at most 64 for `physical` and `retro`, 4 for `plain` | at most 1,024 | `look-style/pack.ts`, on change | Every look shader that reads a style value |
| `waterStyle` | 12 | 192 | `water/pack.ts`, on change | The three water programs and the wet edge |

`air` holds what both looks need from the atmosphere of the frame, already blended by `blendAtmosphere`:

| Row | `xyz` | `w` |
| --- | --- | --- |
| 0 | `sky.top` | `rain`, 0 to 1 |
| 1 | `sky.horizon` | `grown`, the growth of puddles (*from M4A*, M4A.0g) |
| 2 | `sky.ground` | the weather clock in seconds, 0 under "less motion" |
| 3 | `xy`: the wind in metres a second along x and z. `zw`: the drift of rain along x and z, in metres for each metre it falls, at the mean fall speed of the style | |
| 4 | `x`: whether a shelter grid is bound. The rest is free | free |
| 5 | free | free. M4B.1f puts `wetness` and `snowStrength` in rows 4 and 5 (section 9.2) |

### 3.6 The byte audit

| Block | At the base | After `LP` | Limit on WebGL2 |
| --- | ---: | ---: | ---: |
| Modern `lights` | 16,208 B | **16,208 B** | 16,384 B |
| Modern `film` | 256 B | 256 B | 16,384 B |
| Modern `draw` | 512 B | 512 B | 16,384 B |
| Vintage `lights` | 2,656 B | 2,656 B | 16,384 B |
| Vintage `draw` | 384 B | 384 B | 16,384 B |
| `air` | none | 96 B | 16,384 B |
| `style` | none | at most 1,024 B | 16,384 B |
| `waterStyle` | none | 192 B | 16,384 B |

- **Nothing is appended to a block that exists.** The Modern `lights` block keeps its 176 B of room for M4B. A test in `LP-0b` reads the three lengths and fails above the table.
- **The shelter grid is a data texture** of at most 256 texels across, as it is under Vintage today. It costs no uniform byte. It costs one sampler in each program that reads it (risk K4).
- **The count of blocks is the tighter limit.** WebGL2 promises 12 uniform blocks to each shader stage and 24 to a program (*inferred* from the minimum of `MAX_FRAGMENT_UNIFORM_BLOCKS` in OpenGL ES 3.0). A program gains `style`, and some gain `air` and `waterStyle`. `LP-0b` adds a browser check that reads `ACTIVE_UNIFORM_BLOCKS` of every program under the forced WebGL2 project and fails above 12 in a stage. Its first commit reports the count of each program at the base (risk K3).

### 3.7 New modules and their place in `modules.json`

`modules.json` of `packages/3d` is an ordered list, and a module imports only from those before it. All *planned*. The unit that creates a module confirms its position from the imports of the files it moves.

| Module | Created by | Stands | Holds |
| --- | --- | --- | --- |
| `look-styles` | `LP-0b` | after `look-presets` | `plain.json`, `vintage.json`, `modern.json`, `files.ts` |
| `look-style` | `LP-0b` | after `look-styles`, before `appearance` | `schema.ts`, `fields.ts`, `walk.ts`, `pack.ts` |
| `water` | `LP-2a` | after `look-style`, before `appearance` | `schema.ts`, `bay.json`, `walk.ts`, `pack.ts`, `body.ts` (`Water`, the grid mesh), `basin.ts` |
| `shelter` | `LP-1a` | after `built-scene`, before `look` | `grid.ts`, moved from `vintage/settings/grid.ts` |
| `shaders/shelter` | `LP-1a` | after `shaders/shared` | `environment.ts`, moved from `shaders/vintage/light/` |
| `shaders/weather` | `LP-3a` | after `shaders/shelter` | `rain.ts`, moved from `shaders/vintage/scene/` |
| `weather` | `LP-1b` | after `render-graph/passes` | `uniforms.ts` (the `air` block). `LP-3a` adds `rain.ts`. M4B.1f adds to this folder (*from M4B*) |
| `shaders/vintage/water` | `LP-2d` | after `shaders/vintage/scene` | `water.ts` |

---

## 4. The shared ground: shelter, sky and light key

Water and rain both need three things that only one look has today. Phase 1 makes them shared before either is built.

### 4.1 The shelter grid for both looks (`LP-1a`)

- `vintage/settings/grid.ts` moves to `shelter/grid.ts` and `shaders/vintage/light/environment.ts` to `shaders/shelter/environment.ts`, with no change of a line but their imports. Vintage frames are equal byte for byte.
- `sectors` and `doors` leave `VintageSettings` for one shared type, which both look options take:

  ```ts
  // packages/3d/src/shelter/grid.ts
  export type Shelter = {
    sectors?: readonly { use: 'interior' | 'roofed' | 'outside'; loop2D: readonly (readonly [number, number])[]; ceiling: number }[]
    doors?: () => readonly { min3D: Vector3D; max3D: Vector3D }[]
  }
  ```

  `VintageSettings` and `ModernLookOptions` both extend `Shelter`. A game passes one object to both looks, as `packages/examples-3d/sectors` passes its sectors to Vintage today.
- The grid is built once for a scene by `environment(meshes, shelter)` and bound as the texture `environment`. `air` row 3 `w` says whether one is bound. A scene with no shell wall, no sector and no door builds none, binds nothing and pays nothing. That is the opt-in of a scene (`D7`).
- `sheltered(record, enabled, world)` gains a fourth argument, `drift`: the metres that rain moves sideways for each metre it falls. The test point becomes `world.xz - drift × (ceiling - world.y)`, so wind carries rain in under the windward edge of a roof and keeps it dry further in on the lee side. With `drift` at zero the function returns what it returns today (`LP-3a`).

### 4.2 The sky of the atmosphere, in both looks (`LP-1b`)

Fault P3. The rule: **the sky that lights a scene is the sky of its atmosphere.** Four places stop writing their own.

| Place | Today | After |
| --- | --- | --- |
| `sky3D` (`modern/sky/sky.ts`) | zenith `sun.power < 0.1 ? [0.19, 0.38, 0.76] : [0.34, 0.4, 0.5]`, ground `[0.08, 0.065, 0.052]`, horizon glow `0.42` | zenith `air.sky.top`, ground `air.sky.ground`, glow `style.sky.horizonGlow`. The sky cube is keyed by the sun and the three colours (`modern/sky/cube.ts`) |
| `skyClear3D` | `0.44, 0.65, 0.98` and `[0.84, 0.9, 0.95, 1]`, with four grade numbers | `air.sky.horizon`, `style.sky.clear`, and the four numbers as `style.sky.grade` |
| `hemi` (`shaders/modern/lighting/light.ts:251`) | `mix((0.74, 0.67, 0.61), (0.88, 1, 1.18), n.y 0.5 + 0.5)` | the formula below, with `style.ambient` |
| `skyLight` (`shaders/vintage/scene/scene.ts:34-40`) | `mix((0.76, 0.56, 0.44), (0.78, 0.87, 1), ...)`, floor `(0.27, 0.23, 0.21)`, gains `0.46 + 0.2` and `0.75 + 0.25` | the same formula, with the Vintage `style.ambient` |

The tints of `hemi` and `skyLight` are not the sky's colours. They are tints that were tuned by eye under one sky. To follow another sky without moving the frames of the one they were tuned under, each tint is scaled by how far the sky of the frame is from that sky:

```
follow(tint, now, tuned) = tint × mix(1, now / max(tuned, 0.001), style.ambient.follow)

hemi     = mix(follow(ambient.ground, air.ground, ambient.tunedUnder.ground),
               follow(ambient.sky,    air.top,    ambient.tunedUnder.top),
               n.y × 0.5 + 0.5) × film.bounceGain
```

- `ambient.tunedUnder` holds the sky the tints were tuned under. For `modern.json` it is `top [0.34, 0.4, 0.5]` and `ground [0.08, 0.065, 0.052]`, the values of `sky3D` today.
- **Modern ships `follow: 1`.** The six Modern atmosphere files hold exactly the colours that `sky3D` writes (*measured*: `top` is `[0.34, 0.4, 0.5]` or `[0.19, 0.38, 0.76]`, `ground` is `[0.08, 0.065, 0.052]`), so the ratio is 1 wherever `top` matches the branch that `sky3D` takes for that file's sun. The unit lists each stock file where it does not, and those frames move as the fix of P3.
- **Vintage ships `follow: 0`** (`D8`). Its five files have five skies, and its `skyLight` is already multiplied by the atmosphere's `daylight`. Following the sky as well would tint each mood twice and move every Vintage frame that is not `vintage-day`. The path is there and the editor shows the slider.
- `skyColour(direction, air, style)` moves to `shaders/shared/sky.ts` and is the one function for the analytic sky: the fill of the sky cube on the processor has the same formula in `modern/sky/sky.ts`, and a test compares the two at 64 directions.

### 4.3 The light key, and a blend of two (`LP-1c`)

Fault P4. `FrameLook3D.key` is a name or `{ from, to, mix }` (*measured*, `look/adapter.ts`). Modern drops it.

- `modern/look/look.ts` `configure(frame)` keeps `frame.key`.
- `probeBinding3D(field, key)` and `corridorLightmap(field, key)` take it. A name that the field does not hold falls back to `day`, then to `sunKeys[0]`, and the trace names the fallback.
- A blend binds the two sets and mixes them by `mix` in the shader. On the Low tier, which has one set bound, the mix is done on the processor into the bound coefficients when `mix` changes by more than 1/64.
- `modern/surface/scene.ts:56` passes the key to `irradianceAt`, which already takes a blend.
- **No stock frame moves.** The six Modern files name no `lightKey`, so the key is empty and falls back to `day`, the constant of today. A project atmosphere with a `lightKey` now gets its baked light under Modern, as it does under Vintage.

---

## 5. Bucket 1: natural bay water

### 5.1 `waterStyle3D`

One schema for every look and tier. Where one name of today covers two numbers, the field is an object.

```ts
// packages/3d/src/water/schema.ts
export const waterStyle = z.strictObject({
  ...envelope('waterStyle3D', 1, id),
  shallowColour: colour('Shallow colour'),
  deepColour: colour('Deep colour'),
  clarity: metres('Depth at which the floor fades', 20),
  ambient: colour('Ambient light on water'),
  fresnel: z.strictObject({ base: share01('Reflection straight down'), scale: share01('Reflection at a grazing angle') }),
  roughness: share01('Roughness of the reflection'),
  glint: z.strictObject({ sharpness: number('Sun glint sharpness', 'Exponent', 1, 512), strength: number('Sun glint strength', 'Times the sun', 0, 16) }),
  refraction: z.strictObject({ strength: number('Bend for each metre', 'Screen shares', 0, 1), most: number('Greatest bend', 'Screen shares', 0, 0.25) }),
  foam: z.strictObject({ colour: colour('Foam colour'), width: metres('Foam width', 2), strength: share01('Foam strength'), scale: number('Foam pattern', 'Cells each metre', 0, 64), breakup: share01('How broken the foam is') }),
  caustics: z.strictObject({ colour: colour('Caustic colour'), strength: share01('Caustic strength'), scale: number('Caustic pattern', 'Cells each metre', 0, 64), depthFade: number('Fade with depth', 'Each metre', 0, 16) }),
  waveHeight: number('Wave height', 'Steepness', 0, 1),
  waveScale: number('Wave scale', 'Times the stock length', 0.1, 8),
  rippleStrength: share01('Fine ripple strength'),
  rippleScale: number('Fine ripple pattern', 'Cells each metre', 0, 128),
  shoreFade: metres('Calm band at the shore', 2),
  wetlineDarkening: share01('Darkening of the wet edge'),
  wetlineHeight: metres('Height of the wet edge', 1),
  flow: field(z.tuple([z.number(), z.number()]), { label: 'Flow', unit: 'metrePerSecond', control: 'vector2D' }),
  depth: metres('Depth where none is given', 20),
  basin: z.strictObject({
    material: field(z.string(), { label: 'Rim material', reference: 'material3D' }),
    floorReach: metres('Floor under the water', 2), innerFoot: metres('Inner foot', 2), innerTop: metres('Inner top', 2),
    outerTop: metres('Outer top', 2), outerFoot: metres('Outer foot', 2), rimRise: metres('Rim above the water', 2), bevelDrop: metres('Bevel', 1),
  }),
})
```

`colour`, `share01`, `metres` and `number` are the helpers of `look-style/fields.ts` (section 3.2). The schema above shows the fields that a designer reaches for first. Every other constant of section 5.3 is a field of one more group of the same file, `detail`, which `LP-2b` lists in its first commit: the drift of the ripples and their second layer, the two offsets of the foam, the warp `28` of the caustics, how much rain dims them, the smoothing of the wet edge and the least opacity of a tier without refraction. No number of section 5.3 stays in a shader.

`Water` moves from `modern/water-low/pond.ts` to `water/body.ts` and gains one optional field:

```ts
export type Water = { bounds: readonly [number, number, number, number]; height: number; flow?: readonly [number, number]; depth?: number; style?: WaterStyle }
```

Left out, `style` is the stock file `bay`, and `flow` and `depth` are those of the style. `ModernLookOptions.water` and the new `VintageSettings.water` are the same field of the same type, so a game hands one body to both looks. `basin(water, owner)` moves to `water/basin.ts` and builds its profile from the style:

```
[-floorReach, 0], [innerFoot, h + rimRise - bevelDrop], [innerTop, h + rimRise],
[outerTop, h + rimRise], [outerFoot, h + rimRise - bevelDrop], [outerFoot, 0]
```

With the stock values `0.24, 0.096, 0.12, 0.25, 0.27, 0.1, 0.02` that is the profile of `modern/post/basin.ts` today, point for point.

### 5.2 First the lift, with no picture moved (`LP-2a`)

`LP-2a` changes no formula. It moves every number of section 2.1 into the schema, and the shaders read slots. Because the two Modern paths disagree, the unit ships two stock files for its own lifetime:

- `water/bay.json` holds the numbers of `surface.ts`. High and Medium read it.
- `water/pond.json` holds the numbers of `waves.ts`. Low reads it.

Every Modern frame holds (section 1.4). `LP-2c` deletes `pond.json`, and from then on one file serves every tier. The file is scaffolding with a stated end, and the test `one water file` fails if it is still there after `LP-2c`.

### 5.3 The natural bay (`LP-2b` for High and Medium, `LP-2c` for Low)

Inputs of every formula: the point `P` on the surface, the view direction `V` from the surface to the eye, the depth `d` of water along the view ray (from the scene depth on High and Medium, from `depth` and the distance to the shore on Low), the weather clock `t` of `air` (0 under "less motion"), the wind `W` in metres a second, and `s`, the style.

**Waves.** The sum of today, with two numbers lifted. `k = (6 + 5 i) × s.waveScale` and the amplitude is `s.waveHeight / k`, so the stock `waveHeight` is `0.155` and the stock `waveScale` is 1. The count is still `passes.waves`. Within `s.shoreFade` of the shore the waves fade to nothing, as today.

**Fine ripples.** Two layers of gradient noise give a slope, not a height, so they cost no vertex:

```
drift   = normalize(W + flow) × (0.35 + 0.05 |W|)
ripple  = ∇noise(P.xz × s.rippleScale       - drift × t)
        + ∇noise(P.xz × s.rippleScale × 2.6 - drift × t × 1.7) × 0.5
N      += ripple × s.rippleStrength × (0.35 + 0.65 saturate(|W| / 8))
```

In still air the ripples keep 35 % of their strength and drift with `flow`. The numbers of these lines are fields of the group `detail`. They are shown here as their stock values.

**Raindrop rings.** The function `rippleHeight` of M4A.0g (*from M4A*, `shaders/surface/puddles.ts`) is the one ring function. A cell of 0.6 m gets a drop each 1.25 s, with amplitude 0.004, wavelength 0.045 m and decay `exp(-3 age)`. Those numbers are the group `rings` of `lookStyle3D` (section 8.5), so a ring in a puddle and a ring on the bay are the same ring. Two things scale it on water:

```
active  = hash(cell) < air.rain              // more rain, more cells with a drop
rings   = rippleHeight(P.xz, t) × active × (1 - sheltered(P, air.drift))
```

**The reflection.** No colour of the sky is written in the shader.

```
R       = reflect(-V, N)
F       = s.fresnel.base + s.fresnel.scale × (1 - saturate(N · V))^5
mirror  = skyAt(R, s.roughness)
glint   = sun.radiance × sunVisibility × s.glint.strength × saturate(R · L)^s.glint.sharpness
```

- On High, Medium and Ultra `skyAt` reads the sky cube at the level of `s.roughness`. The cube is filled from `air.sky` since `LP-1b`.
- On Low and under Vintage `skyAt` is `skyColour(R, air, style)` of section 4.2, with the three colours of `air`.
- The mirror is sky radiance. It is no longer multiplied by the diffuse light of the surface, which is what made a night sky reflect blue.
- Later, with `reflections: 'planar'`, M4B.5d puts its mirror picture in the place of `skyAt` (section 9.2).

**Depth.** The floor shows through shallow water and fades with depth, a little faster in red than in blue:

```
seen    = exp(-d / s.clarity)
body    = mix(s.deepColour, s.shallowColour, seen) × (diffuse + s.ambient)
below   = refracted × mix(vec3(seen), s.shallowColour / max3(s.shallowColour), 1 - seen)
water   = mix(body, below, seen)
```

`refracted` is the scene behind the surface, read at `uv + N.xz × min(d × s.refraction.strength, s.refraction.most)`. On Low there is no copy of the scene, so `below` is `body` and the surface is blended over the floor with the opacity `1 - seen`, never under `0.2`.

**Foam.** A band at the shore, broken by two patterns so that it never reads as a line:

```
edge    = d + (fbm(P.xz × s.foam.scale + flow × t) - 0.5) × s.foam.width × 1.6
patch   = smoothstep(0.5 - 0.5 s.foam.breakup, 0.5 + 0.5 s.foam.breakup, noise(P.xz × s.foam.scale × 0.37 - flow × t × 0.5))
foam    = (1 - smoothstep(0.2 s.foam.width, s.foam.width, edge)) × patch × s.foam.strength
colour  = mix(water, s.foam.colour × diffuse, foam)
```

With `breakup` at 0 the band is whole. Under "less motion" `t` is 0 and the foam stands.

**Caustics.** Light on the floor, tinted by the sun of the atmosphere and gone when the sun is:

```
caustic = cell(P_floor.xz × s.caustics.scale + wave.xz × 28 + t) × s.caustics.colour × sunTint
          × sunVisibility × s.caustics.strength × exp(-d × s.caustics.depthFade) × (1 - 0.7 air.rain)
```

`sunTint` is the sun's colour with its luminance divided out. `passes.caustics` still switches the term.

**The wet edge.** The stone just above the water is darker and smoother. The opaque surface shader of both looks calls one function, `wetline`, in the new file `shaders/surface/wetline.ts`:

```
inside  = the point is within the bounds, grown by the outer foot of the rim
wet     = inside × (1 - smoothstep(0, s.wetlineHeight, P.y - waterHeight)) × s.wetlineDarkening
albedo  ×= 1 - wet
rough   = mix(rough, 0.35 rough, wet)
```

It is compiled only into a program whose scene has water (the feature `WATER`), so a scene with none has the programs of today.

### 5.4 The stock file after `LP-2c`

*Planned.* The first column is today's High and Medium value, which `LP-2a` writes. The second is where `LP-2b` starts. The unit tunes the second column under its independent review and records the values it lands on. A value that the review changes is a change of JSON alone.

| Field | `LP-2a` (today) | `LP-2b` starts from | Why it changes |
| --- | --- | --- | --- |
| `shallowColour` | `[0.09, 0.57, 0.53]` | `[0.1, 0.46, 0.42]` | Less saturated, nearer a real bay |
| `deepColour` | `[0.005, 0.09, 0.18]` | `[0.012, 0.1, 0.17]` | Kept close |
| `clarity` | `0.2` (`exp(-5 d)`) | `0.6` | The floor shows further down |
| `ambient` | `[0.14, 0.2, 0.27]` | the same | |
| `fresnel` | `{ base: 0.025, scale: 0.85 }` | `{ base: 0.02, scale: 0.98 }` | The reflectance of water |
| `roughness` | not there (0) | `0.08` | Softens the mirror a little |
| `glint` | `{ sharpness: 68, strength: 5 }` | `{ sharpness: 180, strength: 6 }` | A smaller, brighter sun path |
| `refraction` | `{ strength: 0.22, most: 0.06 }` | the same | |
| `foam` | colour `[0.92, 0.92, 0.92]`, width `0.12`, strength 1, scale 54, breakup 0 | width `0.16`, strength `0.8`, scale `7`, breakup `0.6` | Broken, not a line |
| `caustics` | colour `[0.36, 0.94, 0.83]`, strength 1, scale 17, depthFade 2 | colour `[1, 1, 1]`, strength `0.35` | Tinted by the sun, subtle |
| `waveHeight`, `waveScale` | `0.155`, `1` | the same | |
| `rippleStrength`, `rippleScale` | `0`, `9` | `0.12`, `9` | New |
| `shoreFade` | `0.26` | the same | |
| `wetlineDarkening`, `wetlineHeight` | `0`, `0.05` | `0.3`, `0.05` | New |
| `flow`, `depth` | `[0.1, 0.04]`, `0.6` | the same | |
| `basin` | the seven numbers of section 5.1 and `stone` | the same | |

### 5.5 Water under Vintage (`LP-2d`)

- **What is drawn.** The grid of 48 by 48 cells that the Low tier draws (`pond3D`, moved to `water/body.ts`), with the two waves of `pondWaves`. It is a see-through draw of the Vintage scene node, after the solid meshes, tested against depth and writing none.
- **How it is shaded.** `shaders/vintage/water/water.ts` uses the formulas of section 5.3 with the Vintage inputs: the diffuse light is `illuminate` of the retro light, `skyAt` is `skyColour` with `air`, there is no refraction and no caustic, and the surface is blended with the opacity `1 - seen`, never under `0.35`. Foam, rings, ripples, the glint and the wet edge are the same functions.
- **What makes it Vintage.** Nothing in the water shader. The picture then goes through the Vintage screen as every other pixel does: the grid of lines, the palette and the dither. The glint is hard because the grid is coarse, not because the shader says so.
- **One sampler more.** The program reads the shelter grid for its rings. Risk K4 covers it.
- **The example.** `packages/examples-3d/modern/src/main.ts` passes its `water` to `vintageLook` as well. The stone rim holds water under both looks.

---

## 6. Bucket 2: falling rain

### 6.1 One rain for both looks (`LP-3a`)

`shaders/vintage/scene/rain.ts` moves to `shaders/weather/rain.ts` and `vintage/scene/rain.ts` to `weather/rain.ts`. The program reads the group `rain` of the style and the block `air`, and no longer a row of the Vintage scene.

```
count     = ceil(style.rain.density × air.rain)        // the first `count` seeds of one fixed list
fall      = style.rain.speed + style.rain.speedSpread × seed.w
drift     = W.xz × style.rain.windSlant / (fall × style.rain.height)      // metres sideways for each metre down
ground    = eye.xz + (fract(seed.xz - eye.xz / span) - 0.5) × span
phase     = seed.y - eye.y / height - t × fall
y         = eye.y + (fract(phase) - 0.5) × height
position  = (ground.x, y, ground.y) + (drift.x, 0, drift.y) × (eye.y - y) + streak × tip × style.rain.streakLength
streak    = normalize(vec3(-drift.x, 1, -drift.y))
opacity   = (style.rain.opacity - style.rain.tailFade × tip) × smoothstep(nearFade.x, nearFade.y, depth)
colour    = style.rain.colour × mix(vec3(1), skyTintOf(air), style.rain.skyTint)
discard when sheltered(position, air.drift)
```

- **The amount is continuous.** The seeds are one list made once from the seed `12851`. More rain draws a longer prefix of it, so a streak that is there at `rain: 0.4` is in the same place at `rain: 0.5`. The list is rebuilt when `density` changes.
- **The scene row `rain`** of Vintage keeps `Number(rain > 0)` for the two things that read it as a switch today, the backdrop gradient and the puddles. The streaks read `air.rain`.
- **Wind.** `W` is `wind.speed` along `wind.direction`. A drop moves downwind as it falls, and the upper end of its streak lies upwind. With `wind.speed` at 0, `drift` is zero, `streak` is straight up, and every term is that of today.
- **Less motion.** `t` is 0. The streaks stand where they are, as today.
- **Shelter.** One call, with the drift of section 4.1.
- **`skyTintOf(air)`** is `air.sky.horizon` with its luminance divided out, times the ambient level of the sun. Under a night sky Modern rain is dark, and under dusk it is warm.

The stock values:

| Field | `vintage.json` (today's numbers) | `modern.json` (*planned*) |
| --- | --- | --- |
| `colour` | `[0.63, 0.82, 1]` | `[0.78, 0.86, 0.95]` |
| `skyTint` | `0` | `1` |
| `opacity`, `tailFade` | `0.32`, `0.23` | `0.2`, `0.14` |
| `speed`, `speedSpread` | `0.858`, `0.21` | the same |
| `streakLength` | `0.15` | `0.28` |
| `streakWidth` | `0.003` | `0.0014` |
| `density` | `3100` | `4200` |
| `span`, `height` | `18`, `10` | the same |
| `nearFade` | `[0.45, 1.6]` | the same |
| `windSlant` | `1` | `1` |

**Vintage holds.** At `rain: 1` and no wind the Vintage program computes what it computes today, from uniforms. `vintage-rain` frames hold, by section 1.4.

### 6.2 Rain under Modern (`LP-3b`)

- The node `rain` draws the same program into the scene picture. On the Low tier it follows `forward`. On the other tiers it follows `late-cards` (*from M4A*, M4A.0o), so it is inside the scene picture and passes through tone, bloom and every filter, tested against the depth of the scene and writing none.
- A frame with `air.rain` at 0 skips the node, and the trace says `no rain`. Every Modern frame that is not rain is equal byte for byte.
- The streaks are radiance. The colour is multiplied by the sky radiance at the horizon, so exposure treats rain as it treats the sky behind it.
- Under temporal anti-aliasing a thin streak with no motion vector may smear. That reads as rain, but the unit measures it: a streak may not leave a trail longer than three times its length. If it does, the node moves after `temporal-aa` (risk K6).
- Every Modern frame of the `rain` atmosphere moves. That is the point of the unit.

### 6.3 Rings and puddles stop at a roof under both looks (`LP-3c`)

- Vintage puddles already ask `sheltered` (`shaders/vintage/scene/finish.ts:70`). M4A.0g moves the puddle to `shaders/surface/puddles.ts` for both lights (*from M4A*). Under Modern nothing can answer, because no grid is bound.
- `LP-3c` binds the grid in the Modern forward program and the three water programs, and `puddleMask` and the rings of section 5.3 multiply by `1 - sheltered(P, air.drift)`.
- The fixture `packages/3d/tests/fixtures/weather/eave` is a roof of 2 m over a floor that is half inside and half out, beside a strip of water. The tests of the unit read pixels on both sides of the line.
- Modern rain frames with a roof move: the floor under it is dry.

---

## 7. Bucket 3: the faults of parity

One subsection for each fault of section 2.3, in the order of the units.

### 7.1 P1, the cone under Modern (`LP-4a`)

The cone is already in the shared lamp row (`shaders/shared/lamps.ts`, row 2: the axis times `2 + inner`, and `outer` in `w`), and M4A.0's contract C7 says the retro loop alone reads it. The fade of `lampLight` moves to `shaders/shared/lamps.ts` as `coneFade(cone, toLamp)`, and both loops call it:

```
coneFade = smoothstep(cone.w, max(cone.w + 0.00001, length(cone.xyz) - 2), dot(normalize(cone.xyz), -toLamp))
```

A lamp that is not a spot has the cone of a full sphere, and its fade is 1. Every Modern frame with a `spot` lamp moves. This is the first half of M4B.5a, taken early (section 9.2 and `D3`).

### 7.2 P2, walls and doors under Modern (`LP-4b`)

`localLights` multiplies the light of a lamp **that has no shadow slot** by `1 - blocked(record, enabled, lamp.position, P)`. A lamp with a shadow slot keeps its shadow map and is not tested twice.

- One line joins `PassSettings`: `lampBlocking: boolean`, `true` at every level of every stock preset (`D7`). Vintage reads the same line, so both looks can turn it off, and with it on Vintage is what it is today.
- A scene opts in by having a grid (section 4.1). Without one the loop has no test, by the feature `SHELTER`.
- Cost. `blocked` walks the doors and the walls of the cells along the ray. The unit measures the Low tier with 4 lamps on the reference phone and the High tier with 64, and reports both. If Low loses more than 0.5 ms, the stock line is `false` at `low` (risk K5).
- Modern frames with a lamp behind a wall or a closed door move.

### 7.3 P3 and P4

Sections 4.2 and 4.3.

### 7.4 P5 and P6, Modern figures (`LP-4c`)

- `modern/figures/mesh.ts` writes `figureOffset.cutout`, and `modernMesh` discards as Vintage does: `cutout > 0` and `texel.a < 0.5`.
- `figureResult` reads `sunWeight` and `glow`. `sunWeight` scales the sun term of the figure, and `glow` adds the base colour times `glow` after light, as emission. Their meaning is that of the Vintage figure shader, read from it by the unit and held by one shared test with a table of cases.
- Modern frames of a figure with a cutout, a `sunWeight` under 1 or a `glow` move.

### 7.5 P7 and P8, Modern fades (`LP-4d`)

- With `ditherFades` true, a fading mesh and a fading splat batch both use ordered coverage. With it false, both blend. Where M4A.0i sorts see-through splats (`translucentSplats`), its order wins for the splats it sorts.
- The seven physical presets write `"ditherFades": true` (`D10`). Mesh fades are dithered today whatever the setting says, so they hold. Splat fades blend today, so the frames of a fading splat figure move.
- `modern/look/nodes.ts` skips a draw whose opacity is 0 or less. No frame moves, and the count of draws in the trace falls.

### 7.6 P9, P11, P12 and the sun of the Vintage files (`LP-4e`)

- **Gains.** `vintage/settings/adapter.ts` multiplies a lamp by `gains.exterior` or `gains.interior` after its `lamp` field (`exterior`, `interior` or `none`), as `modern/lights/lights.ts` does, and the halo by `gains.bloom`. The five Vintage files hold 1 for all three, so they hold. The example's hand-written workaround leaves in the same commit, or the gain would apply twice.
- **Tone map.** `vintage/screen/screen.ts` writes the index of `look.toneMap` where it writes `-1`. `vintage.json` says `none`, so it holds.
- **Kelvin.** `lightColour(light, 'vintage')` applies `temperature(kelvin)^2.2` when the light names a `kelvin`. No Vintage file names one.
- **The sun.** Each `vintage-*.json` gains the `sun` that `vintage/light/sun.ts:38-41` writes today, and the fallback in code is deleted:

  ```json
  "sun": { "type": "sun", "id": "sun", "colour": "#ffebcc", "linearColour": [1, 0.92, 0.8],
           "direction3D": { "x": -0.58, "y": 0.76, "z": 0.45 }, "lux": 43000 }
  ```

  The unit's first commit proves that this block gives the strength `0.43`, the tint `[1, 0.92, 0.8]` and the shadow radius 8 through the path that a Modern file's sun takes under the retro light today. If one of the three differs, the block is changed until they are equal, never the frame. An atmosphere with no `sun` then has no sun under Vintage, as under Modern.
- **What moves.** No stock Vintage frame. A Modern atmosphere shown under the retro light moves, because its gains and its kelvin are now read. The mixes of M4A.0q2 that show one are recorded again.

### 7.7 P10 and P13, metal and the figure rim (`LP-4f`)

- **Metal under Vintage.** `vintage/materials/resources.ts` packs `metallic`. The retro surface has no specular lobe to give it to, so metal does two things there, both in the group `surfaces` of `vintage.json`: the diffuse colour is scaled by `1 - metalDiffuse × metallic` (stock `0.6`), and the sheen that mapped surfaces have today, `(1 - rough) × 0.16`, is tinted by the base colour and scaled by `1 + metalSheen × metallic` (stock `2`). Frames of `iron`, `brass`, `steel`, `chrome` and `copper` move under Vintage.
- **The rim.** `figures.rimColour` is a field of both styles, with the stock value `[0.46, 0.72, 1]` that Modern writes in code. Vintage reads `atmosphere.figureRim` through the same term as Modern: `rimColour × figureRim × smoothstep(rimStart, rimEnd, 1 - n·v)`. The five Vintage files hold `figureRim: 0`, so they hold. The Vintage figure row has no free float for the rim (*measured*: `figureOffset.lighting` holds `daylight` and the opacity there), so it travels in `style` and `air`, not in the draw.

### 7.8 P14, the six pictures (`LP-4g`)

`surfaceMaps(file, mesh, pictures)` returns when any of the six is set, and loads all six.

- `metallic` multiplies `material.metallic`, `emissive` multiplies the emissive colour and strength, and `occlusion` multiplies the ambient term alone, never a lamp or the sun.
- Three more samplers in each scene program would pass what WebGL2 promises once the shelter grid is bound (risk K4). So the three are read from **one** picture when a material names the same file for `occlusion`, `roughness` and `metallic`, in the red, green and blue channels, which is the order glTF uses. The flags travel in the free floats of `mapRows.detail`.
- No stock material names one of the three, so no frame moves. The fixture `packages/3d/tests/fixtures/surfaces/six-maps` has one square for each picture.

---

## 8. Every other value, group by group

Phase 5 moves what is left. Each unit of it holds every frame (section 1.4), because it changes where a number is written and not the number. The stock value of every field below is the number that the code holds today, *measured* at the base commit unless the row says *from M4A*. A group that both styles have is one sub-schema, used twice.

### 8.1 `cel`, in `plain.json` (`LP-0b`)

| Field | Stock value | Read at |
| --- | --- | --- |
| `bands` | `[92, 140, 186, 224, 255]` | `render-graph/passes/plain.ts:25-33`, into `values[64]` of `shaders/plain/automata.ts` |
| `inkShare`, `inkLength`, `inkIndex` | `0.05`, `0.02`, `0` | the same |

The array `values` is already a uniform, so the first group changes no shader and proves the path from the file to the editor. The palette `automata56` is not here: M4A.0l makes it a table of its own (*from M4A*).

### 8.2 `ambient` and `sky` (`LP-1b`)

| Style | Field | Stock value |
| --- | --- | --- |
| `modern.json` | `ambient.ground`, `ambient.sky` | `[0.74, 0.67, 0.61]`, `[0.88, 1, 1.18]` |
| | `ambient.tunedUnder` | `{ top: [0.34, 0.4, 0.5], ground: [0.08, 0.065, 0.052] }` |
| | `ambient.follow` | `1` |
| | `sky.horizonGlow`, `sky.clear` | `0.42`, `[0.84, 0.9, 0.95]` |
| | `sky.grade` | the four numbers of `skyClear3D`: `0.36`, `0.28`, `0.68`, `1.8` |
| `vintage.json` | `ambient.ground`, `ambient.sky`, `ambient.floor` | `[0.76, 0.56, 0.44]`, `[0.78, 0.87, 1]`, `[0.27, 0.23, 0.21]` |
| | `ambient.skyGain`, `ambient.skyBase`, `ambient.shadeGain`, `ambient.shadeBase` | `0.46`, `0.2`, `0.75`, `0.25` |
| | `ambient.tunedUnder`, `ambient.follow` | the sky of `vintage-day.json`, and `0` |

### 8.3 `rain` (`LP-3a`) and `rings` (`LP-2b`)

`rain` is the table of section 6.1. `rings` holds the numbers of M4A.0 section 6.6 (*from M4A*): `cell 0.6`, `period 1.25`, `amplitude 0.004`, `wavelength 0.045`, `decay 3`, `windShift 0.02`. `LP-2b` lifts them when it gives the ring its second reader, and the puddles of M4A.0g then read the same slots.

### 8.4 `surfaces` (`LP-4f` starts it, `LP-5a` completes it)

| Field | Stock value | Read at |
| --- | --- | --- |
| `grime.scale`, `grime.weights` | `[1.65, 6]`, `[0.65, 0.35]` | `shaders/surface/tint.ts` (`wornColour`) |
| `grime.pivot`, `grime.strength`, `grime.stain` | `0.52`, `0.47`, `[0.03, 0.01, 0]` | the same |
| `wearRoughness` | `[0, 0.09, 0.2]` for pristine, weathered, worn | `render-graph/geometry/maps.ts` and `materials/stock.ts` (`wearLevels`), on the processor |
| `bump` | `0.38`, `0.65`, `0.008`, period `0.18`, noise `11` (*from M4A*, section 6.5) | `shaders/surface/` |
| `contact` | `{ width: 0.024, most: 0.42 }` | `contact` of both lights |
| `modern.json` alone: `emission` | `{ curve: 0.94, floor: 0.06, bounce: 0.05 }` | `shaders/modern/forward/scene.ts` |
| `crease`, `shade`, `occlusionMix`, `atlasGain` | `[0.026, 0.06, 0.1]`, `{ floor: 0.72, range: 0.28 }`, `[0.12, 0.55, 0.09]`, `8` | the same |
| `vintage.json` alone: `sheen`, `metalDiffuse`, `metalSheen` | `0.16`, `0.6`, `2` | `shaders/vintage/scene/scene.ts`. The two metal fields are new in `LP-4f` |
| `kneeScale`, `shadowBias` | `2.1`, `[0.00015, 0.0011]` | `shaders/vintage/light/light.ts` |

The procedural colours of `shaders/vintage/scene/material.ts` (the mortar of cobble and brick, the panel tint) are not lifted. That file leaves with M4A.0f1 (*from M4A*).

### 8.5 `puddles` and `glass` (`LP-5b`)

All *from M4A*, sections 6.6 and 6.7 of M4A.0, as M4A.0g writes them into `shaders/surface/puddles.ts` and `glass.ts`.

| Group | Fields and stock values |
| --- | --- |
| `puddles` | `up [0.85, 0.97]`, `octaves [0.58, 0.28, 0.14]`, `level 0.74`, `levelDrop 0.25`, `edge 0.065`, `darkening 0.35`, `roughness 0.05`, `reflectance 0.02`, and on the processor `rise 90` and `fall 240` seconds (`grow` in `appearance/weather.ts`) |
| `glass` | `reflectance 0.04`, `edge [0.82, 0.2]`, and the default opacity `0.22` of a pane (`vintage/figures/order.ts:32`) |

Whatever M4A.0g leaves of `wetPuddleMask` and `windowReflection` in `shaders/vintage/scene/finish.ts` is lifted with them. At the base those hold the scales `0.42`, `0.95`, `2.1`, the range `0.49` to `0.555`, the tint `(0.74, 0.93, 1)`, the Fresnel `0.47` and `0.48` with power 4, and the glint of power 96 times 2.

### 8.6 `outline`, `bloom`, `halo` and `occlusion` (`LP-5c`)

| Group | Fields and stock values | Read at |
| --- | --- | --- |
| `outline` | `share 0.05`, `length 0.02`, `seamAngle 40` degrees, `seamStrength 0.6` (*from M4A*, section 7.4). Under `retro` also `shade 0.65` and `depth { limit: 0.12, floor: 0.0002 }` | `shaders/screen/outline.ts` (*from M4A*), `shaders/vintage/screen/reconstruct.ts` |
| `bloom` (`physical`) | `limit 1.6`, `scatter 0.84`, `radius 1`, `exposureKey 0.18`, `exposureGain 8`, `exposureClamp 2` | `modern/post/chain.ts:7` (`bloomLimit3D`), `shaders/modern/meter/bloom.ts` |
| `halo` (`retro`) | `radius [1.65, 2.85]`, `falloff 0.21`, `gain 0.051` | `shaders/vintage/screen/screen.ts` (`halo`) |
| `occlusion` (`physical`) | `radius 0.32`, `pixels [4, 64]`, `fadeNear [0.16, 0.68]`, `fadeFar [0.42, 1.1]`, `blur { depth: 0.24, sharpness: 18, floor: 0.68 }` | `shaders/modern/occlusion/horizons.ts` |
| `occlusion` (both, *from M4A*, section 7.3) | `strength 0.6` under `retro`, and `contact { step: 0.3, bias: 0.01, slope: 0.002, strength: 0.08 }` | `shaders/screen/` |

- **`radius` and `scatter` are new names.** The code has no `bloomRadius` and no `bloomScatter`. `radius` multiplies the two tap distances of the upsample (`0.5` at the corners, `1` at the sides), and `scatter` is the mix `0.84` between a level and the one below it.
- **The two keys of bloom stay where M4A.0n puts them,** in `PassSettings.bloomKeys` (*from M4A*). They are already JSON and already differ by quality level. They are not written a second time in a style.
- **The 24 taps of the halo** are a kernel. Their count goes to `constants.ts`.
- The fallbacks `emission 1`, `bloom 0.34`, `bounce 0` of `modern/post/grade.ts:41` are deleted. Every atmosphere holds its `gains`, and the schema requires them.

### 8.7 `grade` of the retro light (`LP-5d`)

| Field | Stock value | Read at |
| --- | --- | --- |
| `lowSun.cool`, `lowSun.lift`, `lowSun.warm` | `[0.73, 0.86, 1.24]`, `[0.012, 0.014, 0.06]`, `[1.1, 1.045, 0.88]` | `vintageGrade`, `shaders/vintage/light/light.ts` |
| `lowSun.range` | `[0.065, 0.39]` | the same |
| `fogStart` | `1.5` m | the same |
| `shoulder`, `shoulderWidth` | `0.85`, `0.145` | the same |
| `backdrop` | `{ clear: 0.165, rain: 0.42, lift: 0.025 }` | `shaders/vintage/screen/reconstruct.ts` |

`atmosphere.lowSun` and `atmosphere.knee` stay the amounts of a moment. The style holds what they are amounts of.

### 8.8 `figures` and `lamps` (`LP-5e`)

| Group | Fields and stock values | Read at |
| --- | --- | --- |
| `figures` (both) | `rimColour [0.46, 0.72, 1]` (`LP-4f`) | `modern/figures/mesh.ts:25-26` |
| `figures` (`physical`) | `roughness 0.52`, `probe { gain: 0.48, floor: 0.1 }`, `shade [0.19, 0.54]`, `sky 0.12`, `fill 0.8`, `rim [0.08, 0.82]`, `rimFloor 0.024`, `sun 0.45`, `splatTransmission 0.8` | `shaders/modern/figures/figure.ts`, `shaders/modern/lighting/light.ts` (`figureLight`), `modern/figures/splats.ts` |
| `figures` (`retro`) | `bark`: the ten numbers of `barkGrain`. `probe { base: 0.62, up: 0.12, floor: 0.31, range: 0.32 }` | `shaders/vintage/figures/figure.ts`, `vintage/figures/mesh.ts` (`probe3D`) |
| `lamps` (`physical`) | `wrap 0.28`, `softening 0.48`, `diffuseShare 0.72`, `bounce 0.12`, `specular 0.65` | `localLights` and `illuminateModern` |
| `lamps` (both) | `lantern [1, 0.61, 0.24]` | the default colour of `lantern()` in `light/lamps.ts`, on the processor |
| `sprites` (both) | `gloss { range: 96, floor: 4 }`, `reflectance 0.04`, `metal 0.6` | `spriteFinish`, `shaders/shared/sprite.ts` |

The four numbers of `splatLod` (`modern/look/look.ts`) are lifted in the form that M4A.0j leaves them (*from M4A*).

### 8.9 The list that the guard cannot make

The guard of section 3.4 does not see an integer on the processor, and it cannot tell a strength from a kernel weight. So `LP-0a` also writes `docs/superpowers/audits/lp/values.md` by reading: one row for every value of sections 2 and 8 and every one it finds besides, with its file, its class and the unit that owns it. The classes are:

| Class | Example | Where it ends |
| --- | --- | --- |
| A look value | a tint, a strength, a threshold, a speed | A field of a style |
| A device cost | a count of taps by quality, a picture size | `PassSettings`, where it is already |
| A kernel | the 24 taps of the halo, the offsets of a blur | `shaders/shared/constants.ts`, with its reason |
| Mathematics and physics | luminance weights, `9.81`, the Bayer table | the same file |
| A layout | a row, a slot, a limit such as `pointLimit` | A layout file. The guard passes it by rule |

`LP-5f` closes the list: every row of the first class names the field that holds it.

---

## 9. What this spec gives and takes

### 9.1 M4A.0

`LP` starts when `M4A.0q2` has merged (`D1`). At the base commit a, s, c, d, q1, h, e and p have merged, b, f1, i, k, l and m are open, and f2, g, j, n, o, q2 and r have not started (*measured* on 2026-12-27). No unit of M4A.0 is asked to wait or to change. What `LP` does depends on what each leaves:

| Unit of M4A.0 | What it leaves | What `LP` does with it |
| --- | --- | --- |
| **f2** | One material table, the 22 files. `modernMaterials` and `tiles.ts` are gone | `LP-4g` extends the one `surfaceMaps`. The guard starts with those 295 literals already gone |
| **g** | `shaders/surface/puddles.ts` (`puddleMask`, `rippleHeight`, `wetSurface`), `glass.ts`, `FrameLook3D.grown` | `LP-2b` calls `rippleHeight` for the bay. `LP-3c` gives the Modern puddle its roof. `LP-5b` lifts the numbers. `grown` travels in `air` |
| **j** | Splat levels filtered beforehand | `LP-5e` lifts what is left of `splatLod` |
| **m**, **n** | The node `finish`, `shaders/screen/outline.ts` and `bloom-key.ts`, `PassSettings.bloomKeys`, `outlineSeams` | `LP-5c` lifts the numbers that are not already pass lines |
| **o** | The draw class `late` and the node `late-cards` | The node `rain` of `LP-3b` follows it |
| **q2** | The covering set of mixes and `frames-m4a-0.snap` | Each unit that adds a setting adds it to the generator under `packages/3d/tests/fixtures/mixes/`: `look3D.style`, `lampBlocking`, `ditherFades` under `physical` |

If a unit of M4A.0 that is still to be written can choose, it helps `LP` by naming its numbers as constants at the top of its file. Nothing fails if it does not.

### 9.2 M4B

`LP` ends before `M4B.0a`. That unit records the baseline of M4B, and the line budgets of M4B section 14.4 start "from the count after M4A". Its first commit measures again after `LP`, with the ceilings of section 11 here as its base. Four units of M4B meet `LP`:

| Unit of M4B | Its plan | After `LP` |
| --- | --- | --- |
| **M4B.1a**, **M4B.1b** | New atmosphere fields in `atmospheres/later/schema.ts`. `sky: 'scattering'` fills the sky cube | `LP` adds no field to `atmosphere3D`. Water and `hemi` read the sky through `skyAt` and `air`, so a scattering sky reaches them with no edit. M4B.1b writes the three sky rows of `air` from its model |
| **M4B.1f** | Three uniforms `wetness`, `rainStrength`, `snowStrength`, in `weather/uniforms.ts`. Rain and snow sheets as emitter presets in the late slot | `rainStrength` is `air.rain`, row 0. `wetness` and `snowStrength` take rows 4 and 5. **Rain is the draw of `LP-3a`, and M4B.1f builds no second one** (`D11`). Snow is a second particle kind in the same folder. M4B.7a moves both to the GPU path |
| **M4B.5a** | "The cone alone first, as its own frame record", then profiles and cookies | The cone is read since `LP-4a`. The first half of M4B.5a is a test that the record of `LP-4a` is equal, and its column "Moves existing frames" becomes No. `lampPictures` is untouched (`D3`) |
| **M4B.5d** | Still water is the mirror component "with a water material". Waves stay the `waves` line | That water material is a `waterStyle3D`. Under `reflections: 'planar'` the mirror picture takes the place of `skyAt` in section 5.3, and the ripples and rings bend the lookup. M4B.2b's probes do the same under `reflections: 'probes'` |

This spec does not edit the M4B document. The four rows are the delta that the orchestration applies when it schedules `LP`, and `LP-5f` checks each against the M4B text of that day.

### 9.3 `RL-5`

Nothing of contract C1 to C11 is edited. `LP-4a` reads row 2 of the lamp, which C7 already names as the cone. `LP-4b` reads no lamp field that the loop does not read today. The two reserved floats stay reserved.

---

## 10. Units

### 10.1 Rules for every unit

The rules of M4A.0 section 10.1 hold, each as written there: one pull request, green on its own, the line budgets, the browser run, the independent review, the Mac gate, TSL alone, clocks and seeds as arguments, no private name. Five are specific to `LP`:

- **The record.** Pictures go to `docs/superpowers/audits/lp-frames/<unit>/` and to `tests/characterization/frames-lp.snap`, with `"status": "provisional"`, the unit, and the hash of the picture that each replaces. New programs go to `tests/characterization/shaders-lp.snap`. `frames.snap` and `frames-m4a-0.snap` are edited only to take out a picture that a unit replaces.
- **Three pictures for each picture that moves:** before, after, and their absolute difference times 8.
- **The matrix.** A unit that moves or adds a picture shows it under Day, Dusk, Night, Rain and Fog, for each look and tier it touches, at 1280 × 720. Section 13.2 has the matrix.
- **The fill rule.** At 390 × 844, 844 × 390, 768 × 1024, 1024 × 768 and 1280 × 720 the scene picture reaches all four edges of the canvas: 0 px of bar inside the canvas, measured by the test of section 13.2.
- **The guard goes down.** Every unit lowers `look-literals.snap` by what it lifts, and never raises it.

Sizes are those of M4A.0: S is up to about 200 changed source lines, M up to about 600. No unit is L.

### 10.2 The units, in order

"Both" in the gate column means the Mac gate runs on Apple WebKit with WebGPU and again with the project `webkit-webgl2`, which exists at the base (*measured*, `playwright.webkit.config.ts:19`). "Holds" means section 1.4.

| Unit | Needs | Size | Mac gate | Frames | Revert only after |
| --- | --- | --- | --- | --- | --- |
| **LP-0a** The guard and the list of values | M4A.0q2 | S | No | Hold | Every other unit |
| **LP-0b** `lookStyle3D`, the `style` block, the group `cel` | 0a | M | Both | Hold | Every unit below but 1a, 1c, 4a, 4c, 4d, 4e |
| **LP-1a** The shelter grid becomes shared | 0a | S | Yes | Hold | 2b, 3a, 3c, 4b |
| **LP-1b** The sky of the atmosphere, and `air` | 0b | M | Both | Hold, but for the stock files it lists | 2b, 2c, 2d, 3a, 5d |
| **LP-1c** The light key under Modern | 0a | S | Yes | Hold | None |
| **LP-2a** `waterStyle3D` and the lift | 0b | M | Both | Hold | 2b |
| **LP-2b** The natural bay, High and Medium | 2a, 1a, 1b | M | Yes | **Move** | 2c, 3c |
| **LP-2c** The natural bay, Low. One water file | 2b | M | Both | **Move** | 2d, 3c |
| **LP-2d** Water under Vintage | 2c | M | Both | **Move** | None |
| **LP-3a** One rain: amount, wind, shelter | 1a, 1b | M | Both | Hold | 3b, 3c |
| **LP-3b** Rain under Modern | 3a | M | Both | **Move** | None |
| **LP-3c** Rings and puddles stop at a roof | 3a, 2c | S | Both | **Move** | 4b, 4g, 5b |
| **LP-4a** The cone under Modern | 0a | S | Yes | **Move** | None |
| **LP-4b** Walls and doors block Modern lamps | 3c | M | Both | **Move** | None |
| **LP-4c** Modern figures: cutout, `sunWeight`, `glow` | 0a | S | Yes | **Move** | 5e |
| **LP-4d** Modern fades and the skipped draw | 0a | S | Yes | **Move** (splat fades) | None |
| **LP-4e** Vintage gains, tone map, kelvin and sun | 0a | M | Yes | Hold. Mixes move | None |
| **LP-4f** Metal under Vintage, the rim in both | 0b | M | Yes | **Move** (Vintage metals) | 5a, 5e |
| **LP-4g** The six pictures of a material | 3c | M | Both | Hold | 5a |
| **LP-5a** `surfaces` | 4f, 4g | M | Yes | Hold | 5f |
| **LP-5b** `puddles` and `glass` | 3c | S | Yes | Hold | 5f |
| **LP-5c** `outline`, `bloom`, `halo`, `occlusion` | 0b | M | Yes | Hold | 5f |
| **LP-5d** `grade` | 1b | S | Yes | Hold | 5f |
| **LP-5e** `figures` and `lamps` | 4c, 4f | M | Yes | Hold | 5f |
| **LP-5f** The close | Every unit | S | Both | Hold | None |

There are **25 units**: 10 of size S and 15 of size M. Ten move approved pictures on purpose. Thirteen move none. Two, `1b` and `4e`, move only the frames they list. Every unit also needs the units of M4A.0 through `M4A.0q2`, which the first row carries.

The order has one idea: **lift, then change.** Water is lifted with its pictures held (`2a`) before its formulas change (`2b`, `2c`). Rain is made shared with Vintage held (`3a`) before Modern gets it (`3b`). A reviewer of a unit that moves pictures then reads a change of look alone, and a reviewer of a lift reads a diff that must change nothing.

Phases 4 and 5 do not wait for phases 2 and 3. After `LP-0b`, the chains `1a, 3a, 3b`, `2a, 2b, 2c, 2d`, `4a`, `4c`, `4d`, `4e`, `4f` and `5c` can run side by side, each in files of its own, but for the style files, where two units add different groups.

### 10.3 Which pictures move

| Unit | Moves | Why |
| --- | --- | --- |
| `LP-1b` | A Modern frame of a stock atmosphere whose `sky.top` is not the zenith that `sky3D` picks for its sun today. The unit lists them in its first commit | Fix of P3 |
| `LP-2b` | Every Modern frame at High, Medium and Ultra that shows the bay | The natural bay |
| `LP-2c` | Every Modern Low frame that shows the bay, WebGL2 among them | The natural bay, and one file for all tiers |
| `LP-2d` | Every Vintage frame that shows the basin | Water where there was none |
| `LP-3b` | Every Modern frame of `rain` | Falling rain |
| `LP-3c` | Modern `rain` frames with a roof over ground or water | Fix: the roof keeps things dry |
| `LP-4a` | Every Modern frame with a `spot` lamp | Fix of P1 |
| `LP-4b` | Modern frames with a lamp behind a wall or a door | Fix of P2 |
| `LP-4c` | Modern frames of a figure with a cutout, a `sunWeight` under 1 or a `glow` | Fix of P5 and P6 |
| `LP-4d` | Modern frames of a splat figure in a fade | Fix of P7 |
| `LP-4e` | The mixes of M4A.0q2 that show a Modern atmosphere under the retro light | Fix of P9 and P12 |
| `LP-4f` | Vintage frames of `iron`, `brass`, `steel`, `chrome` and `copper` | Fix of P10 |

**Everything else holds:** every Vintage frame without the basin and without one of the five metals, every Modern frame without water, rain, a spot, a blocked lamp, a cut-out or glowing figure or a fading splat, every frame of `plainLook` and `automata`, and every frame of every unit of phase 5.

### 10.4 Each unit

**LP-0a, the guard and the list of values (S).**
- *Files:* new `tests/look-literals.test.ts`, new `tests/characterization/look-literals.snap`, new `packages/3d/src/shaders/shared/constants.ts` (the seven mathematical triples and the kernels the unit finds, moved with their names), new `docs/superpowers/audits/lp/values.md`, `docs/queue.md` (the 25 units).
- *Checks:* a planted file with `vec3(0.2, 0.4, 0.6)` in a shader fails the test, and the same triple in `constants.ts` passes. A planted `[0.46, 0.72, 1]` in `modern/` fails. Raising one count of the record fails, and so does lowering the tree without lowering the record. Moving a constant into `constants.ts` changes no program of `shaders.snap` beyond the import. Every frame is equal byte for byte.

**LP-0b, `lookStyle3D`, the `style` block and the group `cel` (M).**
- *Files:* new modules `packages/3d/src/look-styles/` and `look-style/`, `packages/3d/modules.json`, `appearance/schema.ts` (the field `style`, the helpers move out), `appearance/types.ts`, `look/adapter.ts` (`FrameLook3D.style`), `look/notes.ts` (the rows), the eight files of `look-presets/`, `render-graph/passes/plain.ts`, `packages/3d/src/index.ts` and `tests/characterization/api.snap` (the kind and its type), `packages/tools/skills/choose-a-look/SKILL.md`.
- *Checks:* the walk gives every number leaf one slot and every slot one leaf. A leaf without a label, a unit or a control fails. A stock file with a field missing fails at import, and the message names the field. `automata check` rejects a `look3D` whose style has another lighting. The inspector lists the four fields of `cel` with their controls, read from its model in a test. A project style with `inkShare: 0.1` changes the next Automata frame with no program compiled, counted by the trace. With the stock file every Automata frame is equal byte for byte. The byte test of section 3.6 and the block count of every program on forced WebGL2 are in the unit, with the counts at the base in its first commit.

**LP-1a, the shelter grid becomes shared (S).**
- *Files:* new modules `shelter/` and `shaders/shelter/` (two files moved), `modules.json`, `vintage/settings/settings.ts` and `adapter.ts`, `shaders/vintage/light/light.ts`, `shaders/vintage/scene/rain.ts` and `finish.ts` (imports), `modern/look/look.ts` (the type `Shelter` in its options, unread yet), `packages/examples-3d/sectors/src/main.ts`.
- *Checks:* every Vintage frame and every Vintage program is equal byte for byte. `packages/examples-3d/sectors` builds with the shared type.

**LP-1b, the sky of the atmosphere, and `air` (M).**
- *Files:* new module `weather/` (`uniforms.ts`), new `shaders/shared/sky.ts`, `modern/sky/sky.ts` and `cube.ts`, `shaders/modern/lighting/light.ts` (`hemi`), `shaders/modern/frame/` (the input `air`), `shaders/vintage/scene/scene.ts` (`skyLight`), `vintage/look/nodes.ts`, `modern/look/look.ts`, the two style files and the schema (the groups `ambient` and `sky`).
- *Checks:* the first commit is a table of the six Modern files: the zenith that `sky3D` picks today beside `sky.top`. Each file where they are equal holds every frame. A fixture atmosphere with a green sky gives a green sky, a green tint on an upward wall and, with `follow: 0`, no tint. The processor sky and the shader sky agree within 1/1024 at 64 directions. A sky cube is rebuilt when a sky colour changes and not when it does not. Every Vintage frame holds.

**LP-1c, the light key under Modern (S).**
- *Files:* `modern/look/look.ts`, `modern/baked-light/field.ts` and `atlas.ts`, `modern/surface/scene.ts`, `packages/3d/tests/features/baked-light/`.
- *Checks:* a field baked with `day` and `dusk` shows `dusk` under an atmosphere that names it, and a halfway blend lies between the two within 1/255 at each probe. A name the field lacks falls back to `day`, and the trace says so. With no `lightKey`, every frame is equal byte for byte.

**LP-2a, `waterStyle3D` and the lift (M).**
- *Files:* new module `water/` (`schema.ts`, `bay.json`, `pond.json`, `walk.ts`, `pack.ts`, `body.ts`, `basin.ts`), `modules.json` (`water` joins, `modern/water-low` leaves), `modern/water-low/pond.ts` and `modern/post/basin.ts` (moved), `modern/post/frame.ts` (the defaults leave), `shaders/modern/water/{surface,waves,slots,layout}.ts`, `shaders/modern/forward/scene.ts` (`modernPond`), `modern/look/look.ts`, `modern/surface/scene.ts`, `packages/3d/src/modern.ts` (exports), `api.snap`.
- *Checks:* every Modern frame with water holds at every tier and on both backends. The profile of `basin` is equal to today's at every point. The walk test of `LP-0b` passes for the kind. A project style with a red `deepColour` reddens the next frame with no program compiled. The guard counts of the three water shader files fall to what section 5.3 still needs.

**LP-2b, the natural bay, High and Medium (M).**
- *Files:* `shaders/modern/water/surface.ts` and `waves.ts`, new `shaders/surface/wetline.ts`, `shaders/modern/forward/scene.ts` (the call), `water/schema.ts` and `bay.json` (the new fields and the group `detail`), the group `rings` in both styles, `shaders/surface/puddles.ts` (reads `rings`), `render-graph/modern/nodes.ts` (the shelter grid as an input of `clear-and-water`).
- *Checks:* the first commit lists every constant of section 5.3 as a field. A fixture with a red sky gives red water at a grazing angle and none of the old blue: no pixel of the surface is within 0.02 of `(0.46, 0.71, 0.94)` times its light. At night the mirror is darker than at day by the ratio of the two skies. With `rain: 0` there is no ring, with `rain: 1` there are rings in the open and none under the roof of the `eave` fixture. Rings and ripples are equal in two frames a second apart under "less motion". Foam covers between 20 % and 80 % of the shore band along the rim, so it is neither a line nor gone. The stone within `wetlineHeight` of the water is darker by `wetlineDarkening`, read from pixels. Puddle frames hold. The frames of section 10.3 are recorded, each with its three pictures, and the verdict of the review is in the unit.

**LP-2c, the natural bay, Low, and one water file (M).**
- *Files:* `shaders/modern/water/waves.ts` (`pondColour`, `pondWaves`), `shaders/modern/forward/scene.ts`, `water/pond.json` (deleted), `water/schema.ts`, the test `one water file`.
- *Checks:* Low and High, seen from above at noon in the middle of the bay, differ by less than 0.08 in each channel, which holds that the tiers show one water. The surface is never more see-through than `1 - 0.2`. The forced WebGL2 run draws the bay with the sky of the atmosphere. `pond.json` is gone and the test that looks for it passes. Frames are recorded.

**LP-2d, water under Vintage (M).**
- *Files:* new module `shaders/vintage/water/`, `modules.json`, `vintage/look/nodes.ts` (the draw), `vintage/settings/settings.ts` (`water`), `shaders/vintage/scene/scene.ts` (the call of `wetline`), `packages/examples-3d/modern/src/main.ts`, `look/notes.ts`.
- *Checks:* at the stations Bay and Pool the basin holds water under Vintage in all five moods. With no `water` option every Vintage frame is equal byte for byte and no water program is compiled. The water is hidden by a wall in front of it and shows the floor at the shore. Under "less motion" two frames a second apart are equal. Both backends draw it. Frames are recorded.

**LP-3a, one rain (M).**
- *Files:* new module `shaders/weather/` (`rain.ts`, moved), `weather/rain.ts` (moved from `vintage/scene/rain.ts`), `modules.json`, `shaders/shelter/environment.ts` (`drift`), `shaders/vintage/scene/slots.ts` and `layout.ts` (`rainEyeTime` leaves), `vintage/look/nodes.ts`, `weather/uniforms.ts` (wind and drift), the group `rain` in both styles and the schema.
- *Checks:* `vintage-rain` frames hold. At `rain: 0.5` half the streaks of `rain: 1` are drawn, counted, and each is where it is at `rain: 1`. A fixture wind of 6 m/s along x leans every streak by `atan(6 / fall)` within one degree, read from the picture. In the `eave` fixture a streak under the roof is gone, and with that wind the dry line moves by `drift × 2 m` within 5 cm. Under "less motion" two frames are equal. `sheltered` with no drift returns today's answer on a table of 200 points.

**LP-3b, rain under Modern (M).**
- *Files:* `render-graph/modern/nodes.ts` (the node `rain`), `modern/frame/graph.ts` (its place in each tier), `modern/look/look.ts` and `nodes.ts`, `weather/rain.ts`, `look/notes.ts`, `modern.json`.
- *Checks:* a Modern frame with `rain: 0` is equal byte for byte and the trace says `no rain`. With `rain: 1` streaks are in front of the far wall and behind a near one. Night rain is darker than day rain by the ratio of the skies. On forced WebGL2 the Low tier draws it. A streak under temporal anti-aliasing leaves no trail longer than three times its length. The GPU time of the node at `density: 4200` is reported for the reference phone. Frames are recorded.

**LP-3c, rings and puddles stop at a roof (S).**
- *Files:* `render-graph/modern/nodes.ts` and `modern/look/nodes.ts` (the grid as an input), `shaders/modern/forward/scene.ts`, `shaders/surface/puddles.ts`, `modern/look/look.ts` (builds the grid from `Shelter`), new fixture `packages/3d/tests/fixtures/weather/eave`.
- *Checks:* in the fixture a puddle and a ring under the roof are gone under both looks, and the dry line of the two looks is the same within one cell of the grid. A scene with no grid compiles the programs of before. The first commit reports the samplers of the Modern forward program on WebGL2.

**LP-4a, the cone under Modern (S).**
- *Files:* `shaders/shared/lamps.ts` (`coneFade`), `shaders/vintage/light/light.ts`, `shaders/modern/lighting/light.ts`, new fixture `packages/3d/tests/fixtures/lamps/spot`.
- *Checks:* a spot of 30 degrees lights a disc on a wall under both looks, and the two discs have the same radius within 2 %. A point lamp is equal byte for byte. `lamp-contract.test.ts` passes with no edit. Vintage frames hold. Frames are recorded.

**LP-4b, walls and doors block Modern lamps (M).**
- *Files:* `shaders/modern/lighting/light.ts`, `appearance/passes.ts` and `types.ts` (`lampBlocking`), `tests/fixtures/schema-defaults.txt` (its lines), `look/notes.ts`, `shaders/vintage/light/light.ts` (reads the line), the mixes generator.
- *Checks:* in a fixture of two rooms and a door, a lamp in one room lights the other only through the open door, under both looks, and closing the door darkens it within one frame. A lamp with a shadow slot is not tested twice, counted in the program. With the line off, and in a scene with no grid, every frame is equal byte for byte. The cost on Low and High is reported. Frames are recorded.

**LP-4c, Modern figures (S).**
- *Files:* `shaders/modern/figures/figure.ts`, `modern/figures/mesh.ts`, a shared case table under `packages/3d/tests/features/figures/`.
- *Checks:* a leaf card with a cutout has holes under Modern, where it is a solid square today. For each case of the table the two looks agree on which pixels are discarded. A figure with `glow: 1` in the dark is visible under Modern. A figure with none of the three is equal byte for byte.

**LP-4d, Modern fades and the skipped draw (S).**
- *Files:* `shaders/modern/forward/scene.ts`, `modern/figures/splats.ts`, `modern/look/nodes.ts`, the seven physical presets, `look/notes.ts`.
- *Checks:* a fading mesh is equal byte for byte. A fading splat figure uses ordered coverage with the setting on and blends with it off. A draw at opacity 0 is not submitted, counted in the trace, and the frame is equal.

**LP-4e, Vintage gains, tone map, kelvin and sun (M).**
- *Files:* `vintage/settings/adapter.ts` and `lights.ts`, `vintage/screen/screen.ts`, `shaders/vintage/screen/screen.ts` (the tone map branch), `materials/light.ts`, `vintage/light/sun.ts` (the fallback leaves), the five `atmospheres/vintage-*.json`, `packages/examples-3d/modern/src/main.ts` (the workaround leaves), `look/notes.ts`.
- *Checks:* the first commit proves the sun block of section 7.6 number for number. Every stock Vintage frame holds. `gains.interior: 0.5` halves an interior lamp and leaves an exterior one. `toneMap: 'ACES'` under Vintage changes a bright pixel and `none` does not. A sun of 3,000 K is warmer than one of 9,000 K under Vintage. An atmosphere with no sun has no sun shadow.

**LP-4f, metal under Vintage, the rim in both (M).**
- *Files:* `vintage/materials/resources.ts`, `shaders/vintage/scene/scene.ts`, `shaders/vintage/figures/figure.ts`, `vintage/figures/mesh.ts`, `modern/figures/mesh.ts`, the groups `figures` and `surfaces` in both styles.
- *Checks:* a brass sphere under Vintage has a highlight of its own colour and a darker body than a plaster one of the same pigment. A material with `metallic: 0` is equal byte for byte. With `figureRim: 0.08` a figure has a rim under both looks, and with a red `rimColour` the rim is red under both. Vintage frames with `figureRim: 0` hold. Frames of the five metals are recorded.

**LP-4g, the six pictures of a material (M).**
- *Files:* `render-graph/geometry/maps.ts`, `shaders/surface/` (the three reads), `shaders/shared/layout.ts` (the flags of `mapRows.detail`), both scene programs, new fixture `packages/3d/tests/fixtures/surfaces/six-maps`.
- *Checks:* each square of the fixture differs from the plain square in the way its picture says, under both looks. One file named three times costs one sampler, counted. Three different files on WebGL2 are refused with a message when the program would pass its sampler limit, and the trace names the material. Every stock frame is equal byte for byte.

**LP-5a to LP-5e, the lifts (M, S, M, S, M).**
- *Files:* for each, the shader and processor files of its table in section 8, the two style files, `look-style/schema.ts` and `look/notes.ts`.
- *Checks, the same for all five:* every frame holds, with each `held within one step` frame listed. The guard count of every file the unit touches falls to zero or to what `constants.ts` names. For three fields of each group, picked by the reviewer, a changed value in a project style changes the next frame. `values.md` has the field of every row the unit owns.

**LP-5f, the close (S).**
- *Files:* `tests/characterization/look-literals.snap` (deleted, and the test made absolute), `docs/superpowers/audits/lp/values.md`, new `docs/superpowers/audits/lp-frames/README.md` (the batch for the owner: every provisional entry by unit), `docs/superpowers/features.md`, a new guide `docs/guides/3d-look-styles.md`, `packages/tools/skills/choose-a-look/SKILL.md`.
- *Checks:* the guard passes with no record. Every row of `values.md` of the class "a look value" names a field. Every entry of `frames-lp.snap` has a status, a unit and a verdict. The full matrix of section 13.2 is run once more on both backends, and the fill rule passes at the five sizes. The four rows of section 9.2 are checked against the M4B text. The guide's code fences compile (`tests/docs-code.test.ts` reads `docs/guides/`).

### 10.5 Rollback order

A unit is reverted only after every unit that needs it, in the reverse order of their merge. The chains, each unwound from its end:

| Chain | Order of reverts |
| --- | --- |
| Water | 2d, 2c, 2b, then 2a |
| Rain | 3b, 3c (after 4b, 4g and 5b), then 3a |
| Shelter | 4b, 3c, 3a and 2b, then 1a |
| Sky | 5d, 3a, 2d, 2c and 2b, then 1b |
| Styles | every unit that adds a group, then 0b |
| Surfaces | 5a, then 4g and 4f |
| Figures | 5e, then 4c and 4f |
| The record | 5f first, before any unit whose pictures it holds |
| The guard | 0a last |

- `1c`, `4a`, `4d` and `4e` can each be reverted alone.
- A revert of a unit of phase 5 puts its numbers back in code and raises the record of the guard by the same count, in the same commit.
- A revert of `2c` brings `pond.json` back. A revert of `4e` brings the sun fallback back and takes the five `sun` blocks out together, or Vintage has two suns or none.
- A reverted unit takes its provisional entries out of `frames-lp.snap` and restores the entries it removed from the older records.

---

## 11. Line budgets

*Measured* at `f3417f63` with `bun scripts/check-line-budgets.ts` (exit 0). The script counts `.json` under `src`. "Ceiling of M4A.0" is the "Never above" of M4A.0 section 10.5 where that table has the module. `LP-0a` measures every row again on the tree that M4A.0 leaves, and a unit that would pass its line splits the module first, in a commit of its own. The failure line is 700 and the warning line is 500.

| Module | At the base | Ceiling of M4A.0 | Unit and its most | Never above |
| --- | ---: | ---: | --- | ---: |
| `3d/look-styles` (new) | 0 | | 0b +60. 1b +30. 2b +16. 3a +36. 4f +12. 5a +60. 5b +50. 5c +70. 5d +24. 5e +90. | 480 |
| `3d/look-style` (new) | 0 | | 0b +180. 1b +30. 2b +10. 3a +22. 4f +8. 5a +40. 5b +30. 5c +45. 5d +15. 5e +45. | 440 |
| `3d/water` (new) | 0 | | 2a +340. 2b +30. 2c −55. | 370 |
| `3d/shelter` (new) | 0 | | 1a +125. | 125 |
| `3d/weather` (new) | 0 | | 1b +45. 3a +55. 3b +25. | 125 |
| `3d/shaders/shelter` (new) | 0 | | 1a +120. 3a +14. | 134 |
| `3d/shaders/weather` (new) | 0 | | 3a +70. 3b +12. | 82 |
| `3d/shaders/vintage/water` (new) | 0 | | 2d +115. | 115 |
| `3d/shaders/shared` | 361 | 500 | 0a +70. 1b +45. 4a +10. 5e +4. | 495 |
| `3d/shaders/surface` | 102 | 430 | 2b +32. 4g +14. 5a +8. 5b +6. | 490 |
| `3d/shaders/plain` | 441 | 470 | 0b +4. | 474 |
| `3d/shaders/modern/water` | 230 | | 2a +10. 2b +95. 2c +20. | 355 |
| `3d/shaders/modern/forward` | 297 | 335 | 2b +8. 3c +8. 4d +10. 5a +6. | 367 |
| `3d/shaders/modern/lighting` | 357 | 368 | 1b +6. 4a +4. 4b +14. 5e +6. | 398 |
| `3d/shaders/modern/figures` | 257 | 278 | 4c +18. 5e +4. | 300 |
| `3d/shaders/modern/frame` | 242 | 252 | 1b +8. | 260 |
| `3d/shaders/modern/meter` | 111 | 118 | 5c +6. | 124 |
| `3d/shaders/modern/occlusion` | 132 | 145 | 5c +6. | 151 |
| `3d/shaders/vintage/light` | 388 | 415 | 1a −117. 4a −4. 4b +4. 5a +6. 5d +6. | 415 |
| `3d/shaders/vintage/scene` | 482 | 503 | 3a −44. 1b +4. 2d +8. 4f +10. 5a +8. | 503 |
| `3d/shaders/vintage/screen` | 182 | 237 | 4e +6. 5c +8. 5d +6. | 237 |
| `3d/shaders/vintage/figures` | 229 | 285 | 4f +10. 5e +6. | 300 |
| `3d/vintage/settings` | 270 | 295 | 1a −117. 2d +6. 4e +16. | 295 |
| `3d/vintage/look` | 372 | 430 | 1b +4. 2d +14. 3a −4. | 448 |
| `3d/vintage/scene` | 39 | | 3a −19. | 39 |
| `3d/vintage/materials` | 67 | 70 | 4f +6. | 76 |
| `3d/vintage/figures` | 233 | 250 | 4f +6. 5e +4. | 260 |
| `3d/vintage/screen` | 24 | 29 | 4e +4. | 33 |
| `3d/vintage/light` | 71 | 92 | 4e −6. | 92 |
| `3d/modern/look` | 437 | 443 | 1a +2. 1c +8. 2a −4. 3b +10. 3c +8. 4d +4. | 471 |
| `3d/modern/sky` | 124 | | 1b +10. | 134 |
| `3d/modern/post` | 183 | | 2a −61. 5c +4. | 183 |
| `3d/modern/water-low` | 25 | | 2a −25. The module leaves `modules.json`. | 25 |
| `3d/modern/baked-light` | 94 | 135 | 1c +12. | 147 |
| `3d/modern/surface` | 102 | | 1c +3. 2a +2. | 107 |
| `3d/modern/figures` | 101 | 110 | 4c +6. 5e +4. | 120 |
| `3d/modern/lights` | 163 | 172 | 4b +4. | 176 |
| `3d/render-graph/modern` | 337 | 417 | 2b +4. 3b +14. 3c +6. | 441 |
| `3d/render-graph/geometry` | 390 | | 4g +45. | 435 |
| `3d/render-graph/passes` | 316 | 336 | 0b 0. | 336 |
| `3d/appearance` | 396 | 490 | 0b −4. 4b +6. | 496 |
| `3d/atmospheres` | 503 | | 4e +55. | 560 |
| `3d/look-presets` | 210 | | 0b +8. 4d +7. | 225 |
| `3d/look` | 305 | 400 | 0b +14. One to six trace rows in each unit that adds a setting, +40 in all. | 454 |
| `3d/materials` | 279 | 280 | 4e +6. 5a −4. | 286 |
| `3d/light` | 409 | 420 | 5e +2. | 422 |
| `examples-3d/modern` | 187 | 220 | 2d +2. 4e −3. | 220 |
| `examples-3d/sectors` | 168 | | 1a +2. | 170 |

- **`atmospheres` passes the warning line** and ends at 560 at most. It is all JSON. M4B.1a puts its schema in `atmospheres/later/` (*from M4B*), so the count here is the files alone.
- **`look-styles` is all JSON too** and ends under 480. If the three files outgrow it, the module becomes one module for each lighting before any file is moved out of `src` (`D2`).
- **No unit touches `stage`, `stage/pipelines`, `draw` or `core/render/programs`,** the four modules that end M4A.0 within 12 lines of the failure line. The three new blocks are inputs of render nodes, which a look declares, and not of a stage pipeline (*inferred*; `LP-0b` confirms it before it writes code, and splits first if it is wrong).
- **Five modules shrink:** `shaders/vintage/light`, `vintage/settings`, `shaders/vintage/scene`, `modern/post` and `vintage/scene`. One leaves.
- No module that `LP` creates passes 480, and none that it edits passes 503.

---

## 12. Risks and locked decisions

### 12.1 Risks

| # | Risk | Likely | Cost | Fallback | How checked |
| --- | --- | --- | --- | --- | --- |
| K1 | A lifted number is no longer folded by the shader compiler, and a held frame moves by one step somewhere | High | Low | The bound of section 1.4, with each such frame listed. Past the bound, the two numbers that were folded are packed as their product | The frame comparison of every lift |
| K2 | The tuned bay does not pass its review | Medium | Medium | The values are JSON. The review changes numbers, not code. If a formula is at fault, `2b` splits into the reflection and the rest | The review of `LP-2b` |
| K3 | A program passes 12 uniform blocks in a stage on WebGL2 | Medium | High | `air` joins `style` as its first rows, and `waterStyle` joins the Modern `film` and the Vintage `draw`, which have the room | The block count of `LP-0b`, on forced WebGL2 |
| K4 | A scene program passes its samplers on WebGL2 with the grid and three more pictures | Medium | Medium | The three pictures share one sampler (section 7.8). Past that the material is refused with a message, not drawn wrong | The sampler count of `LP-3c` and `LP-4g` |
| K5 | `blocked` costs too much in the Modern lamp loop | Medium | Medium | `lampBlocking` is `false` at `low` in the stock presets | The frame time of `LP-4b` on the reference phone |
| K6 | Rain smears or flickers under temporal anti-aliasing | Medium | Low | The node moves after `temporal-aa` | The trail test of `LP-3b` |
| K7 | The sun block of the Vintage files does not give the fallback's numbers | Low | High | The block is changed until it does. If the path cannot express them, the fallback stays in code and is named in `values.md` as owed | The first commit of `LP-4e` |
| K8 | Metal under Vintage reads as wrong | Medium | Low | `metalDiffuse` and `metalSheen` go to 0 in `vintage.json`, which is today's picture | The review of `LP-4f` |
| K9 | M4A.0g, n or o lands in a different shape from its spec | Medium | Low | `LP` reads what is there. Section 9.1 depends on names, not on lines | The first commit of `2b`, `3b`, `5b`, `5c` |
| K10 | Two units edit a style file at once and conflict | High | Low | Each group is a block of its own in the file, and each unit adds whole blocks | The merge |
| K11 | The guard flags a number that is neither a look value nor a constant | Medium | Low | It goes to `constants.ts` with its reason. The rule of the guard is not loosened for it | The review of `LP-0a` |
| K12 | The blend of two light keys doubles the probe bindings on Low | Low | Medium | Low mixes on the processor (section 4.3) | `LP-1c` on forced WebGL2 |
| K13 | The ratio of section 4.2 divides by a channel near 0 and blows a tint up | Low | Medium | The floor `0.001` and a clamp of the ratio to at most 8 | The fixture skies of `LP-1b`, one of them black |
| K14 | A project style goes stale as groups arrive during the run | Low | Low | Nothing is published before `LP-5f`, and `automata check` names the missing field | `automata check` in each unit |

### 12.2 Locked decisions

Each stands until the owner says otherwise at the stop. The third column is what the other answer costs if it is taken later.

| | Decision | Locked answer | The other answer, and its cost |
| --- | --- | --- | --- |
| D1 | When `LP` runs | After `M4A.0q2`, before `M4B.0a` | After M4B. Then M4B.5a reads the cone and `LP-4a` is dropped, M4B.1f builds rain sheets that `LP-3` throws away, and M4B.5d's water has no style to read. Cost: one unit saved, two built twice |
| D2 | Where the stock style files live | Under `src`, imported like the atmospheres, counted by the budget | `packages/3d/presets/`, not counted. Cost: a loader that reads files at run time, where the stock styles must be there before the first frame |
| D3 | Who reads the cone first | `LP-4a` | M4B.5a, as planned. Cost: Modern spots stay round lamps for all of M4B.0 to M4B.4 |
| D4 | Defaults of the two new kinds | None in the schema. The stock file is the default | `.default()` on each field. Cost: every value written twice, in the schema and in the fixture of defaults, which is what directive 2 forbids |
| D5 | The shape of a style | A union on `lighting` | One shape for all. Cost: `plain.json` holds 200 values that nothing reads, and the key walk fails |
| D6 | Water values | A kind of their own, one file for every look and tier | A group in each look's style. Cost: two files to keep equal, and a bay that changes colour when the look changes |
| D7 | Lamp blocking | On in every stock preset. A scene opts in by having walls, sectors or doors | Off by default. Cost: no frame moves, and the fault P2 stays in every game that does not find the line |
| D8 | Vintage ambient | `follow: 0` | `follow: 1`. Cost: every Vintage frame that is not `vintage-day` moves, tinted twice |
| D9 | Stock atmospheres | No wind, no new `lightKey` | Wind in `rain` and `vintage-rain`. Cost: the approved Vintage rain frames move. A game sets its own wind |
| D10 | `ditherFades` under `physical` | The seven presets write `true` | Leave it out. Cost: every fading mesh under Modern moves from dither to blend |
| D11 | What draws rain | One particle draw, shared by the looks and reused by M4B.1f | The emitter sheets of M4B.1f. Cost: no rain under Modern until phase 2 of M4B, and two rain systems after it |
| D12 | Modern rain values | New ones, thinner and tinted by the sky. Vintage keeps today's | Today's numbers for both. Cost: a blue pixel streak in a physical picture |
| D13 | Where the wet edge is drawn | In the opaque surface shader of both looks | In the water pass. Cost: no wet edge on Low or under Vintage, which have no such pass |
| D14 | Metal under Vintage | A tinted sheen and a darker body | A specular lobe. Cost: a second lighting model in the retro shader, and every Vintage frame at risk |
| D15 | Occlusion, roughness and metal pictures | One sampler when they are one file | Three samplers always. Cost: WebGL2 fails at its promised 16 |
| D16 | What the guard checks on the processor | Fractions and triples. Integers pass | Every number. Cost: several hundred sizes and limits to class by hand, for no value found that the list of section 8.9 misses |

### 12.3 Owed at the stop

Nothing waits for the owner. These are shown in the one batch:

- every provisional entry of `frames-lp.snap`, grouped by unit, with its three pictures and its verdict
- the values of `bay.json` and of the `rain` group of `modern.json` that the reviews landed on, beside the starting values of sections 5.4 and 6.1
- decisions `D1` to `D16`
- the list of frames recorded as `held within one step`

---

## 13. Verification

### 13.1 Commands

```sh
pnpm install --frozen-lockfile
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts                    # against the table of section 11
git diff --check

# A rendering unit
pnpm test:browser:3d
node scripts/preview.ts build "$(mktemp -d)"        # from a clean checkout, then serve it and play it in WebKit
pnpm test:browser:3d:webkit                          # on a Mac with Apple WebKit, WebGPU
pnpm test:browser:3d:webkit --project=webkit-webgl2  # the same Mac, WebGL2 forced. Every unit marked Both

# Single checks that this spec names
bun test tests/look-literals.test.ts                                    # the guard, from LP-0a on
bun test tests/canonical-files.test.ts                                  # the style files and the defaults fixture
bun test packages/3d/tests/features/look/notes.test.ts                  # the key walk, with every field of a style
bun test packages/3d/tests/features/look/lamp-contract.test.ts          # C1 to C11, unedited
git grep -n -E "vec3\((0?\.[0-9]+|[0-9]+\.[0-9]+), ?(0?\.[0-9]+|[0-9]+\.[0-9]+)" -- packages/3d/src/shaders ':!packages/3d/src/shaders/shared/constants.ts'   # nothing after LP-5f
git grep -n "indexOf('day')" -- packages/3d/src/modern                  # nothing after LP-1c
git grep -n "pond.json" -- packages/3d                                  # nothing after LP-2c
git grep -n '"status": "provisional"' -- tests/characterization/frames-lp.snap | wc -l    # the size of the batch
```

### 13.2 The matrix and the fill rule

| Axis | Values |
| --- | --- |
| Look and tier | Vintage. Modern Low. Modern Medium. Modern High |
| Backend | WebGPU on Apple WebKit. WebGL2 forced on Apple WebKit, where Modern is always Low (`modernTier`, *measured*) |
| Atmosphere | Day, Dusk, Night, Rain, Fog. The Vintage looks take the `vintage-` file of each |
| Station | Bay and Pool of `packages/examples-3d/modern`, and the fixtures `eave`, `spot`, the two rooms and `six-maps` where a unit names them |
| Size | 1280 × 720 for the three pictures. 390 × 844, 844 × 390, 768 × 1024 and 1024 × 768 for the fill rule and one picture each |

- A unit runs the cells that its change can reach and says which it left out and why. `LP-5f` runs all of them.
- **Before, after, difference.** For each cell that moves, the unit stores the picture of the commit before it, the picture after it, and `min(1, 8 × |after - before|)`. A reviewer who did not write the unit judges the three.
- **The fill rule.** A browser test reads the canvas at each of the five sizes and finds the scene picture in the outermost row and column of every side: 0 px of bar inside the canvas. It runs on both backends.
- **Motion.** Rain, rings, ripples and foam are shown as a strip of eight frames over two seconds and as one frame under "less motion". GPU bytes and listener counts are flat over 300 frames, as `REVIEW.md` asks.
- **The WebKit version** of each gate is written into its report. The brief for this spec names 27.2 as the version to use.

---

## 14. Where the base commit differs from the planning text

The brief for this spec names things by what they should be. Where the code at `f3417f63` differs, the spec follows the code.

| The brief says | The base commit has | What this spec does |
| --- | --- | --- |
| `bloomRadius` and `bloomScatter` defaults | Neither name. One constant `bloomLimit3D = 1.6`, two tap distances and the mix `0.84` | `bloom.radius` and `bloom.scatter` are new names for those numbers (section 8.6) |
| A shared grid of `sectors` and `shellRoofs3D` | Both are parts of the Vintage look alone, and no stage code passes sectors | `LP-1a` moves them and makes the options shared |
| Rain that scales with `atmosphere.rain` | A switch: `rain > 0` | `LP-3a` makes it an amount |
| Rain slanted by `atmosphere.wind` | `wind` is 0 in all 11 files, and nothing reads it | The slant is built and tested with fixture winds. No stock file gets wind (`D9`) |
| Puddle, glass, outline, bloom-key and occlusion values of M4A.0g, n and m | None of those files exists. g and n have not started, and m is open | Sections 8.5 and 8.6 take the numbers from the M4A.0 spec, marked *from M4A*, and `LP` starts after them |
| `gains.{exterior,interior,bloom}` to be wired | Modern reads all three. Vintage reads none | The fix is Vintage's alone (section 7.6) |
| The `sunWeight` and `glow` slots of `figureResult` | The slots are written for both looks. Modern reads neither | `LP-4c` reads them |
| `figureRim` in both looks | Modern has it for jointed batches. The Vintage figure row has no free float | It travels in `style` and `air` (section 7.7) |
| `modernPond` as the Low tier of water | `modernPond` is the program (`shaders/modern/forward/scene.ts:154`). The body is `pond3D`, the type is `Water` | The spec uses each name for what it is |
| JSON under `packages/3d/src/` or `packages/3d/presets/` | Both exist. `presets/` holds the materials and their pictures and is read as files | Styles live under `src` (`D2`) |
| A byte budget for uniform layouts | The Modern `lights` block is at 16,208 of 16,384 B | Three new blocks, and nothing appended to one that exists (section 3.6) |
| Wiring `sky.{top,horizon,ground}` into `sky3D` | `sky3D` has a zenith, a ground and a grey horizon glow, and no horizon colour. `skyClear3D` has the horizon colour | `top` and `ground` go to `sky3D`, `horizon` to `skyClear3D`, and the glow becomes a style field (section 4.2) |

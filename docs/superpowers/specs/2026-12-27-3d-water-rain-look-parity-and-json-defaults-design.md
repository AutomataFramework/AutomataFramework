# LP: 3D water, rain, Vintage and Modern parity, and every look value in JSON

Status: **Revision 4**, after two independent reviews of Revision 1, two of Revision 2 and a review of Revision 3. Base: `origin/main` at `9495767d4d9eead51b738d86464f632551d53599`.
Parent specs: Spec A (`docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md`, sections 1.3, 5 and 10.5).
Stacks on: [M4A.0](2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md) Revision 2. Runs before: [M4B](2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md) Revision 2. Section 9 says what each of the two gives this spec and takes from it.

Every fact is labelled. *Measured* was read in a file at the base commit or run there on 2026-12-27. *Inferred* follows from measured code but was not run. *Planned* is a design choice of this spec that its unit must prove. *From M4A* and *from M4B* name a thing that those specs plan and that does not exist at the base commit. Line counts were measured with `bun scripts/check-line-budgets.ts` at the base commit. No browser was run for this spec, so it holds no picture and no frame time. Every picture it names is made by a unit.

**Names.** The units are `LP-0a` to `LP-5f`, for "look parity". Code names are those of the base commit: `PassSettings`, `LookDefinition`, `FrameLook3D`, `sky3D`, `skyClear3D`, `localLights`, `surfaceMaps`. Content kinds keep their suffix (`look3D`, `atmosphere3D`, `material3D`), and the two new kinds follow them: `lookStyle3D` and `waterStyle3D`. Spelling is that of the code: `colour`, `metre`.

**Process note.** `AGENTS.md` asks for design questions before a spec. Revision 1 was written in one unattended pass under four directives that the owner locked on 2026-12-27:

1. Water, rain and the parity faults are one spec.
2. Every existing default value is kept and moves into JSON that the editor can show. No value that a designer could want to change stays in TypeScript or in a TSL shader.
3. An approved picture does not move where its values are kept. The pictures that move on purpose are named: the natural bay water, falling rain under Modern, and each fixed parity fault.
4. `AGENTS.md` holds for every file, commit and pull request.

The questions that a design round would have asked are answered as locked decisions `D1` to `D20` in section 12.2, each with the other answer and what it costs to take later. The review model is that of M4A.0 section 1.3 and its `D12`: an independent visual review before each merge, every picture recorded as provisional, and one batch for the owner. No unit waits for the owner.

**What Revision 2 changes.** Two reviews read Revision 1, one for the pictures and the editor and one against the code. This revision answers every finding of both, and every fact was read again at `9495767d`.

- **Base.** `origin/main` moved from `f3417f63` to `9495767d`, which holds M4A.0m (`shaders/screen`, and `horizons.ts` at 143 lines), M4A.1a and the faster CI gate. Every path, line number and line budget is measured there.
- **Water.** Section 5.3 writes the composition out: `mix(water, mirror, F) + glint`, then foam, then the fog of the atmosphere, in every look. Ripple and ring normals fade by `fwidth`, the glint has a cap for each pixel, clarity differs by colour channel, colours are stated as linear RGB, and the wet edge under the waterline is decided. `LP-2a` keeps the exact foam numbers of both tiers.
- **Rain.** One colour formula with a floor for night. The streak width has a floor of one pixel, is measured across the streak when it slants, and fades with the fog. Nothing under Vintage tests `rain > 0` any longer.
- **The editor.** Every field of section 8 is tagged shown or `advanced`, and a test holds the list. `occlusionPixels` moves to `PassSettings`. `shadowBias` and the depth floor of the outline move to named constants. Every leaf has a control and bounds.
- **Modules.** Section 3.7 splits the pure schema and JSON modules from the TSL slots and from the mesh builders, and lists the edit of `packages/3d/tests/architecture.test.ts` in each unit that needs one. `wedge` moves to `shaders/shared`.
- **Order.** The `eave` fixture and the Modern shelter grid move to `LP-1a`, and the roof over rings moves from `LP-2b` to `LP-3c`, so no unit needs a later one.
- **Registration.** The two kinds are added to `scene/schema-entry.ts`, `module/module.ts`, `look/read.ts` and `packages/tools/src/check-models/models.ts`. `Water.style` is an id or a parsed style.
- **The guard.** Section 3.4 names what passes by rule and where named constants live, and sections 8 and 10 give every remaining number of a look or shader file to a unit.
- **Blocks.** `air` row 4 holds the grid flag. `waterStyle` is 20 rows, 320 B. The three map flags take `mapRows.maps`, row 22.
- **Smaller fixes.** `coneFade` is 1 for a point lamp and its power is stated. `follow` cannot divide by zero. The Vintage sun block holds `shadowRadius`. The four grade numbers of `skyClear3D` are shared with `tone()` in core. The light key is blended on the processor at every tier. Section 2.3 classes five more atmosphere fields. Section 11 is measured again with one stated rule for its last column.

**What Revision 3 changes.** Two reviews read Revision 2. One found a fault that blocked it and five smaller points, and the other left four notes. This revision answers all ten and changes nothing else. Every fact it adds was read at `9495767d`. No browser was run.

- **Shore foam on Low and under Vintage.** Revision 2 blended the whole surface over the floor at one opacity, `max(leastOpacity, 1 - seenY)`. That is a fifth at the waterline, so the foam, the mirror and the glint were drawn at a fifth of their weight exactly where the foam lives. Section 5.3 now writes that surface with premultiplied alpha: the cover thins the body of the water alone, and the mirror, the glint and the foam keep their full weight. The fog is split the same way. `LP-2c` and `LP-2d` gain the foam check of `LP-2b`.
- **The blended cell** (section 13.2 and `LP-3b`) asks for a value between the two ends only where the two ends differ. Modern `day` and `rain` hold the same three sky colours.
- **`basin` is processor-only.** Sections 3.3 and 3.5 give the group no uniform row by rule, so the check of `LP-0b` that pairs leaves with places is exact.
- **The width of a streak** can be measured on the shorter side of the picture (`rain.shortSide`, section 6.1). Modern ships it on, so a phone has one rain in both orientations. Vintage ships it off and holds. The floor of one pixel stays.
- **The tint of Modern rain.** The planned values give a streak the chroma `[0.34, 0.56, 0.93]`, which is close to the blue streak that `D12` exists to avoid. Section 6.2 and `LP-3b` make it a line of the review with a measured bound.
- **The floor `0.0002` of the outline** passes the guard by rule and is named as a constant all the same (section 8.6).
- **The files that no section named.** Section 8.9 gains a table of three shader files and eleven processor files, each with its class and its unit, and `LP-0a` holds them in `values.md`.
- **The order of `modules.json` is a rule.** `tests/module-graph.test.ts` holds it (section 2.6), so the column "Stands" of section 3.7 binds. One planned import went the wrong way, and `LP-3a` drops it.
- **What the shared rain shader is handed** (section 6.1): the slots of `rain` and a callback for the fog, as `shaders/water/surface.ts` is handed its inputs.
- **Two fallbacks more.** `LP-4e` deletes the `?? 0.43` of `vintage/look/inspect.ts:87`, and `LP-5e` gives the `knee = 0.3` of `vintage/light/atmosphere.ts:3` to the style.

**What Revision 4 changes.** The review of Revision 3 left three faults. This revision answers the three and changes nothing else. Every fact it adds was read at `9495767d`. No browser was run.

- **The shore surface of Low and Vintage has straight alpha.** Revision 3 wrote it premultiplied and drew it with the blend `premultiplied`. That gave each term its weight and broke three things beside it. The tone of the Low tier and the grade of Vintage are not linear, so a colour that its alpha has already dimmed comes out of them wrong. That blend writes an alpha of 1 into the Vintage picture, where the screen reads the share of the backdrop that is still uncovered. And a command says only whether it blends, so a second blend was a new field in the commands of both looks. Section 5.3 keeps `cover`, `alpha` and `lit` as they were and divides once: `surface = lit / max(alpha, leastAlpha)`. That colour takes the fog, the tone and the grade as every other fragment does, and the draw uses the blend `over` that both looks have. No draw state, no command type and no file of `core/render/programs` changes. `LP-2c` and `LP-2d` compare shore foam with the toned and the graded foam colour.
- **The tint of Modern rain is measured in linear light.** The bound of section 6.2 and `LP-3b` was on streak pixels after tone, where the starting values could pass it and the check would tune nothing. It is now on the linear streak colour, before exposure and `tone()`, where the starting values have the saturation 0.63.
- **A streak of no width divides by no zero.** With `streakWidth` and `leastWidth` both at 0, which the editor allows, `wanted / drawn` was `0 / 0`. Section 6.1 divides by `max(drawn, leastDrawn)`.
- **Two rows of section 11 changed.** `modern/surface` gives back two lines, and `shaders/weather` gains two for its constant.

---

## 1. Outcome and preservation boundary

### 1.1 Outcome

When `LP-5f` merges, five things are true.

1. **No look value is written in code.** Every colour, strength, threshold, tint, speed, density and width that shapes a 3D picture is a field of a Zod schema with `field()` metadata and has its stock value in a committed JSON file. A repository test fails when a new one is written into a look shader.
2. **The bay has natural water under every look and tier.** Modern High and Medium, Modern Low and Vintage read one `waterStyle3D` file. The water mirrors the sky of the atmosphere, carries fine ripples and raindrop rings, has broken foam at the shore, clears with depth, and darkens the stone at its edge. Vintage no longer shows a dry basin.
3. **Rain falls under both looks.** Its amount follows `atmosphere.rain` from 0 to 1 with no step, it slants with `atmosphere.wind`, it stands still under "less motion", and it stops under a roof. Rings on water and the puddles of M4A.0g stop under the same roof, from one shared grid.
4. **The two looks agree where they should.** Section 2.3 lists 15 faults where one look reads a setting and the other does not, and five fields that one look reads on purpose. Section 7 fixes each fault in a unit with a test that fails before it.
5. **The editor shows it all.** A project can copy a stock style, change one number and see it in the next frame, with no shader rebuilt. The numbers a designer reaches for are shown first, and the tuning numbers sit in one closed section.

### 1.2 What stays untouched

- **Pictures.** A unit that only moves a value from code to JSON holds every recorded frame (section 1.4 says what "holds" means). Section 10.3 lists, unit by unit, which frames move and why.
- **The 11 stock atmosphere files keep every value they have.** Five gain a `sun` block that holds the numbers of today's fallback (section 7.6). No file gets wind, and no file gets a new `lightKey` (`D9`).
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
- Lamp light on rain. A streak is lit by the sky alone, so a streak beside a lantern does not take its colour. The night floor of section 6.1 keeps night rain visible until then. M4B.7a moves the particles to the GPU path, which is where a streak can read the lamps.
- Baked light of a region by light key. `regionLightmaps` picks a picture by `mesh.lightmapRegion`, and a field holds one picture for each region with no key (*measured*, `modern/baked-light/atlas.ts:55-66`). Section 4.3 gives the probes and the corridor strip their key. A region picture stays the one that was baked.

### 1.4 What "holds" means for a picture

A unit that claims a frame holds must show it is equal byte for byte to the record on the machine that made the record. One exception is allowed and must be listed. When a number moves from a literal to a uniform, a shader compiler may no longer fold it with a neighbour, and one pixel in many can move by one step of 8 bits (*inferred*, risk K1). Such a frame is recorded as `held within one step`: no channel of any pixel differs by more than 1, and fewer than 0.5 % of pixels differ at all. The unit lists every such frame with its count. A frame outside that bound has moved, and goes through the review of a moved frame.

---

## 2. What exists at the base commit

All *measured* at `9495767d`. Paths are under `packages/3d/src` unless they start with `packages/`.

### 2.1 Water

| What | Where | State |
| --- | --- | --- |
| The body of water | `modern/water-low/pond.ts` (`Water = { bounds, height, flow?, depth? }`) | An option of the Modern look alone (`FrameEffects3D.water`, `modern/post/frame.ts:9`, which the options of the Modern look take) |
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
| Foam edge | `smoothstep(0.025, 0.12, thickness + wobble)`, wobble `0.016 sin(54 x + 40 z + t)` | `smoothstep(0.01, 0.06, shore + wobble)`, wobble `0.008 sin(31 x + 23 z)` on the flowing point |
| Foam colour | `0.92` of the diffuse light | the same |
| Reflection | `(0.46, 0.71, 0.94)` | the same |
| Caustics | cell `17 xz + 28 wave + t`, colour `(0.36, 0.94, 0.83)`, `exp(-12 focus - 2 thickness)` | none |
| Refraction | `0.22 thickness`, at most `0.06` | none |
| Shore | test `-0.3`, fade `smoothstep(-0.045, 0.26)`, slope step `0.012` | fade `smoothstep(0, 0.22)` |
| Waves | angle `0.64 + 1.73 i`, `k = 6 + 5 i`, amplitude `0.155 / k`, speed `sqrt(9.81 k)` | two waves: `(0.8, 0.6)`, 6, `0.026` and `(-0.6, 0.8)`, 11, `0.014` |
| Ambient | `(0.14, 0.2, 0.27)` (`waterLight`) | the same |

The order of the terms is the same in both: `mix(colour, reflection, fresnel)`, plus the glint, then `mix(that, 0.92 of the diffuse light, foam)`, then the fog of the look (`heightFog` at `surface.ts:103`, and through `surfaceResult` on Low).

### 2.2 Rain and shelter

| What | Where | State |
| --- | --- | --- |
| Rain streaks | `shaders/vintage/scene/rain.ts` (44 lines), `vintage/scene/rain.ts` (19 lines) | Vintage alone. 3,100 particles, span 18 m, height 10 m, speed `0.858 + 0.21 seed` heights a second (8.6 to 10.7 m/s), streak `0.15` m, opacity `0.32 - 0.23 tip`, near fade `smoothstep(0.45, 1.6, depth)`, colour `vec4(0.63, 0.82, 1, opacity)` |
| The width of a streak | `rain.ts:33` | The quad is widened along clip `+x` by `corner.x × 0.003 × clip.w`. Its width is `0.003` in clip units, which is `0.0015` of the picture width: 1.92 px at 1280 wide and 0.59 px at 390 wide |
| The amount | `vintage/look/nodes.ts:192-193` | On or off: the streaks are drawn when `atmosphere.rain > 0` |
| The puddle switch | `vintage/figures/order.ts:78`, `shaders/vintage/scene/finish.ts:83` | The scene row holds `Number(rain > 0)`, and the puddle branch tests `rain > 0`. A drizzle of `0.01` gives full puddles |
| The backdrop | `vintage/screen/screen.ts:19`, `shaders/vintage/screen/reconstruct.ts:8` | The screen row holds `-1` under a low sun and `Number(rain > 0)` otherwise. The shader reads only its sign: the gradient ends at `0.165` under a low sun and at `0.42` otherwise. **Rain does not change the backdrop** |
| Wind | `atmospheres/*.json` | `wind` is `{ direction: 0, speed: 0 }` in all 11 files. No shader reads it |
| Less motion | `vintage/look/nodes.ts:193` | The rain clock is 0, so the streaks stand |
| The grid | `vintage/settings/grid.ts` (117 lines): `shellWalls3D`, `shellRoofs3D`, `environment(meshes, settings)` | At most 32 by 32 cells. Walls from meshes with a `lightmapRegion`, roofs from `settings.sectors` (use not `outside`) or from faces whose normal has `y < -0.7`, doors from `settings.doors()`. It imports `environmentHeader` from `shaders/vintage/light/layout.ts:15`, and `BuiltMesh`, `own` and `dispose` through `index.ts` |
| Its shader half | `shaders/vintage/light/environment.ts` (117 lines): `sheltered`, `blocked`, `hitsWall`, `hitsDoor` | Read by the Vintage lamps (`light.ts:73`), the rain (`rain.ts:39`), and the puddles and panes (`finish.ts:70`). It imports `wedge` from `shaders/splat/footprint.ts:5` |
| Who passes sectors and doors | `VintageSettings.sectors`, `.doors` (`vintage/settings/settings.ts:32-33`) | Options of the Vintage look alone. `packages/examples-3d/sectors` passes them |
| Modern | Nothing | No falling rain, no grid, no shelter |

### 2.3 Faults of parity

Each row is one setting or field that one look reads and the other does not.

| # | What | Reads it | Does not | Where |
| --- | --- | --- | --- | --- |
| P1 | The cone of a `spot` lamp | Vintage (`lampLight`, `shaders/vintage/light/light.ts`) | Modern: `localLights` reads `positionRange`, `colourScale` and `shadowSlot` and never `pointLight.cone` | `shaders/modern/lighting/light.ts:218-248` |
| P2 | Walls and doors between a lamp and a surface | Vintage (`blocked`) | Modern, for every lamp without a shadow slot | the same lines |
| P3 | `atmosphere.sky` | Vintage screen, for the backdrop | Modern `sky3D` (zenith and ground written in code), `skyClear3D` (`0.44, 0.65, 0.98`), `hemi` (`light.ts:253`), and Vintage `skyLight` (`shaders/vintage/scene/scene.ts:34-40`) | `modern/sky/sky.ts` |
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
| P15 | `atmosphere.fog.height` | Neither. `blendAtmosphere` mixes it and nothing reads the result | Modern `heightFog` takes its base at `y = 0` (`shaders/modern/frame/frame.ts:32-50`), and the Vintage haze has no height | `modern/post/grade.ts:38`, `vintage/light/atmosphere.ts:4` |

One more fact belongs here. The five `vintage-*.json` files have no `sun`. Vintage then takes a sun written in code: direction `(-0.58, 0.76, 0.45)`, strength `0.43`, tint `[1, 0.92, 0.8]`, shadow radius 8 (`vintage/light/sun.ts:38-41`).

**Fields that one look reads on purpose.** Five more fields of `atmosphere3D` have one reader. Each is a term of one lighting model with no counterpart in the other, so it stays with one look (`D20`). `LP-1b` writes each into `look/notes.ts` as a row with a reason, and the key walk fails on an atmosphere field that has neither two readers nor such a row.

| Field | Read by | Not read by, and why |
| --- | --- | --- |
| `fog.colour`, `fog.density` | Both (`vintage/light/atmosphere.ts:4`, `modern/post/grade.ts:38`) | |
| `fog.falloff` | Modern, in `heightFog` | Vintage. Its haze is a flat fog by distance that starts 1.5 m from the eye (`vintageGrade`, `shaders/vintage/light/light.ts:30`). The five Vintage files hold `falloff: 0` |
| `daylight` | Vintage: the tint of the sun and of the ambient light (`vintage/light/sun.ts:43`, `vintage/figures/order.ts:62,77`, `vintage/figures/mesh.ts:41`) | Modern. It takes the colour of daylight from `sun.kelvin` and the sky. Its six files hold no `daylight` |
| `emissiveReflection` | Vintage (`vintage/figures/order.ts:83`) | Modern. It reflects emission through its own specular term, with `gains.emission` |
| `ambientStrength` | Vintage (`vintage/light/sun.ts:46`) | Modern. Its ambient level is `sun.ambient` (`modern/lights/lights.ts:38`) |
| `knee` | Vintage: the soft limit of summed lamp light (`vintage/light/atmosphere.ts:3-4`) | Modern. It has exposure and a tone map in that place |

### 2.4 Values written in code

A scan of `packages/3d/src` for Revision 1, at `f3417f63`, counted in the look and shader modules **1,535 numeric literals other than 0 to 4** and **30 `vec3` calls whose three arguments are all literals**. Of the 30, 23 are colours or tints of a look and 7 are mathematics: two sets of luminance weights, each used twice, the studio direction used twice, and one cluster index. The scan was not run again at `9495767d`. M4A.0m added `shaders/screen` since then (122 lines) and grew `shaders/modern/occlusion` by 11 lines. The count that binds is the record that `LP-0a` writes (section 3.4).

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

Run again at `9495767d` from the layout files.

| Block | Look | Rows of four floats | Bytes |
| --- | --- | ---: | ---: |
| `film` | Modern | 16 (`filmLength`, `shaders/modern/frame/layout.ts:28`) | 256 |
| `lights` | Modern | `lightLength(240)` = 1,013 at `pointLimit` | **16,208** |
| `draw` | Modern | 32 (`forward/surface.ts:14`) | 512 |
| `lights` | Vintage | `vintageLightLength` = 166 (`shaders/vintage/light/layout.ts:28`) | 2,656 |
| `draw` | Vintage | 24 (`shaders/vintage/light/inputs.ts:18`) | 384 |

On WebGL2 every uniform array is a std140 block of its own, and a block holds at most 16,384 B. The Modern `lights` block has 176 B left. Built meshes leave rows 20 to 23 of a `draw` block free of the model matrix, and `mapRows` uses 20 and 21 (`shaders/shared/layout.ts:52-53`). Row 21, `mapRows.detail`, is full: it holds the normal flag, the period, the roughness and the normal strength (`render-graph/geometry/maps.ts:28`).

### 2.6 How a value reaches the editor today

- `field(schema, meta)` (`packages/core/src/fields/field.ts`) attaches `{ label, help?, unit?, unitless?, step?, min?, max?, group?, control?, reference?, actions? }`. A number must name a `unit` or a `unitless`. It is called last: a later `.optional()` or `.default()` makes a schema without it.
- **`group` and `hidden`.** `group` is a free name and no kind uses it at the base, and no file under `packages/` reads it. `hidden` is one of the controls, and the envelope uses it for `format`, `kind` and `uid` (`packages/core/src/fields/shapes.ts`).
- **A note must fit its schema.** `tests/content-annotations.test.ts` fails a value without a label (lines 25 to 27, literals among them), a number without a unit, and a note whose `min` or `max` its own schema rejects. So a note on a tuple can carry no `min` or `max`: the bounds of a tuple are the checks of its elements.
- A content kind is `kind({ name, format, path, schema, check? })`. The note of a field travels with the schema, and into JSON Schema under the key `x-automata` (`fieldKey`, read back at `packages/core/src/content-set/registry.ts:120`). An editor builds its controls from those notes. `packages/core/src/edits/inspector.ts` holds two helpers for it: `inspectorFields(schema)` lists the buttons and the component names of a schema, and `fieldActionsAt` finds the buttons of one field.
- **Where a 3D kind is registered.** `scene/schema-entry.ts` (`sceneKinds`), the list `kinds` of `module/module.ts:90`, `look/read.ts` (`readAppearance`, which reads `look3D` and `atmosphere3D` files of a project) and the list of file kinds in `packages/tools/src/check-models/models.ts:50-62`. `packages/3d/tests/module.test.ts:67-76` names the kinds a plan must hold.
- Stock files are JSON under `src`, imported with `with { type: 'json' }` and listed, frozen and unparsed, in a `files.ts`: `atmospheres/files.ts` (11 files, 479 lines of JSON) and `look-presets/files.ts` (8 files, 201 lines). `look/appearance-settings.ts` parses them with `contentValue` when it loads. `look3D.atmosphere` is a union of the stock ids and a reference to a project's `atmosphere3D` (`appearance/schema.ts:82-88`).
- `linear` and `id` come from `materials/colour.ts:5`. `colour` and `share` are two local helpers of `appearance/schema.ts:12-14`.
- `tests/fixtures/schema-defaults.txt` lists every Zod default of every kind (312 lines). A changed default needs a new format and an upgrade. Every line of `PassSettings` has a default for each quality level (`appearance/passes.ts`).
- `scripts/check-line-budgets.ts` counts `.json` under `src` toward a module. `packages/3d/presets/` holds the 22 stock materials and their pictures and is not counted.
- **The layers of `packages/3d`.** `packages/3d/tests/architecture.test.ts` holds the rules. `modules.json` must equal the union of five sets: `sceneParts`, `bakeParts`, `drawingParts`, every folder under `vintage/` and `modern/`, and every folder with a file under `shaders/`. A file of `sceneParts` imports only from `sceneParts`, core and Zod, and names no GPU. A file under `vintage/` or `modern/` imports only from a fixed list of 14 entries. A shader under `shaders/splat`, `shaders/screen` or `shaders/surface` imports only from its own folder and `shaders/shared`, and a shader of a look imports also from those three. **The order of `modules.json` is a rule.** `tests/module-graph.test.ts` fails when the list is not the set of folders that hold a file (lines 64 to 68), and when a file imports from a module that does not stand earlier in the list than its own (lines 85 to 87). Revision 2 called the order a convention that no script checks, and that was wrong.

---

## 3. The architecture: one schema, one file, one block, one guard

### 3.1 Two kinds, and where each value lives

A value belongs to the thing that a designer changes when they want it different.

| Owner | Kind | Stock files | Holds |
| --- | --- | --- | --- |
| The weather of a moment | `atmosphere3D` (exists) | `atmospheres/*.json` | `sky`, `fog`, `rain`, `wind`, `sun`, `gains`, `figureRim`, `lowSun`, `lightKey`. **No field is added.** |
| The feel of a look | **`lookStyle3D`** (new) | `look-styles/{plain,vintage,modern}.json` | Every strength, tint and threshold of the shaders of one lighting: rain streaks, ambient tints, grade, outline, bloom, occlusion, surfaces, puddles, glass, figures, lamps |
| A body of water | **`waterStyle3D`** (new) | `water-style/bay.json` | Colours, clarity, foam, caustics, waves, ripples, the shore and the rim. One file for every look and tier |
| What a device can afford | `look3D.passes` (exists) | `look-presets/*.json` | Counts and switches by quality level. Two lines are added: `lampBlocking` and `occlusionPixels` |
| A material | `material3D` (exists) | `packages/3d/presets/materials/*.json` | Nothing new |

`look3D` gains one optional field, in the form of `atmosphere`:

```ts
// packages/3d/src/appearance/schema.ts
style: field(
  z.union([z.enum(styles.map((file) => file.id)), field(id, { label: 'Project style', reference: 'lookStyle3D' })]).optional(),
  { label: 'Style' },
),
```

`styles` is the frozen list of `look-styles/files.ts`. Left out, the style is the stock file of the look's lighting: `plain`, `vintage` for `retro`, `modern` for `physical`. The eight stock presets write it out. `look3D` stays at format 1, because the field is optional and has no default.

### 3.2 `lookStyle3D`

The kind is a union on `lighting`, so a style holds only what its shaders read, and the editor shows only that.

```ts
// packages/3d/src/look-style/fields.ts
import { linear } from '../materials/colour.ts'
type Note = Partial<FieldMeta>
/** A tuning number. A tool shows the section `advanced` closed until it is opened. */
export const tuning: Note = { group: 'advanced' }
export const share = z.number().min(0).max(1)
export const colour = (label: string, note: Note = {}) =>
  field(linear, { label, control: 'vector3D', unitless: 'Linear RGB', ...note })
export const number = (label: string, unitless: string, min = 0, max = 4, note: Note = {}) =>
  field(z.number().min(min).max(max), { label, unitless, control: 'slider', min, max, ...note })
export const metres = (label: string, max = 100, note: Note = {}) =>
  field(z.number().min(0).max(max), { label, unit: 'metre', control: 'number', min: 0, max, ...note })
export const count = (label: string, max: number, note: Note = {}) =>
  field(z.int().min(0).max(max), { label, unit: 'count', control: 'number', min: 0, max, step: 1, ...note })
// A note on a tuple can hold no `min` or `max` (section 2.6). The bounds are the checks of the two elements.
export const range = (label: string, unit: FieldUnit, min: number, max: number, note: Note = {}) =>
  field(z.tuple([z.number().min(min).max(max), z.number().min(min).max(max)]), { label, unit, control: 'vector2D', ...note })

// packages/3d/src/look-style/schema.ts
const rain = z.strictObject({
  colour: colour('Streak colour'),
  skyTint: field(share, { label: 'Tint from the sky', unit: 'share', control: 'slider', min: 0, max: 1 }),
  opacity: field(share, { label: 'Opacity at the head', unit: 'share', control: 'slider', min: 0, max: 1 }),
  streakLength: metres('Streak length', 2),
  streakWidth: number('Streak width', 'Clip units across the width or the shorter side', 0, 0.02),
  density: count('Streaks at full rain', 16384),
  windSlant: field(share, { label: 'Slant taken from the wind', unit: 'share', control: 'slider', min: 0, max: 1 }),
  tailFade: field(share, { label: 'Fade toward the tail', unit: 'share', control: 'slider', min: 0, max: 1, ...tuning }),
  speed: number('Fall speed', 'Heights each second', 0, 4, tuning),
  speedSpread: number('Spread of fall speed', 'Heights each second', 0, 1, tuning),
  span: metres('Width of the rain box', 100, tuning),
  height: metres('Height of the rain box', 100, tuning),
  nearFade: range('Fade near the camera', 'metre', 0, 100, tuning),
  leastWidth: field(z.number().min(0).max(4), { label: 'Least streak width', unit: 'pixel', control: 'number', min: 0, max: 4, ...tuning }),
  shortSide: field(share, { label: 'Width measured on the shorter side', unit: 'share', control: 'slider', min: 0, max: 1, ...tuning }),
  nightFloor: number('Least light on a streak', 'Linear radiance', 0, 1, tuning),
  fogFade: field(share, { label: 'Fade into the fog', unit: 'share', control: 'slider', min: 0, max: 1, ...tuning }),
})

const lighting = <Name extends string>(name: Name) =>
  field(z.literal(name), { label: 'Lighting', control: 'hidden' })
const retro = z.strictObject({
  ...envelope('lookStyle3D', 1, id),
  lighting: lighting('retro'),
  rain, ambient: retroAmbient, grade: retroGrade, outline: retroOutline, halo, occlusion: retroOcclusion,
  surfaces: retroSurfaces, puddles, rings, glass, figures: retroFigures, lamps: retroLamps, sprites, splats,
})
const physical = z.strictObject({
  ...envelope('lookStyle3D', 1, id),
  lighting: lighting('physical'),
  rain, ambient: physicalAmbient, sky, outline, bloom, occlusion: physicalOcclusion, resolve, shadows,
  surfaces: physicalSurfaces, puddles, rings, glass, figures: physicalFigures, lamps: physicalLamps, sprites, splats,
})
const plain = z.strictObject({ ...envelope('lookStyle3D', 1, id), lighting: lighting('plain'), cel, studio })

export const lookStyle = kind<LookStyle>({
  name: 'lookStyle3D',
  format: 1,
  path: 'content/{id}.json',
  schema: z.discriminatedUnion('lighting', [plain, retro, physical]),
})
```

The three shapes are the groups of section 8 and no other. `retro` has 14 groups, `physical` has 16 and `plain` has 2. The sun of a Vintage scene is not a group: it is the `sun` of its atmosphere (section 7.6). `lighting` is `hidden`, because changing it would make every group wrong. A style is made by copying the stock file of a lighting.

Rules of the schema, all *planned*:

- **No `.default()`.** Every field is required. The stock file is the default, in one place, so `tests/fixtures/schema-defaults.txt` gains no line from either new kind. A project that wants one number different copies the stock file and edits it. `automata check` names a missing field.
- **Every leaf passes one walk.** `packages/3d/tests/features/look-style/fields.test.ts` walks both kinds with `tests/lib/schema-places.ts` and fails a leaf that lacks one of four things: a label, a unit or a `unitless`, a control, and bounds. The bounds of a number are `min` and `max` in its note and in its schema. The bounds of a tuple are the checks of its elements. The bounds of a colour are those of `linear`. An integer has `step: 1`. The helpers above are the only way a field is written, so `range`, `count` and each tuple pass by construction.
- **Shown or `advanced`.** A field that a designer or an author reaches for has no `group`. A tuning number has `group: 'advanced'`. `group` is in `FieldMeta` and nothing uses it at the base (section 2.6), so `LP-0b` gives it its first meaning in one TSDoc line on `FieldMeta.group`: a tool shows the fields of a group together, and the group `advanced` closed until it is opened. Section 8 tags every field. `packages/3d/tests/features/look-style/shown.txt` holds the path of every shown field, and the test above fails when the schema and that file differ. Moving a field between the two is then a line of a diff that a reviewer reads. The test also fails a lighting with more than 60 shown fields.
- **The helpers.** `colour` and `share` move from `appearance/schema.ts:12-14` to `look-style/fields.ts`, and `appearance` imports them, so the three kinds describe a colour one way. `linear` and `id` stay in `materials/colour.ts:5`, and `fields.ts` imports them from there.
- **A group arrives with its readers.** `LP-0b` ships the kind with the group `cel` alone. Each later unit adds the groups whose values it lifts, in the same pull request as the shader that reads them. No field exists that nothing reads, and the key walk of `look/notes.ts` (M4A.0q1) has a row for every field.
- **The `check` of `look3D`** fails a look whose `lighting` differs from that of its style.
- **Growth after the run.** The 3D package has never been published, so the kind stays at format 1 while `LP` runs. After `LP-5f`, a new field is a new format with an upgrade that writes the stock value into every older file, which is the rule the defaults fixture already states.

**Registration.** A kind is known in four places (section 2.6), and `LP-0b` adds `lookStyle3D` to each. `LP-2a` does the same for `waterStyle3D`.

| Place | Edit |
| --- | --- |
| `scene/schema-entry.ts` | `sceneKinds` gains the kind, so `automata check` and the tests of `tests/lib/content-kinds.ts` see it |
| `module/module.ts:90` | The list `kinds` gains it, and `packages/3d/tests/module.test.ts:67-76` expects it in the plan |
| `look/read.ts` | `readAppearance` reads the files of the kind into a map: `styles` for `lookStyle3D`, `waters` for `waterStyle3D` |
| `packages/tools/src/check-models/models.ts:50-62` | The list of file kinds gains it, so a project that holds such a file is checked against the reader |

Section 8 lists the groups and their stock values.

### 3.3 From the file to the shader, with nothing written twice

```
look-styles/modern.json ──contentValue, once──▶ LookStyle ──adaptLook3D──▶ FrameLook3D.style
        (look/appearance-settings.ts)                                          │
                                                                               ▼
        layout(schema) ──▶ places ──▶ slots(places) in TSL ◀──same places── pack(places, style) ──▶ uniform `style`
        (look-style/layout.ts)        (shaders/style/slots.ts)              (look-style/pack.ts)
```

- **Parse.** `look-styles/files.ts` imports the three files and freezes them unparsed, as `atmospheres/files.ts` does. `look/appearance-settings.ts` parses each with `contentValue(lookStyle, file)` when it loads and exports `lookStylePresets`, beside `lookPresets` and `atmospherePresets`. A stock file that fails its schema fails every test that imports the package.
- **Resolve.** `adaptLook3D(look, level, lessMotion, files, weather)` already resolves a project atmosphere through `files`. `Appearance` gains `styles` and `waters`, the two maps of `readAppearance`. `adaptLook3D` resolves `look.style` through `files.styles`, then through the stock files, and returns it as `FrameLook3D.style`. It returns `FrameLook3D.waters` the same way, for section 5.1.
- **Layout.** `look-style/layout.ts` walks the schema of one lighting in key order and returns one place for each leaf: its path, its row, its first float and its size. A number takes one float, a range two, a colour three. Within a group the colours are placed first, one to a row in `xyz`. The other floats fill the `w` of those rows and then whole rows. So a group of `t` colours and `n` floats in all takes `max(t, ceil(n / 4))` rows. An integer, a boolean, an enum and a string get no place: they are read on the processor (a particle count, the material of the rim). **A whole group can be processor-only.** The hand-written table below gives such a group 0 rows, and then none of its leaves gets a place, whatever its type. `basin` of `waterStyle3D` is the one such group: `water/basin.ts` reads its seven metres when it builds the rim, and no shader reads them. A number that only the processor reads inside a group that has rows keeps its place. The float it costs is read by nothing in TSL, and the rule needs no list of exceptions. The file is plain TypeScript with no shader import, so a module of `sceneParts` may hold it.
- **Slots.** `shaders/style/slots.ts` turns the places into an object of the schema's shape whose leaves are TSL nodes, `rows.element(row).xyz` and so on. A shader writes `slots.rain.colour`. It never writes a row number.
- **Pack.** `look-style/pack.ts` writes a `Float32Array` from a parsed style and the same places. It runs when the style changes, compared by identity, not each frame.
- **One table is written by hand:** the first row and the row count of each group, so that a new field in one group moves no slot of another and `shaders.snap` changes only where a unit works. A test fails when a group outgrows its rows. The same test fails when a leaf of a group with 0 rows has a place, or has no row in `look/notes.ts` that names its reader on the processor.

So a field is written once, in the schema, and its value once, in the file. There is no slot table, no default object and no second list of names.

**A change in the editor.** `adaptLook3D` resolves the style on every call, from the maps of `Appearance` (*inferred* from `look/adapter.ts:25-32`, where an atmosphere is found the same way). An editor that changes a project file writes the parsed file into `appearance.styles` or `appearance.waters` and calls `stage.setLook({})`. The next frame packs the new object, because its identity changed. `LookChanges` is `Partial<LookSettings>`, so `stage.setLook({ style: 'night-market' })` changes the style of a look with no new entry on the stage. A value that is read on the processor rebuilds its buffer. No program is compiled in either case, and `LP-0b` counts that in the trace.

`waterStyle3D` goes the same way through the same `layout` and `pack`, into a block of its own.

### 3.4 The guard

`tests/look-literals.test.ts` (*planned*, `LP-0a`) parses every TypeScript file of the look modules with `parseSync` of `rolldown/utils`, the parser that `scripts/check-line-budgets.ts` already uses, and applies two rules. Both share one list of what passes.

**What passes by rule, in every file.**

- The numbers `-1`, `-0.5`, `0`, `0.5`, `1`, `2`, `3` and `4`. They are signs, halves, centres of a pixel and small counts.
- An argument of `uniformRow`, `element`, `int`, `uint` or `Loop`, or an index: a place in a layout or a count.
- A whole file named `layout.ts`, `slots.ts` or `inputs.ts`. Those files hold rows, offsets and lengths and no look value (*measured* in the 21 such files under `shaders/`).
- The integers of bytes and bit packing: `8`, `16`, `24`, `32`, `63`, `64`, `127`, `128`, `255`, `256` and `65535`. `shaders/screen/sun.ts` packs six bits of sun into each channel with them, and `shaders/plain/automata.ts` unpacks a palette entry.
- A precision guard: a number whose size is above 0 and at most `0.001`. Every look value at the base is larger (*measured* among the values of sections 5 to 8: the smallest in code is `0.002`, the slope bias of the contact shadow, and the smallest planned is `0.0025`, the width of a Modern streak). The floors of a division such as `max(0.0001)` and `1e-12` are of this class.
- A whole file named `constants.ts`. This is where a number goes that is none of the above and still not a look value.

**`constants.ts`.** `shaders/splat/constants.ts` exists at the base with five named numbers (*measured*). `LP-0a` makes that the pattern. `shaders/shared/constants.ts` holds what several modules share: the luminance weights, the studio direction, `9.81`, the Bayer table. A shader module or a processor module of a look may hold a `constants.ts` of its own for what it alone uses: a kernel, a bias, the unit box of a mesh. Every export has a TSDoc line that starts with its class, one of `Mathematics`, `Physics`, `Kernel`, `Precision`, `Layout` or `Mirror`, and says why no designer would change it. The test fails an export without such a line. A reviewer who can imagine a designer changing a number sends it to a style. `Mirror` marks a number that must equal one in another package, and names the test that holds them equal.

**In a shader file** (every file under `packages/3d/src/shaders/`), a numeric literal that does not pass is an offence.

**In a processor file of a look** (`modern/`, `vintage/`, `weather/`, `water/`, `shelter/`, `render-graph/passes/`, `light/lamps.ts`), an offence is a numeric literal that is not an integer and does not pass, or an array literal of three or four numbers of which one is such a number. That is a colour, a direction, a strength or a scale. Integers pass, because they are sizes, limits and counts. This rule misses an integer that is a look value, such as a count of pixels. The review and the list of section 8.9 catch those, and the spec says so rather than claim more.

**The ratchet.** `tests/characterization/look-literals.snap` holds the count of offences for each file. The test fails when a count rises, when a file with offences is missing from the record, and when a count falls without the record being lowered. `LP-0a` writes the record from the tree as M4A.0 leaves it. Each unit lowers it. `LP-5f` deletes the record, and from then on the test allows no offence at all.

**Why the end can be reached.** Every file with an offence has an owner. Sections 5 to 8 name a unit for each look value, and section 8.9 names a unit for each file whose numbers are constants. `LP-0a` writes the first record and compares its list of files with those sections. A file in the record that no unit owns fails the review of `LP-0a`, before any lift starts.

The guard checks the code. Two more tests check the data: every leaf of both kinds has a slot or a processor reader (the layout), and every field has a row in the trace (`packages/3d/tests/features/look/notes.test.ts`).

### 3.5 Three small blocks

All *planned*. Each is a uniform array of its own with a fixed length.

| Block | Rows | Bytes | Written by | Read by |
| --- | ---: | ---: | --- | --- |
| `air` | 6 | 96 | `weather/uniforms.ts`, once a frame | Both looks: sky tints, rain, water, puddles |
| `style` | 64 for `physical` and `retro`, 1 for `plain` | at most 1,024 | `look-style/pack.ts`, on change | Every look shader that reads a style value |
| `waterStyle` | 20 | 320 | `look-style/pack.ts`, on change | The water programs and the wet edge |

The group `cel` of `plain` needs no block: it is packed into `values`, the array of 64 floats that `shaders/plain/automata.ts:59` already has. The one row of `plain` is its group `studio`, which `LP-5a` adds.

`air` holds what both looks need from the atmosphere of the frame, already blended by `blendAtmosphere`:

| Row | `xyz` | `w` |
| --- | --- | --- |
| 0 | `sky.top` | `rain`, 0 to 1 |
| 1 | `sky.horizon` | `grown`, the growth of puddles (*from M4A*, M4A.0g) |
| 2 | `sky.ground` | the weather clock in seconds, 0 under "less motion" |
| 3 | `xy`: the wind in metres a second along x and z. `zw`: the drift of rain along x and z, in metres for each metre it falls, at the mean fall speed of the style | |
| 4 | `x`: 1 when a shelter grid is bound, else 0. `yz`: the size in pixels of the picture that rain is drawn into | `skyLevel`: the level by which the look scales its sky light. `sun.ambient` under Modern, `ambientStrength` under Vintage |
| 5 | free | free. M4B.1f puts `wetness` and `snowStrength` in `x` and `y` (section 9.2) |

`waterStyle` has two groups with rows. The floats are counted from the schema of section 5.1 as it stands after `LP-2c`.

| Group | Colours | Floats in all | Rows by the rule of section 3.3 | Rows kept |
| --- | ---: | ---: | ---: | ---: |
| The shown fields | 6 | 43 | `max(6, ceil(43 / 4))` = 11 | 12 |
| `detail` | 0 | 28 | `ceil(28 / 4)` = 7 | 8 |
| **Together** | | 71 | 18 | **20, which is 320 B** |

**`basin` is processor-only and has no uniform row.** It is the third group of the hand-written table, with 0 rows (section 3.3). Its seven metres are number leaves, and by the rule of that section none gets a place. Its material is a string and gets none either. `water/basin.ts` reads all eight when it builds the rim. The 71 floats above do not count them, so the check of `LP-0b` is exact: every number leaf of a group with rows has one place, every place has one leaf, and no leaf of `basin` has a place. While the two files of `LP-2a` live, the same 20 rows hold 30 shown floats in 8 rows and 24 `detail` floats in 6.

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
| `waterStyle` | none | 320 B | 16,384 B |

- **Nothing is appended to a block that exists.** The Modern `lights` block keeps its 176 B of room for M4B. The three new blocks are at most 1,440 B together. A test in `LP-0b` reads the lengths and fails above the table.
- **One free row of `draw` is taken.** `LP-4g` names row 22 of the built-mesh rows as `mapRows.maps` (section 7.8). Both `draw` blocks keep their length.
- **The shelter grid is a data texture** of at most 256 texels across, as it is under Vintage today. It costs no uniform byte. It costs one sampler in each program that reads it (risk K4).
- **The count of blocks is the tighter limit.** WebGL2 promises 12 uniform blocks to each shader stage and 24 to a program (*inferred* from the minimum of `MAX_FRAGMENT_UNIFORM_BLOCKS` in OpenGL ES 3.0). A program gains `style`, and some gain `air` and `waterStyle`. `LP-0b` adds a browser check that reads `ACTIVE_UNIFORM_BLOCKS` of every program under the forced WebGL2 project and fails above 12 in a stage. Its first commit reports the count of each program at the base (risk K3).

### 3.7 New modules and their place in `modules.json`

All *planned*. Two tests bind: `packages/3d/tests/architecture.test.ts` for the layers, and `tests/module-graph.test.ts` for the order of `modules.json` (section 2.6). The column "Stands" below is therefore a rule, not a convention: a file may import only from a module that stands before its own. So each new module is given a layer, and the split follows the layers: a schema or a JSON file that `appearance` or `scene` imports is in `sceneParts` and holds no shader, a file that builds TSL nodes is under `shaders/`, and a file that imports a shader layout or builds a mesh for a look is in `drawingParts`.

| Module | Layer | Created by | Stands | Holds |
| --- | --- | --- | --- | --- |
| `look-styles` | `sceneParts` | `LP-0b` | after `look-presets` | `plain.json`, `vintage.json`, `modern.json`, `files.ts`. `appearance/schema.ts` reads the ids |
| `look-style` | `sceneParts` | `LP-0b` | after `look-styles`, before `appearance` | `schema.ts`, `fields.ts`, `layout.ts`, `pack.ts`. Zod and plain TypeScript |
| `water-style` | `sceneParts` | `LP-2a` | after `look-style`, before `appearance` | `schema.ts`, `bay.json`, `files.ts`. `pond.json` from `LP-2a` to `LP-2c` |
| `shaders/style` | shaders | `LP-0b` | after `shaders/shared` | `slots.ts`, the TSL half of the walk |
| `shaders/shelter` | shaders | `LP-1a` | after `shaders/style` | `environment.ts` and the row `environmentHeader`, moved from `shaders/vintage/light/` |
| `shaders/weather` | shaders | `LP-3a` | after `shaders/shelter` | `rain.ts`, moved from `shaders/vintage/scene/`, and `constants.ts` |
| `shaders/water` | shaders | `LP-2b` | after `shaders/surface` | `surface.ts`, the formulas of section 5.3 that every water program shares, and `wetline.ts` |
| `shaders/vintage/water` | shaders | `LP-2d` | after `shaders/vintage/scene` | `water.ts` |
| `shelter` | `drawingParts` | `LP-1a` | after `shaders/material`, before `surfaces` | `grid.ts`, moved from `vintage/settings/grid.ts`. It imports the header row from `shaders/shelter` |
| `water` | `drawingParts` | `LP-2a` | after `shelter` | `body.ts` (`Water`, the grid mesh) and `basin.ts` |
| `weather` | `drawingParts` | `LP-1b` | after `render-graph/passes` | `uniforms.ts` (the `air` block). `LP-3a` adds `rain.ts`. M4B.1f adds to this folder (*from M4B*) |

Three imports change so that the layers hold.

- **`wedge` moves to `shaders/shared`** in `LP-1a`, as `shaders/shared/wedge.ts`. `environment.ts` imports it from `shaders/splat/footprint.ts:5` today, and a shared shader module may import only from its own folder and `shaders/shared`. `footprint.ts` and `shaders/vintage/scene/material.ts:3` import it from the new place.
- **`shelter/grid.ts` and `water/basin.ts` import their types from where they are defined:** `BuiltMesh` from `built-scene/types.ts`, and `Lifetime`, `own` and `dispose` from `geometry/lifetime.ts`. Both files import them through `index.ts` today, which only a file under `vintage/` or `modern/` may do.
- **`shaders/surface` never imports `shaders/shelter`.** The roof over a puddle is multiplied in by the shader of each look (section 6.3), and `shaders/water/surface.ts` takes the height of the rings as an argument, so it needs neither `shaders/surface` nor `shaders/shelter`.

**One import changes so that the order holds.** The imports that this section and sections 4 to 6 name were read against the list at the base, and one goes the wrong way. `vintage/scene/rain.ts` imports `uniforms3D` and the type `Command3D` from `vintage/scene/scene.ts` (*measured*, line 4). `weather` stands after `render-graph/passes`, which is before every folder of `vintage/`. So `weather/rain.ts` drops that import in `LP-3a` and returns plain data, and each look makes its own draw from it (section 6.1).

The edits of `architecture.test.ts`, each in the unit that makes it true:

| Unit | Edit of the test |
| --- | --- |
| `LP-0b` | `sceneParts` gains `look-styles` and `look-style`. The list that a look folder may import gains `look-style`. The rule for shared shader folders becomes a table of what each may import beside its own folder and `shared`: `splat`, `screen`, `surface` and `style` nothing more. A shader of a look may import all of them |
| `LP-1a` | `drawingParts` gains `shelter`. The table gains `shelter`, nothing more. The look list gains `shelter` |
| `LP-1b` | `drawingParts` gains `weather`. The look list gains `weather` |
| `LP-2a` | `sceneParts` gains `water-style`. `drawingParts` gains `water`. The look list gains `water`. `modern/water-low` leaves `modules.json`, and the test reads the look folders from the disk |
| `LP-2b` | The table gains `water`, nothing more |
| `LP-2d` | `modules.json` gains `shaders/vintage/water`. The test reads the shader folders from the disk, so it fails until the list has it |
| `LP-3a` | The table gains `weather`, which may also import `shelter`. `modules.json` gains `shaders/weather` |

---

## 4. The shared ground: shelter, sky and light key

Water and rain both need three things that only one look has today. Phase 1 makes them shared before either is built.

### 4.1 The shelter grid for both looks (`LP-1a`)

- `vintage/settings/grid.ts` moves to `shelter/grid.ts`, and `shaders/vintage/light/environment.ts` moves to `shaders/shelter/environment.ts` with the row `environmentHeader` of `shaders/vintage/light/layout.ts:15`. No line changes but the imports of section 3.7. Vintage frames are equal byte for byte.
- `sectors` and `doors` leave `VintageSettings` for one shared type, which both look options take:

  ```ts
  // packages/3d/src/shelter/grid.ts
  export type Shelter = {
    sectors?: readonly { use: 'interior' | 'roofed' | 'outside'; loop2D: readonly (readonly [number, number])[]; ceiling: number }[]
    doors?: () => readonly { min3D: Vector3D; max3D: Vector3D }[]
  }
  ```

  `VintageSettings` and `ModernLookOptions` both extend `Shelter`. A game passes one object to both looks, as `packages/examples-3d/sectors` passes its sectors to Vintage today.
- The grid is built once for a scene by `environment(meshes, shelter)`. A scene with no shell wall, no sector and no door builds none, binds nothing and pays nothing. That is the opt-in of a scene (`D7`).
- **Modern builds it in this unit and binds it nowhere yet.** `modern/look/look.ts` calls `environment` with its meshes and its `Shelter` and keeps the result for the units that read it. No Modern program gains an input, so every Modern frame and program is equal. `LP-3a` binds the grid to the rain, `LP-3c` to the forward and water programs, and `LP-4b` reads it in the lamp loop.
- **The fixture `eave` is made here**, at `packages/3d/tests/fixtures/weather/eave`: a roof 2 m above a floor that is half inside and half out, beside a strip of water, with one sector and no door. `LP-1a` uses it to test that both looks build the same grid from one `Shelter`, texel for texel. `LP-3a`, `LP-3c` and `LP-4b` draw it.
- `air` row 4 `x` says whether a grid is bound. `LP-3a` writes it, with the first program that reads it.
- `sheltered(record, enabled, world)` gains a fourth argument, `drift`: the metres that rain moves sideways for each metre it falls. The test point becomes `world.xz - drift × (ceiling - world.y)`, so wind carries rain in under the windward edge of a roof and keeps it dry further in on the lee side. With `drift` at zero the function returns what it returns today (`LP-3a`).

### 4.2 The sky of the atmosphere, in both looks (`LP-1b`)

Fault P3. The rule: **the sky that lights a scene is the sky of its atmosphere.** Four places stop writing their own.

| Place | Today | After |
| --- | --- | --- |
| `sky3D` (`modern/sky/sky.ts:16-27`) | zenith `sun.power < 0.1 ? [0.19, 0.38, 0.76] : [0.34, 0.4, 0.5]`, ground `[0.08, 0.065, 0.052]`, horizon glow `0.42`, and six numbers that shape the curve | zenith `air.sky.top`, ground `air.sky.ground`, glow `style.sky.horizonGlow`, the curve from `style.sky.curve`. The sky cube is keyed by the sun and the three colours (`modern/sky/cube.ts`) |
| `skyClear3D` (`modern/sky/sky.ts:41-74`) | `0.44, 0.65, 0.98` and `[0.84, 0.9, 0.95, 1]`, with a copy of the grade of core | `air.sky.horizon`, `style.sky.clear`, and the numbers of the grade read from core (below) |
| `hemi` (`shaders/modern/lighting/light.ts:253`) | `mix((0.74, 0.67, 0.61), (0.88, 1, 1.18), n.y 0.5 + 0.5)` | the formula below, with `style.ambient` |
| `skyLight` (`shaders/vintage/scene/scene.ts:34-40`) | `mix((0.76, 0.56, 0.44), (0.78, 0.87, 1), ...)`, floor `(0.27, 0.23, 0.21)`, gains `0.46 + 0.2` and `0.75 + 0.25` | the same formula, with the Vintage `style.ambient` |

The tints of `hemi` and `skyLight` are not the sky's colours. They are tints that were tuned by eye under one sky. To follow another sky without moving the frames of the one they were tuned under, each tint is scaled by how far the sky of the frame is from that sky, one channel at a time:

```
ratio(now, tuned)        = tuned > 0 ? min(now / tuned, 8) : 1
follow(tint, now, tuned) = tint × mix(1, ratio(now, tuned), style.ambient.follow)

hemi     = mix(follow(ambient.ground, air.ground, ambient.tunedUnder.ground),
               follow(ambient.sky,    air.top,    ambient.tunedUnder.top),
               n.y × 0.5 + 0.5) × film.bounceGain
```

- **A channel that was tuned under zero does not follow.** Its ratio is 1, so nothing is divided by zero and no tint is blown up. This matters at once: the ground of all five Vintage skies is `[0, 0, 0]` (*measured*), and so is the `tunedUnder.ground` of `vintage.json`. The ratio is also held to at most 8.
- `ambient.tunedUnder` holds the sky the tints were tuned under. For `modern.json` it is `top [0.34, 0.4, 0.5]` and `ground [0.08, 0.065, 0.052]`, the values of `sky3D` today. For `vintage.json` it is the sky of `vintage-day.json`: `top [0.27, 0.56, 0.86]` and `ground [0, 0, 0]`.
- **Modern ships `follow: 1`.** The six Modern atmosphere files hold exactly the colours that `sky3D` writes (*measured*: `top` is `[0.34, 0.4, 0.5]` in `day`, `day-outdoors`, `dusk` and `rain` and `[0.19, 0.38, 0.76]` in `fog` and `night`, `ground` is `[0.08, 0.065, 0.052]` in all six, and `horizon` is `[0.44, 0.65, 0.98]` in all six, the clear colour of `skyClear3D`). So the ratio is 1 wherever `top` matches the branch that `sky3D` takes for that file's sun. The unit lists each stock file where it does not, and those frames move as the fix of P3.
- **Vintage ships `follow: 0`** (`D8`). Its five files have five skies, and its `skyLight` is already multiplied by the atmosphere's `daylight`. Following the sky as well would tint each mood twice and move every Vintage frame that is not `vintage-day`. The path is there and the editor shows the slider.
- `skyColour(direction, air, style)` moves to `shaders/shared/sky.ts` and is the one function for the analytic sky: the fill of the sky cube on the processor has the same formula in `modern/sky/sky.ts`, and a test compares the two at 64 directions.
- **The curve of the sky.** `sky3D` shapes its gradient and its sun with six more numbers: `4` and `2` (how roughness spreads the horizon), `5` (how fast the horizon band falls off), `0.04` (the width of the step from ground to sky), and `0.003` and `0.008` (the width and the gain of the glow round the sun). They become `style.sky.curve`, tagged `advanced`.
- **The grade of the clear colour is that of core.** On the Low tier `skyClear3D` grades the clear colour on the processor with a copy of `tone()` of `packages/core/src/render/shaders/colour.ts`: the warmth `0.36`, the tint `0.28`, the pivot `0.68` and the detail `1.8` (lines 20 to 26 there), the key `0.18`, and the five numbers of the ACES fit (lines 53 and 54). If a style could change the copy alone, the sky would be graded differently from the scene in front of it. So they are not fields. `LP-1b` names them once, as `gradeCurve` in `packages/core/src/colour/colour.ts` beside `brightness`, and both `tone()` and `skyClear3D` read that one object. No shader output changes, because the numbers are the same. This adds one export to core (`D19`).
- **Fault P15.** `modern/post/grade.ts:38` writes `fog.density × exp(fog.height × fog.falloff)` where it writes `fog.density`. `heightFog` then takes its base at `fog.height` with no new uniform, because `exp(-(y - h) f) = exp(-y f) × exp(h f)`. All six Modern files hold `height: 0`, so the factor is 1 and every stock frame holds. The Vintage haze has no height, on purpose (section 2.3).

### 4.3 The light key, and a blend of two (`LP-1c`)

Fault P4. `FrameLook3D.key` is a name or `{ from, to, mix }` (*measured*, `look/adapter.ts:33-35`). Modern drops it.

- `modern/look/look.ts` `configure(frame)` keeps `frame.key`.
- `probeBinding3D(field, key)` takes it. The function already runs on the processor at every tier: it sums the eight nearest probes into the figure's rows by weight (*measured*, `modern/baked-light/field.ts:18-42`). A blend is two more lines of the same sum: each coefficient is `mix(from, to, mix)`. No tier binds a second set, no shader changes, and the cost is one more read of eight probes for a figure while a blend runs.
- `corridorLightmap(field, key)` passes it to `irradianceAt`, which already takes a name or a blend (`light/field.ts:102-106`). The strip is built again when the key changes, and during a blend when `mix` moves by more than 1/64.
- `modern/surface/scene.ts:56` passes the key to `irradianceAt` too.
- A name that the field does not hold falls back to `day`, then to `sunKeys[0]`, and the trace names the fallback.
- `regionLightmaps` is left alone. It picks a picture by `mesh.lightmapRegion`, not by key (section 1.3).
- **No stock frame moves.** The six Modern files name no `lightKey`, so the key is empty and falls back to `day`, the constant of today. A project atmosphere with a `lightKey` now gets its baked light under Modern, as it does under Vintage.

---

## 5. Bucket 1: natural bay water

### 5.1 `waterStyle3D`

One schema for every look and tier. Where one name of today covers two numbers, the field is an object. Every colour is linear RGB, as every colour of `atmosphere3D` is: the control is `vector3D` with the note `Linear RGB`, and no number here is an sRGB byte.

```ts
// packages/3d/src/water-style/schema.ts
const share01 = (label: string, note: Note = {}) =>
  field(share, { label, unit: 'share', control: 'slider', min: 0, max: 1, ...note })

export const waterStyle = z.strictObject({
  ...envelope('waterStyle3D', 1, id),
  shallowColour: colour('Shallow colour'),
  deepColour: colour('Deep colour'),
  clarity: metres('Depth at which the floor fades', 20),
  clarityTint: colour('Clarity of each colour'),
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
  flow: range('Flow', 'metrePerSecond', -4, 4),
  depth: metres('Depth where none is given', 20),
  basin: z.strictObject({
    material: field(z.string().min(1), { label: 'Rim material', control: 'reference', reference: 'material3D' }),
    floorReach: metres('Floor under the water', 2), innerFoot: metres('Inner foot', 2), innerTop: metres('Inner top', 2),
    outerTop: metres('Outer top', 2), outerFoot: metres('Outer foot', 2), rimRise: metres('Rim above the water', 2), bevelDrop: metres('Bevel', 1),
  }),
  detail,
})
```

The helpers are those of `look-style/fields.ts` (section 3.2). The fields above are shown. They are 43 floats, six of them colours (section 3.5). `detail` is the group of tuning numbers, each written with `tuning`, so the whole group is `advanced`. After `LP-2c` it holds these 28 floats, and no number of section 5.3 stays in a shader:

| Field of `detail` | Stock value | What it is |
| --- | --- | --- |
| `waveAngle` | `[0.64, 1.73]` | The direction of the first wave in radians, and the turn to the next |
| `waveNumber` | `[6, 5]` | The wave number of the first wave, and the step to the next |
| `shoreReach`, `shoreStart`, `shoreVisible` | `0.3`, `0.045`, `0.09` | How far outside the bounds the surface is tested, begins to rise, and is drawn |
| `rippleDrift` | `[0.35, 0.05]` | The speed of the ripples in still air, and what each metre a second of wind adds |
| `rippleSecond` | `{ scale: 2.6, speed: 1.7, weight: 0.5 }` | The second layer of ripples |
| `rippleCalm`, `rippleWind` | `0.35`, `8` | The share of ripple strength in still air, and the wind at which it is whole |
| `rippleFade`, `ringFade` | `[0.25, 0.5]`, `[0.25, 0.5]` | Cycles of the pattern in one pixel at which a normal starts to fade and is gone |
| `glintFootprint` | `0.5` | How wide the glint grows where the normal changes inside one pixel |
| `foamWarp`, `foamInner`, `foamPatch` | `1.6`, `0.2`, `[0.37, 0.5]` | The warp of the foam edge, its inner edge as a share of the width, and the scale and speed of the patches |
| `causticWarp`, `causticFocus`, `causticRain` | `28`, `12`, `0.7` | How waves bend the caustics, how sharp they are, and how much full rain dims them |
| `wetlineSmooth` | `0.35` | The share of its roughness that wet stone keeps |
| `leastOpacity` | `0.2` | The least share of the floor that the body of the water hides, on a tier with no refraction (section 5.3) |

The step `0.012` of the slope and the gravity `9.81` are not fields. They go to `constants.ts` as `Kernel` and `Physics`.

`Water` moves from `modern/water-low/pond.ts` to `water/body.ts` and gains one optional field:

```ts
export type Water = {
  bounds: readonly [number, number, number, number]
  height: number
  flow?: readonly [number, number]
  depth?: number
  /** The id of a stock or project `waterStyle3D`, or a parsed style. Left out, it is `bay`. */
  style?: string | WaterStyle
}
```

- **An id is resolved each frame.** `FrameLook3D.waters` holds the project's `waterStyle3D` files over the stock ones (section 3.3). A look reads `frame.waters.get(water.style ?? 'bay')` when `style` is a string, and throws on an id that neither holds, with the id in the message. So a body that names a project file follows that file when the editor changes it, with no option of the look set again. A parsed style is used as it is, for code that builds one.
- `flow` and `depth` left out are those of the style.
- `ModernLookOptions.water` and the new `VintageSettings.water` are the same field of the same type, so a game hands one body to both looks.
- **One file serves every look, and `style` is how one look differs.** The stock `bay` is tuned for all three programs. A game that wants calmer water under Vintage than under Modern, with weaker ripples or a wider glint against the coarse grid, passes `vintageLook` a body whose `style` names its own file and leaves the Modern body alone. No field of the style is split by look.

`basin(water, owner)` moves to `water/basin.ts` and builds its profile from the style:

```
[-floorReach, 0], [innerFoot, h + rimRise - bevelDrop], [innerTop, h + rimRise],
[outerTop, h + rimRise], [outerFoot, h + rimRise - bevelDrop], [outerFoot, 0]
```

With the stock values `0.24, 0.096, 0.12, 0.25, 0.27, 0.1, 0.02` that is the profile of `modern/post/basin.ts` today, point for point.

### 5.2 First the lift, with no picture moved (`LP-2a`)

`LP-2a` changes no formula. It moves every number of section 2.1 into the schema, and the shaders read slots. Because the two Modern paths disagree, the unit ships two stock files for its own lifetime:

- `water-style/bay.json` holds the numbers of `surface.ts`. High and Medium read it.
- `water-style/pond.json` holds the numbers of `waves.ts`. Low reads it.

The schema of `LP-2a` holds only what one of the two paths reads. `clarityTint`, `roughness`, `foam.strength`, `foam.scale`, `foam.breakup`, `caustics.strength`, `waveScale`, the two ripple fields and the two wet-edge fields arrive with their readers in `LP-2b`. Until then `detail` holds the numbers of today that the formulas of section 5.3 replace, exactly as the code has them:

| Field in `LP-2a` | `bay.json` | `pond.json` |
| --- | --- | --- |
| `shallowColour`, `deepColour` | `[0.09, 0.57, 0.53]`, `[0.005, 0.09, 0.18]` | `[0.15, 0.53, 0.51]`, `[0.01, 0.13, 0.21]` |
| `clarity` | `0.2` (`exp(-5 d)`) | `0.3333333333333333` (`exp(-3 d)`). The packer writes `1 / clarity`, which is 5 and 3 as 32-bit floats |
| `fresnel` | `{ base: 0.025, scale: 0.85 }` | `{ base: 0.04, scale: 0.8 }` |
| `glint` | `{ sharpness: 68, strength: 5 }` | `{ sharpness: 108, strength: 3 }` |
| `foam.colour`, `foam.width` | `[0.92, 0.92, 0.92]`, `0.12` | `[0.92, 0.92, 0.92]`, `0.06` |
| `detail.foamInner` | `0.025` | `0.01` |
| `detail.foamWobble` | `0.016` | `0.008` |
| `detail.foamWave` | `[54, 40]` | `[31, 23]` |
| `detail.reflection` | `[0.46, 0.71, 0.94]` | the same |
| `shoreFade` | `0.26` | `0.22` |
| `detail.lowWaves` | not read | directions `[0.8, 0.6]` and `[-0.6, 0.8]`, wave numbers `[6, 11]`, heights `[0.026, 0.014]` |
| `caustics`, `refraction`, `detail.causticWarp`, `detail.causticFocus`, the three shore numbers | colour `[0.36, 0.94, 0.83]`, scale `17`, depth fade `2`, `{ strength: 0.22, most: 0.06 }`, `28`, `12`, `0.3`, `0.045`, `0.09` | not read |
| `ambient`, `waveHeight`, `flow`, `depth`, `detail.waveAngle`, `detail.waveNumber`, `basin` | `[0.14, 0.2, 0.27]`, `0.155`, `[0.1, 0.04]`, `0.6`, `[0.64, 1.73]`, `[6, 5]`, the seven numbers and `stone` | the same |

`detail.foamWave` is the pair of frequencies inside the sine that wobbles the foam edge, in radians for each metre along x and z. Revision 1 called the first of them `foam.scale`. It is not that field: `foam.scale` is the cell size of the noise that breaks the foam from `LP-2b` on, and it has no value before then. `LP-2b` deletes `foamWobble`, `foamWave` and `reflection`, and gives `foamInner` its meaning of section 5.1. `LP-2c` deletes `lowWaves`.

Every Modern frame holds (section 1.4). `LP-2c` deletes `pond.json`, and from then on one file serves every tier. The file is scaffolding with a stated end, and the test `one water file` fails if it is still there after `LP-2c`.

### 5.3 The natural bay (`LP-2b` for High and Medium, `LP-2c` for Low)

The formulas live in `shaders/water/surface.ts`, and every water program calls them: `shaders/modern/water/surface.ts` on High and Medium, `pondColour` on Low, and `shaders/vintage/water/water.ts` (section 5.5). A program gives them its own inputs and takes back one colour, or on Low and under Vintage one colour with straight alpha: the colour of the surface alone, and the share of the picture that it covers. The slots of the style, the rows of `air`, the height of the rings and the fog of the look are all arguments, so the shared file imports none of them (section 3.7).

Inputs of every formula: the point `P` on the surface, the view direction `V` from the surface to the eye, the depth `d` of water along the view ray (from the scene depth on High and Medium, from `depth` and the distance to the shore on Low and under Vintage), the weather clock `t` of `air` (0 under "less motion"), the wind `W` in metres a second, the light `light = s.ambient + sun × sunHeight` of the water (`waterLight` today), and `s`, the style, with `s.detail` written `q`.

**Waves.** The sum of today, with two numbers lifted. `k = (q.waveNumber.x + q.waveNumber.y × i) × s.waveScale` and the amplitude is `s.waveHeight / k`, so the stock `waveHeight` is `0.155` and the stock `waveScale` is 1. The count is still `passes.waves`. Low and Vintage draw the first two waves of the same sum, which are the two of `pondWaves` today to two places (*measured*: the angles `0.64` and `2.37` give `(0.80, 0.60)` and `(-0.72, 0.70)`, and `0.155 / 6` and `0.155 / 11` give `0.026` and `0.014`). Within `s.shoreFade` of the shore the waves fade to nothing, as today.

**Fine ripples.** Two layers of gradient noise give a slope, not a height, so they cost no vertex. Each layer fades out where its pattern is smaller than a pixel, so far water and the coarse pixels of Vintage do not shimmer:

```
fade(f)  = 1 - smoothstep(q.rippleFade.x, q.rippleFade.y, f × max(fwidth(P.x), fwidth(P.z)))
drift    = normalize(W + flow) × (q.rippleDrift.x + q.rippleDrift.y × |W|)
f1, f2   = s.rippleScale, s.rippleScale × q.rippleSecond.scale
ripple   = ∇noise(P.xz × f1 - drift × t) × fade(f1)
         + ∇noise(P.xz × f2 - drift × t × q.rippleSecond.speed) × q.rippleSecond.weight × fade(f2)
N       += ripple × s.rippleStrength × (q.rippleCalm + (1 - q.rippleCalm) × saturate(|W| / q.rippleWind))
```

`f × fwidth(P)` is the number of cycles of the pattern that one pixel covers. With the stock `[0.25, 0.5]` a layer starts to fade at four pixels a cycle and is gone at two, the least that a pixel grid can show. In still air the ripples keep 35 % of their strength and drift with `flow`.

**Raindrop rings.** The function `rippleHeight` of M4A.0g (*from M4A*, `shaders/surface/puddles.ts`) is the one ring function. A cell of 0.6 m gets a drop each 1.25 s, with amplitude 0.004, wavelength 0.045 m and decay `exp(-3 age)`. Those numbers are the group `rings` of `lookStyle3D` (section 8.3), so a ring in a puddle and a ring on the bay are the same ring. The program of a look calls `rippleHeight` and hands the height to the shared formulas, which scale it on water:

```
active  = hash(cell) < air.rain                         // more rain, more cells with a drop
rings   = rippleHeight(P.xz, t) × active
        × (1 - smoothstep(q.ringFade.x, q.ringFade.y, max(fwidth(P.x), fwidth(P.z)) / rings.wavelength))
```

A ring is gone where its wavelength is under two pixels. `LP-2b` draws rings on all open water. The roof over them comes with `LP-3c` (section 6.3), which multiplies by `1 - sheltered(P, air.drift)` in the program of each look. So `LP-2b` needs neither the grid nor the drift.

**The reflection and the glint.** No colour of the sky is written in the shader.

```
R         = reflect(-V, N)
F         = s.fresnel.base + s.fresnel.scale × (1 - saturate(N · V))^5
mirror    = skyAt(R, s.roughness)
cap       = q.glintFootprint / max(dot(dFdx(N), dFdx(N)) + dot(dFdy(N), dFdy(N)), 0.000001)
sharpness = min(s.glint.sharpness, cap)
glint     = sun.radiance × sunVisibility × s.glint.strength × (sharpness + 2) / (s.glint.sharpness + 2)
            × saturate(R · L)^sharpness
```

- On High, Medium and Ultra `skyAt` reads the sky cube at the level of `s.roughness`. The cube is filled from `air.sky` since `LP-1b`.
- On Low and under Vintage `skyAt` is `skyColour(R, air, style)` of section 4.2, with the three colours of `air`.
- The mirror is sky radiance. It is no longer multiplied by the light of the surface, which is what made a night sky reflect blue.
- **The cap.** Where the normal turns far inside one pixel, a sharp glint lands on some pixels and misses their neighbours, and that is the sparkle that crawls. The cap lowers the exponent there, and the factor `(sharpness + 2) / (s.glint.sharpness + 2)` lowers the peak by as much as the lobe widens, so the glint keeps its light and loses its flicker. On flat water the cap is far above the style's value and nothing changes.
- Later, with `reflections: 'planar'`, M4B.5d puts its mirror picture in the place of `skyAt` (section 9.2).

**Depth.** The floor shows through shallow water and fades with depth. Each colour has a clarity of its own, so red goes first and the floor turns blue-green before it is gone:

```
seen    = exp(-d / (s.clarity × s.clarityTint))          // one value for each channel
seenY   = exp(-d / s.clarity)
body    = mix(s.deepColour, s.shallowColour, seenY) × light
water   = mix(body, refracted, seen)
```

`refracted` is the scene behind the surface, read at `uv + N.xz × min(d × s.refraction.strength, s.refraction.most)`. With `clarityTint` at `[1, 1, 1]` this is the formula of today. On Low and under Vintage there is no copy of the scene. The floor that is already in the picture stands in for `refracted`, and the blend does the mixing. The paragraph "Low and Vintage" below writes it out.

**Foam.** A band at the shore, broken by two patterns so that it never reads as a line:

```
edge    = d + (fbm(P.xz × s.foam.scale + flow × t) - 0.5) × s.foam.width × q.foamWarp
patch   = smoothstep(0.5 - 0.5 s.foam.breakup, 0.5 + 0.5 s.foam.breakup,
                     noise(P.xz × s.foam.scale × q.foamPatch.x - flow × t × q.foamPatch.y))
foam    = (1 - smoothstep(q.foamInner × s.foam.width, s.foam.width, edge)) × patch × s.foam.strength
```

With `breakup` at 0 the band is whole. Under "less motion" `t` is 0 and the foam stands.

**Caustics.** Light on the floor, tinted by the sun of the atmosphere and gone when the sun is. They are added to `refracted` before the depth formula, as today:

```
cell    = P_floor.xz × s.caustics.scale + wave.xz × q.causticWarp + t
focus   = |sin(cell.x + sin(cell.y)) + cos(cell.y + 0.4 sin(cell.x))|
caustic = s.caustics.colour × sunTint × sunVisibility × s.caustics.strength
          × exp(-q.causticFocus × focus - d × s.caustics.depthFade) × (1 - q.causticRain × air.rain)
```

`sunTint` is the sun's colour with its luminance divided out. `passes.caustics` still switches the term. The `0.4` inside `focus` is the shape of the pattern and goes to `constants.ts` as a `Kernel`.

**The whole surface, in this order, in every look.**

```
surface = mix(water, mirror, F) + glint
surface = mix(surface, s.foam.colour × light, foam)
colour  = fog(surface, P)
```

1. The body of the water and the mirror are mixed by the Fresnel term, and the glint is added on top.
2. Foam covers both. It is lit by the light of the water, not by the mirror, so foam under a dark sky is dark.
3. **The fog of the atmosphere comes last**, over water, mirror, glint and foam alike, so far water sinks into the fog as the land beside it does. `fog` is the fog of the look: `heightFog(film, surface, eye, P)` under Modern at every tier, and the haze of `vintageGrade` under Vintage. That is the order of today's `shadeWater` (section 2.1). Revision 1 did not write it.

**Low and Vintage: the same surface, with straight alpha.** These two programs cannot read `refracted`. The floor is in the picture already, and the blend puts the water over it. Revision 2 blended the whole surface at one opacity, `max(q.leastOpacity, 1 - seenY)`. At the shore `seenY` is near 1, so that opacity was `leastOpacity`, a fifth, and it scaled the foam, the mirror and the glint with the body. The foam lives at the shore, so it was drawn at a fifth of its weight. Only the body of the water should thin out there. So each term has its own weight in `lit`, the light that the surface adds, and the program divides that light by the alpha once, before the fog, the tone and the grade:

```
cover   = max(q.leastOpacity, 1 - seenY)                 // the share of the floor that the body hides
alpha   = 1 - (1 - foam) × (1 - F) × (1 - cover)
lit     = ((cover × (1 - F)) × body + F × mirror + glint) × (1 - foam) + foam × s.foam.colour × light
surface = lit / max(alpha, leastAlpha)                   // straight alpha, in linear light
colour  = fog(surface, P), then the tone or the grade of the look
out     = vec4(colour, alpha)
picture = alpha × colour + (1 - alpha) × picture         // the blend `over`
```

- **It is the surface above, not a second one.** Put `water = cover × body + (1 - cover) × floor` into the three lines of the whole surface and multiply out. The terms without `floor` are `lit`, and the factor of `floor` is `1 - alpha`. The blend multiplies `surface` by `alpha`, which gives `lit` back, and supplies the last term from the picture.
- **Only the body is scaled by the cover.** At the waterline `d` goes to 0 and `cover` is `leastOpacity`, so `cover × (1 - F) × body` is faint, and the floor shows through by `1 - alpha` and by nothing else. The mirror keeps its weight `F`, the glint is added whole, and the foam keeps its weight `foam`. Shore foam at `foam.strength: 0.8` is drawn at 0.8, where Revision 2 drew it at 0.16.
- **Why straight and not premultiplied.** Revision 3 handed `lit` on as a premultiplied colour and drew it with the blend `premultiplied`. Three facts of the base stand against that.
  - **The tone and the grade are not linear.** `surfaceResult` runs `heightFog` and then, without the feature `HDR`, `gradeFilter.tone` on each fragment (*measured*, `shaders/modern/forward/surface.ts:37-42`). `tone(alpha × c)` is not `alpha × tone(c)`, so thin water would get another colour than deep water of the same light. Under Vintage `vintageGrade` picks its low-sun tint by `smoothstep(0.065, 0.39, input.r)` and bends the top with a shoulder (*measured*, `shaders/vintage/light/light.ts:29-42`). Both would read the red of a colour that its alpha had already dimmed.
  - **The alpha of the picture is read.** The blend `over` multiplies the alpha of the picture by `1 - alpha`: its `blendSrcAlpha` is `ZeroFactor` and its `blendDstAlpha` is `OneMinusSrcAlphaFactor` (*measured*, `packages/core/src/render/programs/program.ts:180-185`). The Vintage picture is cleared to an alpha of 1 (`vintage/look/nodes.ts:66`), so that alpha is the share of the backdrop still uncovered, and the Vintage screen adds its backdrop by it where the owner is 0 (`shaders/vintage/screen/reconstruct.ts:10`). The blend `premultiplied` writes `alpha + (1 - alpha) × 1` there, which is 1, so the whole backdrop would be added on top of water that lies over open sky.
  - **A command says only whether it blends.** It holds `blend: boolean` (*measured*, `modern/pbr/vertices.ts:19`, `vintage/scene/scene.ts:17`), and both looks turn `true` into `over` (`modern/look/nodes.ts:180`, `vintage/look/nodes.ts:153`). A second blend would be a new field of both command types and a new branch in both look nodes.
- **So the surface goes the way of every fragment.** On Low `pondColour` returns `surface` and `alpha`, and `modernPond` hands both to `surfaceResult`, where it hands `float(1)` as the alpha today (*measured*, `shaders/modern/forward/scene.ts:171-178`). Under Vintage the program writes `vec4(vintageGrade(surface, …), alpha)`, as every see-through fragment of the scene does (`shaders/vintage/scene/scene.ts:58`). Both draws set `blend: true` and get `over`. The blend asks for no change in `core/render/programs`, `modern/pbr/vertices.ts`, `modern/look/nodes.ts` or `vintage/scene/scene.ts`.
- **The fog.** `fog(surface, P)` is `mix(fogColour, surface, clear)`. `clear` is the share of light that the fog of the look lets through from `P` to the eye, and `fogColour` is its colour: `exp(-optical)` and the fog colour of `heightFog` under Modern, `1 - haze` and the horizon colour inside `vintageGrade` under Vintage. Multiplied by `alpha` in the blend it is `lit × clear + fogColour × (1 - clear) × alpha`. The fog that is added is weighted by `alpha`, because the floor behind carries its own fog already and shows through by `1 - alpha`. Where the water is deep `alpha` is 1 and the line is `fog(surface, P)`, so far water sinks into the fog as on High. Up to the fog the picture is the surface above, term for term.
- **The tone and the grade come before the blend.** The pond is drawn when `passes.refraction` is off, and the stock Low tier has `passes.hdr` off as well (*measured*, `appearance/passes.ts:22-23`). `surfaceResult` then tones the fogged surface, and under Vintage `vintageGrade` grades it whole, with its haze, its low-sun tint and its shoulder. The blend mixes two display colours, the water and the floor that is already toned in the picture, as it does for every see-through draw of those two programs. A project that turns `refraction` off and keeps `hdr` on gets the linear branch of `surfaceResult`, and there `alpha × colour` is the light of the premultiplied form, term for term.
- **A glint on thin water rolls off.** `surface` holds `glint / alpha`, and on thin water `alpha` is small, so that term can be far above 1. `tone()` ends in a clamp to 0 and 1 (*measured*, `packages/core/src/render/shaders/colour.ts:67`), and the seven physical presets take the tone map `ACES`, which bends toward white before the clamp. The shoulder of `vintageGrade` keeps every peak under 0.995 (*inferred* from its formula: a peak `top` above 0.85 leaves as `0.85 + 0.145 × s / (s + 0.145)` with `s = top - 0.85`). So a glint on thin water is at most `alpha` of display white over the floor, it rolls off with no hard edge, and every value is a number. High and Medium draw the water opaque into the linear scene picture, and their glint goes into bloom unclamped, as before.
- **`alpha` can be 0.** The editor allows `leastOpacity: 0` and `fresnel.base: 0`. Seen straight down at the waterline with no foam, `cover`, `F` and `foam` are then all 0 and so is `alpha`, and `lit / alpha` would be `0 / 0`, or a glint divided by zero. `leastAlpha` is the floor of that division: `0.0001`, a `Precision` export of `shaders/water/constants.ts` that `LP-2c` adds. It is under `0.001` and passes the guard by rule (section 3.4), and it is named all the same, as the floor of the outline is (section 8.6). `alpha / max(alpha, leastAlpha)` is never above 1, so the floor can only dim a fragment, and only one whose alpha is under it. Such a fragment adds less than a thirtieth of one step of 255 after a tone, so the floor is not seen.
- **The draw.** Both draws come after the solid meshes and set `blend: true`. A draw that blends is tested against depth and writes none (*measured*, `packages/core/src/render/programs/program.ts:71`). The pond of the Low tier is an opaque draw today (`blend: false`, `modern/surface/scene.ts:84`), and `LP-2c` turns that one word. `alpha` is never under `cover`, so the surface is never more see-through than `1 - leastOpacity`.
- **What differs from High and Medium, and is meant.** The floor is not bent by refraction, it carries no caustic, and it fades by `seenY` in every channel and not by `seen`. Those three need the copy of the scene. A fourth follows from the tone before the blend: a glint on thin water is held to its `alpha`.

**The wet edge.** The stone at the water is darker and smoother. The opaque surface shader of both looks calls one function, `wetline`, in `shaders/water/wetline.ts`:

```
inside  = the point is within the bounds, grown by the outer foot of the rim
above   = P.y - waterHeight
wet     = inside × (1 - smoothstep(0, s.wetlineHeight, above)) × s.wetlineDarkening
albedo ×= 1 - wet
rough   = mix(rough, q.wetlineSmooth × rough, wet × step(0, above))
```

- **Stone under the water is wet, and that is meant.** Below the waterline `above` is negative, so `wet` is whole: every point of the rim and the floor inside the bounds is darker by `wetlineDarkening`, at any depth. Wet stone is darker than dry stone whether the water over it is a film or a metre, and a band that ended under the surface would draw a pale line there (`D18`).
- **The smoothing stops at the waterline.** A smoother floor under water would give a sharper highlight to a surface that the water above already reflects for. So roughness changes only above the line, in the band of `wetlineHeight`.
- It is compiled only into a program whose scene has water (the feature `WATER`), so a scene with none has the programs of today.

### 5.4 The stock file after `LP-2c`

*Planned.* Every colour is linear RGB. The first column is today's High and Medium value, which `LP-2a` writes. The second is where `LP-2b` starts. The unit tunes the second column under its independent review and records the values it lands on. A value that the review changes is a change of JSON alone.

| Field | `LP-2a` (today) | `LP-2b` starts from | Why it changes |
| --- | --- | --- | --- |
| `shallowColour` | `[0.09, 0.57, 0.53]` | `[0.05, 0.22, 0.2]` | Today's value is the teal of a tiled pool. A bay is darker and far less saturated |
| `deepColour` | `[0.005, 0.09, 0.18]` | `[0.012, 0.1, 0.17]` | Kept close |
| `clarity` | `0.2` | `0.6` | The floor shows further down |
| `clarityTint` | added by `LP-2b` | `[0.7, 1, 1.15]` | Red fades first |
| `ambient` | `[0.14, 0.2, 0.27]` | the same | |
| `fresnel` | `{ base: 0.025, scale: 0.85 }` | `{ base: 0.02, scale: 0.98 }` | The reflectance of water |
| `roughness` | added by `LP-2b` | `0.08` | Softens the mirror a little |
| `glint` | `{ sharpness: 68, strength: 5 }` | `{ sharpness: 180, strength: 6 }` | A smaller, brighter sun path. The cap of section 5.3 widens it where it would sparkle |
| `refraction` | `{ strength: 0.22, most: 0.06 }` | the same | |
| `foam` | colour `[0.92, 0.92, 0.92]`, width `0.12` | width `0.16`, and new: strength `0.8`, scale `7`, breakup `0.6` | Broken, not a line |
| `caustics` | colour `[0.36, 0.94, 0.83]`, scale `17`, depth fade `2` | colour `[1, 1, 1]`, and new: strength `0.35` | Tinted by the sun, subtle |
| `waveHeight` | `0.155` | the same, and new: `waveScale` `1` | |
| `rippleStrength`, `rippleScale` | added by `LP-2b` | `0.12`, `9` | |
| `shoreFade` | `0.26` | the same | |
| `wetlineDarkening`, `wetlineHeight` | added by `LP-2b` | `0.3`, `0.05` | |
| `flow`, `depth` | `[0.1, 0.04]`, `0.6` | the same | |
| `basin` | the seven numbers of section 5.1 and `stone` | the same | |

**What the review of `LP-2b` and `LP-2c` must find.** The reviewer answers each line with yes or no, and a no sends the unit back to its JSON.

1. **Not pool teal.** Open water under Day reads as the water of a bay or a harbour. As a check that a test can run before a person looks: the mean of the open-water pixels at the station Bay under Day, away from the shore band and the glint, has a saturation under 0.45 in HSV and a green channel no more than a tenth above its blue.
2. The mirror follows the sky in all five moods, and the water at Night is not blue.
3. The foam reads as broken patches along the shore, not as a line and not as a white ring.
4. The floor shows at the shore and is gone toward the middle, with no band where it ends.
5. The glint is a path toward the sun, not a field of single bright pixels, in all eight frames of the strip.
6. The stone at the waterline is darker, and the pool floor does not look dirty.

### 5.5 Water under Vintage (`LP-2d`)

- **What is drawn.** The grid of 48 by 48 cells that the Low tier draws (`pond3D`, moved to `water/body.ts`), with the first two waves of the sum. It is a see-through draw of the Vintage scene node, after the solid meshes, tested against depth and writing none, with the blend `over`. `vintage/look/nodes.ts:153` gives every see-through command that blend today (*measured*), so the water is one more command with `blend: true`. The alpha of the picture stays the share of the backdrop still uncovered, which the screen reads (section 5.3).
- **How it is shaded.** `shaders/vintage/water/water.ts` calls the formulas of `shaders/water/surface.ts` with the Vintage inputs: `light` is `illuminate` of the retro light, `skyAt` is `skyColour` with `air`, there is no refraction and no caustic, and the fog is the haze of `vintageGrade`. The surface is written with straight alpha, as section 5.3 has it for Low and Vintage: the cover `max(q.leastOpacity, 1 - seenY)` thins the body of the water alone, and the mirror, the glint and the foam keep their full weight in `lit`. `surface = lit / max(alpha, leastAlpha)` then goes through `vintageGrade` whole, with its haze, its low-sun tint and its shoulder, and the blend weights the result by `alpha`. So foam at the shore is never faded with the water under it, and the grade reads the colour of the water and not a colour that its alpha has dimmed. Foam, rings, ripples, the glint and the wet edge are the same functions.
- **What makes it Vintage.** Nothing in the water shader. The picture then goes through the Vintage screen as every other pixel does: the grid of lines, the palette and the dither.
- **Why it does not shimmer.** A Vintage pixel is several pixels of the screen, and the palette and the dither turn a small change of colour into a flip of a whole pixel. Ripples and a sharp glint would flip pixels in still water. The two fades and the cap of section 5.3 are measured in the pixels of the picture the water is drawn into, which under Vintage is the coarse one. So the fine layer of ripples is already gone at a distance where Modern still shows it, and the glint is as wide as the coarse grid can hold. `LP-2d` holds this with a count of flips (section 10.4).
- **If a game wants it calmer still,** it gives the Vintage body a style of its own (section 5.1).
- **The example.** `packages/examples-3d/modern/src/main.ts` passes its `water` to `vintageLook` as well. The stone rim holds water under both looks.

### 5.6 Waves, caustics and styles after the gate

- **Waves.** Follow `realistic-water` in [dxu/wobble-fx](https://github.com/dxu/wobble-fx). The CPU and GPU evaluate each cell and its eight neighbours with the same nine-point stencil. At each tick the CPU answers buoyancy, wake and shore queries deterministically, without a GPU readback. The shader uses the same wave heights for surface normals and, as in `wave-light`, to focus sunlight.
- **Caustics.** On Modern High and Medium, replace the sine and cosine net in `packages/3d/src/shaders/modern/water/surface.ts:79-82` and the `focus` formula of section 5.3. Adapt Yuksel and Keyser's [*Fast Real-Time Caustics from Height Fields*](https://www.cemyuksel.com/research/heightfield_caustics/) (2009). Two separable passes, one along each axis of the wave heightfield, focus sunlight into sharp lines on the bay floor without GPU atomics on WebGPU or WebGL2. Keep the sun tint, depth fade and rain dimming of section 5.3.
- **One style schema.** As in `stylized-water` in [dxu/wobble-fx](https://github.com/dxu/wobble-fx/tree/main/stylized-water), a few JSON values distinguish stylised water from the natural bay. Both use `waterStyle3D` for wave scale and steepness, shore foam threshold and width, depth absorption tint, caustic sharpness and strength, Fresnel reflection and specular glint.

---

## 6. Bucket 2: falling rain

### 6.1 One rain for both looks (`LP-3a`)

`shaders/vintage/scene/rain.ts` moves to `shaders/weather/rain.ts` and `vintage/scene/rain.ts` to `weather/rain.ts`. The program reads the group `rain` of the style and the block `air`, and no longer a row of the Vintage scene. This is the one definition of a streak. Section 6.2 adds where Modern draws it and nothing else.

**What the shader is handed.** `shaders/weather` may import its own folder, `shaders/shared` and `shaders/shelter`, and nothing more (section 3.7). So `shaders/weather/rain.ts` imports neither `shaders/style` nor the fog of a look. Its builder takes both as arguments from `weather/rain.ts`: `rain`, the slots of the group `rain`, which the processor module cuts from `slots(places)` of `shaders/style/slots.ts`, and `fogClear(position)`, a callback that returns `clear` of the formula below. `weather/rain.ts` takes that callback from the look that draws. Modern hands it the `exp(-optical)` of `heightFog`, and Vintage the `1 - haze` of `vintageGrade`. `shaders/water/surface.ts` gets its inputs the same way (section 5.3).

**What `weather/rain.ts` returns.** `vintage/scene/rain.ts` returns a `Command3D` and fills `uniforms3D()`, both imported from `vintage/scene/scene.ts` (*measured*, line 4). `weather` stands before every folder of `vintage/` in `modules.json`, and `tests/module-graph.test.ts` fails an import of a later module (section 2.6). The streak no longer reads a row of the Vintage scene, so `weather/rain.ts` has no use for `uniforms3D`. It drops the import and returns plain data: the program, the list of seeds and `count`. `vintage/look/nodes.ts` makes its `Command3D` from that, and the node `rain` of section 6.2 makes the Modern draw.

```
count     = ceil(style.rain.density × air.rain)        // the first `count` seeds of one fixed list
fall      = style.rain.speed + style.rain.speedSpread × seed.w                // heights each second
drift     = W.xz × style.rain.windSlant / (fall × style.rain.height)          // metres sideways for each metre down
ground    = eye.xz + (fract(seed.xz - eye.xz / span) - 0.5) × span
phase     = seed.y - eye.y / height - t × fall
y         = eye.y + (fract(phase) - 0.5) × height
streak    = normalize(vec3(-drift.x, 1, -drift.y))
foot      = (ground.x, y, ground.y) + (drift.x, 0, drift.y) × (eye.y - y)
position  = foot + streak × tip × style.rain.streakLength
```

**The width.** A streak is a quad of two ends, widened on the screen.

```
axis      = the direction on the screen from the foot to the head, with the shape of the picture divided out
side      = drift is zero ? (1, 0) : (axis.y, -axis.x)                        // across the streak
basis     = mix(air.size.x, min(air.size.x, air.size.y), style.rain.shortSide) // pixels
wanted    = style.rain.streakWidth × basis / 2                                // pixels
drawn     = max(wanted, style.rain.leastWidth)                                // pixels
clip.xy  += side × corner.x × drawn × (2 / air.size) × clip.w
```

- **Today** the quad is widened along clip `+x` by `0.003 × clip.w` (section 2.2). `side` is `(1, 0)` whenever the drift is zero, chosen by the uniform and not by a tolerance. With `shortSide` at 0 the basis is `air.size.x`, and `drawn × 2 / air.size.x` is then `streakWidth`. So with no wind, and with `shortSide` and `leastWidth` at 0, the Vintage program computes what it computes today.
- **The shorter side.** A share of the width gives one phone two rains: at `0.003` a streak is 0.59 px wide at 390 × 844 and 1.27 px at 844 × 390, the same device turned. With `shortSide` at 1 the basis is `min(air.size.x, air.size.y)`, so the width in pixels is the same in both orientations and follows the size of the device and not its shape. Modern ships 1. Vintage ships 0, because its approved frames have the width of today, and the shorter side would thin every landscape frame of `vintage-rain` by the ratio of the sides. It is one more slider that a Vintage project may raise.
- **With wind** the streak leans, and a quad widened along `+x` would grow thinner the more it leans. `side` is then at a right angle to the streak on the screen, so the width is the width across it at any slant.
- **The floor.** `streakWidth` is a share of the picture, so a small picture gets a narrow streak: the Modern `0.0025` of the shorter side is 0.9 px at 1280 × 720 and 0.49 px at 390 × 844 and at 844 × 390, which a rasteriser draws as broken dots. `leastWidth` holds the quad to one pixel of the picture it is drawn into. A streak that the floor widens is dimmed by `wanted / drawn`, so it covers what it would have covered and the rain is no heavier on a phone.
- **A streak of no width.** The editor allows `streakWidth: 0` and `leastWidth: 0`. Then `wanted` and `drawn` are both 0, and `wanted / drawn` would be `0 / 0`, which is not a number, in a program that Modern draws into the picture that bloom and temporal anti-aliasing read. So the opacity divides by `max(drawn, leastDrawn)`. `leastDrawn` is `0.0001` of a pixel, a `Precision` export of the new `shaders/weather/constants.ts`, named as `leastAlpha` of section 5.3 is. With `wanted` at 0 the factor is 0 and the streak is not seen, whatever `leastWidth` is. Above the floor the factor is `wanted / drawn` as before.
- The switch of `side` at a wind of exactly zero is a step: a streak at the edge of a wide picture is widened along a line a few degrees off the one that the faintest wind gives it. It changes the width of a streak by the cosine of that angle and is recorded in section 12.3 with its bound.

**The colour and the opacity.**

```
skyLight  = air.sky.horizon × air.skyLevel                                    // linear radiance, as the look lights with it
lit       = skyLight + vec3(max(0, style.rain.nightFloor - luminance(skyLight)))
colour    = style.rain.colour × mix(vec3(1), lit, style.rain.skyTint)
clear     = the share of light that the fog of the look lets through from `position` to the eye
opacity   = (style.rain.opacity - style.rain.tailFade × tip)
            × smoothstep(nearFade.x, nearFade.y, depth)
            × mix(1, clear, style.rain.fogFade)
            × wanted / max(drawn, leastDrawn)
discard when sheltered(position, air.drift)
```

- **One formula for the colour.** With `skyTint` at 0 the colour is `style.rain.colour`, which is Vintage today. With `skyTint` at 1 it is the colour times the light of the sky at the horizon, so a streak is radiance: it is as bright as the sky behind it allows, and exposure, tone and bloom treat it as they treat that sky. Revision 1 gave two definitions, a tint with the luminance divided out in this section and a product with the radiance in the next. This is the second, and the only one.
- **A floor for night.** Under a sky near black the product would be black, and night rain would vanish. `nightFloor` is the least luminance that `lit` may have. What is missing is added as grey, so a dark sky keeps its hue and a black one gives a faint grey streak. Lamp light on a streak is left out (section 1.3), and the floor is what shows rain at night until then.
- **Fog.** `clear` is `exp(-optical)` of `heightFog` under Modern and `1 - haze` of `vintageGrade` under Vintage, at the streak's own point. A far streak then fades into the fog with the wall behind it, where today it is drawn on top of the fog at full strength.
- **The amount is continuous.** The seeds are one list made once from the seed `12851`. More rain draws a longer prefix of it, so a streak that is there at `rain: 0.4` is in the same place at `rain: 0.5`. A rain of `0.01` draws 31 of the 3,100 streaks under Vintage. The list is rebuilt when `density` changes, and the draw is skipped when `count` is 0.
- **No switch on `rain > 0` is left under Vintage.** The scene row `rain` of `vintage/figures/order.ts:78` leaves with this unit. Its one reader is the puddle branch (section 2.2), which M4A.0g replaces by `puddleMask` with `grown` (*from M4A*). `grown` rises over 90 s and falls over 240 s, so a puddle grows with the rain and never appears at once. Whatever test of `rain` M4A.0g leaves there becomes a read of `air.grown`. The backdrop needs no change: its row holds `-1` under a low sun and is read by its sign alone (section 2.2), so it never moved with rain. `LP-3a` writes that float as `-1` or `0` and no longer as `Number(rain > 0)`.
- **Wind.** `W` is `wind.speed` along `wind.direction`. A drop moves downwind as it falls, and the upper end of its streak lies upwind. Its lean from the vertical is `atan(|W| × windSlant / (fall × height))`, because `fall × height` is its speed in metres a second. With `wind.speed` at 0, `drift` is zero, `streak` is straight up, and every term is that of today.
- **Less motion.** `t` is 0. The streaks stand where they are, as today.
- **Shelter.** One call, with the drift of section 4.1.

The stock values. The first seven fields are shown, and the rest are `advanced`.

| Field | `vintage.json` (today's numbers) | `modern.json` (*planned*) |
| --- | --- | --- |
| `colour` | `[0.63, 0.82, 1]` | `[0.78, 0.86, 0.95]` |
| `skyTint` | `0` | `1` |
| `opacity` | `0.32` | `0.2` |
| `streakLength` | `0.15` | `0.28` |
| `streakWidth` | `0.003` | `0.0025` |
| `density` | `3100` | `4200` |
| `windSlant` | `1` | `1` |
| `tailFade` | `0.23` | `0.14` |
| `speed`, `speedSpread` | `0.858`, `0.21` | the same |
| `span`, `height` | `18`, `10` | the same |
| `nearFade` | `[0.45, 1.6]` | the same |
| `leastWidth` | `0` | `1` |
| `shortSide` | `0` | `1` |
| `nightFloor` | `0` | `0.05` |
| `fogFade` | `0` | `1` |

The Modern `streakWidth` is the width of Revision 2 in the new measure. Revision 2 had `0.0014` of the width, which is 0.9 px at 1280 × 720. `0.0025` of the shorter side is the same 0.9 px there.

**Vintage holds.** At `rain: 1` and no wind the Vintage program computes what it computes today, from uniforms: `side` is `(1, 0)`, the basis is `air.size.x`, `drawn` is `wanted` and far above `leastDrawn` (1.92 px at 1280 wide), so the factor `wanted / max(drawn, leastDrawn)` is 1, `lit` is unread, and the fog factor is `mix(1, clear, 0)`. `vintage-rain` frames hold, by section 1.4. The four zeros of the advanced rows are the four places where Modern differs, and each is a slider that a Vintage project may raise.

### 6.2 Rain under Modern (`LP-3b`)

- The node `rain` draws the program of section 6.1 into the scene picture. On the Low tier it follows `forward`. On the other tiers it follows `late-cards` (*from M4A*, M4A.0o), so it is inside the scene picture and passes through tone, bloom and every filter, tested against the depth of the scene and writing none.
- A frame with `air.rain` at 0 skips the node, and the trace says `no rain`. Every Modern frame that is not rain is equal byte for byte.
- The colour is that of section 6.1 with the values of `modern.json`. This section defines no other.
- **The tint is a line of the review.** With the planned values a Modern streak has the chroma `rain.colour × sky.horizon` under every stock sky: `[0.78, 0.86, 0.95] × [0.44, 0.65, 0.98]` is `[0.34, 0.56, 0.93]` (*inferred*, before tone). That is a saturation of 0.63 in HSV, and it is close to the blue pixel streak that `D12` names as the cost of the other answer. So the unit does not take the starting values as landed. Its review answers one more line with yes or no: rain reads as pale streaks that take a little of the sky, and not as blue lines. As a check that a test can run before a person looks: the linear streak colour, which is `colour` of section 6.1, `style.rain.colour × mix(vec3(1), lit, style.rain.skyTint)`, has a saturation under 0.45 in HSV under Day. **It is measured before exposure and `tone()`**, in the linear space of the 0.63 above. A test computes it from `modern.json` and the atmosphere of Day. On each tier that keeps a linear scene picture (the feature `HDR`) it is also read from that picture, in a fixture that draws the rain of Day over black with no fog: a streak pixel there is `colour × opacity`, and a scale of all three channels leaves the saturation alone. No stock sky is more saturated than Day: all six hold the same horizon, the level of a sky scales the three channels alike, and the night floor adds grey. Revision 3 measured the streak pixels after tone. A tone curve pulls a bright colour toward white, and a display transfer near a power of 1/2.2 alone takes the 0.63 to about 0.37 (*inferred*), so the starting values could have passed there unchanged and the check would have tuned nothing. In linear light they fail at 0.63, so the unit must lower `skyTint` or move `colour` away from blue until the bound holds. That is a change of `modern.json` alone, and the values it lands on go to the batch of section 12.3.
- **Night.** All six Modern skies hold the horizon `[0.44, 0.65, 0.98]`, and `night` has `sun.ambient` at `0.26` (*measured*), so `skyLight` at Night has a luminance near 0.16 and the floor of `0.05` is not reached. It is there for a project sky that is darker. The unit holds both cases with a count: at Night, and under a fixture sky of black, the streak pixels differ from the same frame at `rain: 0` by at least 2 steps of 255 on average after tone, at every tier and at 390 × 844.
- Under temporal anti-aliasing a thin streak with no motion vector may smear. That reads as rain, but the unit measures it: a streak may not leave a trail longer than three times its length. If it does, the node moves after `temporal-aa` (risk K6).
- Every Modern frame of the `rain` atmosphere moves. That is the point of the unit.

### 6.3 Rings and puddles stop at a roof under both looks (`LP-3c`)

- Vintage puddles already ask `sheltered` (`shaders/vintage/scene/finish.ts:70`). M4A.0g moves the puddle to `shaders/surface/puddles.ts` for both lights (*from M4A*). Under Modern nothing can answer, because no program has the grid.
- `LP-3c` binds the grid that `LP-1a` builds to the Modern forward program and to every water program: the two of Modern and the one of Vintage. That is one sampler more in each (risk K4).
- **The roof is multiplied in by the shader of the look, not by the shared function.** `shaders/modern/forward/scene.ts`, `shaders/vintage/scene/finish.ts` and the three water shaders multiply the puddle mask and the ring height by `1 - sheltered(P, air.drift)`. `shaders/surface` and `shaders/water` stay free of `shaders/shelter` (section 3.7).
- The tests draw the fixture `eave` of `LP-1a` and read pixels on both sides of the dry line, for puddles and for rings, under both looks.
- Modern rain frames with a roof move: the floor under it is dry. Vintage water under a roof moves: its rings stop.

---

## 7. Bucket 3: the faults of parity

One subsection for each fault of section 2.3, in the order of the units.

### 7.1 P1, the cone under Modern (`LP-4a`)

The cone is already in the shared lamp row (`shaders/shared/lamps.ts:16`, row 2: the axis times `2 + inner`, and `outer` in `w`, packed at `light/lamps.ts:119-122`), and M4A.0's contract C7 says the retro loop alone reads it. The fade of `lampLight` (`shaders/vintage/light/light.ts:47-50`) moves to `shaders/shared/lamps.ts` as `coneFade(cone, toLamp)`, and both loops call it:

```
axis     = length(cone.xyz)
coneFade = axis > 0
           ? smoothstep(cone.w, max(cone.w + 0.00001, axis - 2), dot(cone.xyz, -toLamp) / axis)
           : 1
```

- **A lamp that is not a spot has a cone of zero.** Its row holds the axis `(0, 0, 0)` and `inner` and `outer` at 0 (*measured*, `light/lamps.ts:56-57`). Dividing by its length gives no number, and a light of no number blackens every pixel it reaches. So the function tests the length first and returns 1, as the Vintage loop does today with its `If(axis.greaterThan(0))`. Revision 1 wrote `normalize(cone.xyz)` with no such test.
- **The fade is squared in both looks.** Vintage multiplies the fade into `falloff` and then lights with `falloff × falloff`, so the edge of its cone falls as the square of the smoothstep. Modern multiplies its lamp by `coneFade × coneFade`. The two discs then have one edge profile and not only one radius (`D17`). The Vintage loop also uses `falloff` once more inside its knee term, and that stays where it is: the knee is a term of the retro light alone.
- Vintage frames hold: the function is the code of today, moved.
- Every Modern frame with a `spot` lamp moves. This is the first half of M4B.5a, taken early (section 9.2 and `D3`).

### 7.2 P2, walls and doors under Modern (`LP-4b`)

`localLights` multiplies the light of a lamp **that has no shadow slot** by `1 - blocked(record, enabled, lamp.position, P)`. A lamp with a shadow slot keeps its shadow map and is not tested twice.

- One line joins `PassSettings`: `lampBlocking: boolean`, `true` at every level of every stock preset (`D7`). Vintage reads the same line, so both looks can turn it off, and with it on Vintage is what it is today.
- A scene opts in by having a grid (section 4.1). Without one the loop has no test, by the feature `SHELTER`.
- Cost. `blocked` walks the doors and the walls of the cells along the ray. The unit measures the Low tier with 4 lamps on the reference phone and the High tier with 64, and reports both. If Low loses more than 0.5 ms, the stock line is `false` at `low` (risk K5).
- Modern frames with a lamp behind a wall or a closed door move.

### 7.3 P3, P4 and P15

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

- **Gains.** `vintage/settings/adapter.ts` multiplies a lamp by `gains.exterior` or `gains.interior` after its `lamp` field (`exterior`, `interior` or `none`), as `modern/lights/lights.ts` does, and the halo by `gains.bloom`. The five Vintage files hold 1 for all three (*measured*), so they hold. The example's hand-written workaround leaves in the same commit, or the gain would apply twice.
- **Tone map.** `vintage/screen/screen.ts:16` writes the index of `look.toneMap` where it writes `-1`. That is the whole fix. The Vintage screen shader already hands its film rows to `tone()` of core (`shaders/vintage/screen/screen.ts:69`), which reads that slot, so no shader changes. `vintage.json` says `none`, so it holds.
- **Kelvin.** `lightColour(light, 'vintage')` applies `temperature(kelvin)^2.2` when the light names a `kelvin`. No Vintage file names one.
- **The sun.** Each `vintage-*.json` gains the `sun` that `vintage/light/sun.ts:38-41` writes today, and the three fallbacks in code are deleted:

  ```json
  "sun": { "type": "sun", "id": "sun", "colour": "#ffebcc", "linearColour": [1, 0.92, 0.8],
           "direction3D": { "x": -0.58, "y": 0.76, "z": 0.45 }, "lux": 43000, "shadowRadius": 8 }
  ```

  The path is `vintageSun` (`vintage/settings/lights.ts:4-12`): the strength is `lux / 100000`, which is `0.43`. The tint is `linearColour`, which is `[1, 0.92, 0.8]`. The radius is passed on only when the block names it, so the block names `8`. Without that line the deleted `?? 8` of `sun.ts:39` would leave the shadow matrix with no radius. The unit's first commit proves the three numbers through that path. If one differs, the block is changed until they are equal, never the frame. An atmosphere with no `sun` then has no sun under Vintage, as under Modern.
- **One more copy of the fallback.** `vintage/look/inspect.ts:87` counts the lights of an inspection picture with `Number((settings.sun?.strength ?? 0.43) > 0)` (*measured*), so it counts a sun where the settings name none. `LP-4e` deletes that `?? 0.43` with the others, and a scene with no `sun` counts no sun, which is what is drawn from then on. An inspection under a stock Vintage atmosphere counts what it counts today, because the file now names its sun (*inferred*, and shown by the unit).
- `blendAtmosphere` keeps its own `?? 8` (`appearance/weather.ts:86`). It is the radius of a sun that names none when two suns are mixed, an integer of the processor that the guard passes, and it is listed in `values.md`.
- **What moves.** No stock Vintage frame. A Modern atmosphere shown under the retro light moves, because its gains and its kelvin are now read. The mixes of M4A.0q2 that show one are recorded again.

### 7.7 P10 and P13, metal and the figure rim (`LP-4f`)

- **Metal under Vintage.** `vintage/materials/resources.ts` packs `metallic`. The retro surface has no specular lobe to give it to, so metal does two things there, both in the group `surfaces` of `vintage.json`: the diffuse colour is scaled by `1 - metalDiffuse × metallic` (stock `0.6`), and the sheen that mapped surfaces have today, `(1 - rough) × 0.16` (`shaders/vintage/scene/scene.ts:84`), is tinted by the base colour and scaled by `1 + metalSheen × metallic` (stock `2`). Frames of `iron`, `brass`, `steel`, `chrome` and `copper` move under Vintage.
- **The rim.** `figures.rimColour` is a field of both styles, with the stock value `[0.46, 0.72, 1]` that Modern writes in code. Vintage reads `atmosphere.figureRim` through the same term as Modern: `rimColour × figureRim × smoothstep(rimStart, rimEnd, 1 - n·v)`. The five Vintage files hold `figureRim: 0`, so they hold. The Vintage figure row has no free float for the rim (*measured*: `figureOffset.lighting` holds `daylight` and the opacity there, `vintage/figures/mesh.ts:41`), so it travels in `style` and `air`, not in the draw.

### 7.8 P14, the six pictures (`LP-4g`)

`surfaceMaps(file, mesh, pictures)` returns when any of the six is set, and loads all six.

- `metallic` multiplies `material.metallic`, `emissive` multiplies the emissive colour and strength, and `occlusion` multiplies the ambient term alone, never a lamp or the sun.
- Three more samplers in each scene program would pass what WebGL2 promises once the shelter grid is bound (risk K4). So the three are read from **one** picture when a material names the same file for `occlusion`, `roughness` and `metallic`, in the red, green and blue channels, which is the order glTF uses.
- **The flags take a row of their own.** `mapRows.detail` is full (section 2.5). Built meshes leave rows 20 to 23 free and use two, so `LP-4g` adds `mapRows.maps = uniformRow(22)` in `shaders/shared/layout.ts`: `x` is whether a metal picture is bound, `y` an emissive one, `z` an occlusion one, and `w` whether the three share one picture. Row 22 is inside both `draw` blocks, of 24 and 32 rows, so no block grows. Row 23 stays free.
- No stock material names one of the three, so no frame moves. The fixture `packages/3d/tests/fixtures/surfaces/six-maps` has one square for each picture.

---

## 8. Every other value, group by group

Phase 5 moves what is left. Each unit of it holds every frame (section 1.4), because it changes where a number is written and not the number. The stock value of every field below is the number that the code holds today, *measured* at the base commit unless the row says *from M4A*. A group that both styles have is one sub-schema, used twice.

**Shown or `advanced`.** Every table has a column for it. A field marked *shown* has no `group`: it is a colour, a strength or an amount that a designer or an author changes to get another picture. A field marked *advanced* has `group: 'advanced'`: it shapes a curve, a threshold or a pattern, it was tuned once, and changing it without the shader in view breaks more than it gives. The test of section 3.2 holds the split, and a reviewer may move a field from one to the other with one line. Three numbers that Revision 1 listed as fields are not fields at all, and section 8.9 says where they go: `occlusion.pixels`, `shadowBias` and `outline.depth.floor`.

### 8.1 `cel` and `studio`, in `plain.json` (`LP-0b` and `LP-5a`)

| Field | Stock value | Shown | Read at |
| --- | --- | --- | --- |
| `cel.bands` | `[92, 140, 186, 224, 255]` | shown | `render-graph/passes/plain.ts:25-33`, into `values[64]` of `shaders/plain/automata.ts` |
| `cel.inkShare`, `cel.inkLength` | `0.05`, `0.02` | shown | the same |
| `cel.inkIndex` | `0` | advanced | the same. It is a place in the palette, not a colour |
| `studio.sky`, `studio.up`, `studio.side` | `0.45`, `0.14`, `0.41` | advanced | `studioLight`, `shaders/shared/light.ts:11-14`, the light of a built scene with no look (`shaders/plain/scene.ts`). `LP-5a` |

The array `values` is already a uniform, so the first group changes no shader and proves the path from the file to the editor. The palette `automata56` is not here: M4A.0l makes it a table of its own (*from M4A*). The direction of the studio light is `studioDirection`, a constant (section 8.9).

### 8.2 `ambient` and `sky` (`LP-1b`)

| Style | Field | Stock value | Shown |
| --- | --- | --- | --- |
| `modern.json` | `ambient.ground`, `ambient.sky` | `[0.74, 0.67, 0.61]`, `[0.88, 1, 1.18]` | shown |
| | `ambient.follow` | `1` | shown |
| | `ambient.tunedUnder` | `{ top: [0.34, 0.4, 0.5], ground: [0.08, 0.065, 0.052] }` | advanced |
| | `sky.horizonGlow`, `sky.clear` | `0.42`, `[0.84, 0.9, 0.95]` | shown |
| | `sky.curve` | `{ spreadHeight: 4, spreadHorizon: 2, horizonFalloff: 5, edge: 0.04, sunWidth: 0.003, sunGain: 0.008 }` (`modern/sky/sky.ts:17-22`) | advanced |
| `vintage.json` | `ambient.ground`, `ambient.sky`, `ambient.floor` | `[0.76, 0.56, 0.44]`, `[0.78, 0.87, 1]`, `[0.27, 0.23, 0.21]` | shown |
| | `ambient.follow` | `0` | shown |
| | `ambient.skyGain`, `ambient.skyBase`, `ambient.shadeGain`, `ambient.shadeBase` | `0.46`, `0.2`, `0.75`, `0.25` | advanced |
| | `ambient.tunedUnder` | `{ top: [0.27, 0.56, 0.86], ground: [0, 0, 0] }`, the sky of `vintage-day.json` | advanced |

Revision 1 had a field `sky.grade` with the four numbers `0.36`, `0.28`, `0.68` and `1.8`. They are the grade of core and stay one with it (section 4.2), so there is no such field.

### 8.3 `rain` (`LP-3a`) and `rings` (`LP-2b`)

`rain` is the table of section 6.1, with its seven shown fields. `rings` holds the numbers of M4A.0 section 6.6 (*from M4A*): `amplitude 0.004` is shown, and `cell 0.6`, `period 1.25`, `wavelength 0.045`, `decay 3` and `windShift 0.02` are advanced. `LP-2b` lifts them when it gives the ring its second reader, and the puddles of M4A.0g then read the same slots.

### 8.4 `surfaces` (`LP-4f` starts it, `LP-5a` completes it)

| Field | Stock value | Shown | Read at |
| --- | --- | --- | --- |
| `grime.strength`, `grime.stain` | `0.47`, `[0.03, 0.01, 0]` | shown | `wornColour`, `shaders/surface/tint.ts:13-16` |
| `grime.scale`, `grime.weights`, `grime.pivot` | `[1.65, 6]`, `[0.65, 0.35]`, `0.52` | advanced | the same |
| `wearNormalStrength` | `[0, 0.09, 0.2]` for pristine, weathered, worn | advanced | Added to the normal strength of a material at `render-graph/geometry/maps.ts:21`, and written a second time at `shaders/surface/tint.ts:56`. Both read the field after `LP-5a` |
| `bump` | gain `0.38`, step `0.65`, least step `0.008`, period `0.18`, noise `11` | advanced | `shaders/surface/bump.ts:13-15`, `tint.ts:45` |
| `contact` | `{ width: 0.024, most: 0.42 }` | advanced | `contact` of both lights |
| `modern.json` alone: `emission` | `{ curve: 0.94, floor: 0.06, bounce: 0.05 }` | advanced | `shaders/modern/forward/scene.ts:112-114` |
| `crease`, `shade` | `[0.026, 0.06, 0.1]`, `{ floor: 0.72, range: 0.28 }` | advanced | `scene.ts:44`, `scene.ts:103-104` |
| `occlusionMix`, `atlasGain` | `[0.12, 0.55, 0.09]`, `8` | advanced | `scene.ts:69`, `scene.ts:71` |
| `studioLobe` | `{ start: 0.05, span: 0.95, width: 0.32, least: 0.145, drop: 0.024, peak: 0.04 }` | advanced | `scene.ts:48-51` |
| `leastRoughness` | `0.04` | advanced | The clamp of a mapped surface, `scene.ts:61` |
| `corridor` | `{ floor: 0.1, gain: 0.48 }` | advanced | `corridorLightmap`, `modern/baked-light/atlas.ts:35`, on the processor |
| `vintage.json` alone: `sheen`, `metalDiffuse`, `metalSheen` | `0.16`, `0.6`, `2` | shown | `shaders/vintage/scene/scene.ts:84`. The two metal fields are new in `LP-4f` |
| `decalCutout` | `0.08` | advanced | The least opacity of a decal that is drawn, `shaders/vintage/scene/scene.ts:66` |

- The procedural colours of `shaders/vintage/scene/material.ts` (the mortar of cobble and brick, the panel tint) are not lifted. That file leaves with M4A.0f1 (*from M4A*).
- The Modern decal cuts at `0.5` (`scene.ts:83`), which passes by rule. The Vintage cut at `0.08` is a different choice of today and stays a different number.
- `kneeScale` was in this group in Revision 1. It shapes lamp light, so it is in `lamps` (section 8.8).

### 8.5 `puddles` and `glass` (`LP-5b`)

All *from M4A*, sections 6.6 and 6.7 of M4A.0, as M4A.0g writes them into `shaders/surface/puddles.ts` and `glass.ts`.

| Group | Shown | Advanced |
| --- | --- | --- |
| `puddles` | `level 0.74`, `darkening 0.35`, and on the processor `rise 90` and `fall 240` seconds (`grow` in `appearance/weather.ts`) | `up [0.85, 0.97]`, `octaves [0.58, 0.28, 0.14]`, `levelDrop 0.25`, `edge 0.065`, `roughness 0.05`, `reflectance 0.02` |
| `glass` | the default opacity `0.22` of a pane (`vintage/figures/order.ts:32`) | `reflectance 0.04`, `edge [0.82, 0.2]` |

Whatever M4A.0g leaves of `wetPuddleMask` and `windowReflection` in `shaders/vintage/scene/finish.ts` is lifted with them, as advanced fields. At the base those hold the scales `0.42`, `0.95`, `2.1`, the range `0.49` to `0.555`, the tint `(0.74, 0.93, 1)`, the Fresnel `0.47` and `0.48` with power 4, and the glint of power 96 times 2.

### 8.6 `outline`, `bloom`, `halo`, `occlusion` and `resolve` (`LP-5c`)

| Group | Shown | Advanced | Read at |
| --- | --- | --- | --- |
| `outline` | `seamStrength 0.6` | `share 0.05`, `length 0.02`, `seamAngle 40` degrees (*from M4A*, section 7.4) | `shaders/screen/outline.ts` (*from M4A*) |
| `outline` under `retro`, also | `shade 0.65` | `depthLimit 0.12` | `shaders/vintage/screen/reconstruct.ts:31-35` |
| `bloom` (`physical`) | `limit 1.6`, `scatter 0.84`, `radius 1` | `exposureKey 0.18`, `exposureGain 8`, `exposureClamp 2` | `modern/post/chain.ts:7` (`bloomLimit3D`), `shaders/modern/meter/bloom.ts` |
| `halo` (`retro`) | `gain 0.051` | `radius [1.65, 2.85]`, `falloff 0.21`, `bright [0.58, 0.89]`, `warm [0.16, 0.42]` | `halo`, `shaders/vintage/screen/screen.ts:10-27` |
| `occlusion` (`physical`) | `radius 0.32` | `fadeNear [0.16, 0.68]`, `fadeFar [0.42, 1.1]`, `riseLimit 0.68`, `blur { depth: 0.24, sharpness: 18, floor: 0.68 }` | `shaders/modern/occlusion/horizons.ts:47-48,101,136` |
| `occlusion` (`retro`) | `strength 0.6` | | `retroFinish`, `shaders/screen/occlusion.ts:93` |
| `occlusion.contact` (both) | | `{ reach: 0.3, bias: 0.01, slope: 0.002, thickness: 0.08, edgeFade: 0.05, poolAspect: 1.2 }` | `contactShadow`, `shaders/screen/occlusion.ts:51-74`. `poolAspect` is the default of a contact pool at `modern/occlusion/contact.ts:10`, on the processor |
| `resolve` (`physical`) | | `fast { reduce: 0.03, reduceFloor: 0.008, span: 8, edge: 0.12, edgeFloor: 0.04 }`, `temporal { history: 0.87, clamp: 1.25, motionFade: 12 }` | The fast and the temporal anti-aliasing, `shaders/modern/screen/resolve.ts:36-49,79-82` |

- **`radius` and `scatter` of bloom are new names.** The code has no `bloomRadius` and no `bloomScatter`. `radius` multiplies the two tap distances of the upsample (`0.5` at the corners, `1` at the sides), and `scatter` is the mix `0.84` between a level and the one below it.
- **The two keys of bloom stay where M4A.0n puts them,** in `PassSettings.bloomKeys` (*from M4A*). They are already JSON and already differ by quality level. They are not written a second time in a style.
- **`occlusionPixels` is a pass line, not a style field.** `horizons.ts:101` clamps the radius of the occlusion to between 4 and 64 pixels. That is a count of pixels a device can afford, the class of `shadowSize` and `skyCubeSize`. `LP-5c` adds `occlusionPixels: [4, 64]` to `PassSettings` at every level, with its lines in `tests/fixtures/schema-defaults.txt` and its row in `look/notes.ts`.
- **The floor `0.0002` of the outline** (`reconstruct.ts:31`) keeps the depth limit above the step of the depth buffer. It is not a field. It is under `0.001`, so the guard passes it by the precision rule of section 3.4, and it is no offence in the record at any time. `LP-5c` names it all the same, as a `Precision` export of `shaders/vintage/screen/constants.ts` beside the kernels of the halo, the way section 8.9 names `shadowBias` with its pair. If M4A.0n has moved the line to `shaders/screen/outline.ts` by then, the export goes to `shaders/screen/constants.ts`. The `0.12` beside it is the field `depthLimit`.
- **Kernels.** The 24 taps of the halo, their six to a ring, the turn `0.4` between rings and the angle `1.04719755` go to `shaders/vintage/screen/constants.ts`. The taps of `horizons.ts` (`tap² / 16`, the two numbers of its rotation, `1.04719755`, `1.570796`, `0.25`) and the seven taps of its blur go to `shaders/modern/occlusion/constants.ts`. The luminance weights `(0.299, 0.587, 0.114)` of `resolve.ts:27,44` and its tap shares `1 / 6` and `0.5` go to `shaders/shared/constants.ts` and `shaders/modern/screen/constants.ts`.
- The fallbacks `emission 1`, `bloom 0.34`, `bounce 0` of `modern/post/grade.ts:41` are deleted. Every atmosphere holds its `gains`, and the schema requires them.

### 8.7 `grade` of the retro light (`LP-5d`)

| Field | Stock value | Shown | Read at |
| --- | --- | --- | --- |
| `lowSun.cool`, `lowSun.lift`, `lowSun.warm` | `[0.73, 0.86, 1.24]`, `[0.012, 0.014, 0.06]`, `[1.1, 1.045, 0.88]` | shown | `vintageGrade`, `shaders/vintage/light/light.ts:29-42` |
| `lowSun.range` | `[0.065, 0.39]` | advanced | the same |
| `fogStart` | `1.5` m | shown | the same |
| `shoulder`, `shoulderWidth` | `0.85`, `0.145` | advanced | the same |
| `backdrop` | `{ lowSun: 0.165, other: 0.42, lift: 0.025 }` | advanced | `weather`, `shaders/vintage/screen/reconstruct.ts:7-11` |

`backdrop.lowSun` and `backdrop.other` are where the gradient of the backdrop ends, under a low sun and under every other sky. Revision 1 named them `clear` and `rain`, which the code does not bear out: rain does not change the backdrop (section 2.2). `atmosphere.lowSun` and `atmosphere.knee` stay the amounts of a moment. The style holds what they are amounts of.

### 8.8 `figures`, `lamps`, `sprites`, `splats` and `shadows` (`LP-5e`)

| Group | Shown | Advanced | Read at |
| --- | --- | --- | --- |
| `figures` (both) | `rimColour [0.46, 0.72, 1]` (`LP-4f`) | | `modern/figures/mesh.ts:26` |
| `figures` (`physical`) | `roughness 0.52`, `sun 0.45` | `probe { gain: 0.48, floor: 0.1 }`, `shade [0.19, 0.54]`, `sky 0.12`, `fill 0.8`, `rim [0.08, 0.82]`, `rimFloor 0.024`, `splatTransmission 0.8` | `shaders/modern/figures/figure.ts:63,96`, `figureLight` in `shaders/modern/lighting/light.ts`, `modern/figures/splats.ts:47` |
| `figures` (`retro`) | | `bark`: the ten numbers of `barkGrain`. `probe { base: 0.62, up: 0.12, floor: 0.31, range: 0.32 }` | `shaders/vintage/figures/figure.ts`, `vintage/figures/mesh.ts` (`probe3D`) |
| `lamps` (`physical`) | `specular 0.65`, `bounce 0.12` | `wrap 0.28`, `softening 0.48`, `diffuseShare 0.72` | `localLights` (`light.ts:218-248`) and `illuminateModern` |
| `lamps` (`retro`) | | `wrap 0.28`, `diffuseShare 0.72`, `kneeStart 0.3`, `kneeScale 2.1`, `reflection { gain: 3, sharpness: 80 }` | `lampLight` and `pointLights`, `shaders/vintage/light/light.ts:44-94` |
| `lamps` (both) | `lantern [1, 0.61, 0.24]` | | the default colour of `lantern()` in `light/lamps.ts`, on the processor |
| `sprites` (both) | | `gloss { range: 96, floor: 4 }`, `reflectance 0.04`, `metal 0.6` | `spriteFinish`, `shaders/shared/sprite.ts`, called by the sprite shaders of both looks |
| `splats` (both) | | `extent 1.18`, `nearCull 0.12`, `footprintCap 0.45`, `footprintFloor 0.75`, `solidOpacity 0.9`, `facing { least: 0.55, range: [0.06, 0.35] }`, `leastCoverage 0.08`, `pixelFootprint 1.7` | `shaders/splat/constants.ts`, `shaders/splat/footprint.ts:13-27`, `vintage/look/nodes.ts:187` |
| `shadows` (`physical`) | | `cascadeFade 0.88` | `shaders/modern/shadow/filter.ts:94` |

- The five numbers of `shaders/splat/constants.ts` are named constants today. They shape how a splat is drawn, so they become fields, and that file keeps only what is mathematics: the hash `2654435761` and `16777216` of `footprint.ts:19`.
- The four numbers of `splatLod` (`modern/look/look.ts`) are lifted in the form that M4A.0j leaves them (*from M4A*).
- The rest of `filter.ts` is bias and kernel, and section 8.9 lists it.
- **The knee of an atmosphere that names none.** `vintage/light/atmosphere.ts:3` writes `knee = 0.3` as a default of `air3D` (*measured*). It is the number of `kneeStart`, and it means the same: at the start of the knee `lampLight` raises nothing (`shaders/vintage/light/light.ts:51`). `LP-5e` makes that default read `lamps.kneeStart` of the style on the processor, so the number is written once. `LP-0a` lists it in `values.md` with that owner. Every frame holds, because the value is `0.3` on both sides.

### 8.9 The list that the guard cannot make

The guard of section 3.4 does not see an integer on the processor, and it cannot tell a strength from a kernel weight. So `LP-0a` also writes `docs/superpowers/audits/lp/values.md` by reading: one row for every value of sections 2 and 8 and every one it finds besides, with its file, its class and the unit that owns it. The classes are:

| Class | Example | Where it ends |
| --- | --- | --- |
| A look value | a tint, a strength, a threshold, a speed | A field of a style, shown or advanced |
| A device cost | a count of taps by quality, a picture size, `occlusionPixels` | `PassSettings` |
| A kernel | the 24 taps of the halo, the offsets of a blur | A `constants.ts`, marked `Kernel` |
| Mathematics and physics | luminance weights, `9.81`, the Bayer table, the reflectance `0.04` of a dielectric | A `constants.ts`, marked `Mathematics` or `Physics` |
| A precision guard | a depth bias, the floor of a division above `0.001`, a clamp of an exponent | A `constants.ts`, marked `Precision` |
| A mirror | the grade and the ACES fit that `skyClear3D` shares with core | `gradeCurve` in core, read by both (section 4.2) |
| A layout | a row, a slot, a limit such as `pointLimit`, a bit of a packed byte | A layout file, or passed by rule |

**The files that hold constants and no look value, each with its unit.** These are the files of the look and shader modules that sections 5 to 8 do not empty by lifting a field. Each has an owner, so the absolute guard of `LP-5f` can pass.

| File | What its numbers are | Where they go | Unit |
| --- | --- | --- | --- |
| `shaders/vintage/light/light.ts:96-98,117-121` | `shadowBias` `0.00015` and `0.0011`, the least cosine `0.1`, the edge `0.44` to `0.498` of the sun's shadow picture, the offset `0.002` of a surface point | `shaders/vintage/light/constants.ts`, `Precision`. The first is under `0.001` and passes by rule, and is named with its pair all the same | `LP-5e` |
| `shaders/modern/shadow/filter.ts:80-128` | The offset `0.85`, the biases `0.11`, `0.03` and `0.35`, the least depth `0.031`, the step `8` of a cube face | `shaders/modern/shadow/constants.ts`, `Precision` and `Kernel` | `LP-5e` |
| `shaders/modern/lighting/brdf.ts` | The reflectance `0.04`, the last index `19` of the energy table, the exponent `5` of Schlick | `shaders/shared/constants.ts`, `Physics`, and the layout of the table | `LP-5a` |
| `shaders/modern/figures/figure.ts:55-59` | The four weights of the spherical harmonics | `shaders/modern/figures/constants.ts`, `Mathematics` | `LP-5e` |
| `shaders/modern/frame/frame.ts:34-63` | The clamp `±40` of an exponent in `heightFog` | `shaders/modern/frame/constants.ts`, `Precision`. Its other numbers pass by rule | `LP-5d` |
| `shaders/modern/compute/histogram.ts`, `clusters.ts` | The range `-12` to `+4` stops and the `0.25` stop of a bin. The `16` cells, `32` lamps to a word and `4096` cells | `shaders/modern/compute/constants.ts`, `Mathematics`, and `shaders/modern/compute/layout.ts` | `LP-5c` |
| `shaders/plain/automata.ts:23-35,99` | The integers of the palette distance (`512`, `767`, `1000000`) and the `56` colours | `shaders/plain/constants.ts`, `Mathematics`, and the size of the palette table of M4A.0l | `LP-5c` |
| `shaders/screen/sun.ts` | The bytes of the packed sun | Passed by rule (section 3.4) | none |
| `shaders/modern/screen/resolve.ts`, `shaders/vintage/screen/screen.ts`, `shaders/modern/occlusion/horizons.ts`, `shaders/vintage/screen/reconstruct.ts` | The kernels and the floor of section 8.6 | The `constants.ts` named there | `LP-5c` |
| `shaders/modern/water/`, `shaders/water/` | The slope step `0.012`, `9.81`, the `0.4` of the caustic pattern | `shaders/water/constants.ts` | `LP-2b` |
| `shaders/modern/forward/scene.ts:122` | The least roughness `0.004` of the lobe | `shaders/modern/forward/constants.ts`, `Precision` | `LP-5a` |
| `modern/sky/sky.ts:63-67` | The ACES fit and the gamma | `gradeCurve` of core, a `Mirror` | `LP-1b` |
| `modern/baked-light/field.ts:30,49`, `atlas.ts:36-37` | The floor `1e-12` of a weight, the window `27 / (4 π²)`, the range `8` of the packed light | Passed by rule, `modern/baked-light/constants.ts` as `Mathematics`, and the field `atlasGain` | `LP-1c`, `LP-5a` |
| `shelter/grid.ts` (lines 14 and 43 of `vintage/settings/grid.ts` today) | The limit `0.0001` of a flat normal, the `0.7` that makes a face a roof | Passed by rule, and `shelter/constants.ts` as `Mathematics` | `LP-1a` |

**The files that no other section names.** Three shader files and eleven processor files hold a number that the guard counts and that sections 5 to 8 and the table above do not name (*measured*, by reading each file at the base). Without a row here they would be files of the record with no owner, and the review of `LP-0a` would fail on them (section 3.4). `LP-0a` writes each into `values.md` with the row below.

| File | What its numbers are | Where they go | Unit |
| --- | --- | --- | --- |
| `shaders/shared/view-position.ts:20` | The `-2` that turns the y of a picture into the y of clip space | `shaders/shared/constants.ts`, `Mathematics` | `LP-0a` |
| `shaders/surface/band-limit.ts:6` | `1.6` and `3.2`: a pattern fades from 3/16 of its period in a pixel to half its period. The multipliers of its hash are arguments of `uint` and pass by rule | `shaders/shared/constants.ts`, `Kernel` | `LP-0a` |
| `shaders/vintage/light/environment.ts:30,61`, which is `shaders/shelter/environment.ts` from `LP-1a` on | `0.9999`, the far end of a ray, kept short of its target. Its `0.0001` and `0.000001` pass by rule | `shaders/shelter/constants.ts`, `Precision` | `LP-3a`, which edits the file for `drift` |
| `modern/look/sphere.ts:65-68` | The calibration chart: the grey `0.18` and the metal `[1, 0.6, 0.17]`, the roughness from `0.05` to 1, the spacing `0.65` and `0.39`, the lift `0.43` and the radius `0.18` | `modern/look/constants.ts`: the two albedos as `Physics`, the rest as `Mathematics`. A chart that a style could change would measure nothing | `LP-5e` |
| `modern/lights/matrices.ts:4,25` | `0.99`, the cosine past which the sun takes another up axis, and the depth offset `0.03` of a cube face | `modern/lights/constants.ts`, `Precision` | `LP-5e` |
| `vintage/light/sun.ts:15` | The same `0.99` for the Vintage sun. Its fallbacks leave with `LP-4e` (section 7.6) | `vintage/light/constants.ts`, `Precision` | `LP-5e` |
| `modern/occlusion/corners.ts:37` | `0.999`, the cosine at which two faces are one plane. Its `0.0001` passes by rule | `modern/occlusion/constants.ts`, `Precision` | `LP-5c` |
| `modern/post/meter.ts:8` | `2.5`, the lux of exposure value 0, and the least lux `0.01` | `modern/post/constants.ts`, `Physics` and `Precision` | `LP-5c` |
| `modern/tiers/scale.ts:41,51` | `0.05`, the step by which the governor of frame time moves the render scale. Its counts are integers. The least scale is a pass line already, `minimumScale` | `modern/tiers/constants.ts`, `Mathematics` | `LP-5c` |
| `vintage/light/atmosphere.ts:3` | `knee = 0.3`, the knee of an atmosphere that names none | It reads `lamps.kneeStart` (section 8.8) | `LP-5e` |
| `vintage/look/inspect.ts:87` | `?? 0.43`, the strength of the fallback sun | Deleted (section 7.6) | `LP-4e` |
| `vintage/look/inspect.ts:28`, `render-graph/passes/plain.ts:18` | The near plane `0.1` of the two cameras that have no scene camera. `far: 400` is an integer | A `constants.ts` in each module, `Precision` | `LP-4e`, `LP-0b` |
| `vintage/figures/splats.ts:39`, `modern/figures/splats.ts:51` | `0.8`, the share of a figure's height on the screen that picks its splat level, and the least depth `0.01` of that division | The `0.8` is lifted with the numbers of `splatLod`, in the form that M4A.0j leaves them (section 8.8). The `0.01` goes to a `constants.ts` in each module, `Precision` | `LP-5e` |
| `modern/figures/splats.ts:47`, `render-graph/passes/plain.ts:25-33` | The transmission `0.8`, and the eight numbers of `cel` | The fields `figures.splatTransmission` (section 8.8) and `cel` (section 8.1) | `LP-5e`, `LP-0b` |

`LP-5f` closes the list: every row of the first class names the field that holds it, and every other row names its class and its file.

---

## 9. What this spec gives and takes

### 9.1 M4A.0

`LP` starts when `M4A.0q2` has merged (`D1`). At the base commit a, s, c, d, q1, h, e, p and m have merged, b, f1, i, k and l are open, and f2, g, j, n, o, q2 and r have not started (*measured* on 2026-12-27). No unit of M4A.0 is asked to wait or to change. What `LP` does depends on what each leaves:

| Unit of M4A.0 | What it leaves | What `LP` does with it |
| --- | --- | --- |
| **f2** | One material table, the 22 files. `modernMaterials` and `tiles.ts` are gone | `LP-4g` extends the one `surfaceMaps`. The guard starts with those 295 literals already gone |
| **g** | `shaders/surface/puddles.ts` (`puddleMask`, `rippleHeight`, `wetSurface`), `glass.ts`, `FrameLook3D.grown` | `LP-2b` calls `rippleHeight` for the bay. `LP-3c` gives the Modern puddle its roof. `LP-5b` lifts the numbers. `grown` travels in `air` |
| **j** | Splat levels filtered beforehand | `LP-5e` lifts what is left of `splatLod` |
| **m** (merged) | `shaders/screen/occlusion.ts` (`contactShadow`, `retroFinish`), `shaders/screen/sun.ts`, `modern/occlusion/contact.ts`, the node `finish` (*measured*) | `LP-5c` lifts the numbers of section 8.6 from them |
| **n** | `shaders/screen/outline.ts` and `bloom-key.ts`, `PassSettings.bloomKeys`, `outlineSeams` | `LP-5c` lifts the numbers that are not already pass lines. `occlusionPixels` joins the pass lines beside `bloomKeys` |
| **o** | The draw class `late` and the node `late-cards` | The node `rain` of `LP-3b` follows it |
| **q2** | The covering set of mixes and `frames-m4a-0.snap` | Each unit that adds a setting adds it to the generator under `packages/3d/tests/fixtures/mixes/`: `look3D.style`, `lampBlocking`, `occlusionPixels`, `ditherFades` under `physical` |

If a unit of M4A.0 that is still to be written can choose, it helps `LP` by naming its numbers as constants at the top of its file. Nothing fails if it does not.

### 9.2 M4B

`LP` ends before `M4B.0a`. That unit records the baseline of M4B, and the line budgets of M4B section 14.4 start "from the count after M4A". Its first commit measures again after `LP`, with the ceilings of section 11 here as its base. Four units of M4B meet `LP`:

| Unit of M4B | Its plan | After `LP` |
| --- | --- | --- |
| **M4B.1a**, **M4B.1b** | New atmosphere fields in `atmospheres/later/schema.ts`. `sky: 'scattering'` fills the sky cube | `LP` adds no field to `atmosphere3D`. Water, rain and `hemi` read the sky through `skyAt` and `air`, so a scattering sky reaches them with no edit. M4B.1b writes the three sky rows of `air` from its model |
| **M4B.1f** | Three uniforms `wetness`, `rainStrength`, `snowStrength`, in `weather/uniforms.ts`. Rain and snow sheets as emitter presets in the late slot | `rainStrength` is `air.rain`, row 0. `wetness` and `snowStrength` take `x` and `y` of row 5. **Rain is the draw of `LP-3a`, and M4B.1f builds no second one** (`D11`). Snow is a second particle kind in the same folder. M4B.7a moves both to the GPU path |
| **M4B.5a** | "The cone alone first, as its own frame record", then profiles and cookies | The cone is read since `LP-4a`. The first half of M4B.5a is a test that the record of `LP-4a` is equal, and its column "Moves existing frames" becomes No. `lampPictures` is untouched (`D3`) |
| **M4B.5d** | Still water is the mirror component "with a water material". Waves stay the `waves` line | That water material is a `waterStyle3D`. Under `reflections: 'planar'` the mirror picture takes the place of `skyAt` in section 5.3, and the ripples and rings bend the lookup. The order of section 5.3 stays: mirror, glint, foam, then fog. M4B.2b's probes do the same under `reflections: 'probes'` |

This spec does not edit the M4B document. The four rows are the delta that the orchestration applies when it schedules `LP`, and `LP-5f` checks each against the M4B text of that day.

### 9.3 `RL-5`

Nothing of contract C1 to C11 is edited. `LP-4a` reads row 2 of the lamp, which C7 already names as the cone. `LP-4b` reads no lamp field that the loop does not read today. The two reserved floats stay reserved.

---
## 10. Units

### 10.1 Rules for every unit

The rules of M4A.0 section 10.1 hold, each as written there: one pull request, green on its own, the line budgets, the browser run, the independent review, the Mac gate, TSL alone, clocks and seeds as arguments, no private name. Seven are specific to `LP`:

- **The record.** Pictures go to `docs/superpowers/audits/lp-frames/<unit>/` and to `tests/characterization/frames-lp.snap`, with `"status": "provisional"`, the unit, and the hash of the picture that each replaces. New programs go to `tests/characterization/shaders-lp.snap`. `frames.snap` and `frames-m4a-0.snap` are edited only to take out a picture that a unit replaces.
- **Three pictures for each picture that moves:** before, after, and their absolute difference times 8.
- **Three sizes for water and rain.** `LP-2b`, `LP-2c`, `LP-2d`, `LP-3b` and `LP-3c` store the three pictures at 1280 × 720 and again at 390 × 844 and at 844 × 390. Thin streaks, the glint and the foam are the things that break on a phone, and a picture at 1280 × 720 does not show it.
- **The matrix.** A unit that moves or adds a picture shows it under Day, Dusk, Night, Rain and Fog, for each look and tier it touches. Section 13.2 has the matrix.
- **The fill rule.** At 390 × 844, 844 × 390, 768 × 1024, 1024 × 768 and 1280 × 720 the scene picture reaches all four edges of the canvas: 0 px of bar inside the canvas, measured by the test of section 13.2.
- **The guard goes down.** Every unit lowers `look-literals.snap` by what it lifts, and never raises it.
- **The layers.** A unit that adds a module or a new import across modules edits `packages/3d/tests/architecture.test.ts` as section 3.7 lists, in the same pull request, and adds no entry that section does not name.

Sizes are those of M4A.0: S is up to about 200 changed source lines, M up to about 600. No unit is L.

### 10.2 The units, in order

"Both" in the gate column means the Mac gate runs on Apple WebKit with WebGPU and again with the project `webkit-webgl2`, which exists at the base (*measured*, `playwright.webkit.config.ts:19`). "Holds" means section 1.4.

| Unit | Needs | Size | Mac gate | Frames | Revert only after |
| --- | --- | --- | --- | --- | --- |
| **LP-0a** The guard and the list of values | M4A.0q2 | S | No | Hold | Every other unit |
| **LP-0b** `lookStyle3D`, the `style` block, the group `cel` | 0a | M | Both | Hold | Every unit below but 1a, 1c, 4a, 4c, 4d, 4e |
| **LP-1a** The shelter grid becomes shared | 0a | M | Yes | Hold | 3a, 3c, 4b |
| **LP-1b** The sky of the atmosphere, and `air` | 0b | M | Both | Hold, but for the stock files it lists | 2b, 2c, 2d, 3a, 5d |
| **LP-1c** The light key under Modern | 0a | S | Yes | Hold | None |
| **LP-2a** `waterStyle3D` and the lift | 0b | M | Both | Hold | 2b |
| **LP-2b** The natural bay, High and Medium | 2a, 1b | M | Yes | **Move** | 2c |
| **LP-2c** The natural bay, Low. One water file | 2b | M | Both | **Move** | 2d |
| **LP-2d** Water under Vintage | 2c | M | Both | **Move** | 3c |
| **LP-3a** One rain: amount, wind, shelter | 1a, 1b | M | Both | Hold | 3b, 3c |
| **LP-3b** Rain under Modern | 3a | M | Both | **Move** | None |
| **LP-3c** Rings and puddles stop at a roof | 3a, 2d | S | Both | **Move** | 4b, 4g, 5b |
| **LP-4a** The cone under Modern | 0a | S | Yes | **Move** | None |
| **LP-4b** Walls and doors block Modern lamps | 3c | M | Both | **Move** | None |
| **LP-4c** Modern figures: cutout, `sunWeight`, `glow` | 0a | S | Yes | **Move** | 5e |
| **LP-4d** Modern fades and the skipped draw | 0a | S | Yes | **Move** (splat fades) | None |
| **LP-4e** Vintage gains, tone map, kelvin and sun | 0a | M | Yes | Hold. Mixes move | None |
| **LP-4f** Metal under Vintage, the rim in both | 0b | M | Yes | **Move** (Vintage metals) | 5a, 5e |
| **LP-4g** The six pictures of a material | 3c | M | Both | Hold | 5a |
| **LP-5a** `surfaces` and `studio` | 4f, 4g | M | Yes | Hold | 5f |
| **LP-5b** `puddles` and `glass` | 3c | S | Yes | Hold | 5f |
| **LP-5c** `outline`, `bloom`, `halo`, `occlusion`, `resolve` | 0b | M | Yes | Hold | 5f |
| **LP-5d** `grade` | 1b | S | Yes | Hold | 5f |
| **LP-5e** `figures`, `lamps`, `sprites`, `splats`, `shadows` | 4c, 4f | M | Yes | Hold | 5f |
| **LP-5f** The close | Every unit | S | Both | Hold | None |

There are **25 units**: 9 of size S and 16 of size M. Ten move approved pictures on purpose. Thirteen move none. Two, `1b` and `4e`, move only the frames they list. Every unit also needs the units of M4A.0 through `M4A.0q2`, which the first row carries.

**The order has no loop.** Each unit needs only units above it in the table. Revision 1 had one: `LP-2b` drew rings that stopped at a roof, which needed the grid and the fixture of `LP-3c` and the drift of `LP-3a`, while `LP-3c` needed `LP-2c`, which needs `LP-2b`. Three moves undo it. The fixture `eave` and the Modern grid are made in `LP-1a`. `LP-2b` draws rings on all open water and no longer needs `1a`. The roof over rings and puddles is one unit, `LP-3c`, after the last water program exists (`2d`) and the drift exists (`3a`).

The order has one idea: **lift, then change.** Water is lifted with its pictures held (`2a`) before its formulas change (`2b`, `2c`). Rain is made shared with Vintage held (`3a`) before Modern gets it (`3b`). A reviewer of a unit that moves pictures then reads a change of look alone, and a reviewer of a lift reads a diff that must change nothing.

Phases 4 and 5 do not wait for phases 2 and 3. After `LP-0b`, the chains `1a, 3a, 3b`, `2a, 2b, 2c, 2d`, `4a`, `4c`, `4d`, `4e`, `4f` and `5c` can run side by side, each in files of its own, but for the style files, where two units add different groups, and `architecture.test.ts`, where two units add different names to one list.

### 10.3 Which pictures move

| Unit | Moves | Why |
| --- | --- | --- |
| `LP-1b` | A Modern frame of a stock atmosphere whose `sky.top` is not the zenith that `sky3D` picks for its sun today. The unit lists them in its first commit | Fix of P3 |
| `LP-2b` | Every Modern frame at High, Medium and Ultra that shows the bay | The natural bay |
| `LP-2c` | Every Modern Low frame that shows the bay, WebGL2 among them | The natural bay, and one file for all tiers |
| `LP-2d` | Every Vintage frame that shows the basin | Water where there was none |
| `LP-3b` | Every Modern frame of `rain` | Falling rain |
| `LP-3c` | `rain` frames of both looks with a roof over water, and Modern `rain` frames with a roof over ground | Fix: the roof keeps things dry |
| `LP-4a` | Every Modern frame with a `spot` lamp | Fix of P1 |
| `LP-4b` | Modern frames with a lamp behind a wall or a door | Fix of P2 |
| `LP-4c` | Modern frames of a figure with a cutout, a `sunWeight` under 1 or a `glow` | Fix of P5 and P6 |
| `LP-4d` | Modern frames of a splat figure in a fade | Fix of P7 |
| `LP-4e` | The mixes of M4A.0q2 that show a Modern atmosphere under the retro light | Fix of P9 and P12 |
| `LP-4f` | Vintage frames of `iron`, `brass`, `steel`, `chrome` and `copper` | Fix of P10 |

**Everything else holds:** every Vintage frame without the basin and without one of the five metals, every Modern frame without water, rain, a spot, a blocked lamp, a cut-out or glowing figure or a fading splat, every frame of `plainLook` and `automata`, and every frame of every unit of phase 5. The fix of P15 moves no stock frame, because every stock `fog.height` is 0.

### 10.4 Each unit

**LP-0a, the guard and the list of values (S).**
- *Files:* new `tests/look-literals.test.ts`, new `tests/characterization/look-literals.snap`, new `packages/3d/src/shaders/shared/constants.ts` (the seven mathematical triples and the kernels the unit finds, moved with their names and their class lines, the numbers of `shaders/shared/view-position.ts` and `shaders/surface/band-limit.ts` among them), new `docs/superpowers/audits/lp/values.md`, `docs/queue.md` (the 25 units).
- *Checks:* a planted file with `vec3(0.2, 0.4, 0.6)` in a shader fails the test, and the same triple in a `constants.ts` with a class line passes. The same export with no class line fails. A planted `[0.46, 0.72, 1]` in `modern/` fails. Each rule of section 3.4 has a planted case that passes: `-0.5`, `255`, `0.0005`, a number in a `layout.ts`. A planted `0.002` fails. Raising one count of the record fails, and so does lowering the tree without lowering the record. Every file in the record is named by a unit in sections 5 to 8, checked by the review against `values.md`. The fourteen files of the second table of section 8.9 are in `values.md` with the class and the unit that the table gives them: `shaders/shared/view-position.ts`, `shaders/surface/band-limit.ts` and `shaders/vintage/light/environment.ts`, and on the processor `modern/look/sphere.ts`, `modern/lights/matrices.ts`, `modern/occlusion/corners.ts`, `modern/post/meter.ts`, `modern/tiers/scale.ts`, `vintage/light/atmosphere.ts` (the `knee = 0.3` of line 3), `vintage/light/sun.ts`, `vintage/look/inspect.ts`, `vintage/figures/splats.ts`, `modern/figures/splats.ts` and `render-graph/passes/plain.ts`. Moving a constant into `constants.ts` changes no program of `shaders.snap` beyond the import. Every frame is equal byte for byte.

**LP-0b, `lookStyle3D`, the `style` block and the group `cel` (M).**
- *Files:* new modules `packages/3d/src/look-styles/`, `look-style/` and `shaders/style/`, `packages/3d/modules.json`, `packages/3d/tests/architecture.test.ts` (section 3.7), `appearance/schema.ts` (the field `style`, and `colour` and `share` move out), `appearance/types.ts`, `scene/schema-entry.ts`, `module/module.ts` and `packages/3d/tests/module.test.ts`, `look/read.ts`, `look/appearance-settings.ts` (`lookStylePresets`), `look/adapter.ts` (`Appearance.styles`, `FrameLook3D.style`), `look/notes.ts` (the rows), the eight files of `look-presets/`, `render-graph/passes/plain.ts`, `packages/tools/src/check-models/models.ts`, `packages/core/src/fields/field.ts` (the TSDoc line of `group`), `packages/3d/src/index.ts`, `tests/characterization/api.snap` and `docs/api/` (the kind and its type), `packages/tools/skills/choose-a-look/SKILL.md`, new `packages/3d/tests/features/look-style/fields.test.ts` and `shown.txt`.
- *Checks:* the layout gives every number leaf of a group with rows one place and every place one leaf. A planted group with 0 rows gets no place, and it fails without a reader on the processor in `look/notes.ts`. The walk of section 3.2 passes, and a planted leaf without a label, a unit, a control or bounds fails it, a tuple and an integer among the cases. `shown.txt` equals the schema, and a field moved to `advanced` without the file fails. `tests/content-annotations.test.ts` passes with the kind in `sceneKinds`, `lighting` among its literals. A stock file with a field missing fails at import, and the message names the field. `automata check` rejects a `look3D` whose style has another lighting. The plan of `module3D` holds `lookStyle3D`. `readAppearance` returns a project style, and `check-models` names a project that holds such a file with no reader for it. The notes of the four fields of `cel` reach JSON Schema under `x-automata` with their labels, controls and groups, read in a test. A project style with `inkShare: 0.1`, written into `appearance.styles` and followed by `stage.setLook({})`, changes the next Automata frame with no program compiled, counted by the trace. With the stock file every Automata frame is equal byte for byte. The byte test of section 3.6 and the block count of every program on forced WebGL2 are in the unit, with the counts at the base in its first commit.

**LP-1a, the shelter grid becomes shared (M).**
- *Files:* new modules `shelter/` (`grid.ts`, `constants.ts`) and `shaders/shelter/` (`environment.ts` and the header row, moved), new `shaders/shared/wedge.ts`, `shaders/splat/footprint.ts` and `shaders/vintage/scene/material.ts` (the import of `wedge`), `modules.json`, `packages/3d/tests/architecture.test.ts`, `vintage/settings/settings.ts` and `adapter.ts`, `shaders/vintage/light/light.ts` and `layout.ts`, `shaders/vintage/scene/rain.ts` and `finish.ts`, `vintage/look/nodes.ts` (imports), `modern/look/look.ts` (the type `Shelter` in its options, and the grid built and kept), `packages/examples-3d/sectors/src/main.ts`, new fixture `packages/3d/tests/fixtures/weather/eave`.
- *Checks:* every Vintage frame and every Vintage program is equal byte for byte. Every Modern frame and program is equal, and no Modern program has a new input, counted. From the fixture `eave` both looks build the same grid, texel for texel. A scene with no wall, sector or door builds no grid under either look. `packages/examples-3d/sectors` builds with the shared type. The architecture test passes with `shaders/shelter` importing only itself and `shaders/shared`.

**LP-1b, the sky of the atmosphere, and `air` (M).**
- *Files:* new module `weather/` (`uniforms.ts`), `modules.json`, `packages/3d/tests/architecture.test.ts`, new `shaders/shared/sky.ts`, `modern/sky/sky.ts` and `cube.ts`, `shaders/modern/lighting/light.ts` (`hemi`), `shaders/modern/frame/` (the input `air`), `shaders/vintage/scene/scene.ts` (`skyLight`), `vintage/look/nodes.ts`, `modern/look/look.ts`, `modern/post/grade.ts` (the fog base), `packages/core/src/colour/colour.ts` (`gradeCurve`) and `packages/core/src/render/shaders/colour.ts` (reads it), the API record and `docs/api/core.md`, the two style files and the schema (the groups `ambient` and `sky`), `look/notes.ts` (a row for each atmosphere field).
- *Checks:* the first commit is a table of the six Modern files: the zenith that `sky3D` picks today beside `sky.top`. Each file where they are equal holds every frame. A fixture atmosphere with a green sky gives a green sky, a green tint on an upward wall and, with `follow: 0`, no tint. A style with `follow: 1` and a `tunedUnder` channel of 0 gives a finite tint on every pixel, with the ratio 1 in that channel, under a black sky and under a white one. The processor sky and the shader sky agree within 1/1024 at 64 directions. A sky cube is rebuilt when a sky colour changes and not when it does not. Every Vintage frame holds. The programs of core that call `tone()` are equal byte for byte in `shaders.snap`, and `skyClear3D` returns the numbers of today for 20 grades. A fixture with `fog.height: 2` has its fog 2 m higher, and with 0 every frame holds. Every field of `atmosphere3D` has two readers in `look/notes.ts` or a row with its reason, and a planted field with neither fails.

**LP-1c, the light key under Modern (S).**
- *Files:* `modern/look/look.ts`, `modern/baked-light/field.ts`, `atlas.ts` and a new `constants.ts`, `modern/surface/scene.ts`, `packages/3d/tests/features/baked-light/`.
- *Checks:* a field baked with `day` and `dusk` shows `dusk` under an atmosphere that names it, and a halfway blend lies between the two within 1/255 at each probe, at every tier and on forced WebGL2. No program gains an input for the blend, counted. A name the field lacks falls back to `day`, and the trace says so. A mesh with a `lightmapRegion` keeps its picture under every key. With no `lightKey`, every frame is equal byte for byte.

**LP-2a, `waterStyle3D` and the lift (M).**
- *Files:* new modules `water-style/` (`schema.ts`, `bay.json`, `pond.json`, `files.ts`) and `water/` (`body.ts`, `basin.ts`), `modules.json` (the two join, `modern/water-low` leaves), `packages/3d/tests/architecture.test.ts`, `scene/schema-entry.ts`, `module/module.ts` and `packages/3d/tests/module.test.ts`, `look/read.ts`, `look/appearance-settings.ts` (`waterStylePresets`), `look/adapter.ts` (`Appearance.waters`, `FrameLook3D.waters`), `packages/tools/src/check-models/models.ts`, `modern/water-low/pond.ts` and `modern/post/basin.ts` (moved), `modern/post/frame.ts` (the defaults leave), `shaders/modern/water/{surface,waves,slots,layout}.ts`, `shaders/modern/forward/scene.ts` (`modernPond`), `modern/look/look.ts`, `modern/surface/scene.ts`, `packages/3d/src/modern.ts` (exports), `api.snap`, `shown.txt`.
- *Checks:* every Modern frame with water holds at every tier and on both backends. The two files hold the table of section 5.2 number for number, read against the code by the review. The profile of `basin` is equal to today's at every point. The walk of `LP-0b` passes for the kind, and every field of `detail` is `advanced`. The block is 20 rows, and the seven metres of `basin` have no place in it. A body with `style: 'harbour'`, the id of a project file, is drawn with that file, and a red `deepColour` written into `appearance.waters` reddens the next frame with no program compiled and no option set again. An id that nothing holds throws with the id in the message. `check-models` names a project with a `waterStyle3D` file and no reader. The guard counts of the three water shader files fall to what section 5.3 still needs.

**LP-2b, the natural bay, High and Medium (M).**
- *Files:* new module `shaders/water/` (`surface.ts`, `wetline.ts`, `constants.ts`), `modules.json`, `packages/3d/tests/architecture.test.ts`, `shaders/modern/water/surface.ts` and `waves.ts`, `shaders/modern/forward/scene.ts` (the call of `wetline`), `water-style/schema.ts` and `bay.json` (the new fields, and `detail` as section 5.1 has it), the group `rings` in both styles, `shaders/surface/puddles.ts` (reads `rings`), `shown.txt`.
- *Checks:* the first commit lists every constant of section 5.3 as a field or a named constant. A fixture with a red sky gives red water at a grazing angle and none of the old blue: no pixel of the surface is within 0.02 of `(0.46, 0.71, 0.94)` times its light. At night the mirror is darker than at day by the ratio of the two skies. **The order:** in a fixture fog of density 0.5, water 40 m away is the fog colour within 2 steps of 255, foam and glint among it. With `rain: 0` there is no ring, and with `rain: 1` there are rings on all open water. Rings and ripples are equal in two frames a second apart under "less motion". **The fades:** a band of water where a ripple cycle is under two pixels changes between the frames of the strip no more than the same band with `rippleStrength: 0`, within one step of 255, and the count of glint pixels brighter than all eight of their neighbours is at most a twentieth of the glint pixels. Foam covers between 20 % and 80 % of the shore band along the rim, so it is neither a line nor gone. The stone within `wetlineHeight` above the water and all stone under it is darker by `wetlineDarkening`, read from the opaque picture, and the roughness of a point under water is that of dry stone. Puddle frames hold. The six lines of section 5.4 are answered by the review, the first with its measured saturation. The frames of section 10.3 are recorded at the three sizes, each with its three pictures.

**LP-2c, the natural bay, Low, and one water file (M).**
- *Files:* `shaders/modern/water/waves.ts` (`pondColour`, `pondWaves`), `shaders/water/surface.ts` (the straight-alpha form of section 5.3) and `constants.ts` (`leastAlpha`), `shaders/modern/forward/scene.ts` (`modernPond` hands `surface` and `alpha` to `surfaceResult`), `modern/surface/scene.ts` (the pond becomes a see-through draw: `blend: true`, which is the blend `over`), `water-style/pond.json` (deleted), `water-style/schema.ts` (`lowWaves` leaves), the test `one water file`.
- *Checks:* Low and High, seen from above at noon in the middle of the bay, differ by less than 0.08 in each channel, which holds that the tiers show one water. `alpha` is never under `leastOpacity`: over a white floor no pixel of the surface keeps more than `1 - leastOpacity` of the floor. **Shore foam keeps its weight:** foam covers between 20 % and 80 % of the shore band along the rim, so it is neither a line nor gone, as in `LP-2b`. With no fog, `foam.strength: 1` and `foam.breakup: 0`, a pixel of the band whose `foam` is 1 has an `alpha` of 1 and is `tone()` of `s.foam.colour` times its light within 0.08 in each channel, where one opacity for the whole surface would leave it a fifth of that over the floor. **No blend is new:** the program of the pond has the blend `over`, and the unit edits no file of `packages/core/src/render/programs` and neither `modern/pbr/vertices.ts` nor `modern/look/nodes.ts`. **An alpha of 0:** with `leastOpacity: 0` and `fresnel.base: 0`, seen straight down with no foam, the waterline is the floor within one step of 255 and no pixel of the surface is black. The forced WebGL2 run draws the bay with the sky of the atmosphere, and far water is the fog colour as on High. `pond.json` is gone and the test that looks for it passes. The six lines of section 5.4 are answered for Low. Frames are recorded at the three sizes.

**LP-2d, water under Vintage (M).**
- *Files:* new module `shaders/vintage/water/`, `modules.json` (the architecture test fails until it is listed), `vintage/look/nodes.ts` (the draw), `vintage/settings/settings.ts` (`water`), `shaders/vintage/scene/scene.ts` (the call of `wetline`), `packages/examples-3d/modern/src/main.ts`, `look/notes.ts`.
- *Checks:* at the stations Bay and Pool the basin holds water under Vintage in all five moods. With no `water` option every Vintage frame is equal byte for byte and no water program is compiled. The water is hidden by a wall in front of it and shows the floor at the shore. **Shore foam keeps its weight:** foam covers between 20 % and 80 % of the shore band along the rim, as in `LP-2b` and `LP-2c`, read from the scene picture before the Vintage screen. With no haze, `foam.strength: 1` and `foam.breakup: 0`, under `vintage-day`, a pixel of the band whose `foam` is 1 is `vintageGrade` of `s.foam.colour` times its light within 0.08 in each channel there. The comparison is with the graded foam colour, because the picture holds graded colours. `vintage-day` has no low sun (*measured*: `lowSun` is set in `vintage-dusk.json` alone), so the grade adds no cool or warm tint in this check and only its shoulder acts, on both sides alike. `alpha` is never under `leastOpacity`. **The picture keeps its coverage:** over a pixel that no solid mesh covers, the alpha of the scene picture after the water is `1 - alpha`, and the screen adds that share of the backdrop and no more. The water command sets `blend: true` and `vintage/scene/scene.ts` is not edited. **Calm water does not shimmer:** at Bay and Pool under `vintage-day`, with `rain: 0` and no wind, over the strip of eight frames in two seconds, at most 2 % of the water pixels change their palette colour from one frame to the next, and no pixel changes in more than two of the seven steps. Under "less motion" none changes. A body with a style of its own is drawn with that style under Vintage while Modern keeps `bay`. Both backends draw it. Frames are recorded at the three sizes.

**LP-3a, one rain (M).**
- *Files:* new module `shaders/weather/` (`rain.ts`, moved, and `constants.ts` with `leastDrawn`), `weather/rain.ts` (moved from `vintage/scene/rain.ts`, with its import of `vintage/scene/scene.ts` dropped), `modules.json`, `packages/3d/tests/architecture.test.ts`, `shaders/shelter/environment.ts` (`drift`) and a new `shaders/shelter/constants.ts`, `shaders/vintage/scene/slots.ts` and `layout.ts` (`rainEyeTime` and `rain` leave), `vintage/figures/order.ts` and `vintage/screen/screen.ts` (the two rows), `shaders/vintage/scene/finish.ts` (the puddle reads `air.grown`), `vintage/look/nodes.ts`, `weather/uniforms.ts` (wind, drift, the grid flag, the size, `skyLevel`), the group `rain` in both styles and the schema, `shown.txt`.
- *Checks:* `vintage-rain` frames hold. **The sweep:** at `rain` 0, 0.05, 0.25, 0.5 and 1 the count of streaks drawn is 0, 155, 775, 1,550 and 3,100, each streak of a step is where it is in the next, and the puddle cover with `grown` settled rises at each step with no cover at 0. `git grep -n "rain > 0" -- packages/3d/src/vintage packages/3d/src/shaders/vintage` finds nothing. A fixture wind of 6 m/s along x leans every streak by `atan(6 / (fall × height))` within one degree, which is 31.9 degrees at the mean fall of 9.63 m/s, read from the picture. The width across that leaning streak is the width of a straight one within a tenth. With `leastWidth: 1` at 390 × 844 no streak has a gap along its length, and its opacity is lower by `wanted / drawn`. With `streakWidth: 0` and `leastWidth: 0` the frame is equal to the same frame with `density: 0`, on both backends. With `fogFade: 1` a streak 15 m into a fog of density 0.2 is fainter by the fog's share within a tenth, and with `fogFade: 0` it is not. In the `eave` fixture a streak under the roof is gone, and with that wind the dry line moves by `drift × 2 m` within 5 cm. Under "less motion" two frames are equal. `sheltered` with no drift returns today's answer on a table of 200 points. With `leastWidth: 0`, a `streakWidth` of `0.01` and `shortSide: 1`, a streak is as wide in pixels at 844 × 390 as at 390 × 844 within a tenth, and with `shortSide: 0` it is `streakWidth` of the width at both sizes, as today. `tests/module-graph.test.ts` passes, and `weather/rain.ts` imports nothing under `vintage/`. `shaders/weather/rain.ts` imports only its own folder, `shaders/shared` and `shaders/shelter`, held by the architecture test, and takes the slots of `rain` and `fogClear` as arguments.

**LP-3b, rain under Modern (M).**
- *Files:* `render-graph/modern/nodes.ts` (the node `rain`), `modern/frame/graph.ts` (its place in each tier), `modern/look/look.ts` and `nodes.ts`, `weather/rain.ts`, `look/notes.ts`, `modern.json`.
- *Checks:* a Modern frame with `rain: 0` is equal byte for byte and the trace says `no rain`. With `rain: 1` streaks are in front of the far wall and behind a near one. Day rain is brighter than Night rain by the ratio of `skyLight`. **Night rain is seen:** at Night, and under a fixture sky of black, the streak pixels differ from the same frame at `rain: 0` by at least 2 steps of 255 on average after tone, at every tier, at 1280 × 720 and at 390 × 844. **The blend:** under `{ from: day, to: rain, mix: 0.5 }` the streaks are those of `rain: 0.5`, the sky and the fog are halfway where the two ends differ, and no value of the frame that differs between the two ends is that of either end. Modern `day` and `rain` hold the same three sky colours (*measured*, section 4.2), so the Modern sky of this cell is that one sky, and the check for it is that it has not moved. **The tint:** the linear streak colour of section 6.1 under Day, before exposure and `tone()`, has a saturation under 0.45 in HSV. A test computes it from `modern.json` and the atmosphere, and on each tier with the feature `HDR` it is read from the linear scene picture of a fixture that draws the rain of Day over black with no fog. The starting values fail it at 0.63, and the unit records the values of `modern.json` that pass. The review answers the line of section 6.2. **No width:** with `streakWidth: 0` and `leastWidth: 0` the frame is equal to the same frame with `density: 0` after bloom and temporal anti-aliasing, at every tier. On forced WebGL2 the Low tier draws it. A streak under temporal anti-aliasing leaves no trail longer than three times its length. The GPU time of the node at `density: 4200` is reported for the reference phone. Frames are recorded at the three sizes.

**LP-3c, rings and puddles stop at a roof (S).**
- *Files:* `render-graph/modern/nodes.ts` and `modern/look/nodes.ts` (the grid as an input), `shaders/modern/forward/scene.ts`, `shaders/modern/water/surface.ts` and `waves.ts`, `shaders/vintage/water/water.ts`, `shaders/vintage/scene/finish.ts`, `vintage/look/nodes.ts`.
- *Checks:* in the fixture `eave` a puddle and a ring under the roof are gone under both looks, and the dry line of the two looks is the same within one cell of the grid. **The walk:** a camera that crosses the dry line in ten steps of half a metre sees streaks, rings and puddles end at one line in every frame, and no frame has rain on the dry side. A scene with no grid compiles the programs of before. The first commit reports the samplers of the Modern forward program and of each water program on WebGL2. Frames are recorded at the three sizes.

**LP-4a, the cone under Modern (S).**
- *Files:* `shaders/shared/lamps.ts` (`coneFade`), `shaders/vintage/light/light.ts`, `shaders/modern/lighting/light.ts`, new fixture `packages/3d/tests/fixtures/lamps/spot`.
- *Checks:* a spot of 30 degrees lights a disc on a wall under both looks. The two discs have the same radius within 2 %, and the light across their edge, from 90 % to 10 % of the centre, falls over the same width within 5 %. **A point lamp is equal byte for byte under both looks, and no pixel of a frame with 64 point lamps is black or without a number.** `lamp-contract.test.ts` passes with no edit. Vintage frames hold. Frames are recorded.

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
- *Files:* `vintage/settings/adapter.ts` and `lights.ts`, `vintage/screen/screen.ts` (line 16), `materials/light.ts`, `vintage/light/sun.ts` (the three fallbacks leave), `vintage/look/inspect.ts` (the `?? 0.43` of line 87 leaves, and the near plane of line 28 gets its name), the five `atmospheres/vintage-*.json`, `packages/examples-3d/modern/src/main.ts` (the workaround leaves), `look/notes.ts`. No shader file.
- *Checks:* the first commit proves the sun block of section 7.6 number for number: strength `0.43`, tint `[1, 0.92, 0.8]`, radius 8. Every stock Vintage frame holds, and the Vintage screen program is equal byte for byte. `gains.interior: 0.5` halves an interior lamp and leaves an exterior one. `toneMap: 'ACES'` under Vintage changes a bright pixel and `none` does not. A sun of 3,000 K is warmer than one of 9,000 K under Vintage. An atmosphere with no sun has no sun shadow, and an inspection of it counts no sun. `git grep -n "0\.43" -- packages/3d/src/vintage` finds nothing.

**LP-4f, metal under Vintage, the rim in both (M).**
- *Files:* `vintage/materials/resources.ts`, `shaders/vintage/scene/scene.ts`, `shaders/vintage/figures/figure.ts`, `vintage/figures/mesh.ts`, `modern/figures/mesh.ts`, the groups `figures` and `surfaces` in both styles, `shown.txt`.
- *Checks:* a brass sphere under Vintage has a highlight of its own colour and a darker body than a plaster one of the same pigment. A material with `metallic: 0` is equal byte for byte. With `figureRim: 0.08` a figure has a rim under both looks, and with a red `rimColour` the rim is red under both. Vintage frames with `figureRim: 0` hold. Frames of the five metals are recorded.

**LP-4g, the six pictures of a material (M).**
- *Files:* `render-graph/geometry/maps.ts`, `shaders/surface/` (the three reads), `shaders/shared/layout.ts` (`mapRows.maps`, row 22), both scene programs, new fixture `packages/3d/tests/fixtures/surfaces/six-maps`.
- *Checks:* each square of the fixture differs from the plain square in the way its picture says, under both looks. One file named three times costs one sampler, counted. Three different files on WebGL2 are refused with a message when the program would pass its sampler limit, and the trace names the material. `mapRows.detail` holds what it holds today, and both `draw` blocks keep their length. Every stock frame is equal byte for byte.

**LP-5a to LP-5e, the lifts (M, S, M, S, M).**
- *Files:* for each, the shader and processor files of its tables in sections 8 and 8.9, the `constants.ts` files those name, the style files, `look-style/schema.ts`, `shown.txt` and `look/notes.ts`. `LP-5c` also edits `appearance/passes.ts` and `types.ts` (`occlusionPixels`), `tests/fixtures/schema-defaults.txt`, the eight presets where they write the line out, and the mixes generator.
- *Checks, the same for all five:* every frame holds, with each `held within one step` frame listed. The guard count of every file the unit touches falls to zero. Every new `constants.ts` export has its class line. For three shown fields and one advanced field of each group, picked by the reviewer, a changed value in a project style changes the next frame. `values.md` has the field or the class of every row the unit owns. `LP-5c` also shows that `occlusionPixels: [4, 32]` halves the widest occlusion and that the stock `[4, 64]` holds every frame.

**LP-5f, the close (S).**
- *Files:* `tests/characterization/look-literals.snap` (deleted, and the test made absolute), `docs/superpowers/audits/lp/values.md`, new `docs/superpowers/audits/lp-frames/README.md` (the batch for the owner: every provisional entry by unit), `docs/superpowers/features.md`, a new guide `docs/guides/3d-look-styles.md`, `packages/tools/skills/choose-a-look/SKILL.md`.
- *Checks:* the guard passes with no record, under the rules of section 3.4 as written. Every row of `values.md` of the class "a look value" names a field, and every other row names its class and its file. `shown.txt` is read once more by the review, group by group. Every entry of `frames-lp.snap` has a status, a unit and a verdict. The full matrix of section 13.2 is run once more on both backends, with its three transition gates, and the fill rule passes at the five sizes. The four rows of section 9.2 are checked against the M4B text. The guide's code fences compile (`tests/docs-code.test.ts` reads `docs/guides/`).

### 10.5 Rollback order

A unit is reverted only after every unit that needs it, in the reverse order of their merge. The chains, each unwound from its end:

| Chain | Order of reverts |
| --- | --- |
| Water | 3c, 2d, 2c, 2b, then 2a |
| Rain | 3b, 3c (after 4b, 4g and 5b), then 3a |
| Shelter | 4b, 3c and 3a, then 1a |
| Sky | 5d, 3a, 2d, 2c and 2b, then 1b |
| Styles | every unit that adds a group, then 0b |
| Surfaces | 5a, then 4g and 4f |
| Figures | 5e, then 4c and 4f |
| The record | 5f first, before any unit whose pictures it holds |
| The guard | 0a last |

- `1c`, `4a`, `4d` and `4e` can each be reverted alone.
- A revert of a unit of phase 5 puts its numbers back in code and raises the record of the guard by the same count, in the same commit.
- A revert of `2c` brings `pond.json` back. A revert of `4e` brings the sun fallback back and takes the five `sun` blocks out together, or Vintage has two suns or none. A revert of `1b` takes `gradeCurve` out of core again in the same commit.
- A revert takes its names out of `architecture.test.ts` and `modules.json` with its module.
- A reverted unit takes its provisional entries out of `frames-lp.snap` and restores the entries it removed from the older records.

---

## 11. Line budgets

*Measured* at `9495767d` with `bun scripts/check-line-budgets.ts` (exit 0). The script counts `.json` under `src`. The failure line is 700 and the warning line is 500.

**One rule fills the last column.** "Never above" is the count measured at the base, plus every positive "most" that an unmerged unit of M4A.0 still has for the module (M4A.0 section 10.5: units b, f1, f2, g, i, j, k, l, n and o), plus every positive "most" of `LP`. No removal is counted, not M4A.0's and not `LP`'s, so the column is a ceiling under any order of merges. A minus in the fourth column is the least that the unit must remove. Revision 1 mixed two rules in this column and measured at an older base. `LP-0a` measures every row again on the tree that M4A.0 leaves and lowers each ceiling to that count plus the positives of `LP`. A unit that would pass its line splits the module first, in a commit of its own.

**New modules**

| Module | Unit and its most | Never above |
| --- | --- | ---: |
| `3d/look-styles` | 0b +60. 1b +34. 2b +16. 3a +44. 4f +12. 5a +64. 5b +46. 5c +80. 5d +24. 5e +100. | 480 |
| `3d/look-style` | 0b +190. 1b +32. 2b +10. 3a +26. 4f +8. 5a +44. 5b +30. 5c +52. 5d +15. 5e +56. | 463 |
| `3d/water-style` | 2a +235. 2b +40. 2c −80. | 275 |
| `3d/water` | 2a +95. | 95 |
| `3d/shelter` | 1a +125. | 125 |
| `3d/weather` | 1b +45. 3a +60. 3b +25. | 130 |
| `3d/shaders/style` | 0b +45. | 45 |
| `3d/shaders/shelter` | 1a +125. 3a +14. | 139 |
| `3d/shaders/weather` | 3a +87. 3b +12. | 99 |
| `3d/shaders/water` | 2b +135. 2c +16. 2d +6. | 157 |
| `3d/shaders/vintage/water` | 2d +80. 3c +6. | 86 |

**Modules that exist**

| Module | At the base | M4A.0 still adds | Unit and its most | Never above |
| --- | ---: | ---: | --- | ---: |
| `3d/shaders/shared` | 361 | 0 | 0a +70. 1a +2. 1b +45. 4a +12. 4g +1. 5a +4. 5e +4. | 499 |
| `3d/shaders/surface` | 102 | 250 | 2b +6. 4g +14. 5a +8. 5b +6. | 386 |
| `3d/shaders/screen` | 122 | 195 | 5c +10. | 327 |
| `3d/shaders/plain` | 441 | 24 | 0b +4. 5c +8. | 477 |
| `3d/shaders/splat` | 177 | 0 | 1a −1. 5e +4. | 181 |
| `3d/shaders/modern/water` | 230 | 0 | 2a +10. 2b +40. 2c +20. 3c +6. | 306 |
| `3d/shaders/modern/forward` | 297 | 24 | 2b +6. 3c +8. 4d +10. 5a +6. | 351 |
| `3d/shaders/modern/lighting` | 359 | 0 | 1b +6. 4a +4. 4b +14. 5e +6. | 389 |
| `3d/shaders/modern/figures` | 257 | 14 | 4c +18. 5e +6. | 295 |
| `3d/shaders/modern/frame` | 248 | 0 | 1b +8. 5d +4. | 260 |
| `3d/shaders/modern/meter` | 111 | 7 | 5c +6. | 124 |
| `3d/shaders/modern/occlusion` | 143 | 0 | 5c +6. | 149 |
| `3d/shaders/modern/screen` | 112 | 0 | 5c +6. | 118 |
| `3d/shaders/modern/shadow` | 133 | 0 | 5e +8. | 141 |
| `3d/shaders/modern/compute` | 80 | 0 | 5c +8. | 88 |
| `3d/shaders/vintage/light` | 388 | 0 | 1a −117. 4a −4. 4b +4. 5a +6. 5d +6. 5e +8. | 412 |
| `3d/shaders/vintage/scene` | 482 | 0 | 1b +4. 2d +8. 3a −44. 3c +4. 4f +10. 5a +8. | 516 |
| `3d/shaders/vintage/screen` | 182 | 18 | 5c +8. 5d +6. | 214 |
| `3d/shaders/vintage/figures` | 229 | 14 | 4f +10. 5e +6. | 259 |
| `3d/vintage/settings` | 270 | 6 | 1a −117. 2d +6. 4e +16. | 298 |
| `3d/vintage/look` | 411 | 44 | 1a +2. 1b +4. 2d +14. 3a −4. 3c +4. 4e +3. | 482 |
| `3d/vintage/scene` | 39 | 0 | 3a −19. | 39 |
| `3d/vintage/materials` | 67 | 0 | 4f +6. | 73 |
| `3d/vintage/figures` | 233 | 8 | 3a +2. 4f +6. 5e +4. | 253 |
| `3d/vintage/screen` | 24 | 0 | 3a +2. 4e +4. | 30 |
| `3d/vintage/light` | 71 | 0 | 4e −6. 5e +4. | 75 |
| `3d/modern/look` | 437 | 0 | 1a +14. 1b +4. 1c +8. 2a −4. 3b +10. 3c +4. 4d +4. 5e +10. | 491 |
| `3d/modern/sky` | 124 | 0 | 1b +10. | 134 |
| `3d/modern/post` | 183 | 0 | 1b +6. 2a −61. 5c +8. | 197 |
| `3d/modern/water-low` | 25 | 0 | 2a −25. The module leaves `modules.json`. | 25 |
| `3d/modern/baked-light` | 94 | 0 | 1c +16. 5a +2. | 112 |
| `3d/modern/surface` | 102 | 0 | 1c +3. 2a +2. | 107 |
| `3d/modern/figures` | 101 | 7 | 4c +6. 4d +3. 5e +4. | 121 |
| `3d/modern/lights` | 162 | 0 | 4b +4. 5e +4. | 170 |
| `3d/modern/tiers` | 157 | 0 | 5c +4. | 161 |
| `3d/modern/occlusion` | 93 | 0 | 5c +6. | 99 |
| `3d/modern/frame` | 33 | 0 | 3b +6. | 39 |
| `3d/render-graph/modern` | 358 | 50 | 3b +14. 3c +6. | 428 |
| `3d/render-graph/geometry` | 390 | 0 | 4g +45. | 435 |
| `3d/render-graph/passes` | 316 | 16 | 0b +4. | 336 |
| `3d/appearance` | 402 | 96 | 0b −4. 4b +6. 5c +6. | 510 |
| `3d/atmospheres` | 503 | 0 | 4e +55. | 558 |
| `3d/look-presets` | 210 | 0 | 0b +8. 4d +7. 5c +8. | 233 |
| `3d/look` | 313 | 34 | 0b +20. 2a +14. One to six trace rows in each unit that adds a setting, +40 in all. | 421 |
| `3d/materials` | 279 | 3 | 4e +6. 5a −4. | 288 |
| `3d/light` | 409 | 0 | 5e +2. | 411 |
| `3d/scene` | 677 | 0 | 0b +2. 2a +2. | 681 |
| `3d/module` | 670 | 0 | 0b +2. 2a +1. | 673 |
| `tools/check-models` | 515 | 0 | 0b +1. 2a +1. | 517 |
| `core/colour` | 133 | 0 | 1b +6. | 139 |
| `core/fields` | 285 | 0 | 0b +2. | 287 |
| `core/render/shaders` | 450 | 47 | 1b −2. | 497 |
| `examples-3d/modern` | 187 | 33 | 2d +2. 4e −3. | 222 |
| `examples-3d/sectors` | 168 | 0 | 1a +2. | 170 |

- **Two modules are near the failure line and get one line for each kind:** `3d/scene` (677, then 681) and `3d/module` (670, then 673). Each addition is one entry in a list that exists. `LP-0b` checks both numbers in its plan audit before it writes code, and if either module has grown past 690 by then, it splits that module first.
- **Three ceilings pass the warning line by the rule and not in the tree.** `shaders/vintage/scene` is 516 by the rule, but `LP-3a` takes 44 out and M4A.0f1 and g take at least 200 out before `LP` starts. `appearance` is 510 by the rule, of which 96 is M4A.0's own room. `atmospheres` ends at 558 at most and is all JSON.
- **`tools/check-models` is past the warning line at the base** (515) and gets two lines.
- **`look-styles` is all JSON** and ends under 480. If the three files outgrow it, the module becomes one module for each lighting before any file is moved out of `src` (`D2`).
- **No unit touches `stage`, `stage/pipelines`, `draw` or `core/render/programs`.** The three new blocks are inputs of render nodes, which a look declares, and not of a stage pipeline (*inferred*; `LP-0b` confirms it before it writes code, and splits first if it is wrong). `stage.setLook` exists and is called as it is.
- **Eight rows changed in Revision 3, and two in Revision 4.** In Revision 3 `shaders/water` and `modern/surface` got room for the shore surface of section 5.3, and `modern/look`, `modern/lights`, `vintage/light`, `modern/post`, `vintage/look` and the new row `modern/tiers` got room for the constants of the second table of section 8.9. The other files of that table fit the room that their units had. Revision 4 gives the two lines of `modern/surface` back: the pond turns `blend: false` into `blend: true` in place and names no blend. `shaders/weather` gains two lines in `LP-3a` for `constants.ts`. `shaders/water` keeps the 16 of `LP-2c`, because the straight-alpha form is no longer than the premultiplied one and `leastAlpha` is among them. `vintage/look` keeps the 14 of `LP-2d`, which were for the draw.
- **Six modules shrink:** `shaders/vintage/light`, `vintage/settings`, `shaders/vintage/scene`, `modern/post`, `vintage/scene` and `vintage/light`. One leaves.
- A module that is not in these tables is edited only for an import path or an export line that follows a moved file.

---

## 12. Risks and locked decisions

### 12.1 Risks

| # | Risk | Likely | Cost | Fallback | How checked |
| --- | --- | --- | --- | --- | --- |
| K1 | A lifted number is no longer folded by the shader compiler, and a held frame moves by one step somewhere | High | Low | The bound of section 1.4, with each such frame listed. Past the bound, the two numbers that were folded are packed as their product | The frame comparison of every lift |
| K2 | The tuned bay does not pass its review | Medium | Medium | The values are JSON. The review changes numbers, not code. If a formula is at fault, `2b` splits into the reflection and the rest | The six lines of section 5.4 in `LP-2b` |
| K3 | A program passes 12 uniform blocks in a stage on WebGL2 | Medium | High | `air` joins `style` as its first rows, and `waterStyle` joins the Modern `film` and the Vintage `draw`, which have the room | The block count of `LP-0b`, on forced WebGL2 |
| K4 | A scene program passes its samplers on WebGL2 with the grid and three more pictures | Medium | Medium | The three pictures share one sampler (section 7.8). Past that the material is refused with a message, not drawn wrong | The sampler count of `LP-3c` and `LP-4g` |
| K5 | `blocked` costs too much in the Modern lamp loop | Medium | Medium | `lampBlocking` goes to `false` at `low`, which is one default of `PassSettings` | The frame time of `LP-4b` on the reference phone |
| K6 | Rain smears or flickers under temporal anti-aliasing | Medium | Low | The node moves after `temporal-aa` | The trail test of `LP-3b` |
| K7 | The sun block of the Vintage files does not give the fallback's numbers | Low | High | The block is changed until it does. If the path cannot express them, the fallback stays in code and is named in `values.md` as owed | The first commit of `LP-4e` |
| K8 | Metal under Vintage reads as wrong | Medium | Low | `metalDiffuse` and `metalSheen` go to 0 in `vintage.json`, which is today's picture | The review of `LP-4f` |
| K9 | M4A.0g, n or o lands in a different shape from its spec | Medium | Low | `LP` reads what is there. Section 9.1 depends on names, not on lines | The first commit of `2b`, `3b`, `5b`, `5c` |
| K10 | Two units edit a style file, or one list of `architecture.test.ts`, at once and conflict | High | Low | Each group is a block of its own in the file, each unit adds whole blocks, and each list entry is a line of its own | The merge |
| K11 | The guard flags a number that is neither a look value nor a constant of a class | Medium | Low | It goes to a `constants.ts` with its class and its reason. The rule of the guard is not loosened for it | The review of `LP-0a` |
| K12 | Water under Vintage shimmers, because a ripple crosses a palette step on calm water | Medium | Medium | `rippleStrength` and `glintStrength` of the Vintage water are lowered in the style, then the surface colour is quantised before the ripple is added | The flip bound of `LP-2d` |
| K13 | The ratio of section 4.2 divides by a channel of 0 and blows a tint up | Low | Medium | The ratio is 1 where `tunedUnder` is 0, and at most 8 elsewhere | The fixture skies of `LP-1b`, one black and one with a zero channel |
| K14 | A project style goes stale as groups arrive during the run | Low | Low | Nothing is published before `LP-5f`, and `automata check` names the missing field | `automata check` in each unit |
| K15 | The width floor makes a thin streak read as a grey veil on a phone, or the streak's side snaps when the wind passes exactly 0 | Medium | Low | Opacity already falls by `wanted / drawn`. If the veil stays, `leastWidth` of `modern.json` goes under 1. The snap is one frame at a wind of exactly 0 and is recorded in section 12.3 | The pictures of `LP-3b` at 390 × 844 and the sweep of `LP-3a` |
| K16 | `fwidth` is coarse or differs by driver on WebGL2, and the fades band | Medium | Low | The fade reads the distance to the eye and the size of the picture instead, which every backend has. One function changes, in `shaders/water/surface.ts` | The fade checks of `LP-2b` on both backends, and of `LP-2c` on forced WebGL2 |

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
| D7 | Lamp blocking | On at every level. A scene opts in by having walls, sectors or doors | Off by default. Cost: no frame moves, and the fault P2 stays in every game that does not find the line |
| D8 | Vintage ambient | `follow: 0` | `follow: 1`. Cost: every Vintage frame that is not `vintage-day` moves, tinted twice |
| D9 | Stock atmospheres | No wind, no new `lightKey` | Wind in `rain` and `vintage-rain`. Cost: the approved Vintage rain frames move. A game sets its own wind |
| D10 | `ditherFades` under `physical` | The seven presets write `true` | Leave it out. Cost: every fading mesh under Modern moves from dither to blend |
| D11 | What draws rain | One particle draw, shared by the looks and reused by M4B.1f | The emitter sheets of M4B.1f. Cost: no rain under Modern until phase 2 of M4B, and two rain systems after it |
| D12 | Modern rain values | New ones, thinner and tinted by the sky, with a floor at night. Vintage keeps today's | Today's numbers for both. Cost: a blue pixel streak in a physical picture |
| D13 | Where the wet edge is drawn | In the opaque surface shader of both looks | In the water pass. Cost: no wet edge on Low or under Vintage, which have no such pass |
| D14 | Metal under Vintage | A tinted sheen and a darker body | A specular lobe. Cost: a second lighting model in the retro shader, and every Vintage frame at risk |
| D15 | Occlusion, roughness and metal pictures | One sampler when they are one file | Three samplers always. Cost: WebGL2 fails at its promised 16 |
| D16 | What the guard checks on the processor | Fractions and triples. Integers pass | Every number. Cost: several hundred sizes and limits to class by hand, for no value found that the list of section 8.9 misses |
| D17 | The edge of a spot | One `coneFade`, linear between the two cosines. Vintage multiplies it into a falloff that it then squares, so Modern squares it too | Linear under Modern. Cost: two looks with one radius and two edge widths, which is the fault P1 half fixed |
| D18 | Stone under the water | Darkened like the wet edge. Roughness is lowered above the waterline alone | Dry under water. Cost: a dark band that ends in a hard line at the surface, seen through clear shallows |
| D19 | The four grade numbers and the ACES fit | One export `gradeCurve` in `packages/core/src/colour/colour.ts`, read by `tone()` and by `skyClear3D` | A copy in each. Cost: the clear colour and the graded frame drift apart the first time one is tuned, and the guard needs an exemption for the copy |
| D20 | An atmosphere field that one lighting model has no term for | It stays with one look, with a row in `look/notes.ts` that says why | An invented counterpart in the other look. Cost: approved frames move for a term nobody asked for |

### 12.3 Owed at the stop

Nothing waits for the owner. These are shown in the one batch:

- every provisional entry of `frames-lp.snap`, grouped by unit, with its three pictures at each size and its verdict
- the values of `bay.json` and of the `rain` group of `modern.json` that the reviews landed on, beside the starting values of sections 5.4 and 6.1
- `shown.txt`, the list of fields that a designer sees first, for a yes or a move of any field
- decisions `D1` to `D20`
- the list of frames recorded as `held within one step`

Three things are deferred or accepted, and each is named so that nobody finds it later:

- **Lamps do not light rain.** A streak takes its light from the sky alone (section 6.1), with a floor at night. A streak that crosses a street lamp does not brighten. It is listed in section 1.3, and M4B owns it with its particles.
- **Vintage sky and backdrop.** The backdrop under Vintage picks its brightness from the low sun and not from rain (section 2.2), so nothing of it snaps as rain rises. If `LP-3a` finds a value of the Vintage screen that does step with rain, it reads `air.rain` there or records the step here in its report.
- **The side of a streak at a wind of exactly 0.** The width runs along `+x` at no drift and across the streak at any drift, so the two agree only in the limit. A wind that passes through exactly 0 turns the width by up to one frame's worth. No stock atmosphere has wind (`D9`).

---

## 13. Verification

### 13.1 Commands

```sh
pnpm install --frozen-lockfile
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts                    # against the tables of section 11
git diff --check

# A rendering unit
pnpm test:browser:3d
node scripts/preview.ts build "$(mktemp -d)"        # from a clean checkout, then serve it and play it in WebKit
pnpm test:browser:3d:webkit                          # on a Mac with Apple WebKit, WebGPU
pnpm test:browser:3d:webkit --project=webkit-webgl2  # the same Mac, WebGL2 forced. Every unit marked Both

# Single checks that this spec names
bun test tests/look-literals.test.ts                                    # the guard, from LP-0a on
bun test packages/3d/tests/architecture.test.ts                         # the layers, in every unit of section 3.7
bun test tests/module-graph.test.ts                                     # the order of modules.json, in every unit of section 3.7
bun test tests/content-annotations.test.ts                              # labels, units, controls and bounds of the two kinds
bun test tests/canonical-files.test.ts                                  # the style files and the defaults fixture
bun test packages/3d/tests/features/look-style/fields.test.ts           # shown.txt against the schema
bun test packages/3d/tests/features/look/notes.test.ts                  # the key walk, with every field of a style
bun test packages/3d/tests/features/look/lamp-contract.test.ts          # C1 to C11, unedited
git grep -n -E "vec3\((0?\.[0-9]+|[0-9]+\.[0-9]+), ?(0?\.[0-9]+|[0-9]+\.[0-9]+)" -- packages/3d/src/shaders ':(exclude,glob)packages/3d/src/shaders/**/constants.ts'   # nothing after LP-5f
git grep -n "rain > 0" -- packages/3d/src/vintage packages/3d/src/shaders/vintage   # nothing after LP-3a
git grep -n "indexOf('day')" -- packages/3d/src/modern                  # nothing after LP-1c
git grep -n "0\.43" -- packages/3d/src/vintage                           # nothing after LP-4e
git grep -n "pond.json" -- packages/3d                                  # nothing after LP-2c
git grep -n '"status": "provisional"' -- tests/characterization/frames-lp.snap | wc -l    # the size of the batch
```

### 13.2 The matrix, the transitions and the fill rule

| Axis | Values |
| --- | --- |
| Look and tier | Vintage. Modern Low. Modern Medium. Modern High |
| Backend | WebGPU on Apple WebKit. WebGL2 forced on Apple WebKit, where Modern is always Low (`modernTier`, *measured*) |
| Atmosphere | Day, Dusk, Night, Rain, Fog. The Vintage looks take the `vintage-` file of each |
| Station | Bay and Pool of `packages/examples-3d/modern`, and the fixtures `eave`, `spot`, the two rooms and `six-maps` where a unit names them |
| Size | 1280 × 720, 390 × 844 and 844 × 390 for the three pictures of water and rain. 768 × 1024 and 1024 × 768 besides for the fill rule and one picture each |

- A unit runs the cells that its change can reach and says which it left out and why. `LP-5f` runs all of them.
- **Before, after, difference.** For each cell that moves, the unit stores the picture of the commit before it, the picture after it, and `min(1, 8 × |after - before|)`. A reviewer who did not write the unit judges the three.
- **The fill rule.** A browser test reads the canvas at each of the five sizes and finds the scene picture in the outermost row and column of every side: 0 px of bar inside the canvas. It runs on both backends.
- **Motion.** Rain, rings, ripples and foam are shown as a strip of eight frames over two seconds and as one frame under "less motion". GPU bytes and listener counts are flat over 300 frames, as `REVIEW.md` asks.
- **The WebKit version** of each gate is written into its report. The brief for this spec names 27.2 as the version to use.

A matrix of settled moods does not show what happens between them. Three gates do, and each is a strip of pictures with a measured bound:

| Gate | What is drawn | What must hold | First run by |
| --- | --- | --- | --- |
| **The rain sweep** | Bay and `eave` under both looks at `rain` 0, 0.05, 0.25, 0.5 and 1, with everything else of the atmosphere fixed | Streak count, ring count and puddle cover rise at each step and are 0 at 0. No streak, ring or puddle of a step is missing at the next. The backdrop and the sky do not step | `LP-3a` for Vintage, `LP-3b` for Modern, `LP-3c` for rings and puddles |
| **The blended cell** | Bay under `{ from: day, to: rain, mix: 0.5 }`, both looks, every tier | Where the two ends differ, every value of the frame lies between them within one step of 255: sky, fog, ambient, water mirror, streak count. Nothing that differs takes the value of one end alone. Where the two ends are equal, the value is that one value: Modern `day` and `rain` hold the same `sky.top`, `sky.horizon` and `sky.ground` (*measured*), so the Modern sky of this cell does not move, and the gate reads the fog, the rain and the streak count for the blend | `LP-3b`, and `LP-2d` for the water |
| **The eave walk** | A camera that crosses the dry line of `eave` in ten steps of half a metre, at `rain: 1`, with no wind and with a fixture wind of 6 m/s | Streaks, rings and puddles end at one line in every frame, the line of the two looks agrees within one cell of the grid, and it moves by `drift × 2 m` under the wind | `LP-3c` |

---

## 14. Where the base commit differs from the planning text

The brief for this spec names things by what they should be. Where the code at `9495767d` differs, the spec follows the code.

| The brief says | The base commit has | What this spec does |
| --- | --- | --- |
| `bloomRadius` and `bloomScatter` defaults | Neither name. One constant `bloomLimit3D = 1.6`, two tap distances and the mix `0.84` | `bloom.radius` and `bloom.scatter` are new names for those numbers (section 8.6) |
| A shared grid of `sectors` and `shellRoofs3D` | Both are parts of the Vintage look alone, and no stage code passes sectors | `LP-1a` moves them, makes the options shared and builds the grid under Modern |
| Rain that scales with `atmosphere.rain` | A switch: `rain > 0`, in the streak count, the rain rows and the puddle | `LP-3a` makes it an amount in all three |
| Rain slanted by `atmosphere.wind` | `wind` is 0 in all 11 files, and nothing reads it | The slant is built and tested with fixture winds. No stock file gets wind (`D9`) |
| Occlusion values of M4A.0m | M4A.0m is merged: `shaders/screen/occlusion.ts` and `shaders/modern/occlusion/horizons.ts` hold them | Section 8.6 cites the lines as *measured* |
| Puddle, glass, outline and bloom-key values of M4A.0g and n | Neither unit has started, and their files do not exist | Sections 8.5 and 8.6 take the numbers from the M4A.0 spec, marked *from M4A*, and `LP` starts after them |
| `gains.{exterior,interior,bloom}` to be wired | Modern reads all three. Vintage reads none | The fix is Vintage's alone (section 7.6) |
| The `sunWeight` and `glow` slots of `figureResult` | The slots are written for both looks. Modern reads neither | `LP-4c` reads them |
| `figureRim` in both looks | Modern has it for jointed batches. The Vintage figure row has no free float | It travels in `style` and `air` (section 7.7) |
| `modernPond` as the Low tier of water | `modernPond` is the program in `shaders/modern/forward/scene.ts`. The body is `pond3D`, the type is `Water` | The spec uses each name for what it is |
| JSON under `packages/3d/src/` or `packages/3d/presets/` | Both exist. `presets/` holds the materials and their pictures and is read as files | Styles live under `src` (`D2`) |
| A byte budget for uniform layouts | The Modern `lights` block is at 16,208 of 16,384 B | Three new blocks, and nothing appended to one that exists (section 3.6) |
| Wiring `sky.{top,horizon,ground}` into `sky3D` | `sky3D` has a zenith, a ground and a grey horizon glow, and no horizon colour. `skyClear3D` has the horizon colour | `top` and `ground` go to `sky3D`, `horizon` to `skyClear3D`, and the glow becomes a style field (section 4.2) |
| `field()` groups in the editor | `group` is a key of the metadata that no schema sets and no code reads | The two kinds set it, `LP-0b` writes its meaning on `FieldMeta.group`, and the walk of section 3.2 tests it. The notes reach JSON Schema, so any tool can read it. None does at the base |
| A new kind is registered by its schema | Four lists name the kinds: `scene/schema-entry.ts`, `module/module.ts`, `look/read.ts` and `packages/tools/src/check-models/models.ts` | `LP-0b` and `LP-2a` edit all four (section 3.3) |

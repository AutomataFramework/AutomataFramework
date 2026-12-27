# M4A.0: one material, one lamp, steady splats, world-metre surfaces and screen passes

Status: **Revision 2**, audited. Base: `origin/main` at `148a04d9eb193238f3d89bd6b4ad0d0c28ac805a`.
Parent specs: Spec A (`docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md`, sections 5.6, 5.7, 8.6, 10.5, 10.6 and 12.11) and the 2D radial lights spec (`docs/superpowers/specs/2026-12-26-2d-radial-and-grounded-shadows-design.md`, unit `RL-5`).

Every fact is labelled. *Measured* was read in a file at the base commit or run on 2026-12-27. *Inferred* follows from measured code but was not run. *Planned* is a design choice of this spec that its unit must prove.

**Names.** Spec A writes `Material3D`, `Light3D`, `LookSettings3D` and `PassSettings3D`. The code at the base commit calls them `Material`, `Light`, `LookSettings` and `PassSettings`, because unit `A-33b` kept `3D` only on the 3D half of a real pair (*measured*, `packages/3d/src/materials/material.ts`, `materials/light.ts`, `appearance/types.ts`). This spec uses the code names. The content kinds keep their names: `material3D`, `look3D`, `atmosphere3D`.

**Process note.** `AGENTS.md` asks for design questions before a spec. Revision 1 was written in one unattended pass and held the questions as its section 11. An independent design audit then returned 23 findings and a recommendation for each question. Revision 2 resolves the 23 and locks decisions `D1` to `D12` on those recommendations, under the owner's directive of 2026-12-27, by which the work runs to the end of M4B and stops there for the owner. The owner sees every locked decision and every provisional picture in that one batch (section 1.3). Section 11.2 keeps the other answer of each decision and what it would cost to take it later.

---

## What Revision 2 changed

One row for each finding of the audit. "Where" names the sections that hold the change.

| # | Finding | Resolution | Where |
| --- | --- | --- | --- |
| 1 | `atlas.ts` reads one PNG filter, so row filters would break every baked lightmap. | M4A.0p edits `packages/3d/src/modern/baked-light/atlas.ts` to undo all five filters. The writer keeps one `IDAT` chunk right after `IHDR`. A test decodes every baked lightmap of the repository through `atlas.ts`. | 1.2, 1.4, 2, 10.3 (p), `D10` |
| 2 | Four rows for each lamp overflow a 16 KiB block under the physical light and overlap the metadata rows under the retro light. | Exact byte counts for both. The physical array is sized for each program from `choice.parameters.lights` and capped at 240 lamps: 16,208 B at most. The retro array is 2,656 B. Both are asserted at most 16,384 B. The retro row numbers come from one formula. | 1.5 (C5), 3.3, 10.3 (d) |
| 3 | The cut ran before the ranking and ignored the capacity of a look. | The cut is `min(passes.lights, capacity)` after a stable rank by distance, `id` first among equals. Lamps of `light3D` come before card lamps. `lowered` has a second reason for the capacity. The frames that move are listed in M4A.0d. | 1.5 (C3), 3.3, 10.3 (d) |
| 4 | One `lumens` could not hold the two fitted numbers of `RL-5`. | `LookLamp.power` holds what each loop reads, `retro` and `physical`, apart. `lampPower(lumens)` is the one conversion of a `light3D`. The `RL` spec needs no amendment. The contract test holds it. | 1.5 (C4), 3.3 |
| 5 | The stage hands lamps over twice a frame, and the second call replaces the first. | One merged call for each frame, asserted in the contract test. | 1.5 (C2), 2, 3.3, 10.3 (d) |
| 6 | `Light.retro` was said to live in four content files. It lives in tests and source. | Sections 2, 3.2 and 3.8 and the file list of M4A.0d name the real users. | 2, 3.2, 3.8, 10.3 (d) |
| 7 | Three faults in the order of units. | (a) M4A.0m creates `finish` with occlusion alone and M4A.0n adds outlines. (b) M4A.0b waits for M4A.0d. (c) `D4` is locked, and the fallback "bake the levels in p" is gone. | 7.3, 7.4, 10.2, 11 |
| 8 | Modules at 667 and 674 of 700 lines, wrong baseline counts, no budget for each unit. | New unit **M4A.0s** splits `render-graph/modern` and `render-graph` before anything else touches them. Baselines are measured again. Section 10.5 gives every unit a ceiling for every module it touches. | 10.2, 10.3 (s), 10.5 |
| 9 | Nothing said how the palette filter learns of `paletteTable`. | `FilterAccess` gains the optional `paletteTable`. A filter names its program features through one optional member. A 2D stage leaves the field out and gets the exact search. | 3.6, 7.2 |
| 10 | A fixed order of scene filters would reorder the lists of existing looks. | Only the name `pixel` is reserved. `sceneFilterOrder` is dropped. A list keeps its order. | 3.6 |
| 11 | `lineScale * farScale` could ask for 5,760 lines on a phone. | The count is clamped to the height of the output in device pixels, targets are sized from the clamped count, and both maxima fall from 4 to 2. | 3.5, 7.1 |
| 12 | M4A.0f was too large to review. | **M4A.0f1** takes out `Material.retro` and the Vintage generator (shims 2 to 1). **M4A.0f2** takes out `Material.physical`, `tiles.ts` and `modernMaterials` (shims 1 to 0). | 3.8, 10.2, 10.3 |
| 13 | The trace table came last, after every unit that needed it. | **M4A.0q1**, the table and its key-walk test, follows M4A.0c. **M4A.0q2**, the covering set and the motion record, stays last. | 9, 10.2, 10.3 |
| 14 | The sort ran again on every animated pose and uploaded 1 MiB. | It runs again only when the root transform or the view has changed. It uploads an order of 4 bytes a splat: 64 KiB for 16,384. | 5.4 |
| 15 | `area(C)` was undefined, and so was the pass of a splat during a change of level. | `area(C) = π · √(λ₁ · λ₂)`, from the two largest eigenvalues. Section 5.5 says which pass draws what during the eight frames. | 5.5 |
| 16 | The ported patterns would show seams, and the roughness picture had no scale. | Each of the seven patterns is ported with cells that wrap, at a tile size that is a whole number of its periods. The roughness picture is divided by the `roughness` that its file holds. | 6.2 |
| 17 | `D1` hid the cost to Modern frames, the colour mapping and a contradiction about grime. | The full cost is stated for both lights. `linearColour` takes the exact triple and `automata check --write` rounds `colour`. One statement about grime holds in 3.1 and 6.4. | 3.1, 6.4, 11.2 |
| 18 | A ring popped off when the next drop fell, and `grown` could not be set by a capture. | Each cell adds its current and its previous drop. `grown` is presentation state of the frame look, and a capture sets it. | 6.6 |
| 19 | The retro `finish` darkened shadowed pixels twice. | Under the retro light `finish` applies the red (ambient) term alone. The contact term needs the sun term and is named `omitted` there. | 7.3, 9.1 |
| 20 | A splat that reached the near plane vanished whole. | Its opacity fades across `depthRadius`, with a named fixture and a bound. | 5.2, 10.3 (h) |
| 21 | The Mac gate ran WebGPU alone. | M4A.0d, e, i, l and m must pass on Apple WebKit twice: with WebGPU, and with WebGPU off so that the page takes WebGL2. | 10.1, 10.2 |
| 22 | The contract test left rows out. | It holds C1 to C11, every row. | 1.5, 10.3 (d) |
| 23 | Nits. | `bloomKeys.brightness`. `plainLook` reads alike in 1.2 and 5.3. One `share` in the Zod text. `area` lamps in `lookLamps`. Complete rollback chains. The two tests that import `deflate.ts` are listed. The shared palettes live in `packages/core`. The credit for `resurrect64` is added without condition. | 1.2, 3.3, 3.5, 3.6, 4.3, 10.3 (p), 10.4 |

**Found while resolving them,** and fixed here too. Each is *measured* at the base commit.

| | What | Where it is fixed |
| --- | --- | --- |
| R1 | On WebGL2 each uniform array is a block of its own (`three` 0.188.0, `GLSLNodeBuilder.js:957-964`), so the 16,384 B limit holds for the lamp array alone. | 3.3 |
| R2 | The first step of the physical bloom keys from 0.8 to 1.65. A key bounded at 1 could not hold it. | 3.5, 7.5 |
| R3 | The retro `wear` is 0, 1 or 2, not 0, 0.5 or 1. | 6.4 |
| R4 | A mesh with no `condition` is `weathered` under the retro light and `pristine` under the physical one. | 3.1 |
| R5 | The physical light does not read `flicker` today. | 3.3 |
| R6 | Under an orthographic camera the first clause of the splat cull would drop every splat when `near` is 1 or more. | 5.2 |
| R7 | With a tint mask, a joint texel must hold the colour of the mortar and not the grout multiplier. | 6.2 |

---

## 1. Outcome and preservation boundary

### 1.1 Outcome

After M4A.0:

1. A material is one set of fields that both lights read. `Material.retro`, `Material.physical`, `Light.retro` and `LookSettings.hybridScreen` do not exist. `tests/no-shims.test.ts` holds an empty list and fails on the first shim that comes back.
2. Neither light makes a texture for itself. The procedural Vintage surface and the Modern tile generator are deleted. Both lights read the same real texture files through `maps`.
3. The hybrid screen and every line that names it are out of the repository.
4. A look hands its lamps over in one way, once a frame. `RL-5` can then write the lamp of a look once.
5. Splats hold steady at the near plane, at the frustum edge and at a distance. See-through splats are sorted. Levels of detail no longer pop.
6. Surface shading is a set of shared TSL functions in world metres. Screen passes gain a changing line scale, a palette table with a Bayer dither, ambient occlusion for every light with contact shadows under the physical one, outlines at silhouettes and seams, bloom with two keys, and a slot for see-through cards after the finish.
7. The encoding of every bake changes once, in one unit, and its digests are reviewed once.
8. The owner has two measured reports: whether `modern` may draw more than `low` on WebGL2, and whether the grade of 3D becomes a node of its own.

### 1.2 What stays untouched

| Stays | Why |
| --- | --- |
| The simulation, every state hash, replay and save | M4A.0 is presentation and build tooling. No file of `packages/core/src/simulation`, `runtime` or `snapshot` changes behaviour. |
| The format numbers of `look3D`, `material3D`, `atmosphere3D` and `scene3D` | Every new field is optional or has a default. No content file outside the 26 material files holds a removed block (*measured* by the second test of `tests/gate-a-shims.test.ts`, which passes at the base commit). |
| `shading`, `stencil`, `instanceUniforms`, `kelvin`, `ambient`, `sunKey`, `shadowRadius` and the six atmosphere fields of A-24a | Spec A section 5.6 says each stays and none is a shim. |
| `plainLook()` | It stays until `R5-8`. Its splat shader takes all of section 5: the guards, the one ellipse with its coverage, the two passes and the levels. Its frames that show a figure are recorded in M4A.0h, i and j. Nothing else of it changes. |
| The PNG readers and `packages/art/src/lib/png.ts` | Spec A section 8.6 keeps them apart, and they stay apart. One of them changes: the lightmap reader `packages/3d/src/modern/baked-light/atlas.ts` accepts one filter today and learns the other four in M4A.0p, with the writer (section 1.4). |
| The light baker | It stays the TypeScript baker of `packages/world-builder/src/light-bake`. The Rust baker is M4B.2. |
| The 2D package | No file of `packages/2d` changes. `CardFrame2D` in `packages/core/src/shared/stage-cards.ts` keeps its shape. A 2D game draws the bytes of today through every filter (section 3.6). |
| Modern phases 2 to 8, Vintage Low and High Pixel, vertex-painted light | Later rows of Spec A section 10.5. M4A.0 only reserves what they need. |
| `crt`, `lcd`, `grade` and their approved pictures | No filter of Spec A section 5.7 changes its output with default settings, and no list of filters is reordered. |

### 1.3 Pictures, their review and the one batch for the owner

M4A.0 is the first milestone that may change an approved 3D picture on purpose. Rule P3 of Spec A section 1.3 asks, for each such picture, an independent visual review and then the owner's signature. Decision `D12` keeps both steps and moves the second to one batch:

1. **Every rendering unit gets an independent visual review before it merges.** An independent visual reviewer compares the old picture, the new one and their difference side by side, for every picture that the unit moves, and writes its verdict into the unit. A unit does not merge on a failed review. The author of the unit never reviews its own pictures.
2. **Every picture that a unit records is tagged provisional.** The record lives in `docs/superpowers/audits/m4a-0-frames/<unit>/` and in `tests/characterization/frames-m4a-0.snap`. Each entry of that file carries `"status": "provisional"`, the unit that recorded it and the hash of the picture it replaces. A unit records only the pictures that its own change moves.
3. **The owner reviews once, in one batch, after M4B.** The batch is every provisional entry, grouped by unit, each with its three pictures and the verdict of its review. On approval one commit turns each `provisional` into `approved`. A picture that the owner rejects gets a fix unit, and that unit's pictures go through steps 1 and 2 again.
4. **Until then nothing calls a provisional picture approved.** `tests/characterization/frames.snap` and `frames-a-24d.snap` are not edited, except that a picture which M4A.0 replaces is removed from them in the unit that replaces it, and the removal is listed in that unit's description. A test fails when an entry of `frames-m4a-0.snap` has no status.
5. **The digests of M4A.0p follow the same rule.** Their table and the pictures of the simplified meshes are reviewed independently before the merge and signed in the batch.

`RL-5` does not wait for the batch. It may start when M4A.0c and M4A.0d are merged and `packages/3d/tests/features/look/lamp-contract.test.ts` passes on `main` (section 1.5).

### 1.4 The single bake-encoding refresh

Spec A sections 8.6 (rule 4) and 10.5 allow one change of bake encoding after Gate A. The owner's directive of 2026-12-27 authorizes `fflate` and `meshoptimizer` for it. This spec batches every change that moves a bake digest into **one unit, M4A.0p**:

| Change | Where (*measured*) |
| --- | --- |
| zlib streams written by `fflate` in place of the framework's fixed-Huffman encoder | `packages/world-builder/src/codecs/deflate.ts`, 83 lines, imported by `pictures/png.ts` and by the tests `packages/world-builder/tests/pictures.test.ts` and `prepare-picture.test.ts` |
| Row filters chosen for each row by the PNG writer | `packages/world-builder/src/pictures/png.ts`, 71 lines |
| **The lightmap reader undoes every filter** | `packages/3d/src/modern/baked-light/atlas.ts:46-64`. Today `decode` throws `Invalid RGBM filter` on any row whose filter is not 1, and reads one `IDAT` chunk at a fixed offset. |
| `meshoptimizer` in place of the simplifier | `packages/world-builder/src/asset-shape/levels.ts`, 135 lines, and `asset-shape/edges.ts`, 51 lines, which only `levels.ts` imports |
| Two optional fields for each splat in the splat writer: `_ATLAS_UV` (`VEC2`, float) and `_COVERED` (`SCALAR`, unsigned byte: the layer that covers the sample, 0 for none) | `packages/3d/src/bake-write/write.ts:126`, beside `_REGION`, and the reader `bake/read.ts`. Each is written only when the baker hands it over, as `_REGION` is, so no file of today gains one and no other digest moves here. M4A.1f and M4A.1aa fill them. |

The reader and the writer change in the same unit, because a game that loads a lightmap written with a new filter through the old reader fails to open its look. `atlas.ts` is not a bake encoder and moves no digest by itself.

No other unit of M4A.0 may move a digest of `tests/characterization/digests.snap` (*measured*: 247 entries). The splat levels of section 5.5 are built when a figure loads and are never baked (`D4`, locked), so they move none. The stock texture files of section 6.2 are committed source files and are not outputs of a bake. A unit that finds it must move a digest stops and asks. After M4A.0p merges, Spec A's rule holds again: no later unit changes a bake encoding without a new owner decision. Filling the two splat fields in M4A.1f and M4A.1aa changes what is sampled, not the encoding.

### 1.5 The contract with `RL-5`

`RL-5` waits for M4A.0 "so that the lamp of a look is written once". **Unit M4A.0d is the unit that unlocks `RL-5`.** `RL-5` may start when M4A.0c and M4A.0d are merged and the contract test passes on `main`. It does not wait for the later units or for the owner's batch, and the later units may not break the contract below. The test `packages/3d/tests/features/look/lamp-contract.test.ts`, written in M4A.0d, has one case for **each** row, C1 to C11.

| # | What M4A.0 guarantees | How the contract test holds it | What `RL-5` adds on top, with no edit of M4A.0 code beyond the place named |
| --- | --- | --- | --- |
| C1 | One `LookSettings` with no shim. `lighting` names the light. | `lightSchema` has no key `retro` and `lookSchema` has no key `hybridScreen`. The shim scan of `tests/gate-a-shims.test.ts` names neither `Light.retro` nor `LookSettings.hybridScreen`. | Nothing. |
| C2 | `LookState.stageLights(lights, cardLamps)` is the only way a stage hands lamps to a look, and a frame calls it **once**. Today two places call it, `stage/cards/stage.ts:90` and `:103`, and each look replaces its lamps on every call (*measured*: `vintage/settings/adapter.ts:72`, `modern/look/look.ts:170`), so the second call drops the lamps of the first. M4A.0d merges them. Both looks implement the call through the one function `lookLamps` of section 3.3. | A counting look sees one call a frame for a scene with `light3D` objects alone, with a card frame alone and with both, and with both it receives both sets. | Passes its lamps as `cardLamps`, the second argument, which is empty until then. It makes each one in `packages/3d/src/stage/cards/`. |
| C3 | The cut is `min(passes.lights, capacity)`, where `capacity` is 32 for `retro` and 240 for `physical`. It is made **after** a stable rank: by the squared distance to the focus of the frame, then by `id`, then by the order given. Every lamp of `lights` ranks before every lamp of `cardLamps`. `lowered` reports a cut with `pass: 'lights'`, the count asked as `from`, the count drawn as `to`, and one of the two reasons of `lampCutReasons`: the level, or the capacity. | Six lamps at `low` draw the nearest four whatever their order in the file. Two lamps at one distance are ordered by `id`. A card lamp nearer than every `light3D` lamp is still cut first. 33 lamps under `retro` at `ultra` give the capacity reason. | `lightReport2D` reads the same `lowered` entry. |
| C4 | A lamp carries what each loop reads, apart: `LookLamp.power = { retro, physical }`. For a `light3D` the one conversion is `lampPower(lumens) = { retro: lumens / 1000, physical: lumens }`, and for a sun the strength is `lux / 100000` under both lights (*measured* at `vintage/settings/lights.ts:14` and `:25` and `materials/light.ts:53`). `radius = range`. No `retro` block overrides it. A card lamp passes through `lookLamps` with its two numbers as given. | `lampPower(800)` is `{ retro: 0.8, physical: 800 }`. A card lamp with `power: { retro: 0.37, physical: 5 }` reaches the retro rows as 0.37 and the physical rows as 5 times the film gain over `400π`, with neither number derived from the other. | Writes `power: { retro: intensity * a, physical: intensity * b }`, where `a` and `b` are the two fitted numbers of the table "What a look keeps of a `light2D`". They stay independent. The `RL` spec needs no amendment. |
| C5 | Each lamp is four rows of four floats in one shared layout, `lampRows` of section 3.3. The fourth row holds two reserved floats that are 0. They travel with the lamp through ranking, so no index has to be mapped. Both lamp arrays fit a uniform block of 16,384 B: 2,656 B under `retro`, and at most 16,208 B under `physical`. No lamp row shares a row with anything else. | The byte counts of section 3.3 are computed from the layout and compared with the numbers written there. Every `lights` input of every program in the shader record is at most 16,384 B. The lamp rows and the rows after them are disjoint for every limit from 0 to the capacity. | Writes the row of the radial shadow map plus 1 and the plane number plus 1 into the two reserved floats. 0 keeps meaning "none". |
| C6 | In each look one TSL function runs the loop over lamps for meshes, figures, splats and cards alike. Cards reach it through `vintageSprite` and `modernSprite` (*measured*: both call the figure colour of their look). The loop reads a lamp only through `lampSlots(rows, index)`. | A search of `packages/3d/src/shaders` finds no index into the lamp rows outside `shaders/shared/lamps.ts`. | A feature `RADIAL` on the two sprite shaders multiplies the light of a lamp inside that loop. M4A.0 defines no feature of that name. |
| C7 | The cone of a spot is in the shared layout for both lights. Only the retro loop reads it, as today. | A spot packs its axis and its outer cosine into the third row under both lights. | The unit that gives the physical loop a cone reads the same row. Until then the stage hands no `spot` to the physical light, as the `RL` spec says. |
| C8 | Both looks keep the feature `ORTHOGRAPHIC` on their sprite, figure and splat shaders. | The six shader sources list it in `features`, and the shader record holds a program with it for each. | The fixture of `RL-5` under the physical light. |
| C9 | A scene with no `light2D` builds no program for it: the reserved floats are part of the layout from M4A.0d on, so `RL-5` changes no program hash of such a scene. | The program hashes of a scene with lamps and no card lamp are held in `tests/characterization/shaders-m4a-0.snap`. | Its own programs, behind `RADIAL`. |
| C10 | `LoweredPass` keeps its shape: `pass`, `from`, `to`, `reason` and nothing else. | A type test holds the four keys exactly, and the entries of C3 have them. | One entry for each field that a look does not keep. |
| C11 | `packages/core/src/render/shaders/` is the home of TSL that 2D and 3D share. M4A.0l adds `bayer.ts` there and nothing else. | An allow list of the file names of that folder. It is the list of the base commit until M4A.0l adds `bayer.ts`. | The function that reads the radial shadow map, in a file of its own, added to the allow list. |

---

## 2. What exists at the base commit

*Measured* in the files that each row names.

| Fact | Where |
| --- | --- |
| The four shims are `Light.retro`, `LookSettings.hybridScreen`, `Material.physical` and `Material.retro`. | `tests/gate-a-shims.test.ts:6` |
| The schema of `Light.retro` is in `core`, not in `3d`. | `packages/core/src/scene-fields/appearance.ts:36` and `:71` |
| 26 material files use a shim: the 22 of `packages/3d/presets/materials/` and `glow`, `stone`, `wood` and `slate` of `packages/examples-3d/modern/presets/materials/`. None sets `directOnly`, `calibration`, `baked`, `shine`, `tint` or `referenceRoughness`. Every one sets `retro.texture`, and the stock ones set `physical.albedo` with some of `roughness`, `normalStrength`, `emission` and `tile`. | The files, and a search for the six keys |
| **No content file holds a `retro` block of a light.** The four files that Revision 1 named hold the value `"lighting": "retro"`. The users of `Light.retro` are source and tests: `packages/3d/src/materials/light.ts:9-13`, `vintage/settings/lights.ts:14`, `:25` and `:26`, `appearance/weather.ts:87`, `material-draw/bind.ts:40`, `packages/3d/tests/features/materials/sphere.ts:44`, `tests/material-kinds.test.ts:137`, `:148`, `:172` and `:173`. The audit also names the snapshots of the `kit-kinds` and `material-kinds` tests, which M4A.0d confirms and writes again. `packages/tools/tests/features/check/materials.test.ts:36` and `:61` use `Material.retro`. | A search for `retro`, and the second test of `tests/gate-a-shims.test.ts` |
| The Vintage generator is a procedural TSL shader today, not a picture maker: `pattern`, `cobbles`, `panel`, `weathered` and `surface`, chosen by the place of `retro.texture` in the table of 22 names. `bandLimit`, `hashCell` and `noiseAt` are in the same file. `pattern` has seven names: `concrete` and `tile` (stripes of 1.4 m and 0.36 m), `shutter` (a cosine of 0.1 m), `canvas` and `fabric` (two sines of `2π / 180` m), `asphalt` and `stucco` (noise in cells of `1 / 11` m). | `packages/3d/src/shaders/vintage/scene/material.ts`, 186 lines. Its remnant `packages/3d/src/vintage/materials/material.ts`, 17 lines, holds `glowRegion3D`. |
| The Modern generator makes a 256 by 256 tone picture and a normal picture with roughness in its alpha, for eight names, on the processor when a material is bound. The alpha is `roughness + 0.13 grain + 0.08 joint`, and the shader adds `roughness - referenceRoughness` to it. | `packages/3d/src/modern/materials/tiles.ts`, 91 lines, called from `modern/materials/file.ts:27` and `settings.ts:54-61`. The offset is `settings.ts:99`. |
| The physical light draws each of the 12 stock names that are not in `modernMaterials` as the albedo of `stone` at a roughness of 0.85. | `modernMaterial` in `packages/3d/src/modern/materials/settings.ts:63-67` |
| A mesh with no `condition` is `weathered` under the retro light and `pristine` under the physical one. The retro `wear` is 0, 1 or 2. | `packages/3d/src/built-scene/material.ts:10-12`, `modern/materials/settings.ts:76` |
| The hybrid screen is the feature `HYBRID` of `vintageScreen`, with `aperture` and `transition` in `reconstruct.ts` and the slot `screenOffset.hybrid`. | `packages/3d/src/shaders/vintage/screen/screen.ts`, `reconstruct.ts`, `layout.ts`, and `packages/3d/src/vintage/screen/screen.ts` |
| `hybridScreen` is also read in `vintage/settings/settings.ts`, `vintage/settings/adapter.ts`, `vintage/look/nodes.ts:60` and `:202`, `stage/view.ts:87`, `look/notes.ts:15`, `appearance/schema.ts:99`, `examples-3d/looks/src/main.ts:61` and `tests/looks/look-browser.ts:54` and `:166`. | A search of the tree |
| The retro lamp array is 32 lamps of 3 rows, then the sun matrix at row 96, two sun rows at 100 and 101, and 16 contact pools of 2 rows from row 102: 134 rows, 2,144 B. The row numbers 100 to 103 are written as numbers. | `packages/3d/src/shaders/vintage/light/layout.ts:15-26` |
| The physical lamp array is 21 header rows, 256 lamps of 2 rows and 32 contact rows: 565 rows, 9,040 B, declared at that length for every program. The loop already runs to `choice.parameters.lights`. | `packages/3d/src/shaders/modern/frame/layout.ts:30-58`, `shadow/filter.ts:27`, `lighting/light.ts:32` |
| On WebGL2 every uniform array is a `std140` block of its own, and WebGL2 guarantees 16,384 B for a block. | `three` 0.188.0, `src/renderers/webgl-fallback/nodes/GLSLNodeBuilder.js:957-964` and `:1913-1915`. `shaderInput` makes each array with `uniformArray` (`packages/core/src/render/programs/program.ts:107`). |
| The retro light cuts its lamps at `passes.lights` in the order given, and ranks them by distance afterwards. The physical light cuts in the order given and never ranks. It does not read `flicker`. | `vintage/settings/adapter.ts:41` and `:72`, `vintage/light/lights.ts:8-14`, `modern/lights/lights.ts:48`, `modern/look/look.ts:152-165` |
| A lamp is of the type `point`, `spot` or `area`. Both lights draw an `area` lamp as a point at its place. | `packages/core/src/scene-fields/appearance.ts:40-62`, `vintage/settings/lights.ts:20-31` |
| The `RL` spec gives a lamp of a `light2D` two numbers, one for each look. | "What a look keeps of a `light2D`", the row `colour`, `intensity` |
| A splat is culled when its clip `w` is at most 0.12, when it is before the near plane, or when its middle is more than 1.35 half pictures off. Its place is clamped to 1.35 before the Jacobian. Its footprint floor is `1.5 / width` in device coordinates, which is 0.75 pixels. Its cap is 0.35 in device coordinates. | `packages/3d/src/shaders/shared/splat.ts:8-25` and `:43-44`, `vintage/figures/splats.ts:44`, `modern/figures/splats.ts:53` |
| Two forms of the ellipse exist: `splatEllipse` takes the larger of the variance and the floor, for `plain`, and `filteredEllipse` adds them, for `vintage` and `modern`. | `packages/3d/src/shaders/shared/splat.ts:60-62` |
| The level of detail keeps each splat by a hash of its index against a ratio, and widens the rest. | `keepSplat` in `shaders/shared/footprint.ts:18`, `splatLod3D` in `figure-draw/render/shared.ts:32` |
| No code sorts splats. `sortingMethod: 'cameraDistance'` is read from the file and not acted on. | A search for `sort` in `packages/3d/src` |
| A splat carries a region byte, `_REGION`. | `packages/3d/src/models/splats.ts:95`, `geometry/batches.ts:15` |
| A rain puddle mask, a window reflection and a tangent-plane bump exist for Vintage alone. | `wetPuddleMask`, `windowReflection` and `perturbNormalTan` in `shaders/vintage/scene/finish.ts` |
| The retro light reads no pass setting but `bloom`, `pixelRatio` and `resolutionScale`, and leaves out ambient occlusion for want of a `normal` picture. | `packages/3d/src/look/notes.ts:8-12` |
| On WebGL2 the `modern` preset is always `low`. | `modernTier` in `packages/3d/src/modern/tiers/table.ts:30` |
| `filterSteps` keeps the order of the list and moves only display filters behind scene filters. `filterStep` picks the two features of `grade` by the name of the filter. 3D runs its filters through `packages/3d/src/filters/nodes.ts`, and 2D through `filterRunner`. | `packages/core/src/render/filters/runner.ts:14-25` and `:41-45`, `packages/3d/src/filters/nodes.ts:21-24`, `packages/2d/src/renderer/cards.ts:102` |
| `paletteSnapFilter` compares each pixel with every swatch in Oklab. `FilterAccess` is `lessMotion`, `lessFlashing` and `flags`. | `packages/core/src/render/filters/palette.ts`, `packages/core/src/view/filters.ts:7-11` |
| `gridLines` has no maximum. | `packages/3d/src/appearance/schema.ts:95` |
| `passes.ts` already has `const share = z.number().positive().max(1)`. | `packages/3d/src/appearance/passes.ts:40` |
| The first bloom step of the physical light keys `smoothstep(0.8, 1.65, peak)` on the largest channel. | `packages/3d/src/shaders/modern/meter/bloom.ts:71-72` |
| A 4 by 4 Bayer threshold exists in `3d`. | `packages/3d/src/shaders/shared/bayer.ts` |
| A palette of 56 colours is written into code, marked provisional. | `automata56` in `packages/3d/src/shaders/plain/palette.ts` |
| `resurrect64` is a list in `art`, and `core` knows it as a built-in name. No notice names it. `core` ships `dist` alone, and `art` does not depend on `core`. | `packages/art/src/palette/resurrect64.ts`, `packages/core/src/content-set/palette.ts:16`, `THIRD_PARTY_NOTICES.md`, the two `package.json` files |
| `fflate` 0.8.4 is a dependency of `tools` alone, and one test allows one importer. | `packages/tools/package.json:45`, `tests/package-boundaries.test.ts:255-274` |
| `meshoptimizer` 1.1.1 is in the lockfile already, brought by the development package `@types/three` 0.188.0. No package of the workspace depends on it. | `pnpm-lock.yaml:2022` and `:3219` |
| `Trait` of `koota` 0.6.6 is `Trait<TSchema extends Schema = any>`, and `core` exports it again as it is. | `packages/core/src/index.ts:111`, the declaration file of the installed package |
| `DeepReadonly` maps every `object`, and `ResourceUID` is `string & { readonly brand: 'resourceUid' }`. | `packages/core/src/content-set/snapshot.ts:7`, `fields/uid.ts:4` |
| The line budget is 700 lines for each module of `modules.json`, with a warning above 500. Seven modules that this spec touches stand above 650: `stage/pipelines` 684, `draw` 680, `core/render/programs` 677, `stage` 676, `render-graph` 674, `render-graph/modern` 667 and `tools/check-content` 657. Section 10.5 has every count. | `scripts/check-line-budgets.ts:21-24`, run on the base commit on 2026-12-27 |
| The Mac gate has two projects, `webkit-motion` and `webkit-3d`, and neither turns WebGPU off. | `playwright.webkit.config.ts` |

---

## 3. Public API and schema delta

All code is MIT, TSL only, with no `any` in a public type. A name ends in `2D` or `3D` only where both forms exist.

### 3.1 `material3D`: one material

```ts
/** Specifies how a surface is shaded. Both lights read every field. */
export type Material = {
  readonly id: string
  colour: Colour
  linearColour?: LinearColour
  roughness: number
  metallic: number
  emissive: Colour
  emissiveStrength?: number
  normalStrength: number
  opacity: number
  repeat: readonly [number, number]
  maps: { colour?: string; normal?: string; roughness?: string; metallic?: string; emissive?: string; occlusion?: string }
  shader?: string
  params?: Readonly<Record<string, Json>>
  stencil?: StencilState
  shading?: 'lit' | 'unlit' | 'raw'
  /** The alpha of the colour map says how much of `colour` a texel takes. Where it is 0 the texel keeps its own colour. Left out, every texel takes all of it. */
  tintMask?: boolean
  /** Drawn blended after outlines and the finish, tested against the depth of the scene. Left out, drawn with the scene. */
  afterFinish?: boolean
}
```

Zod delta in `packages/3d/src/materials/material.ts`:

```ts
// Removed in M4A.0f1: retroSchema, RetroMaterial. Removed in M4A.0f2: physicalSchema, PhysicalMaterial, Overrides, the `look` argument of baseColour.
const schema = z.strictObject({
  // ...every field of today but `retro` and `physical`...
  tintMask: field(z.boolean().optional(), { label: 'Tint mask' }),
  afterFinish: field(z.boolean().optional(), { label: 'Draw after the finish' }),
})
export const baseColour = (surface: Material) => surface.linearColour ?? channels(surface.colour)
```

- **No format step.** The schema is strict, so a file that still holds `retro` or `physical` is an error of `automata check`. `3d` has never been published (Spec A row F-1), and the shim test proves that no file outside the 26 holds a block. M4A.0f1 and M4A.0f2 rewrite the 26.
- **Which numbers a material keeps (`D1`, locked).** The two tables of Spec A section 5.6 differ in every colour. A material holds the physical values, because they are measured quantities and real textures are authored against them.

  | Names | What the file holds | Vintage frames | Modern frames |
  | --- | --- | --- | --- |
  | The 10 of `modernMaterials`: `brick`, `plaster`, `cobble`, `wood`, `iron`, `brass`, `glass`, `slate`, `stone`, `glow` | `linearColour`, `roughness`, `normalStrength` and `metallic` of that table. `glow` holds `emissiveStrength: 1.15`. For the eight with a roughness picture, `roughness` is the factor of section 6.2. | **Every frame that shows one moves**, in M4A.0f1. The pigment changes most for `iron` (0.245, 0.24, 0.225 to 0.56, 0.59, 0.64) and `slate` (0.31, 0.325, 0.345 to 0.09, 0.12, 0.15). `glow` falls from 1.22 to 1.15. | The numbers hold. Frames move in M4A.0f2 for three reasons that this section and section 6 state: grime and the default `condition` below, and the mortar of the tint mask. |
  | The other 12: `concrete`, `asphalt`, `stucco`, `tile`, `steel`, `shutter`, `canvas`, `fabric`, `chrome`, `copper`, `rubber`, `enamel` | Today's fields of the file. The retro pigment and roughness are those of `surfaceMaterials`. | The pigment and the roughness hold. The frames still move in M4A.0f1, because the grain, the relief and the sheen of the generator leave with it: seven of the 12 get pictures (section 6.2) and five are drawn from their fields alone. | **Every frame that shows one moves**, in M4A.0f2. The physical light draws all 12 as grey stone at a roughness of 0.85 today (*measured*, section 2). From M4A.0f2 each has its own colour, roughness and `metallic`. |

  The first commit of each of M4A.0f1 and M4A.0f2 lists, for every frame of the record, the stock names that it shows, so the size of each record is known before a picture is made.
- **The colour mapping.** `linearColour` takes the exact triple: `[0.55, 0.29, 0.21]` for `brick`, with no rounding. `colour` is its preview and is never typed by hand: the unit runs `automata check --write` on the 26 files, which writes `swatch(linearColour)` (*measured*: `checkSwatch` in `packages/3d/src/materials/colour.ts:33-51` offers that replacement). `automata check` with no flag then passes on all 26. Both lights read `baseColour`, which prefers `linearColour`, so the rounding of `colour` reaches no pixel.
- **`directOnly`, `calibration` and `baked` leave the material.** No file sets them (*measured*). `baked` is the lightmap of one mesh and comes from the scene through `bakedMeshes`, as today. `directOnly` and `calibration` are reached only by the calibration fixtures of section 3.8, through an argument of `packPhysical` that is not exported.
- **Wear, in one statement.** A mesh has a `condition`. **Both lights apply the same wear:** they add `{ pristine: 0, weathered: 0.09, worn: 0.2 }` to `roughness`, up to 1, and to `normalStrength` (*measured* for Modern at `modern/materials/settings.ts:75-78`), and both darken by the grime term of section 6.4. Section 6.4 says the same. The physical light does not darken by grime today, so its `weathered` and `worn` meshes move in M4A.0f2.
- **A mesh with no `condition` is `weathered` under both lights.** Today it is `weathered` under the retro light and `pristine` under the physical one (*measured*, section 2). One material needs one rule, and `weathered` keeps the larger set of approved frames, the Vintage one. The physical frames of such meshes move in M4A.0f2 and are in its record.

### 3.2 `light3D`: no `retro`

`packages/core/src/scene-fields/appearance.ts` loses both `retro` objects, at `:36` and `:71`. `LightValue` in `packages/3d/src/materials/light.ts` becomes `z.infer<typeof lightSchema>` with `readonly id` and `linearColour`. Four places of source stop reading the block: `vintage/settings/lights.ts:14`, `:25` and `:26`, `appearance/weather.ts:87` and `material-draw/bind.ts:40`.

No content file holds the block (*measured*, section 2), so no content file is edited and no picture of a game moves for this reason. The users are tests, and M4A.0d rewrites each:

| File | Today | After |
| --- | --- | --- |
| `packages/3d/tests/features/materials/sphere.ts:44` | A sun with `lux: 65000` and `retro: { strength: 0.65 }` | The block goes. `65000 / 100000` is 0.65, so the strength that reaches the retro light is equal, and the frames of that fixture hold. |
| `tests/material-kinds.test.ts:137` and `:148` | A sun with `retro.strength` 0.41 and a spot with 0.52 and `radius: 5` | The cases set `lux`, `lumens` and `range` that give the same numbers by C4: `lux = strength * 100000`, `lumens = strength * 1000`, `range = radius`. |
| `tests/material-kinds.test.ts:172-173` | Two cases that a wrong `retro` block is refused | One case: any `retro` key is refused, because the schema is strict. |
| The snapshots of the `material-kinds` and `kit-kinds` tests | They list the schema of a light where they list fields | Written again, with the key gone. The unit confirms which of them name it. |

`packages/tools/tests/features/check/materials.test.ts:36` and `:61` use `Material.retro` and change in M4A.0f1, not here.

### 3.3 The lamp of a look

In `packages/3d/src/light/lamps.ts`, not exported from a public entry:

```ts
/** What each loop reads of one lamp. The retro loop reads a strength with no unit, the physical loop a flux in lumens. */
export type LampPower = { readonly retro: number; readonly physical: number }
/** The only conversion of a `light3D` (contract C4). */
export const lampPower = (lumens: number): LampPower => ({ retro: lumens / 1000, physical: lumens })
/** How many lamps the loop of a light can hold: 32 and 240. The two numbers are constants of the two shader layouts, and this reads them. */
export const lampCapacity = { retro: vintagePointLimit, physical: pointLimit } as const
export const lampCutReasons = {
  level: 'The quality level draws fewer lamps.',
  capacity: 'The light of this look holds fewer lamps.',
} as const

/** One lamp as a look draws it. A sun is not a lamp. */
export type LookLamp = {
  readonly id: string
  readonly position3D: Vector3D
  /** Metres. */
  readonly range: number
  readonly colour: LinearColour
  readonly power: LampPower
  /** A zero axis is a point lamp. */
  readonly axis3D: Vector3D
  readonly cone: { readonly inner: number; readonly outer: number }
  readonly lamp: 'exterior' | 'interior' | 'none'
  readonly shadow: boolean
  readonly flicker?: { readonly amount: number; readonly speed: number; readonly seed: number }
  /** 0 today. `RL-5` writes them (contract C5). */
  readonly reserved: readonly [number, number]
}
/**
 * Makes the lamps of a frame for one light. A `point`, a `spot` and an `area` light each become one lamp, and a sun becomes none.
 * Ranks `lights` and then `cardLamps`, each by distance to `focus`, then `id`, then the order given, and cuts at `min(limit, lampCapacity[lighting])`.
 * Applies `flicker` at `time` to both numbers of `power`, and holds it still under `lessMotion`.
 */
export declare function lookLamps(
  lights: readonly Light[],
  cardLamps: readonly LookLamp[],
  frame: {
    readonly lighting: 'retro' | 'physical'
    readonly limit: number
    readonly focus: Vector3D
    readonly time: number
    readonly lessMotion: boolean
  },
): { readonly lamps: readonly LookLamp[]; readonly lowered?: LoweredPass }
/** Four rows of four floats for each lamp. `scale` gives what the loop multiplies the colour by. */
export declare function packLamps(lamps: readonly LookLamp[], rows: Float32Array, scale: (lamp: LookLamp) => number): void
```

`LookState.stageLights` in `look-definition/definition.ts` becomes `stageLights?(lights: readonly Light[], cardLamps: readonly LookLamp[]): void`.

In `packages/3d/src/shaders/shared/lamps.ts`:

```ts
/** Rows of a lamp: [x, y, z, range], [r, g, b, scale], [axis * (2 + cone.inner), cone.outer], [shadowSlot + 1, lampKind, reserved0, reserved1]. */
export const lampRows = 4
export const lampSlots = (rows: UniformArrayNode<'vec4'>, index: Node<'int'>) => ({ /* place, range, colour, scale, axis, outer, shadowSlot, kind, reserved */ })
```

**Conversion happens on the processor, once.** The retro light packs `scale = power.retro`, so rows 1 to 3 of a `light3D` lamp hold the numbers of today, float for float. The physical light packs `scale = power.physical * gain / (400π)`, where `gain` is the film gain of the lamp kind, as `modern/lights/lights.ts:83-84` works it out today. No shader divides by 1,000. The third row keeps the packing of today's retro cone (*measured* at `vintage/light/lights.ts:25-27`). The physical loop reads rows 1, 2 and 4.

**One call a frame (C2).** `stage/cards/stage.ts` keeps the lamps of the `light3D` objects that `lights()` finds and the lights of the card frame that `prepare()` reads, and makes one call for the frame: `stageLights([...sceneLights, ...frameLights], [])`. A frame with no card frame still makes its one call. The gains of the simulation's `flicker` table stay where they are, in `lightOf`.

**The cut and its order (C3).** Both lights rank before they cut. This moves frames:

| Light | Today | From M4A.0d | Frames that move |
| --- | --- | --- | --- |
| Retro | The first `passes.lights` lamps in the order given, then a rank by distance | A rank by distance, then the cut | Every frame with more lamps than `passes.lights`. At `low` that is more than 4. At `medium` it is more than 16. At `high` and `ultra` the capacity of 32 already ranked, so nothing moves. |
| Physical | The first `passes.lights` lamps in the order given, with no rank | The same rank and cut | Every frame with more lamps than `passes.lights`: more than 4 at `low`, 16 at `medium`, 64 at `high`. |

The first commit of M4A.0d prints the count of lamps of every frame of the record against its cut, so the list of moving frames is known before a picture is made. Each is recorded as provisional (section 1.3). A lamp that a look owns through `prepareLights` ranks with the `light3D` lamps.

**`area` and `flicker`.** A lamp of the type `area` becomes a point lamp at its place with its `lumens` and its `range`. Neither loop reads `size` or `direction3D` of it, as today, and `passNotes3D` says so. The physical light starts to read `flicker`, because both lights share `lookLamps`. Only `packages/3d/tests/fixtures/effects/effects.json` holds a `flicker` (*measured*), and its physical frames are recorded again if they move.

**Exact sizes of the two lamp arrays (C5).** A row is one `vec4`, 16 B. On WebGL2 each uniform array is a block of its own, and a block may hold 16,384 B (section 2).

*Retro.* The row numbers come from one formula. No number is typed.

```ts
// packages/3d/src/shaders/vintage/light/layout.ts
export const vintagePointLimit = 32                            // `lampCapacity.retro` reads it
const lampEnd = vintagePointLimit * lampRows                   // 128: the first row after the lamps
const sunMatrixRows = 4
export const vintageLightRows = {
  sunProjection: uniformRow(lampEnd),                          // 128 to 131
  sunDirectionStrength: uniformRow(lampEnd + sunMatrixRows),   // 132
  sunTintAmbient: uniformRow(lampEnd + sunMatrixRows + 1),     // 133
  contacts: uniformRow(lampEnd + sunMatrixRows + 2),           // 134 to 165
  firstStrength: uniformRow(contacts.index + 1),               // 135 (first row of contact pools)
} as const
export const vintageLightLength = vintageLightRows.contacts.index + contactLimit * contactRows   // 166
```

| | Rows | Bytes |
| --- | ---: | ---: |
| Today: 32 lamps of 3 rows, the sun at 96 | 134 | 2,144 |
| From M4A.0d: 32 lamps of 4 rows (0 to 127), the sun at 128 | 166 | **2,656** |

*Physical.* `lightLength(limit) = 21 + 4 * limit + 32`. The array is declared for each program at the length of **its own** `lights` parameter, cut at the capacity, where today every program declares 565 rows.

| `passes.lights` | Lamps in the array | Rows | Bytes |
| ---: | ---: | ---: | ---: |
| 4 (`low`) | 4 | 69 | 1,104 |
| 16 (`medium`) | 16 | 117 | 1,872 |
| 64 (`high`) | 64 | 309 | 4,944 |
| 256 (`ultra`) | 240 | 1,013 | **16,208** |
| Today, every program | 256 of 2 rows | 565 | 9,040 |

- 256 lamps of 4 rows would be 1,077 rows and 17,232 B, which no WebGL2 block must hold. So `pointLimit` of `shaders/modern/frame/layout.ts` falls from 256 to 240, and `lampCapacity.physical` reads it. The default `lights: 256` of `ultra` stays in the file format. A scene with more than 240 lamps at `ultra` gets the `lowered` entry with the capacity reason. `packages/3d/tests/modern/probes.ts:11` builds 256 lamps (*measured*) and expects 240 drawn from M4A.0d on.
- **A length that follows a parameter.** `ShaderInput.length` in `packages/core/src/pipelines/shader.ts` is a fixed number today. It becomes:

  ```ts
  /** Makes it an array. A number is its length. The other form takes the length from a parameter of the program: `base + each * min(value, most)`. */
  readonly length?: number | { readonly parameter: string; readonly base: number; readonly each: number; readonly most: number }
  ```

  `program.ts:148-149` works the number out from `choice.parameters` before it calls `shaderInput`. `shadowInputs` declares `lights` as `{ parameter: 'lights', base: 53, each: lampRows, most: pointLimit }`. The processor already fills only the prefix of `lightLength(passes.lights)` rows (*measured* at `modern/lights/lights.ts:37`), and the shader already places the contact rows from its `limit`, so neither changes its arithmetic.
- **The assertion.** The contract test computes each number of the two tables from the layout, compares it with the number written here, and fails on any `lights` input above 16,384 B. It also proves, for every limit from 0 to the capacity, that the lamp rows `[first, first + 4 * limit)` and the rows after them share no row.

### 3.4 `look3D`: flat, with no shim

```ts
export type LookSettings = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'look3D'
  preset: string
  lighting: Lighting
  atmosphere: string
  textures: 'source' | 'palette'
  textureFilter: 'nearest' | 'bilinear'
  edges: boolean
  toneMap: 'none' | 'ACES' | 'AgX'
  filters: readonly FilterEntry[]
  passes: Readonly<Record<QualityLevel, PassSettings>>
  gridLines?: number
  jitter?: boolean
  ditherFades?: boolean
  splatSky?: number
}
```

`lookSchema` loses the line `hybridScreen`. `fromLegacy` in `appearance/schema.ts` drops a key `hybridScreen` from an old file, so a file of a game still loads, and `lookNotes` says `hybridScreen was removed.` once.

### 3.5 `PassSettings`

Every pass setting of A24 is a field of `PassSettings`. There is no setting beside it.

```ts
export type PassSettings = {
  // ...the 21 fields of today, unchanged...
  /** Multiplies `gridLines` of the look. The count of lines never passes the height of the output. */
  lineScale: number
  /** Changes the line scale with the distance from the camera to what it looks at. Left out, the scale is `lineScale` alone. */
  lineDistance?: { near: number; far: number; farScale: number }
  /** 0 compares each pixel with every swatch. 64 reads a table of 64 by 64 by 64. */
  paletteTable: 0 | 64
  /** Steps of the screen-space contact shadow. 0 is off. */
  contactShadows: 0 | 4 | 8 | 16
  /** Outlines at creases and material seams too. `edges` of the look turns outlines on. */
  outlineSeams: boolean
  /** The two keys of bloom. Left out, the keys of the light. */
  bloomKeys?: { brightness: readonly [number, number]; warmth: readonly [number, number] }
  /** How many see-through splats a frame sorts. 0 draws them with ordered coverage and sorts none. */
  translucentSplats: number
}
```

Zod delta in `level()` of `packages/3d/src/appearance/passes.ts`. The function already has `count` and `share` (*measured* at `:39-40`), and the delta declares neither again.

```ts
const signed = z.number().min(-1).max(1)
const scale = z.number().positive().max(2)
lineScale: field(scale.default(base.lineScale), { label: 'Line scale', unitless: 'Multiplier' }),
lineDistance: z.strictObject({
  near: field(z.number().nonnegative(), { label: 'Near', unit: 'metre' }),
  far: field(z.number().positive(), { label: 'Far', unit: 'metre' }),
  farScale: field(scale, { label: 'Far line scale', unitless: 'Multiplier' }),
}).optional(),
paletteTable: field(z.literal([0, 64]).default(base.paletteTable), { label: 'Palette table', unit: 'count' }),
contactShadows: field(z.literal([0, 4, 8, 16]).default(base.contactShadows), { label: 'Contact shadow steps', unit: 'count' }),
outlineSeams: field(z.boolean().default(base.outlineSeams), { label: 'Outline seams' }),
bloomKeys: z.strictObject({
  // The largest channel of a pixel before the tone curve. It may pass 1, as the physical key of today does at 1.65.
  brightness: field(z.tuple([z.number().nonnegative(), z.number().nonnegative()]), { label: 'Brightness key', control: 'vector2D', unitless: 'Largest channel' }),
  // Red less blue lies between -1 and 1. Two equal numbers are a step, and [-1, -1] lets every colour through.
  warmth: field(z.tuple([signed, signed]), { label: 'Warmth key', control: 'vector2D', unitless: 'Red less blue' }),
}).optional(),
translucentSplats: field(count.default(base.translucentSplats), { label: 'Sorted splats', unit: 'count' }),
```

| Field | `low` | `medium` | `high` | `ultra` | Moves a picture at its default |
| --- | ---: | ---: | ---: | ---: | --- |
| `lineScale` | 1 | 1 | 1 | 1 | No |
| `paletteTable` | 0 | 0 | 0 | 0 | No |
| `contactShadows` | 0 | 0 | 8 | 16 | Yes, under the physical light at `high` and `ultra`. Recorded in M4A.0m. |
| `outlineSeams` | false | false | false | false | No |
| `translucentSplats` | 0 | 16384 | 65536 | 131072 | Yes, for a figure with see-through splats. Recorded in M4A.0i. |

- `lineDistance.far` must be above `near`, and the schema says so in a `superRefine`.
- **The maxima fell from 4 to 2.** `lineScale * farScale` is then at most 4, where Revision 1 allowed 16: a look of 360 lines could ask for 5,760. Section 7.1 clamps the count to the height of the output as well, so no setting can make a target taller than the canvas.
- `bloomKeys.brightness` is the largest of the three channels, and it is named for that. It is not a luminance.
- `passNotes3D` gains a row for each field under each light in the unit that adds the field, and the key-walk test of M4A.0q1 fails until it does (section 9.1).

### 3.6 `ScreenFilter`, the reserved name `pixel` and the palette

`FilterEntry` keeps its shape. `FilterAccess` and `ScreenFilter` each gain one optional member (*measured* base shapes in `packages/core/src/view/filters.ts`).

```ts
/** Exposes motion, flashing and presentation preferences to filters. */
export type FilterAccess = {
  readonly lessMotion: boolean
  readonly lessFlashing: boolean
  readonly flags?: Readonly<Record<string, boolean>>
  /** Cells on one side of the table that a palette filter may read in place of its search. A stage with no pass settings leaves it out. */
  readonly paletteTable?: 0 | 64
}
export type ScreenFilter = {
  // ...the members of today...
  /** The features of its program for these settings. Left out, none. Asked once, when the step is built. */
  features?(settings: Json, access: FilterAccess): readonly string[]
}
/** Names that a later spec owns. A filter of a game or an extension may not take one. */
export const reservedFilterNames = ['pixel'] as const
```

- **How `paletteTable` reaches the filter.**
  1. `filterStep(step, globals, access)` takes the access as a third argument and asks `filter.features?.(settings, access)`. The check `filter.name === 'grade'` of today (*measured* at `runner.ts:41-45`) goes: `gradeFilter.features` returns `SHARPEN` and `DEBAND` from its settings. So the runner names no filter.
  2. `paletteSnapFilter.features` returns `TABLE` when `access.paletteTable` is 64, and `DITHER` when `settings.dither` is above 0.
  3. **3D.** `packages/3d/src/filters/nodes.ts` builds the filter nodes of a look and has the pass settings of the active level. It passes `{ ...access, paletteTable: passes.paletteTable }`. The nodes are built again when the level changes, as every node of a look is.
  4. **2D.** `packages/2d` is not edited. `filterRunner` gives `filterStep` the access of its frame, which has no `paletteTable`. The feature `TABLE` is never chosen, and the program and the bytes of a 2D game are those of A-25c. `dither` is a setting of the filter, not of a pass, so a 2D game may set it and gets the dither with the exact search.
  5. **The table picture** is drawn by `paletteTable(owner, step)` in the new file `packages/core/src/render/filters/palette-table.ts`. Whoever builds a step whose features hold `TABLE` calls it once and binds the result to the input `table`: `filters/nodes.ts` in 3D. Section 7.2 has its content.
- **Only the name is reserved, and no list is reordered.** `filterSteps` keeps the order of the list, as today (*measured*: it moves only display filters behind scene filters). Revision 1 fixed an order `grade`, `pixel`, `paletteSnap`, which would have reordered the lists of existing looks. That constant is dropped. `filterSteps` skips an entry named `pixel` where it stands, and `automata check` notes `The filter "pixel" is reserved and draws nothing yet.` Registering a `ScreenFilter` named `pixel` throws `"pixel" is a reserved filter name.` The later spec that builds `pixel` decides where an author puts it. The frame gives it what it will need: `FrameView3D` gains `readonly lines: number`, the count of render lines of this frame (section 7.1). Nothing else is built for it.
- **A filter that a stage appends keeps the rule.** The photo camera of M4A.4d appends one `colourMatrix` entry, a scene filter, at the end of the look's list. `filterSteps` keeps the order of the list, so it runs after every scene filter of the look (`grade`, `paletteSnap` and `pixel` where they stand) and before every display filter, which `filterSteps` already moves last. `colourMatrix` is not reserved: M4A.4d registers it as a public filter, and a look may list it anywhere. M4A.0 builds nothing for it beyond the `features` member above.
- **The palette filter gains a dither.**

  ```ts
  const schema = z.strictObject({
    palette: field(z.string().min(1), { label: 'Palette', reference: 'palette', control: 'reference' }),
    dither: field(z.number().min(0).max(1).optional(), { label: 'Dither', unit: 'share' }),
  })
  ```

  `dither` left out is 0, and with no `TABLE` the filter then draws the bytes of A-25c. Section 7.2 has the table and the formulas.
- **No palette in code, and the shared ones where 2D reaches them.** `paletteSnap` reads `palette` files alone, as today. The two public palettes are files of `core`, because a 2D game depends on `core` and not on `3d`:
  - `packages/core/presets/palettes/resurrect64.json`, a `palette` file with the 64 colours of `packages/art/src/palette/resurrect64.ts` in the same order. `art` does not depend on `core` (*measured*), so the two lists stay two, and a test holds them equal.
  - `packages/core/presets/palettes/automata56.json`. `automata56` leaves `packages/3d/src/shaders/plain/palette.ts`, and `automataLook` reads the file when the look opens (`D5`, locked).
  - `packages/core/package.json` ships `dist` alone today (*measured*). Its `files` gains `presets`, and the packed-consumer test proves that a 2D starter can list both palettes in its manifest.

  After M4A.0l a search for a `#rrggbb` list of more than eight colours in `packages/3d/src` and `packages/core/src/render` finds none, and a test runs that search.

### 3.7 Type leaks of two upstream declarations

Both are fixed in M4A.0a, in `core`, with no change of behaviour.

```ts
// packages/core/src/world/traits.ts, exported from index.ts in place of the koota name
import type { Schema, Trait as KootaTrait } from 'koota'
/** A component definition. The default is the widest schema, never `any`. */
export type Trait<Fields extends Schema = Schema> = KootaTrait<Fields>

// packages/core/src/content-set/snapshot.ts
type Primitive = string | number | bigint | boolean | symbol | null | undefined
/** Makes nested properties read-only. A branded primitive such as `ResourceUID` stays itself. */
export type DeepReadonly<Value> = Value extends Primitive
  ? Value
  : Value extends (...parts: never[]) => unknown
    ? Value
    : Value extends object
      ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
      : Value
```

- `packages/core/src/index.ts:111` becomes `export type { Entity, World } from 'koota'` and `export type { Trait } from './world/traits.ts'`.
- *Planned:* if `Trait<Schema>` is not assignable where `koota` asks for `Trait<any>` in a public signature of `core`, the wrapper is narrowed at that one signature with a named generic, and the unit lists the place. If more than three signatures need it, the unit stops and reports, and the fallback is to keep the export and add the `any` to an allow list of one line in the new test.
- A new test, `tests/declaration-types.test.ts`, builds the packages and fails when a `.d.ts` under `packages/*/dist` of a public package holds the type `any` outside a comment. It has an allow list that starts empty. A second case asserts that `DeepReadonly<ResourceUID>` is assignable to `string` and to `ResourceUID`, with `expectTypeOf`-style conditional types checked by `tsc`.

### 3.8 Deletions

| Deleted | Files (*measured*) | Unit |
| --- | --- | --- |
| Shim `LookSettings.hybridScreen` and the hybrid screen | The 11 places of section 2. `aperture`, `transition` and the branch `hybrid` leave `reconstruct.ts` and `screen.ts`. `screenOffset.hybrid` leaves `layout.ts`. | M4A.0c |
| Shim `Light.retro` | `core/src/scene-fields/appearance.ts`, `3d/src/materials/light.ts`, `3d/src/vintage/settings/lights.ts`, `3d/src/appearance/weather.ts`, `3d/src/material-draw/bind.ts`, and the tests of section 3.2. No content file. | M4A.0d |
| The two lamp types of the looks | `PointLight` of `vintage/settings/settings.ts` and of `modern/materials/settings.ts`. Both become `LookLamp`. `packLights3D` of `vintage/light/lights.ts` becomes a caller of `packLamps`. | M4A.0d |
| Shim `Material.retro` and the Vintage generator | `retroSchema` and `RetroMaterial` of `3d/src/materials/material.ts`. `pattern`, `cobbles`, `panel`, `weathered`, `surface` and `stripePeriodic` of `shaders/vintage/scene/material.ts`, and the file itself. `vintage/materials/material.ts` is deleted, and `glowRegion3D` moves to `surfaces/world.ts` as `paneRegion3D`. The `retro` block of the 26 material files. `built-scene/material.ts` and `materials/stock.ts` keep only the list of the 22 names and the vertex id. | M4A.0f1 |
| Shim `Material.physical` and the Modern generator | `physicalSchema`, `PhysicalMaterial` and `Overrides` of `3d/src/materials/material.ts`. `modern/materials/tiles.ts`. `modernMaterials` in `settings.ts` goes with it: the 22 files are the one table. `modern/materials/file.ts` and `names.ts` lose the third slot of `repeat`. The `physical` block of the 26 material files. | M4A.0f2 |
| The shim test's list | `tests/gate-a-shims.test.ts` goes from four entries to three in M4A.0c, two in M4A.0d, one in M4A.0f1 and none in M4A.0f2. With `shims = []` and `allowed = new Set()` it keeps both tests and is renamed `tests/no-shims.test.ts`. | M4A.0f2 |

**Trims (`D7`, locked as the table says).** The brief of this spec names them. No audit under `docs/superpowers/audits/` at the base commit marks them as candidates (*measured*: `a-33b/README.md` lists them only as renamed exports). All are public exports today and all have users inside the repository.

| Export | Entry | Users (*measured*, files) | Disposition |
| --- | --- | --- | --- |
| `basin` | `3d/modern` | 2 test files, `examples-3d/modern` | Moves to `packages/examples-3d/modern/src/`. The tests use the example's copy through its browser spec, or a fixture of five lines. |
| `lantern` | `3d/modern` | Tests, fixtures, `3d/examples/hd2d` | Deleted. A lamp is a `light3D` object or a `Light` literal. M4A.0d has already made it return a `LookLamp`, so this unit only removes the export and moves its users. |
| `calibrationBox`, `calibrationRows`, `calibrationSphere` | `3d/modern` | 5 test files, `examples-3d/modern`, `tests/material-kinds.test.ts` | Move to `packages/3d/tests/fixtures/calibration/`. `examples-3d/modern` loses its calibration view. |
| `corridorLightmap` | `3d/modern` | 1 test file | Moves into that test's fixture. |
| `vintageBox` | `3d/vintage` | 4 test files, 5 examples | Moves to `packages/examples-3d/shared/src/room.ts`. The tests of `3d` get a fixture. |
| `vintageInspection` | `3d/vintage` | 2 example specs, 2 examples, `tests/lib/headless-games.ts` | Moves to `packages/examples-3d/shared/src/inspection.ts`. |
| `coarseBakeProfile` | `world-builder` | 9 test files, `commands/light.ts`, `README.md` | Leaves `index.ts`. It stays in `environment/build.ts` for the command and the tests. |
| `auditAnatomy` | `world-builder` | 2 test files | Leaves `index.ts`. It stays in `anatomy/audit.ts` for its tests. M4A.1 does not touch it: the bake gate of Spec A section 12.9 is `findLayerLeaks` of `3d/bake`. |
| `Inspection` (type) | `world-builder` | `inspection/capture.ts` | Leaves `index.ts`. |

`tests/characterization/api.snap`, `docs/api/3d.md`, `docs/api/world-builder.md` and their copies in `packages/tools/docs/api/` are generated again in the unit, and `tests/duplicate-code.test.ts` stays green.

---

## 4. Dependencies and licences

### 4.1 The two packages

*Measured* on the registry on 2026-12-27, and in tarballs unpacked outside the repository.

| | `fflate` | `meshoptimizer` |
| --- | --- | --- |
| Version to pin | **0.8.4**, the latest | **1.3.0**, the latest |
| Licence field | MIT | MIT |
| Licence file | `LICENSE`, "MIT License, Copyright (c) 2026 Arjun Barrett" | `LICENSE.md`, "MIT License, Copyright (c) 2016-2026 Arseny Kapoulkine" |
| Dependencies | None | None |
| Unpacked size | 836,063 bytes | 313,134 bytes |
| Integrity | `sha512-31zLjOeU…` as `pnpm-lock.yaml:1793` holds it | `sha512-2oZqMAcEEiCtXWUjIGtZ71oPx1B0ZxYGTqIKsXB1wzWFhleNsCFxQuUJzgCV706bRcwPWtMGf1odmQvAcqKkIw==` |
| In the lockfile today | Yes, 0.8.4, for `tools` (unit A-31b) | Yes, **1.1.1**, for the development package `@types/three` alone |
| New dependent | `@automataframework/world-builder`, in `dependencies`, exactly `0.8.4` | `@automataframework/world-builder`, in `dependencies`, exactly `1.3.0` |
| Only importer | `packages/world-builder/src/codecs/deflate.ts` | `packages/world-builder/src/asset-shape/levels.ts` |
| Reaches a shipped game | Never. Build only. | Never. Build only. |

- **One version of each.** `pnpm-workspace.yaml` has `overrides: { math: 0.2.0 }` today. M4A.0p adds `meshoptimizer: 1.3.0`, so `@types/three` resolves to the same version and the lockfile holds one. If `pnpm typecheck` fails with the override, the fallback is two exact versions and one test that names the pair, which is the one exception that Spec A section 8.6 rule 1 already allows for `math`.
- **The unit reads each licence file again** from the installed package and copies it into `THIRD_PARTY_NOTICES.md`, as Spec A section 8.6 rules 1 and 2 ask.

### 4.2 Files that the unit edits

| File | Edit |
| --- | --- |
| `packages/world-builder/package.json` | Two exact dependencies |
| `pnpm-workspace.yaml`, `pnpm-lock.yaml` | The override, and the lockfile from `pnpm install` |
| `packages/world-builder/src/codecs/deflate.ts`, `pictures/png.ts` | The adapter of `fflate` and the row filters. `packages/world-builder/tests/pictures.test.ts` and `prepare-picture.test.ts` import `deflate.ts` too (*measured*) and are edited with it. |
| `packages/3d/src/modern/baked-light/atlas.ts` | `decode` undoes all five filters (section 10.3, p). |
| `THIRD_PARTY_NOTICES.md` | The row of `fflate` reads `tools (zip exports) and world-builder (baked pictures)`. A new row and a new licence section for `meshoptimizer` 1.3.0. The palette credit is not here: M4A.0l adds it (section 4.3). |
| `tests/package-boundaries.test.ts` | The test of A-31b expects `fflate` at 0.8.4 in `tools` and `world-builder` alone, and the importers `['tools/src/sync/zip.ts', 'world-builder/src/codecs/deflate.ts']`. A new test expects `meshoptimizer` at 1.3.0 in `world-builder` alone, one lockfile key that starts `meshoptimizer@`, and the one importer. A third builds the 3D starter and finds no input under `node_modules/fflate` or `node_modules/meshoptimizer`, as the test for `navcat` does at line 161. |
| `packages/world-builder/tests/architecture.test.ts` | The allow list gains both names. The `/kinds` entry and the parts that make characters still reach neither. |
| `tests/licences.test.ts` | No rule changes: both packages declare MIT and the third test already visits every runtime dependency of a public package. The unit adds one case: every such dependency has a row in `THIRD_PARTY_NOTICES.md` at the version of its `package.json`, if no test holds that today. |
| `tests/open-boundary.test.ts` | No adapter is added. Neither package opens a socket or reads a URL. The test must pass unchanged, and the unit says so. |
| `knip.json` | Only if `knip` reports the WebAssembly loader of `meshoptimizer` |

### 4.3 The palette `resurrect64`

- *Measured* on 2026-12-27: `https://lospec.com/palette-list/resurrect-64.json` answers with the name "Resurrect 64", the author "Kerrie Lake" and a list of colours whose first 59 are those of `packages/art/src/palette/resurrect64.ts`, in the same order. The answer was read to 600 bytes, so the last five were not compared.
- *Measured:* a text search of the palette's page found no licence statement. The page is public and names its author.
- **The credit is added without condition.** `art` ships these 64 colours today and no notice names them (*measured*). So M4A.0l adds, under a new heading `Palettes` of `THIRD_PARTY_NOTICES.md`, the row: Resurrect 64, by Kerrie Lake, from the Lospec palette list, with the address and the date it was read. The row is a credit for data and not a software licence. It is owed for the copy in `art` whatever becomes of the stock file.
- **The stock file is added (`D6`, locked).** Before M4A.0l adds `packages/core/presets/palettes/resurrect64.json` it compares all 64 colours with the source and records what the terms of the site say beside the credit. If the terms forbid redistribution with credit, the unit stops and reports: the same terms would then cover the copy that `art` already ships, and that is a new decision for the owner. The table and the dither are proved in that case on a palette file of the test fixtures that the framework makes itself.
- No private palette, look or atlas enters the repository in any case (A24).

---

## 5. Splats

One shader path draws every splat. The functions are in a new module, `packages/3d/src/shaders/splat/`, which takes `shaders/shared/splat.ts` and `shaders/shared/footprint.ts` (120 lines today). `plainSplat`, `vintageSplat` and `modernSplat` call them.

### 5.1 Constants

```ts
/** A splat whose middle is closer than this is not drawn, in metres of clip `w`. */
export const splatNearCull = 0.12
/** The place of a splat is held inside the frustum before the Jacobian is taken, in device coordinates. */
export const splatClamp = 1
/** Half the widest quad of a splat, in device coordinates. */
export const splatFootprintCap = 0.45
/** The low-pass floor of a footprint, in output pixels. */
export const splatFootprintFloor = 0.75
/** Past this the middle of a splat cannot reach the picture: the frustum and the cap. */
export const splatReach = splatClamp + splatFootprintCap
/** A splat at or above this opacity is solid. */
export const splatSolidOpacity = 0.9
```

Today's values are 0.12, 1.35, 0.35, 0.75 and 1.35 (section 2). The cap and the clamp are the two that A24 changes (`D2`, locked as A24 says). `splatSolidOpacity` is *planned*: M4A.0i first prints the histogram of opacity of every figure of the repository and records it.

### 5.2 The cull and the fade at the near plane

With `a`, `b` and `c` the three axes in clip space and `m` the middle:

```
depthRadius = splatExtent * sqrt(a.w² + b.w² + c.w²)
n           = max(near, splatNearCull)
fade        = ORTHOGRAPHIC ? 1 : clamp((m.w - n) / max(depthRadius, 1e-6), 0, 1)
drawn       = (fade > 0)
          and (m.z >= nearZ)
          and (max(|m.x|, |m.y|) <= m.w * splatReach)
```

```ts
/** 1 when the whole splat is past the near plane, 0 when its middle has reached it. */
export const splatNearFade = (centre: Vector4, depthRadius: Node<'float'>, near: Node<'float'>, orthographic: boolean) =>
  orthographic ? float(1) : centre.w.sub(near.max(splatNearCull)).div(depthRadius.max(1e-6)).clamp()
export const splatInView = (centre: Vector4, fade: Node<'float'>) =>
  Fn((builder: NodeBuilder) => {
    const nearZ = builder.renderer.coordinateSystem === WebGLCoordinateSystem ? centre.w.negate() : float(0)
    return fade.greaterThan(0)
      .and(centre.z.greaterThanEqual(nearZ))
      .and(centre.x.abs().max(centre.y.abs()).lessThanEqual(centre.w.mul(splatReach)))
  })()
```

- **A splat fades in across its own depth.** Revision 1 culled a splat the moment its nearest part reached the near plane, so a splat of 20 cm vanished whole in one frame. Now it is drawn in full while all of it is past the plane (`fade = 1`), it fades while the plane cuts it, and it is gone when its middle reaches the plane (`fade = 0`). The middle is past `n` whenever the splat is drawn, so `m.w` is at least 0.12 and the Jacobian of section 5.3 never divides by a small number. The graphics processor clips the part of the quad that is before the plane.
- **How the fade is applied.** A see-through splat multiplies its opacity by `fade`. A solid splat writes depth and cannot blend, so it keeps a pixel when `fade > bayerThreshold(pixel)`, the ordered coverage of section 5.4.
- **A splat behind the camera** has `m.w <= 0`, so `fade` is 0.
- **Under an orthographic camera** `a.w`, `b.w` and `c.w` are 0 and `m.w` is 1. Revision 1 compared that 1 with `near`, which would drop every splat of a camera whose `near` is 1 or more. The splat shaders already have the feature `ORTHOGRAPHIC` (contract C8), and under it the fade is 1 and the second clause decides, as today.
- `near` rides in the fourth slot of `splatSettings`, which `keepRatio` leaves free in section 5.5. A culled splat goes to `vec4(2, 2, 2, 1)`, as today.
- **The fixture and its bound.** `packages/3d/tests/fixtures/splats/near-walk`: the camera walks at 1.5 m/s through a figure whose largest splat has a `depthRadius` of 0.1 m, at 60 frames a second. Between two frames the fade of that splat changes by `1.5 / 60 / 0.1`, a quarter. The test on the processor holds that `fade` is continuous and never falls as `m.w` rises. The browser test holds that no splat's opacity changes by more than 0.26 between two frames of the walk, and that the largest difference of a pixel between two frames stays under a bound which the unit records. The cull of Revision 1 fails both.

### 5.3 The Jacobian and the footprint

```
ndc   = clamp(m.xy / m.w, -splatClamp, splatClamp)
slope(axis) = axis.xy - ndc * axis.w                    // the perspective divide, differentiated at ndc
Σ     = [xx xy; xy yy], from the three slopes, as today
s     = splatFootprintFloor * (2 / size) * m.w          // the floor, in clip units, for each of x and y
cap   = splatFootprintCap * m.w / quadExtent
λ     = ½ (xx + yy + |(xx - yy, 2 xy)|)                 // the largest eigenvalue
g     = clamp((cap² - max(s.x², s.y²)) / max(λ, 1e-20), 0, 1)
Σ'    = g Σ + diag(s.x², s.y²)                          // the floor is added: a low-pass, not a clamp
L     = cholesky(Σ')                                    // (first, shear, second), as `ellipse` returns today
k     = sqrt(clamp(g² det(Σ) / det(Σ'), 0, 1))          // how much fainter a widened splat is
```

- `splatSlope` keeps its text but for the constant: `clamp(-splatClamp, splatClamp)`.
- **One form of the ellipse.** `ellipse(addPixel)` loses its argument and always adds. `splatEllipse` is the one export, and `filteredEllipse` is deleted. `quadExtent` is 1 for every look: the quad ends at one radius of `filteredCoverage`, as for `vintage` and `modern` today. `plain` moves from its hard edge at `splatExtent` to the same coverage.
- `k` multiplies the opacity of a see-through splat. A solid splat does not take it, so a far figure keeps no holes.
- The uniform `pixel` stays `1.5 / size` for every look, which is `splatFootprintFloor * 2 / size`. A test computes it from the constant.
- **The processor's reference.** The test that compares the robot fixture with a raster on the processor (Spec A section 3.11) gets the same formulas in the same unit. `statue.txt` and `crate.txt` are recorded again only if their bytes move, and then as provisional (section 1.3).

### 5.4 Two passes

| | Solid | See-through |
| --- | --- | --- |
| Which splats | `opacity >= splatSolidOpacity` | The rest |
| Drawn in | The scene pass, with `draws: 'solid'` | The clear pass, with `draws: 'clear'`, after the solid things |
| Coverage | `filteredCoverage(local, 1) >= 0.5` is drawn solid, the rest discarded | `alpha = filteredCoverage(local, opacity) * k * fade`, discarded under `1 / 255` |
| Depth, owner id | Written | Tested, not written, as every draw that blends (Spec A section 5.3) |
| Blend | None | `premultiplied` |
| Order | None needed | From back to front |
| Shadow | Casts, by `DEPTH_ONLY` | Casts none |

- **The split is made once,** when a figure or a cloud is prepared, in `packages/3d/src/surfaces/splat.ts`: two instance buffers from one list. The count of GPU bytes of a figure is the same as today, and it is flat from then on.
- **The sort** is a counting sort on the processor in a new module, `packages/3d/src/figure-draw/splats/`: 16-bit keys from the depth of each middle along the view direction, between the nearest and the farthest of the batch. It is stable, so equal keys keep their file order and a still camera gives a still picture.
- **When it runs again.** The keys are worked out in the space of the figure's root, from the rest places of the splats. So the order depends on two things alone: the transform of the root and the view. The sort runs again when the view direction, seen from the root, has turned by more than 2 degrees since the last sort, or the camera, seen from the root, has moved by more than 2 percent of its distance to the batch. **A new pose of the skeleton does not sort.** A walking figure under a still camera sorts once, where Revision 1 sorted on every frame of the walk.
- **What it uploads.** The see-through instance buffer is written once, with the split, and never again. A sort writes one `Uint32Array` of instance numbers, 4 bytes a splat: **65,536 bytes for 16,384 splats**, where Revision 1 rewrote the instances themselves, 1 MiB. The see-through draw has that array as its one attribute that changes, `order`, and its vertex shader reads the fields of splat `order` from the figure's splat rows. *Planned:* the first commit of M4A.0i proves that read on WebGL2 and on WebGPU, on Apple WebKit too. If WebGL2 cannot read the rows in the vertex stage on a reference phone, the fallback is the rewrite of the instance buffer in order, 1 MiB for 16,384 splats, with the same rule for when the sort runs, and the unit says so.
- **A skinned figure** is sorted by its rest places under the transform of its root. Splats that a joint has carried far may then blend in a slightly wrong order. It is accepted and stated, and the unit shows the worst case of the repository's figures.
- **The cap.** A frame sorts at most `passes.translucentSplats` splats, nearest batch first. A batch over the cap, and every see-through splat at `low`, is drawn in the solid pass with ordered coverage instead: a pixel is kept when `alpha > bayerThreshold(pixel)`. That needs no order, writes depth and costs no upload. `lowered` has one entry with `pass: 'translucentSplats'`.
- *Planned, not measured:* 16,384 splats sort in under 0.3 ms on a desktop. M4A.0i measures the sort and the upload on the reference phones before it sets the defaults of section 3.5.

### 5.5 Levels of detail that are filtered beforehand

The hash of `keepSplat` drops whole splats, so a figure flickers as its ratio moves. It is replaced by levels that are built once.

- **Where (`D4`, locked).** When a figure or a cloud is prepared, in `figure-draw/splats/levels.ts`, on the processor, from plain numbers. Nothing is baked, so no digest moves (section 1.4), and M4A.0j does not wait for M4A.0p. The result is cached with the geometry.
- **For each region.** A level is built for each value of the region byte on its own, so a face never merges with a collar. A cloud with no regions is one region.
- **The area of a splat.** A splat is an ellipsoid with the covariance `C`. Its area is that of the ellipse of its two widest axes, which does not depend on the view:

  ```
  λ₁ >= λ₂ >= λ₃ = the eigenvalues of C
  area(C) = π · √(λ₁ · λ₂)
  ```

  For a splat of the file the eigenvalues are the squares of its three scales. For a merged splat they come from the sweeps below.
- **Level `n`** merges the splats of level 0 that fall into one cell of a grid of `2ⁿ` times the median distance between neighbours of the region, in the rest pose. A merged splat matches the moments of its members, with the weight `wᵢ = opacityᵢ · area(Cᵢ)` of each:

  ```
  μ  = Σ wᵢ μᵢ / Σ wᵢ
  C  = Σ wᵢ (Cᵢ + (μᵢ - μ)(μᵢ - μ)ᵀ) / Σ wᵢ
  colour  = Σ wᵢ colourᵢ / Σ wᵢ                      // in linear numbers
  opacity = min(1, Σ wᵢ / area(C))
  joints, weights = the four joints with the largest Σ wᵢ weightᵢ, scaled to sum to 1
  ```

  The three axes of the merged splat are the eigenvectors of `C` times the roots of its eigenvalues. They come from eight Jacobi sweeps with the rotation worked out from square roots alone (`t = sign(θ) / (|θ| + sqrt(θ² + 1))`, `c = 1 / sqrt(t² + 1)`, `s = t c`), so no engine's own trigonometry is used and every engine gives the same levels. If two engines still differ, the fix is in that arithmetic: each sum is rounded to a 32-bit float with `Math.fround` after every step. Baking the levels is not a fallback.
- **How many.** Levels 1 and 2, which hold about a half and a quarter of the splats. They add about three quarters to the splat bytes of a figure, allocated once.
- **Which level is drawn.** For each region and each frame, from the pixels that its bounds cover: level 0 above `nearPixels`, level 2 below `farPixels`, level 1 between, with the numbers of `SplatLod3D` today (120 and 28 for `modern`). A change of level needs the measure to pass the border by 10 percent.
- **No pop, and which pass draws what.** For eight frames after a change both levels are drawn, and `share` runs from 0 to 1 over those frames. Each merged splat is solid or see-through by its own merged opacity against `splatSolidOpacity`, decided when the level is built.

  | During the eight frames | The level that leaves | The level that comes |
  | --- | --- | --- |
  | Its solid splats | The solid pass. A pixel is kept where `bayerThreshold(pixel) >= share`. | The solid pass. A pixel is kept where `bayerThreshold(pixel) < share`. |
  | Its see-through splats | The clear pass, with `alpha * (1 - share)` | The clear pass, with `alpha * share` |

  The two solid masks are complements, so every pixel is written by exactly one level and the depth has no holes. The see-through splats of both levels are sorted as one list, once when the change starts, and the leaving level drops out of the order when it ends. Both lists count against `passes.translucentSplats`. If the two together pass the cap, both are drawn with ordered coverage against the same two masks. Under `lessMotion` the change is one frame.
- **What goes.** `keepSplat`, `farStride`, `nearScale` and the fourth slot `keepRatio` of `splatSettings`. `SplatLod3D` becomes `{ nearPixels: number; farPixels: number }`. `filteredRadius` keeps its facing term and loses its scale from the stride.
- *Planned, not measured:* building both levels for 20,000 splats takes under 5 ms on a desktop. M4A.0j measures it on the reference phones and reports the load time of `examples-3d/troupe` before and after.

---

## 6. Surfaces in world metres

### 6.1 Where the functions live

A new module, `packages/3d/src/shaders/surface/`, holds shared TSL functions. Every one takes a place in metres and a footprint in metres for each pixel. The scene shader of each light calls them: `shaders/vintage/scene/scene.ts` and `shaders/modern/forward/scene.ts`. Neither light keeps a copy.

| File | Exports | From |
| --- | --- | --- |
| `band-limit.ts` | `footprintOf`, `bandLimit`, `hashCell`, `noiseAt` | Moved from `shaders/vintage/scene/material.ts` |
| `bump.ts` | `bumpNormal` | `perturbNormalTan` of `shaders/vintage/scene/finish.ts`, made general |
| `tint.ts` | `tintedColour`, `wornColour` | New. The grime term is that of `weathered`. |
| `puddles.ts` | `puddleMask`, `rippleHeight`, `wetSurface` | `wetPuddleMask` of `finish.ts`, with growth, ripples and Fresnel |
| `glass.ts` | `paneReflectance`, `glassSurface` | `windowReflection` of `finish.ts`, with Schlick's term |

### 6.2 Shared real texture files

- **Which.** 15 of the 22 stock materials get pictures: the eight that Modern tiles today (`brick`, `plaster`, `cobble`, `wood`, `iron`, `brass`, `slate`, `stone`) and the seven that only the Vintage shader patterns (`concrete`, `tile`, `shutter`, `canvas`, `fabric`, `asphalt`, `stucco`). The other seven stay flat, with `maps: {}`.
- **Files.** `packages/3d/presets/textures/<name>.colour.png`, `<name>.normal.png` and `<name>.roughness.png`, each 256 by 256. The package already ships `presets` (*measured*: `files` of `packages/3d/package.json`).
- **Channels.** The colour picture is sRGB. Its alpha is the tint mask of section 6.4, and the 15 files say `tintMask: true`. The normal picture is a tangent-space normal with `+y` up. The roughness picture is a grey picture, read from its green channel and multiplied by `roughness`, as glTF does.
- **Where they come from (`D8`, locked).** M4A.0e renders them once from the two generators, on its branch, before M4A.0f1 and M4A.0f2 delete those. `packages/3d/presets/textures/SOURCE.md` records the base commit, the command, the tile size of each picture and that the pictures are the framework's own work under MIT. The script is attached to the unit and is not kept. From then on the files are pictures that a person edits.
- **The eight from `tile()`.** They wrap already: `noise` of `tiles.ts` takes its cells modulo the count of columns and rows (*measured* at `tiles.ts:7-17`).
  - *Colour.* The tone bytes are kept where a texel is not a joint. The joint becomes the alpha: `alpha = 1 - joint`. With a tint mask a texel of alpha 0 keeps its own colour, so a joint texel must hold the colour of the mortar and not the grout multiplier of today. The picture holds `mix(tone, grout * albedo, joint)`, with `albedo` of the table of section 3.1. At the file's own colour a brick wall then draws what `tile()` drew, exactly at `joint` 0 and 1 and within a recorded bound between them.
  - *Roughness.* Today the alpha of the normal picture holds `roughness + 0.13 grain + 0.08 joint`, and the shader adds an offset to it. That value passes the table's `roughness` in about half of the texels, by a factor of up to 1.61 for `brass`, so a picture divided by the table's value would be cut at 255. The file therefore holds the **largest** value of the generator for that name as its `roughness`, at most 1, and the picture is the generator's value **divided by the `roughness` that the file holds**. Texels where the sum passes `1` (for example `0.85 + 0.13 + 0.08 = 1.06`) clamp to `1`, and `SOURCE.md` records the clamped share for each name. `roughness * texel` then gives the generator's value back to within 1 of 255 wherever it does not clamp. The table's value, which Revision 1 called `referenceRoughness`, is the mean of the picture times the file's `roughness`, and `SOURCE.md` lists both numbers for each name.
- **The seven from a port of `pattern`, with cells that wrap.** A direct port would show a seam at every edge of the tile, because the period of a pattern does not divide the tile and `hashCell` does not repeat. Each picture covers a square of `T` metres that is a whole number of periods, and the port takes every cell number modulo the count of cells in the tile.

  | Name | Pattern today (*measured*) | Tile size `T` | What wraps |
  | --- | --- | --- | --- |
  | `concrete` | Stripes of 1.4 m | 1.4 m, 1 period | The stripe phase |
  | `tile` | Stripes of 0.36 m | 1.44 m, 4 periods, 64 texels each | The stripe phase |
  | `shutter` | `cos(2π · y / 0.1)` | 0.8 m, 8 periods, 32 texels each | The cosine |
  | `canvas`, `fabric` | `sin(180 x) · sin(180 y)`, a period of `2π / 180` m | `16 · 2π / 180` = 0.5585 m, 16 periods, 16 texels each | Both sines |
  | `asphalt`, `stucco` | `noiseAt(uv · 11)`, cells of `1 / 11` m | `16 / 11` = 1.4545 m, 16 cells, 16 texels each | `hashCell(cell mod 16)` |

  The grain octave of `weathered`, `noiseAt(uv · 62)`, is in every picture too, with its cells taken modulo `round(62 T)`. The pictures are rendered at a footprint of 0, where `bandLimit` is 1. The `repeat` of each of the 15 files is `[1 / T, 1 / T]`, tiles for each metre, which is the unit of that field today (*measured* at `materials/material.ts:62`).
- **The seam test.** For each of the 45 pictures, the difference between column 255 and column 0 is no larger than the largest difference between two neighbouring columns inside the picture, and the same holds for rows. A picture that fails is not committed.
- **Budget.** The 45 files are at most 2.5 MiB together. If they are more, the normal and roughness pictures go to 128 by 128 and the unit says so.
- **Loading.** `loadStockTextures(read, names)` in `packages/3d/src/look/textures.ts`, beside `loadMaterialPictures`, loads the pictures that the materials of a scene name. The key of a picture is the value of its `maps` entry, as `modern/materials/file.ts:33` reads it today (*measured*).
- **Both lights read `maps`.** The retro light reads no map of a built scene today (*inferred* from `vintage/materials/resources.ts`, which packs a material id and wear alone). M4A.0e gives its scene shader the three samplers.
- **A clean checkout builds.** The pictures are committed, so `node scripts/preview.ts build <empty-output-directory>` needs no generated file.

### 6.3 `bandLimit` and the footprint

```ts
/** Metres that one pixel covers on the surface. */
export const footprintOf = (uv: Pair) => length(dFdx(uv)).max(length(dFdy(uv)))
/** 1 while a detail of `period` metres is wider than about five pixels, 0 from two pixels down. */
export const bandLimit = (footprint: Scalar, period: Scalar | number) =>
  smoothstep(0, 1, float(1.6).sub(footprint.mul(3.2).div(period)))
```

`bandLimit` is 0 at `footprint = period / 2`, which is the Nyquist limit, and 1 at `footprint <= 0.1875 * period`. The text is today's (*measured*). It scales every term that has no smaller copies of its own: the strength of a bump, the ripples and the fine octaves of a puddle, and the grime. A texture file is sampled with its smaller copies. With `textureFilter: 'nearest'` it reads one texel of the copy whose texel is nearest to the footprint, so pixel art stays hard and still does not shimmer.

### 6.4 Tint that keeps mortar and grout, and wear

```
body   = base * texel.rgb
colour = tintMask ? mix(texel.rgb, body, texel.a) : body
```

`base` is `linearColour`, else `colour`. Where the alpha is 1 a texel takes the colour of the material, as every textured material does. Where it is 0 the texel keeps its own colour, so one brick picture serves a red wall and a yellow one, and the mortar of both stays the colour of mortar. With `tintMask` left out, alpha plays no part.

```
grime  = 0.65 noiseAt(uv * 1.65) + 0.35 noiseAt(uv * 6)
dirt   = wear * (0.52 - grime) * 0.47
colour = colour * (1 - dirt) - vec3(0.03, 0.01, 0) * wear
```

These are the numbers of `weathered` today (*measured* at `shaders/vintage/scene/material.ts:100-140`). `wear` is **0, 1 or 2** for `pristine`, `weathered` and `worn`, as `surfaceMaterial` packs it today (*measured* at `built-scene/material.ts:12`). Revision 1 wrote 0, 0.5 and 1, which would have halved the grime of every approved Vintage frame.

**Both lights apply it,** as section 3.1 says, with the roughness and normal-strength steps of that section. Under the retro light a frame of a `weathered` mesh keeps its grime, number for number. Under the physical light grime is new: every `weathered` and `worn` mesh moves in M4A.0f2. `grime` is in world metres and is scaled by `bandLimit` of section 6.3, so it is not in any picture of section 6.2.

### 6.5 Bump from central differences in the tangent plane

```
T' = normalize(T - N (T · N))            B = N × T'
e  = max(0.65 f, 0.008)                  // metres, with f the footprint
Δu = h(uv + (e, 0)) - h(uv - (e, 0))     Δv = h(uv + (0, e)) - h(uv - (0, e))
n  = normalize(N - 0.38 * normalStrength * bandLimit(f, period) * (T' Δu + B Δv))
```

```ts
export const bumpNormal = (height: (uv: Pair) => Scalar, period: number) =>
  Fn(([normal, tangent, uv, footprint, strength]: [Triple, Triple, Pair, Scalar, Scalar]) => { /* the four lines above */ })
```

- `0.38`, `0.65` and `0.008` are those of `perturbNormalTan` (*measured*). A tangent shorter than 0.001 after the projection leaves the normal as it is, as today.
- **Which height.** With `maps.normal` the normal picture is used and this function is not. With a colour map and no normal map, `h` is the luminance of the texel and `period` is two texels in metres. With no map, `h` is `noiseAt(uv * 11)` and `period` is 0.18, which is today's Vintage surface.
- The ripples of section 6.6 use the same function, so a puddle and a wall bend their normals in one way.

### 6.6 Rain puddles that grow, move and reflect

```
up      = smoothstep(0.85, 0.97, N.y)                             // only what faces the sky
n       = 0.58 broad + 0.28 medium + 0.14 fine                    // the three octaves of wetPuddleMask, band-limited
level   = clamp(rain) * grown
lower   = 0.74 - 0.25 level
mask    = up * min(1, 8 rain) * smoothstep(lower, lower + 0.065, n)
```

- At `level = 1` the edges are 0.49 and 0.555, which is today's mask (*measured*), so a `vintage-rain` frame that has rained long enough is where it was.
- **It grows, and `grown` is presentation state.** `grown` rises from 0 to 1 in 90 s of rain and falls in 240 s without it. It depends on what was played before, so it cannot be a function of the clock alone.
  - It is a field of the frame look: `FrameLook3D` gains `readonly grown: number`. `packages/3d/src/look/adapter.ts`, which makes the frame look for both lights, moves it forward with the pure function `grow(previous, rain, seconds)` of `appearance/weather.ts` and the seconds of the frame clock. It reaches the shader as one float of `globalUniforms`.
  - It is not simulation state. No state hash, save or replay holds it, and a reload starts it at its settled value.
  - **A capture sets it.** The stage call that sets the atmosphere of a frame takes an optional `grown` beside it. A photo, a test or a recorded frame that sets none gets the settled value of its atmosphere: 1 where `rain` is above 0, else 0. So a capture repeats byte for byte whatever was played before it, and the record of section 9.2 names `grown` in each rain still.
- **It moves.** Drops make rings. The ground is cut into cells of 0.6 m. In each cell a drop falls every 1.25 s, at a time shifted by the cell's own phase, at a place that `hashCell` gives from the cell and the number of the drop. Rain changes how many drops fall, not when:

  ```
  phase   = hashCell(cell + 17)                                    // 0 to 1, so cells do not drop together
  number  = floor(time / 1.25 + phase)                             // the current drop of the cell
  born(k) = (number - k - phase) * 1.25                            // k = 0 is the current drop, k = 1 the one before
  falls(k) = smoothstep(g, g + 0.15, 0.25 + 0.75 rain)             // g = 0.85 * a second hash of the cell and number - k
  age     = (time - born(k)) * 1.6          r = |p - c(k)|
  ring(k) = 0.004 * falls(k) * sin(2π (r / 0.045 - age * 2.2)) * exp(-3 age) * smoothstep(0, 0.02, 0.07 + 0.25 age - r)
  height  = Σ over the cell and the eight around it, Σ over k = 0 and 1, of ring(k)
  ```

  **Each cell adds its current drop and the one before.** Revision 1 drew the current drop alone, so a ring was cut off at up to a twentieth of its height when the next one fell. Now a ring leaves the sum at `age = 4`, where `exp(-12)` has left six millionths of its 4 mm, and nothing pops. When the next drop is born the old ring is at `age = 2`, a four hundredth, and goes on fading. `falls` is a soft step, so a change of `rain` fades a ring and never cuts it. The wind shifts the place of the fine octave by `wind.speed * time * 0.02` metres along `wind.direction`. Under `lessMotion` the time is held at 0, as the rain is today.
- **Fresnel.**

  ```
  n'      = bumpNormal(rippleHeight, 0.045)(N, T, p, f, mask)
  F       = 0.02 + 0.98 (1 - max(n' · v, 0))⁵                    // Schlick, water
  wet     = albedo * (1 - 0.35 mask)
  rough   = mix(roughness, 0.05, mask)
  colour  = mix(lit(wet, rough, n'), skyReflection(reflect(-v, n'), horizon, top) + glints, F * mask)
  ```

  `skyReflection` is today's function. `glints` is the lamp loop of the light at a roughness of 0.05, so a lantern stands in a puddle under both lights.
- The physical light takes the same `mask`, `rough` and `n'` into its own BRDF and adds no second reflection.

### 6.7 Glass with two sides

```
n    = faceForward(N, -v)
F    = 0.04 + 0.96 (1 - |n · v|)⁵                                 // Schlick, an index of 1.5
R    = 2F / (1 + F)                                               // a pane has two faces
pane = (uv - region.xy) * region.zw                               // from -1 to 1 across one pane
edge = smoothstep(0.82, 1, max(|pane.x|, |pane.y|))
rgb  = (mix(lit * base, reflection, R) + glint) * (1 - 0.2 edge)
a    = min(1, opacity + (1 - opacity) * R)
```

- **Which material.** Every material with `opacity` below 1. There is no glass type and no name that is tested.
- **Two sides.** Such a mesh is drawn twice in the clear pass, first its faces that look away and then those that look at the camera. A glass box then sorts itself, and light comes off both faces.
- **The frame edge.** `region` is the middle and the inverse half size of one pane in metre UVs, which `glowRegion3D` works out today for a luminous panel (*measured*). It becomes `paneRegion3D` and is packed for every pane of a see-through mesh. `0.82` and `0.2` are today's numbers of `windowReflection`. A mesh with no region has `edge = 0`.
- **The physical light reads `opacity` from now on.** Today it draws glass solid (Spec A section 5.6, measured there). Its glass frames move and are recorded in M4A.0g.

---

## 7. Screen passes

Shared screen functions live in a new module, `packages/3d/src/shaders/screen/`: `outline.ts`, `occlusion.ts` and `bloom-key.ts`. Each node below is a `RenderNode` of the look that uses it. No new pipeline type is made.

### 7.1 A line scale that can change

```
d       = the distance from the camera to the focus of the frame, in metres
scale   = lineScale * (lineDistance ? mix(1, farScale, smoothstep(near, far, d)) : 1)
ceiling = 2 * floor(outputHeight / 2)                    // the height of the output in device pixels, even
wanted  = clamp(2 * round(gridLines * scale / 2), 2, ceiling)
lines   = previous, while |wanted - previous| < 2. Otherwise it moves toward `wanted` by at most 8 lines in 100 ms.
lines   = min(lines, ceiling)                            // a canvas that shrinks takes effect in the same frame
```

```ts
/** In `packages/3d/src/appearance/lines.ts`. Pure: the clock and the height of the output are arguments. */
export declare function renderLines(
  look: Pick<LookSettings, 'gridLines'>,
  passes: Pick<PassSettings, 'lineScale' | 'lineDistance'>,
  distance: number,
  outputHeight: number,
  previous: { readonly lines: number; readonly milliseconds: number },
  milliseconds: number,
): number
/** The most lines that these settings can ask for on an output of this height. Targets are made at this count. */
export declare function mostLines(
  look: Pick<LookSettings, 'gridLines'>,
  passes: Pick<PassSettings, 'lineScale' | 'lineDistance'>,
  outputHeight: number,
): number
```

- **The count never passes the height of the output.** `outputHeight` is the height of the canvas in device pixels, with `pixelRatio` of the level applied. More render lines than output rows add nothing to a picture and cost a target. `gridLines` has no maximum of its own (*measured*, section 2), and with this clamp it needs none.
- **Targets are sized from the clamped count.** `mostLines` is `min(ceiling, 2 * round(gridLines * lineScale * max(1, farScale) / 2))`. The scene targets are made at that count, and made again when the canvas is resized, as every target is. With the maxima of section 3.5 a look of 360 lines asks for at most 1,440, and a phone whose canvas is 1,170 device pixels high gets 1,170. Revision 1 could ask for 5,760 on the same phone.
- **Targets do not move between resizes.** A frame draws into a viewport of `lines` rows and `round(lines * aspect)` columns, and the reconstruction reads that rectangle through one uniform. The GPU bytes stay flat while the scale changes.
- **The smooth change.** The count moves in whole pairs of lines, and the hold of 2 lines keeps a slow camera from flipping between two counts. The reconstruction weighs each line by the area that it covers, as `composite` does today, so a step of two lines shifts the picture by less than one output pixel at a pitch of 3 or more.
- **The hook for Vintage Low and High Pixel.** `FrameView3D.lines` holds the count of the frame. The reserved filter name `pixel` of section 3.6 will read it. `lineDistance` is the "smooth change over distance" of A24, as data. That later spec adds no stage and no second scale.
- With `gridLines` of 0 a look has no lines, and `passNotes3D` lists `lineScale` and `lineDistance` as unread, as it lists `resolutionScale` and `minimumScale` for a look with lines today.

### 7.2 The palette table and the Bayer dither

```
t     = bayerThreshold(pixel) - 0.5                     // the 4 × 4 order of today, from -0.47 to 0.47
c'    = clamp(c + t * dither * N^(-1/3))                // N swatches. The step is 0.25 for 64.
cell  = min(floor(c' * 64), 63)
uv    = (vec2(cell.b mod 8, floor(cell.b / 8)) * 64 + cell.rg + 0.5) / 512
out   = TABLE ? table.sample(uv), nearest, at level 0 : nearestSwatch(c')
```

- **Who turns the table on.** The feature `TABLE` is chosen when `FilterAccess.paletteTable` is 64, and the 3D stage fills that field from `PassSettings.paletteTable` of the active level (section 3.6). A 2D stage leaves it out and always takes `nearestSwatch`. The dither needs no table: the feature `DITHER` is chosen from the filter's own `dither`.
- **The table is the exact filter, drawn once.** `paletteTable(owner, step)` in `packages/core/src/render/filters/palette-table.ts` draws the exact Oklab search of `paletteSnap` into a 512 by 512 `rgba8unorm` picture: 64 slices of 64 by 64, eight to a row, with the colour of each cell's middle as its input. It runs when the step is built, and the step is built again when a palette file changes. A pixel of a frame then costs one read in place of `N` comparisons. No palette is worked out on the processor, and none is in code.
- **Cost.** 1,048,576 bytes for each palette in use, counted in the GPU bytes of the look.
- **Still pictures stay still.** `pixel` is the coordinate in the scene picture, so the dither is locked to the render lines and does not depend on time.
- **Where Bayer lives.** `bayerThreshold` moves from `packages/3d/src/shaders/shared/bayer.ts` to `packages/core/src/render/shaders/bayer.ts`, because the filter is in `core`. `3d` imports it from there.
- **Equal bytes when off.** With neither feature the shader text and the bytes are those of A-25c, in 2D and in 3D. A test holds the program hash.
- **A cell is a 64th of a channel wide,** so the table may choose the neighbour of the exact swatch for a colour that lies on a border. That is why the table is a pass setting that is 0 by default, and why its pictures are recorded.

### 7.3 Ambient occlusion for every light, and contact shadows

One node, `ambient-occlusion`, for every light. It writes the picture `occlusion`: red is the ambient term, green the contact shadow.

```
P   = viewPosition(uv, depth)
N   = normalize(cross(Px, Py))        // Px is the nearer of P(x+1) - P and P - P(x-1) by |Δz|, Py likewise
ambient = the horizon search of modernOcclusion, with N from the line above when no `normal` picture exists

for i in 1..steps:
  S     = P + L * 0.3 * (i - 0.5 + j) / steps            // L points at the sun, in view space. j = bayerThreshold - 0.5
  d     = S.z - viewZ(depth at project(S))               // above 0 when S is behind what the camera sees
  hit_i = step(0.01 + 0.002 |P.z|, d) * step(d, 0.08)
contact = 1 - max_i(hit_i * (1 - (i - 1) / steps))
```

- **Every light gets ambient occlusion.** Today the retro light leaves the node out, with the note `missing input "normal"` (*measured*). The normal from depth removes that reason. `passNotes3D` then lists `ambientOcclusion` as read under `retro`, and `specularOcclusion` as unread there.
- **The physical light** reads red where it reads `ambient` today and multiplies the direct light of the sun by green. A pixel that the sun does not reach has no direct sun to multiply, so nothing darkens twice.
- **The retro light applies red alone.** Its `finish` node multiplies the colour by `mix(1, red, 0.6)`. *Planned:* 0.6 is fitted in M4A.0m on the fixture room and recorded.
  - Revision 1 multiplied the finished colour by `red * green`. The retro forward pass has already taken the sun's shadow into that colour, and `finish` cannot tell a lit pixel from a shadowed one, so a pixel in shadow was darkened a second time by the contact term.
  - A contact shadow is the sun's light cut off near a contact. Only the retro forward pass holds the sun term, and that pass runs before the depth of its own frame exists. So under `retro` the contact loop is not built, green is 1, and `passNotes3D` lists `contactShadows` as `omitted` with the reason `Needs the sun term, which the retro forward pass alone holds.` The contact pools of the retro light stay as they are.
  - If the first commit of M4A.0n finds a free channel in the pictures of the retro scene pass (it looks for one for the region byte, section 7.4), a later unit may write the sun's visibility there and give the retro light the masked contact term. M4A.0 does not.
- **The retro frames that move.** `ambientOcclusion` is `off` at `low` and `medium`, `half` at `high` and `full` at `ultra` (*measured*, `appearance/passes.ts:16`). So retro frames at `high` and `ultra` move in M4A.0m, and those at `low` and `medium` do not.
- **No noise over time.** `j` depends on the pixel alone. A capture repeats.
- `steps` is `passes.contactShadows`. At 0 the green channel is 1 and the loop is not built.
- A sample that leaves the picture counts as no hit, and the term fades to 1 over the last 5 percent of the picture.

### 7.4 The `finish` node, and outlines at silhouettes and seams

`finish` reads `colour`, `owner` and `depth` at render resolution and writes `finished`. It is built in two units:

| Unit | Retro light | Physical light |
| --- | --- | --- |
| **M4A.0m** creates it | `finish` runs before `screen`, which reads `finished` in place of `colour`. It holds the occlusion multiply of section 7.3 and nothing else. With `ambientOcclusion: 'off'` it is not built, and the frame has the bytes of today. | No `finish` yet. The physical light reads `occlusion` inside its own lighting. |
| **M4A.0n** adds outlines | The same node gains the ink below. | `finish` is created after `clear-and-water` and before `temporal-aa`, so the line is resolved with the rest. It holds the ink alone. |

```
for each of the four neighbours q of p:
  silhouette |= owner(q) != owner(p) and depth(q) - depth(p) > max(share * depth(p), length)
  seam       |= owner(q) == owner(p) and N(p) · N(q) < cos(40°)
ink    = edges ? max(silhouette, outlineSeams ? 0.6 seam : 0) : 0
colour = mix(colour, inkColour, ink)
```

- The ink falls on the nearer thing, where it ends, as the `automata` look draws it today (*measured* in the comment of `automataLook`). `share`, `length` and `inkColour` are that look's values and become values of the node for every look.
- `N` is the normal from depth of section 7.3, shared through one function of `shaders/screen/occlusion.ts`, which M4A.0m has already made.
- *Planned:* a seam between two regions of one figure with no crease, such as a sleeve on an arm, needs the region byte in the `owner` picture. M4A.0n first checks whether that picture has a free channel on both backends. If it has none, seams are creases alone and the unit says so.
- The outline code that sits in `reconstruct.ts` for the retro light today moves into `outline.ts`. Its pictures are recorded again only if bytes move.

### 7.5 Bloom with two keys

```
key    = smoothstep(B0, B1, max(c.r, c.g, c.b)) * smoothstep(W0, W1, c.r - c.b)
bright = c * key
```

```ts
/** In `shaders/screen/bloom-key.ts`. Two equal edges are a step. */
export const bloomKey = Fn(([colour, brightness, warmth]: [Triple, Pair, Pair]) => /* the line above */)
```

- **Why two (`D3`, locked).** The first key lets only bright pixels glow. The second lets only warm ones glow, so a lantern blooms and a white wall in the sun does not. The retro light already works this way, with constants in its shader: `smoothstep(0.58, 0.89, colour.r) * smoothstep(0.16, 0.42, colour.r - colour.b)` (*measured* in `halo` of `shaders/vintage/screen/screen.ts`).
- **The first key is the largest channel, and its name says so.** It is `brightness`, not a luminance: no weighted sum of the channels is taken. The physical light keys on the largest channel today (*measured*, `peak` at `shaders/modern/meter/bloom.ts:71`).
- **Defaults when `bloomKeys` is left out.** Retro: `brightness: [0.58, 0.89]`, `warmth: [0.16, 0.42]`. Physical: `brightness: [0.8, 1.65]`, the edges of its first bloom step today, and `warmth: [-1, -1]`, which lets every colour through. The physical key works before the tone curve, which is why `brightness` has no upper bound in the schema.
- **One function, two kernels.** `halo` of the retro light and the first step of `modernBloomDown` both call `bloomKey`. Each light keeps its own blur. The keys are constants of the program. GLSL leaves `smoothstep` with two equal edges undefined, so two equal edges build a `step`, and `[-1, -1]` builds no warmth term at all. The physical program at its defaults then has the text of today, and a test holds its hash.
- The retro key read the red channel and now reads the largest channel. The two agree wherever red is the largest, which the warmth key asks for in most pixels. Frames are recorded again if bytes move.

### 7.6 The slot for see-through cards after the finish

```ts
// packages/3d/src/render-graph/types.ts
readonly draws?: 'solid' | 'clear' | 'shadow-casters' | 'late'
```

- A draw whose material says `afterFinish: true` takes no part in `solid` or `clear`. The node `late-cards` draws it into `finished`, right after `finish`: blended, tested against the depth of the scene, writing no depth and no owner id, casting no shadow.
- Its order is `sortingLayer`, then the distance of the draw's owner (the root of its figure, or the draw itself when it has none) from far to near, then `order` within one owner. Equal keys keep the order given. The layers of one head keep their `order` from every view and never swap as the camera turns, and two figures are still ordered by distance. This departs from the order of blended sprites in Spec A section 5.6 for late draws alone. Blended sprites keep theirs.
- So a wisp of hair or a fine card lies over the outline of the head behind it and gets no outline of its own. It still passes through tone, bloom and every filter, because the slot is inside the scene picture (rule S30).
- A frame with no such draw skips the node, and the trace says `no late draw`. No picture of today moves.
- M4A.1 puts hair cards into this slot. M4A.0o proves it with one fixture: a card with a soft edge in front of an outlined box.

---

## 8. Two evaluations

Each is a report with numbers and a recommendation. Neither changes behaviour in M4A.0. If the owner says yes, the change is a unit of its own with its own pictures.

### 8.1 May `modern` draw more than `low` on WebGL2?

Today `modernTier(quality, webgpu)` answers `'low'` for every WebGL2 device (*measured*). One TSL source now builds on both backends, so the old reason is gone. What is left is cost, and parts that need compute.

| | Plan |
| --- | --- |
| Candidate | `medium` on WebGL2 with what needs compute lowered and reported in `lowered`: `clusteredLights: false`, with the 16 lamps of `medium` in the plain loop, and `exposure: 'reduction'`, which is the default of `medium` already. `high` is not asked. |
| Devices | The reference setups of unit `A-21`, each on WebGL2: the phones in their own browsers, and Apple WebKit on a Mac with WebGPU turned off. A desktop is measured and labelled as no evidence for a phone. |
| Scenes | `examples-3d/modern` under each of its six atmospheres, `examples-3d/world` and `examples-3d/troupe`, along the recorded route of each |
| Measures | The time between frames at the 50th, 95th and 99th percentile over 60 s. Frames longer than 33 ms. The scale that `resolutionScale: 'dynamic'` settles at. The time from the page to the first frame, and the time to build the programs. GPU bytes and the JavaScript heap. The 95th percentile in minutes 9 and 10 against minutes 1 and 2, for heat. Three pictures at fixed stations against WebGPU `medium`. |
| Method | A real device, reached with `automata dev --lan`. The numbers come from `develop.monitors` over `Remote`, not from Playwright. One build for every run. Three runs each, with the median and the spread reported. A cold start before each. The device is off its charger with fixed brightness. `low` is measured in the same session as the baseline. |
| What limits the number | The report says for each device whether the frame is bound by fill (the scale drops), by draws (the scale holds and the time does not) or by building programs. |
| Proposed rule | WebGL2 gets `medium` when, on every reference phone, the 95th percentile is at most 16.7 ms, the scale settles at least 0.1 above `minimumScale`, building the programs takes at most twice as long as for `low`, and the 95th percentile grows by at most 15 percent in ten minutes. Otherwise it stays `low`. |
| If yes | A later unit lets `fit()` of the `modern` look choose the level from what the GPU can do in place of the backend's name. |

### 8.2 Does the grade of 3D become a node of its own?

Today four passes call `gradeFilter.tone` where they tone (Spec A section 5.7). A node after them would grade a toned picture.

| | Plan |
| --- | --- |
| Candidate | The tone passes keep what stands before the curve: exposure, temperature and tint. A node `grade` after them does the other 14 controls and `deband`, on a picture of 16-bit floats so that nothing is cut to eight bits between the two. |
| Stills | The mixes of section 9.2, for `vintage` and `modern`, with the node and without it |
| Measures | The largest difference of a byte and the 99th percentile of ΔE 2000 for each still. The milliseconds of a frame on the reference phones at `low`. GPU bytes. The count of programs in the shader record and the time to build them. Whether a scene filter may then stand before `grade`. |
| Proposed rule | It becomes a node when no still differs by more than 0.5 ΔE at the 99th percentile, a frame at `low` costs at most 0.3 ms more on every reference phone, and the GPU bytes grow by one picture. Otherwise the four call sites stay. |
| If yes | A later unit moves the grade, the owner signs its pictures, and the note of `automata check` about a filter in front of `grade` goes. |

---

## 9. Mixes of settings and the trace

### 9.1 The trace names what a mix left out (M4A.0q1)

No setting is refused because of another one (row F-22 of Spec A). A setting that a mix cannot use is named instead.

- `passNotes3D` in `packages/3d/src/look/notes.ts` is a chain of conditions today. **M4A.0q1 makes it a table, right after M4A.0c:** for each field of `PassSettings` and each optional field of `LookSettings`, and for each of `plain`, `retro` and `physical`, one of `read`, `unread`, or `omitted` with the node and the reason.
- A test walks the keys of the Zod shape of `passes` and of `lookSchema` and fails when a key has no row for one of the three lights. The table comes before the units that add fields, so each of M4A.0i, k, l, m and n adds its rows in the same pull request as its field, and cannot merge without them. Revision 1 wrote the table last, when every one of those units had already merged without it.
- The table states what is true at the base commit first. One row corrects the chain of today: the retro light does read `lights` (*measured*, `vintage/settings/adapter.ts:41`), though `notes.ts:8-12` lists three settings.
- `NodeTrace.reason` and `NodeTrace.unread` keep their shape. `render.look` over `Remote` shows the same table.
- After M4A.0 the retro light reads `lights`, `ambientOcclusion`, `outlineSeams`, `bloomKeys`, `lineScale`, `lineDistance`, `paletteTable` and `translucentSplats` as well as its three of today. `contactShadows` is `omitted` under `retro`, with the reason of section 7.3.

### 9.2 The record of mixes (M4A.0q2)

- **Stills.** A pairwise covering set over `lighting` (3), the quality level (4), the atmosphere (11 stock files), `textures` (2), `textureFilter` (2), `edges` (2), `ditherFades` (2), `gridLines` (0 and the count of the preset) and the filter list (`grade` alone, with `paletteSnap` and a dither, with `crt`). The set comes from a generator with a fixed seed, so every run lists the same stills. *Planned:* about 50. A still under rain names its `grown` (section 6.6).
- **Motion,** as `AGENTS.md` asks of a 3D rendering change: for `plain`, `vintage` and `modern` at each of the four levels, a walk through several stations, a strip of a full turn of the camera, and moving and settled frames at equal poses, across the edge of the shadow frustum.
- Each still carries its `lowered` list and its trace. They are in `docs/superpowers/audits/m4a-0-frames/q2/`, with hashes in `tests/characterization/frames-m4a-0.snap`, tagged provisional like every entry of that file.
- The independent visual review of the whole set comes before the merge. The owner's review is the batch of section 1.3. After it these are the approved pictures of 3D, and Modern phases 2 to 8 start from them.

---

## 10. Units

### 10.1 Rules for every unit

- A unit is one pull request, green on its own: `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `bun scripts/check-line-budgets.ts` and `git diff --check`.
- **Line budgets.** No module of `modules.json` goes over 700 lines, and a new one aims at 400 to 500 or fewer. Section 10.5 gives each unit the most lines it may add to each module. A unit whose plan audit finds that it needs more than its line splits the module first, in a commit of its own, and says so.
- **Rendering units** also run `pnpm test:browser:3d` locally, build with `node scripts/preview.ts build <empty-output-directory>` from a clean checkout, serve it and play it in WebKit, and show the motion evidence of section 9.2 for what they changed.
- **The independent review (`D12`).** Every rendering unit shows, for each picture it moves, the old one, the new one and their difference. An independent visual reviewer reviews them before the merge, and the pictures are recorded as provisional (section 1.3). No unit waits for the owner.
- **The Mac gate.** Before a rendering unit merges, `pnpm test:browser:3d:webkit` passes on Apple WebKit on a Mac, with camera motion, the walkthrough and flat GPU bytes and listener counts checked on phone, tablet and desktop sizes in both orientations, as `REVIEW.md` asks.
- **The Mac gate on both backends.** Five units change what WebGL2 itself must carry, and for them the gate runs twice on Apple WebKit on a Mac: once with WebGPU, and once with WebGPU turned off, so that the page takes WebGL2.

  | Unit | What WebGL2 must prove |
  | --- | --- |
  | M4A.0d | The lamp block within 16,384 B, and an array whose length follows a parameter |
  | M4A.0e | Three more samplers in the retro scene shader (risk K3) |
  | M4A.0i | The read of the splat rows by `order` in the vertex stage (section 5.4) |
  | M4A.0l | The table picture, read at level 0 with the nearest texel |
  | M4A.0m | The normal from depth and the depth reads of the contact loop |

  `playwright.webkit.config.ts` has no such run today (*measured*: the projects `webkit-motion` and `webkit-3d`). M4A.0d adds the project `webkit-webgl2`, which runs the same specs with the WebGL2 backend forced, the way the `webgl2` cases of the 3D browser specs force it (*measured*: `tests/characterization/journeys.snap` lists a `webgl2` and a `webgpu` case for those specs). The report of the gate also holds one played pass in Safari with the WebGPU feature flag off, because a forced backend and a browser without WebGPU are not the same thing.
- Shaders are TSL. No `.wgsl` or `.glsl` file is added. Every new program is in `shaders.snap` through a new record, `tests/characterization/shaders-m4a-0.snap`.
- Clocks and seeds are arguments. A capture of any new effect repeats byte for byte on one device.
- No private name, look, palette or atlas enters the repository. The checks `private-names` and `commit-authors` pass.
- Sizes: S is up to about 200 changed source lines, M up to about 600, L up to about 1,200. A unit that grows past L in its plan audit is split there.

### 10.2 The units, in order

"Revert only after" names the units that build on this one. They are reverted first.

| Unit | Needs | Size | Mac gate | Revert only after |
| --- | --- | --- | --- | --- |
| **M4A.0a** Two type leaks | Gate A | S | No | b, p |
| **M4A.0s** Module splits, with no change of behaviour | Gate A | S | Yes | g, k, l, m |
| **M4A.0c** The hybrid screen leaves | Gate A | M | Yes | d, q1, k |
| **M4A.0d** One lamp. **Unlocks `RL-5`.** | c | L | Yes, both backends | b, e, m, and `RL-5` if it has merged |
| **M4A.0q1** The trace table and its key-walk test | c | S | No | i, k, l, m |
| **M4A.0b** Trims | a, d | M | Yes | None |
| **M4A.0e** Shared textures and the first surface functions | d | M | Yes, both backends | f1 |
| **M4A.0f1** One material, first half: `Material.retro` and the Vintage generator leave | e | M | Yes | f2 |
| **M4A.0f2** One material, second half: `Material.physical` and the Modern generator leave | f1 | M | Yes | g |
| **M4A.0g** Puddles and glass | f2, s | M | Yes | None |
| **M4A.0h** Splat guards | Gate A | M | Yes | i |
| **M4A.0i** Solid and sorted see-through splats | h, q1 | M | Yes, both backends | j |
| **M4A.0j** Splat levels that are filtered beforehand | i | M | Yes | None |
| **M4A.0k** The line scale and the reserved name `pixel` | c, s, q1 | M | Yes | None |
| **M4A.0l** The palette table and the dither | s, q1 | M | Yes, both backends | None |
| **M4A.0m** Occlusion for every light, and contact shadows. Creates `finish`. | d, s, q1 | M | Yes, both backends | n |
| **M4A.0n** Outlines and the two keys of bloom | m | M | Yes | o |
| **M4A.0o** The slot after the finish | n | M | Yes | None |
| **M4A.0p** The one refresh of bake encoding | a | L | Yes | None. The old digests come back with it. |
| **M4A.0q2** The record of mixes | Every unit from s to p | M | Yes | None |
| **M4A.0r** The two evaluations | q2 | S | No | None. Delete the two reports. |

There are **21 units**: 4 of size S, 15 of size M and 2 of size L. Revision 1 had 18. M4A.0f became f1 and f2, M4A.0q became q1 and q2, and M4A.0s is new.

Three orderings changed with the audit. M4A.0b now waits for M4A.0d, because `lantern` returns the lamp type that M4A.0d replaces. M4A.0m creates `finish`, where Revision 1 had it read a node that M4A.0n was to make. M4A.0p and M4A.0j do not wait for each other, because the splat levels are never baked.

### 10.3 Each unit

**M4A.0a, two type leaks (S).**
- *Files:* `packages/core/src/world/traits.ts`, `packages/core/src/index.ts`, `packages/core/src/content-set/snapshot.ts`, new `tests/declaration-types.test.ts`, `tests/characterization/api.snap`, `docs/api/core.md` and its copy under `packages/tools/docs/api/`.
- *Checks:* the new test finds no `any` in a `.d.ts` of a public package. `DeepReadonly<ResourceUID>` is assignable to `string`. `tests/consumers/packed.test.ts` passes, so a game that names `Trait` still compiles.

**M4A.0s, module splits with no change of behaviour (S).**
- *Why first:* `render-graph/modern` stands at 667 of 700 lines and `render-graph` at 674 (*measured*). M4A.0g, k, l, m, n and o each add to one of them, and the first of them would fail the budget.
- *Files:* `packages/3d/modules.json` and moved files alone. `render-graph/modern/lighting.ts` and `clustered.ts` move to a new module `render-graph/modern/lighting/`. `render-graph/scene.ts`, `plain.ts`, `raw.ts`, `fade.ts` and `screen.ts` move to a new module `render-graph/passes/`. `graph.ts` and `types.ts` stay. Import paths follow.
- *Checks:* the unit's first commit is the output of `bun scripts/check-line-budgets.ts` before, and its last is the output after, with the four counts of section 10.5. `tests/characterization/shaders.snap`, `api.snap` and every frame of the record are equal byte for byte. `packages/3d/tests/architecture.test.ts` passes with the two new modules in its order. No function body changes: the diff of every moved file is a rename.
- *It also measures `draw` (680), `stage` (676) and `stage/pipelines` (684).* Section 10.5 gives M4A.0o at most 10 lines in `draw`, M4A.0k at most 12 in `stage` and M4A.0g at most 8 in `stage/pipelines`. If the plan audit of one of those units needs more, that unit splits the module in its own first commit. M4A.0s does not split them ahead of need.

**M4A.0c, the hybrid screen leaves (M).**
- *Files:* the 11 places of section 2, `packages/3d/src/shaders/vintage/screen/reconstruct.ts`, `screen.ts` and `layout.ts`, `packages/3d/vintage.md`, `docs/api/3d.md`, `packages/3d/tests/vintage/*` and `packages/3d/tests/features/look/settings.test.ts` where they set it, `tests/gate-a-shims.test.ts` (the list goes to three).
- *Checks:* a search of the tree for `hybrid` finds only Spec A and this spec. A look file with `hybridScreen` loads and notes its removal. Every Vintage frame that was approved with the hybrid screen is recorded again without it, as provisional. The program `vintage screen` has no feature `HYBRID` in the shader record.

**M4A.0d, one lamp (L). This unit unlocks `RL-5`.**
- *Files, source:* `packages/core/src/scene-fields/appearance.ts`, `packages/core/src/pipelines/shader.ts` and `packages/core/src/render/programs/program.ts` (the length that follows a parameter), `packages/3d/src/materials/light.ts`, new `packages/3d/src/light/lamps.ts`, new `packages/3d/src/shaders/shared/lamps.ts`, `look-definition/definition.ts`, `stage/cards/stage.ts` (the one call), `vintage/settings/lights.ts`, `settings.ts` and `adapter.ts`, `vintage/light/lights.ts`, `shaders/vintage/light/light.ts`, `layout.ts` and `inputs.ts`, `modern/lights/lights.ts`, `modern/look/look.ts`, `modern/materials/settings.ts` (the type `PointLight`), `modern.ts` and `vintage.ts` (`lantern` returns a `LookLamp`), `render-graph/modern/lighting/clustered.ts`, `shaders/modern/lighting/light.ts`, `shaders/modern/frame/layout.ts`, `shaders/modern/shadow/filter.ts`, `appearance/weather.ts`, `material-draw/bind.ts`.
- *Files, tests:* new `packages/3d/tests/features/look/lamp-contract.test.ts`, `packages/3d/tests/features/materials/sphere.ts`, `tests/material-kinds.test.ts`, the snapshots of the `material-kinds` and `kit-kinds` tests where they name the key, `packages/3d/tests/modern/probes.ts`, `packages/3d/tests/features/look/uniforms.snap`, `tests/gate-a-shims.test.ts` (the list goes to two), `playwright.webkit.config.ts` (the project `webkit-webgl2`), `tests/characterization/api.snap` and `docs/api/core.md` (`ShaderInput`). **No content file.**
- *Checks:*
  - The contract test has a passing case for each of C1 to C11, by the column "How the contract test holds it" of section 1.5.
  - The sizes of section 3.3 hold: 2,656 B for the retro array, and 1,104, 1,872, 4,944 and 16,208 B for the physical one. No `lights` input of the shader record is above 16,384 B.
  - Every lamp of every frame of the record reaches the retro rows 1 to 3 with the numbers of today, float for float. The sun of `sphere.ts` still has the strength 0.65.
  - The first commit lists the frames whose lamps pass their cut. Those frames, and no others with lamps, may move. A frame that moves for another reason is a failure of the unit.
  - A look at `low` draws the nearest four lamps and `lowered` names the rest with the level reason. A scene of 241 lamps at `ultra` under the physical light draws 240 with the capacity reason.
  - The `low` physical program uploads 1,104 B of lamps for each object where it uploaded 9,040 B, and the unit reports the time of a frame on a reference phone on WebGL2 before and after.
- *Tell the `RL` units:* the unit's description links the contract test and says that `RL-5` may start.

**M4A.0q1, the trace table and its key-walk test (S).**
- *Files:* `packages/3d/src/look/notes.ts`, new `packages/3d/tests/features/look/notes.test.ts`.
- *Checks:* every key of `passes` and every optional key of the look has a row for each of the three lights. Planting a key with no row fails the test. For every mix that the tests of today use, the notes are those of the chain, word for word, but for the one corrected row of `lights` (section 9.1).

**M4A.0b, trims (M).**
- *Files:* `packages/3d/src/modern.ts`, `packages/3d/src/vintage.ts`, `packages/world-builder/src/index.ts`, the moved files of the table in section 3.8, new `packages/examples-3d/shared/src/room.ts` and `inspection.ts`, new `packages/3d/tests/fixtures/calibration/`, the tests and examples that the table lists, `packages/world-builder/README.md`, `packages/3d/vintage.md`, the API record and documents.
- *Checks:* `pnpm knip` reports no unused export. `tests/duplicate-code.test.ts` and `tests/every-example-opens.test.ts` pass. No picture changes but those of the calibration view of `examples-3d/modern`, which leave the record with the view.

**M4A.0e, shared textures and the first surface functions (M).**
- *Files:* new `packages/3d/src/shaders/surface/band-limit.ts`, `bump.ts` and `tint.ts`, `packages/3d/modules.json`, new `packages/3d/presets/textures/` with 45 pictures and `SOURCE.md`, `packages/3d/src/look/textures.ts`, `packages/3d/src/materials/material.ts` (the field `tintMask`), `shaders/vintage/scene/scene.ts`, `slots.ts` and `material.ts` (three functions move out), `shaders/modern/forward/scene.ts`, `vintage/materials/resources.ts`.
- *Checks:* both generators still stand, and no stock file names a map yet, so no frame of the record moves. A new fixture draws one wall with the brick pictures under both lights, in two tints, and the mortar has the same colour in both. The seam test of section 6.2 passes for all 45 pictures. For each of the eight tile pictures, `roughness * texel` gives the alpha of `tile()` at the base commit to within 1 of 255, with no texel at 255 that the generator did not put there. The alpha of each colour picture is `1 - joint` of `tile()`. At the file's own colour the brick fixture matches the generator's wall within the bound that the unit records. The 45 files are within the budget of section 6.2. `automata check` passes on a game that names them.

**M4A.0f1, one material, first half (M).** `Material.retro` and the Vintage generator leave. The shim list goes from 2 to 1.
- *Files:* `packages/3d/src/materials/material.ts` (`retroSchema`), the `retro` block of the 26 material files, with `maps`, `tintMask`, `repeat` and the fields of section 3.1, `packages/3d/src/shaders/vintage/scene/material.ts` (deleted), `packages/3d/src/vintage/materials/material.ts` (deleted), `shaders/vintage/scene/scene.ts` and `finish.ts`, `packages/3d/src/built-scene/material.ts`, `materials/stock.ts`, `surfaces/world.ts` (`paneRegion3D`), `material-draw/bind.ts`, `tests/material-kinds.test.ts`, `packages/tools/tests/features/check/materials.test.ts`, `tests/gate-a-shims.test.ts`, `packages/3d/tests/features/materials/*`, `docs/api/3d.md`.
- *Checks:* the first commit lists the stock names that each frame of the record shows. `automata check --write` has written every `colour`, and `automata check` passes on the 26 files. The retro light binds, for each of the 22 files, the `linearColour`, `roughness`, `metallic` and `normalStrength` of the file. The grime of a `weathered` mesh is equal to today's, number for number. A search for `pattern(`, `cobbles(` and `retro.texture` finds nothing. **The Vintage record:** every Vintage frame that shows a stock material is recorded again as provisional, with the old one beside it. The physical light still reads `Material.physical`, so no Modern frame moves, and a test holds that.

**M4A.0f2, one material, second half (M).** `Material.physical`, `tiles.ts` and `modernMaterials` leave. The shim list goes from 1 to 0.
- *Files:* `packages/3d/src/materials/material.ts` (`physicalSchema`, `Overrides`, the `look` argument of `baseColour`), the `physical` block of the 26 material files, `packages/3d/src/modern/materials/tiles.ts` (deleted), `modern/materials/file.ts`, `settings.ts` and `names.ts`, `shaders/modern/forward/scene.ts` and `slots.ts`, `material-draw/bind.ts`, `tests/material-kinds.test.ts`, `tests/gate-a-shims.test.ts` renamed `tests/no-shims.test.ts`, `docs/api/3d.md`, `docs/superpowers/features.md`.
- *Checks:* the shim list is empty and a planted shim fails the test. A test gives each of the 22 files to `material()` of each look and finds that both bind the same colour, roughness, metallic and normal strength. A search for `modernMaterials`, `tile(` and `referenceRoughness` finds nothing. **The Modern record:** every Modern frame that shows one of the 12 names of section 3.1, a `weathered` or `worn` mesh, a mesh with no `condition`, or a wall with mortar is recorded again as provisional. No Vintage frame moves, and a test holds that.

**M4A.0g, puddles and glass (M).**
- *Files:* new `packages/3d/src/shaders/surface/puddles.ts` and `glass.ts`, `shaders/vintage/scene/finish.ts` (loses `wetPuddleMask` and `windowReflection`), `shaders/vintage/scene/scene.ts`, `shaders/modern/forward/scene.ts`, `packages/3d/src/appearance/weather.ts` (`grow`), `look/adapter.ts` (`FrameLook3D.grown`), the stage call that sets the atmosphere of a frame (the optional `grown`), `surfaces/world.ts` (the region of every pane), `render-graph/modern/nodes.ts` and `vintage/look/nodes.ts` (the two draws of a see-through mesh).
- *Checks:* a `vintage-rain` frame with `grown` at 1 has its puddles where the record has them. A capture that sets no `grown` gets the settled value and is equal byte for byte after ten seconds of play and after none. `grow` is a pure function with a table of cases. No state hash changes while `grown` moves. Over 300 frames of rain no pixel of a puddle changes by more than a recorded bound between two frames, which holds that no ring pops. Under `lessMotion` two frames a second apart are equal. A glass box shows its back face through its front face under both lights. A fixture pane is darker at its frame than at its middle by the number of section 6.7. Modern glass frames are recorded again.

**M4A.0h, splat guards (M).**
- *Files:* new module `packages/3d/src/shaders/splat/` (`splat.ts` and `footprint.ts` moved, with the new constants), `packages/3d/modules.json`, `shaders/plain/splat.ts`, `shaders/vintage/figures/splat.ts`, `shaders/modern/figures/splat.ts`, `vintage/figures/splats.ts`, `modern/figures/splats.ts`, new `packages/3d/tests/fixtures/splats/near-walk`, the raster reference of the splat tests.
- *Checks:* the fixture and the two bounds of section 5.2. A test on the processor walks a splat through the near plane and finds its fade continuous, never above 1, and its footprint never above the cap. Under an orthographic camera with `near` at 2 the figure is drawn whole. A splat at the edge of the picture has the same shape as one a pixel inside it. A splat of a tenth of a pixel covers 0.75 pixels and is fainter by `k`. A browser test pans a figure across the edge of the frustum and finds no splat that grows by more than the cap between two frames. The robot fixture still has zero owner and colour failures against the raster. Frames of figures, those of `plainLook` among them, are recorded again where bytes move.

**M4A.0i, solid and sorted see-through splats (M).**
- *Files:* new module `packages/3d/src/figure-draw/splats/` (`sort.ts`, `split.ts`), `packages/3d/modules.json`, `packages/3d/src/surfaces/splat.ts`, `figure-draw/prepare.ts`, `figure-draw/render/pass.ts`, the three splat shaders, `appearance/passes.ts` and `types.ts` (`translucentSplats`), `look/notes.ts` (its rows).
- *Checks:* the unit's first commit is the histogram of opacity and the proof of the read by `order` on both backends. Two see-through splats at one pixel blend in the order of their depth from every side of a fixture. A still camera gives equal bytes over 60 frames. **A figure that plays its walk under a still camera sorts once in 120 frames** (a counter in the trace). A turn of the camera of 1 degree sorts nothing and a turn of 3 degrees sorts once. A sort of 16,384 splats uploads 65,536 bytes, read from the counter of buffer writes. Over the cap, and at `low`, the batch is drawn with ordered coverage and `lowered` says so. GPU bytes of a figure are equal before and after the split.

**M4A.0j, splat levels that are filtered beforehand (M).**
- *Files:* new `packages/3d/src/figure-draw/splats/levels.ts` and `moments.ts`, `figure-draw/render/shared.ts` (`SplatLod3D` and `splatLod3D`), `figure-draw/prepare.ts`, `shaders/splat/footprint.ts` (loses `keepSplat`), the three splat shaders, `modern/look/look.ts:28` and the Vintage setting of the same name.
- *Checks:* levels built in three runs have equal bytes: V8 through Node, JavaScriptCore through Bun, then a WebKit page, the engine that ships. `area` of a splat with the scales 3, 2 and 1 is `6π`. A merged splat of two equal splats side by side has their joint mean and a covariance that covers both. A region never takes a splat of another region. During the eight frames of a change every pixel of a solid figure is written by exactly one level, and the alpha of a see-through pair sums to the alpha of one. A browser test pulls the camera back from a figure over four seconds, and no frame differs from the one before it by more than a recorded bound, where today's stride fails the same test. GPU bytes are flat after the figure is prepared. The load time of `examples-3d/troupe` is reported before and after. `tests/characterization/digests.snap` is untouched.

**M4A.0k, the line scale and the reserved name `pixel` (M).**
- *Files:* new `packages/3d/src/appearance/lines.ts`, `appearance/passes.ts` and `types.ts`, `render-graph/types.ts` (`FrameView3D.lines`), `vintage/settings/grid.ts`, `vintage/look/nodes.ts`, `shaders/vintage/screen/reconstruct.ts`, `stage/view.ts`, `packages/core/src/render/filters/runner.ts` and `filters.ts` (the reserved names), `packages/tools/src/check-content/` (the note), `look/notes.ts` (its rows).
- *Checks:* `renderLines` is a pure function with a table of cases: the hold of 2 lines, the limit of 8 lines in 100 ms, even counts, and the clamp. With `gridLines: 360`, `lineScale: 2`, `farScale: 2` and an output 1,170 pixels high, `mostLines` is 1,170 and no target is taller. Shrinking the canvas lowers the count in the same frame. The schema refuses a `lineScale` or a `farScale` above 2. With `lineScale: 1` and no `lineDistance` every frame of the record is equal byte for byte. A browser test moves the camera from `near` to `far` and finds the count fall smoothly, with GPU bytes flat. Registering a filter named `pixel` throws, and a look that lists one draws as if it did not. **The steps of a list with `grade`, `paletteSnap` and `crt` in any order come out in that order**, which holds that no list is reordered.

**M4A.0l, the palette table and the dither (M).**
- *Files:* new `packages/core/src/render/shaders/bayer.ts`, `packages/3d/src/shaders/shared/bayer.ts` (deleted, imports moved), `packages/core/src/view/filters.ts` (the two optional members), `packages/core/src/render/filters/runner.ts`, `palette.ts`, new `palette-table.ts`, the filter file of `grade` (its `features`), `packages/core/src/render/shaders/palette-snap.ts`, `packages/3d/src/filters/nodes.ts`, `packages/3d/src/appearance/passes.ts` and `types.ts`, new `packages/core/presets/palettes/resurrect64.json` and `automata56.json`, `packages/core/package.json` (`files`), `packages/3d/src/shaders/plain/palette.ts` (deleted), `shaders/plain/automata.ts`, `render-graph/passes/plain.ts`, `THIRD_PARTY_NOTICES.md` (the heading `Palettes` and the credit), `look/notes.ts` (its rows), the allow list of contract row C11, a new test that finds no palette in code.
- *Checks:* with no `TABLE` and no `dither` the program hash and the bytes of the A-25c frame are equal, in the 2D runner and in 3D. A 2D frame with `dither: 0.5` is dithered with the exact search, and no file of `packages/2d` has changed. The programs of `grade` have the hashes of today, though the runner no longer names it. With the table, every pixel of a test ramp is a colour of the palette, and at most a recorded share of pixels differs from the exact search. With `dither: 1` a ramp between two swatches is covered in the 4 by 4 order, and two captures are equal. `resurrect64.json` equals the list of `art`, colour for colour, all 64 compared with the source. The `automata` look draws equal bytes from its file. A packed 2D starter lists both palettes of `core`. Changing a palette file while the game runs rebuilds the table once. `THIRD_PARTY_NOTICES.md` credits Kerrie Lake and the Lospec palette list.

**M4A.0m, occlusion for every light, and contact shadows (M). This unit creates `finish`.**
- *Files:* new module `packages/3d/src/shaders/screen/` (`occlusion.ts`, with the normal from depth), `packages/3d/modules.json`, `shaders/modern/occlusion/horizons.ts`, `render-graph/modern/nodes.ts`, `vintage/look/nodes.ts` (the node `finish`, with the occlusion multiply alone), `appearance/passes.ts` and `types.ts`, `look/notes.ts` (its rows).
- *Checks:* a box on a floor has a dark line where it meets the floor under the physical light, and none with `contactShadows: 0`. Under the retro light `ambientOcclusion: 'half'` draws and the trace no longer says `omitted` for it, while `contactShadows` is `omitted` with the reason of section 7.3. **A fixture floor half in the sun's shadow under the retro light:** the shadowed half is darker than before by the ambient term alone, and setting `contactShadows` from 0 to 16 changes no byte of it. Two captures are equal. At `low` and `medium` every frame of the record is equal byte for byte under both lights. The frames at `high` and `ultra` are recorded again, the retro ones for ambient occlusion and the physical ones for the contact term. The milliseconds of the node on a reference phone are in the unit's description.

**M4A.0n, outlines and the two keys of bloom (M).**
- *Files:* new `packages/3d/src/shaders/screen/outline.ts` and `bloom-key.ts`, `shaders/vintage/screen/reconstruct.ts` and `screen.ts`, `shaders/modern/meter/bloom.ts`, `shaders/plain/automata.ts`, `vintage/look/nodes.ts` (the ink joins `finish`), `render-graph/modern/nodes.ts` (the physical `finish`), `appearance/passes.ts` and `types.ts`, `look/notes.ts` (its rows).
- *Checks:* the first commit reports whether the `owner` picture has a free channel on both backends. A sphere in front of a wall has an unbroken line of one render line round it under each look with `edges`. With `outlineSeams` a cube shows its three inner edges, and a sphere shows none. With `edges: false` every frame is equal to the record. A white wall in the sun does not glow under the retro keys and a lantern does, and with `warmth: [-1, -1]` both do. The physical bloom program at its defaults has the hash of today. Frames are recorded again where bytes move.

**M4A.0o, the slot after the finish (M).**
- *Files:* `packages/3d/src/render-graph/types.ts`, `render-graph/order/pass.ts`, `render-graph/passes/scene.ts`, `vintage/look/nodes.ts`, `render-graph/modern/nodes.ts`, `packages/3d/src/materials/material.ts` (the field `afterFinish`), `material-draw/bind.ts`, `draw/list.ts`.
- *Checks:* the fixture of section 7.6: a soft card in front of an outlined box shows the outline through its soft edge and has no outline of its own. The card is hidden by a wall in front of it. Two such cards blend from far to near. Two owners with two cards each keep the order within each owner in every frame of a 360° turn, and swap owners when their distances cross. A frame with no such card skips the node, and every frame of the record is equal byte for byte.

**M4A.0p, the one refresh of bake encoding (L).**
- *Files:* `packages/world-builder/package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `packages/world-builder/src/codecs/deflate.ts` (becomes the adapter of `fflate`, about 10 lines), `pictures/png.ts`, `packages/world-builder/tests/pictures.test.ts` and `prepare-picture.test.ts` (both import `deflate.ts`), **`packages/3d/src/modern/baked-light/atlas.ts`**, new `packages/3d/tests/features/baked-light/atlas.test.ts`, `packages/3d/src/bake-write/write.ts`, `packages/3d/src/bake-write/splats.ts`, `packages/3d/src/bake/read.ts`, `asset-shape/levels.ts` (becomes the adapter of `meshoptimizer`, at most 80 lines), `asset-shape/edges.ts` (deleted), `asset-shape/budget.ts`, `asset-intake/source.ts`, `packages/world-builder/tests/levels.test.ts` and `architecture.test.ts`, `tests/package-boundaries.test.ts`, `tests/licences.test.ts`, `THIRD_PARTY_NOTICES.md`, `tests/characterization/digests.snap`, every built file under `packages/examples-3d/*/built/` and the kits.
- *The encoder:* `zlibSync(bytes, { level: 9, mem: 8 })`. It is plain JavaScript with no clock and no thread, so one version gives equal bytes everywhere. The PNG writer chooses, for each row, the filter with the smallest sum of absolute values, and the lowest number on a tie.
- *The writer keeps what the lightmap reader needs:* one `IDAT` chunk, right after `IHDR`, with a zlib stream, in the RGBA colour type. `atlas.ts` reads the length of the chunk at byte 33 and its type at byte 37, and inflates with `DecompressionStream('deflate')` (*measured* at `atlas.ts:46-55`). A test of the writer holds those three facts for every picture it writes.
- *The reader:* `decode` of `atlas.ts` loses the line `if (rows[...] !== 1) throw Error('Invalid RGBM filter')` and undoes each row by its own filter byte: 0 none, 1 sub, 2 up, 3 average, 4 Paeth, with a distance of four bytes. A filter byte above 4 still throws. The rule of each filter is that of `predictor` in `packages/3d/src/bake/read.ts:25-35` (*measured*: that reader knows all five). `read.ts` imports `node:zlib` and cannot be loaded in a browser, so `predictor` moves to a file of its own with no `node:` import, in a module that both readers may import, and `tests/duplicate-code.test.ts` holds that there is one copy. Each reader checks the filter byte itself (`atlas.ts` keeps `Error('Invalid RGBM filter')`), so the shared helper imports nothing (no `ModelError` from `glb/read.ts`). The readers stay apart as Spec A section 8.6 asks: they share the arithmetic of a filter and nothing else.
- *The simplifier:* `MeshoptSimplifier.simplifyWithAttributes` with the flag `LockBorder`, after `await MeshoptSimplifier.ready`. UVs, normals and colours are attributes with weights, so a UV seam and a colour border hold. Joints are not simplified across: a vertex keeps the weights of the vertex that it collapses onto.
- *Checks:*
  - A splat file with both fields (`_ATLAS_UV`, `_COVERED`) and one with neither round-trip, and the one with neither has the bytes of today.
  - The first commit adds both packages and nothing else, with the licence files read and the notices written.
  - **`atlas.test.ts` decodes every baked lightmap of the repository through `atlas.ts`:** each entry of `lightmaps` of every built light field under `packages/examples-3d/*/built/` and the kits. Each gives the pixels that `readRgba` of `bake/read.ts` gives for the same file, and the pixels that the same lightmap had before the refresh. The test also feeds `atlas.ts` one hand-made picture for each of the five filters, and one whose rows use all five.
  - The second commit is `atlas.ts` and its test alone, green against the lightmaps of today, before any digest moves. So the reader is proved on old files first and on new files after.
  - A browser spec opens `examples-3d/modern` with its new lightmaps under the physical light on WebGL2 and on WebGPU, and the look opens.
  - Two bakes on one machine give equal bytes. The digests are equal on macOS, Linux and Windows, in CI and on the Mac of the gate. Every old baked picture decodes to the same pixels as its new file, so only the encoding moved.
  - `packages/world-builder/tests/levels.test.ts` keeps its claim: the extremes of the bounds and both sides of a UV seam survive. For each simplified kit mesh the unit shows the old and the new silhouette, its material seams and its skin weights in pictures (Spec A section 8.6). The time of one bake is reported before and after. No file of either package is in a built starter.
- *Reviewed once:* a table of every digest that moved, old and new, with the size of each file, and the pictures of the simplified meshes. The independent review reads it before the merge and the owner signs it in the batch (section 1.3).

**M4A.0q2, the record of mixes (M).**
- *Files:* a new generator of the covering set under `packages/3d/tests/fixtures/mixes/`, `tests/characterization/frames-m4a-0.snap`, `docs/superpowers/audits/m4a-0-frames/q2/`, new `docs/superpowers/audits/m4a-0-frames/README.md` (the batch for the owner: every provisional entry by unit), `docs/superpowers/features.md`, `packages/tools/skills/choose-a-look/SKILL.md`.
- *Checks:* no mix of the covering set throws, and each still has its `lowered` list and its trace. The key-walk test of M4A.0q1 passes with every field of M4A.0. Every entry of `frames-m4a-0.snap` has a status, a unit and the verdict of its review. The motion evidence of section 9.2 is inline in the unit. The independent visual review of the set passes.

**M4A.0r, the two evaluations (S).**
- *Files:* new `docs/superpowers/audits/m4a-0-webgl2-modern/README.md` and `docs/superpowers/audits/m4a-0-grade-node/README.md`, with their measured tables. The candidate code of each lives on a branch that is not merged.
- *Checks:* each report has the numbers of section 8, says what limited each number, and ends in a recommendation and the smallest decision that the owner has to make.

### 10.4 Rollback order

A unit is reverted only after every unit that needs it, in the reverse order of their merge. The column "Revert only after" of section 10.2 has each edge. The chains, each unwound from its end:

| Chain | Order of reverts |
| --- | --- |
| Materials | g, f2, f1, e, then d |
| Lamps | b, then d. If `RL-5` has merged, it goes before d. |
| The screen | o, n, m, then d |
| Lines | k, then c |
| The trace | i, k, l and m, then q1, then c |
| The base of the looks | d and q1, then c |
| Splats | j, i, h |
| Module splits | g, k, l, m (with n and o), then s |
| Types | b and p, then a |
| The record | r, then q2, before any unit whose pictures it holds |

M4A.0p can be reverted alone: the old encoder, the old simplifier, the old lightmap reader and the old digests come back together, and both dependencies of `world-builder` go. A revert of M4A.0f2 brings `Material.physical`, `tiles.ts` and `modernMaterials` back, and the shim test goes back to one entry. A revert of M4A.0f1 after it brings the Vintage generator back, and the test goes to two. A reverted unit takes its provisional entries out of `frames-m4a-0.snap` and restores the entries it removed from `frames.snap`.

### 10.5 Line budgets, module by module

*Measured* on the base commit with `bun scripts/check-line-budgets.ts` on 2026-12-27. Revision 1 had three of these wrong: `light` is 274 (not 317), `shaders/shared` is 449 (not 470) and `modern/materials` is 249 (not 279). "Most" is the most lines that a unit may add, by the script's own count. A minus is the least it must remove. "Never above" is the ceiling of the module through all of M4A.0. The failure line is 700 and the warning line 500.

| Module | Base | Unit and its most | Never above |
| --- | ---: | --- | ---: |
| `3d/render-graph` | 674 | s −290. k +6. o +6. | 396 |
| `3d/render-graph/passes` (new) | 0 | s +320. l +6. o +10. | 336 |
| `3d/render-graph/modern` | 667 | s −325. g +20. m +25. n +15. o +15. | 417 |
| `3d/render-graph/modern/lighting` (new) | 0 | s +340. d +5. | 345 |
| `3d/draw` | 680 | o +10. | 690 |
| `3d/stage` | 676 | c 0. k +12. | 688 |
| `3d/stage/pipelines` | 684 | g +8. | 692 |
| `3d/stage/cards` | 163 | d +22. | 185 |
| `3d/light` | 274 | d +146. | 420 |
| `3d/look` | 180 | c +2. q1 +120. e +45. g +8. i +6. k +8. l +4. m +6. n +8. | 400 |
| `3d/look-definition` | 111 | d +3. | 114 |
| `3d/appearance` | 384 | c +2. d −2. g +12. i +6. k +60. l +4. m +4. n +14. | 490 |
| `3d/materials` | 275 | d −4. e +4. f1 −20. f2 −20. o +3. | 280 |
| `3d/material-draw` | 430 | f1 +8. f2 +8. o +6. | 455 |
| `3d/built-scene` | 175 | f1 −10. | 175 |
| `3d/surfaces` | 471 | f1 +16. g +10. i +16. | 515 |
| `3d/filters` | 44 | l +16. | 60 |
| `3d/figure-draw` | 570 | i +14. j +8. | 595 |
| `3d/figure-draw/render` | 466 | i +24. j +6. | 498 |
| `3d/figure-draw/splats` (new) | 0 | i +200. j +245. | 445 |
| `3d/shaders/shared` | 449 | d +45. h −120. l −25. | 500 |
| `3d/shaders/splat` (new) | 0 | h +185. j −10. | 185 |
| `3d/shaders/surface` (new) | 0 | e +180. f1 +10. g +240. | 430 |
| `3d/shaders/screen` (new) | 0 | m +150. n +195. | 345 |
| `3d/shaders/plain` | 439 | h +6. i +10. j +4. l −60. n +10. | 470 |
| `3d/shaders/vintage/light` | 398 | d +17. | 415 |
| `3d/shaders/vintage/scene` | 503 | e −15. f1 −170. g −30. | 503 |
| `3d/shaders/vintage/screen` | 237 | c −55. k +12. n +6. | 237 |
| `3d/shaders/vintage/figures` | 264 | h +6. i +10. j +4. | 285 |
| `3d/shaders/modern/frame` | 242 | d +10. | 252 |
| `3d/shaders/modern/lighting` | 355 | d +13. | 368 |
| `3d/shaders/modern/shadow` | 127 | d +8. | 135 |
| `3d/shaders/modern/forward` | 293 | e +18. f2 +4. g +20. | 335 |
| `3d/shaders/modern/figures` | 256 | h +6. i +10. j +4. | 278 |
| `3d/shaders/modern/meter` | 111 | n +7. | 118 |
| `3d/shaders/modern/occlusion` | 132 | m +13. | 145 |
| `3d/vintage/settings` | 295 | c −6. d −10. k +6. | 295 |
| `3d/vintage/light` | 92 | d −20. | 92 |
| `3d/vintage/look` | 373 | c −4. g +12. k +14. m +14. n +8. o +10. | 430 |
| `3d/vintage/materials` | 48 | e +22. f1 −15. | 70 |
| `3d/vintage/figures` | 237 | h +5. i +8. | 250 |
| `3d/vintage/screen` | 29 | c −5. | 29 |
| `3d/modern/lights` | 163 | d +9. | 172 |
| `3d/modern/look` | 443 | d −10. | 443 |
| `3d/modern/materials` | 249 | d −6. f2 −90. | 249 |
| `3d/modern/figures` | 98 | h +5. i +7. | 110 |
| `3d/modern/baked-light` | 109 | p +26. | 135 |
| `core/render/programs` | 677 | d +11. | 688 |
| `core/render/filters` | 243 | k +12. l +85. | 340 |
| `core/render/shaders` | 393 | l +47. | 440 |
| `core/view` | 424 | l +8. | 432 |
| `core/scene-fields` | 218 | d −2. | 218 |
| `core/world` | 590 | a +10. | 600 |
| `core/content-set` | 382 | a +8. | 390 |
| `tools/check-content` | 657 | k +11. | 668 |
| `world-builder/codecs` | 434 | p −70. | 434 |
| `world-builder/pictures` | 246 | p +26. | 272 |
| `world-builder/asset-shape` | 543 | p −100. | 543 |
| `examples-3d/shared` (new) | 0 | b +200. | 200 |
| `examples-3d/modern` | 187 | b +33. | 220 |

- Four modules end within 12 lines of the failure line: `stage/pipelines` (692), `draw` (690), `stage` (688) and `core/render/programs` (688). Each has one unit that touches it and one small number. That unit's plan audit checks the number before any code is written.
- `surfaces` passes the warning line at 501 and stays under 515. No module that M4A.0 creates passes 445.
- A module that is not in this table is not edited by M4A.0, but for import paths that follow a moved file.

---

## 11. Risks and locked decisions

### 11.1 Risks

| # | Risk | Likely | Cost | Fallback | How it is checked |
| --- | --- | --- | --- | --- | --- |
| K1 | One set of material numbers changes more provisional frames than the owner accepts in the batch. | High | High | Every frame is recorded with the old one beside it, and the first commit of M4A.0f1 and of M4A.0f2 lists the frames before a picture is made. The other answer of `D1` is a fix unit that changes the numbers of the 26 files and records again. It changes no code. | `bun test tests/material-kinds.test.ts`, and the two records |
| K2 | The stock pictures are too heavy for the package. | Medium | Low | Normal and roughness pictures at 128 by 128. Then fewer materials with pictures. | `du -sk packages/3d/presets/textures` |
| K3 | The retro light cannot take three samplers on WebGL2 within its limits. | Low | High | One atlas picture for the 15 materials, with the place of each in the vertex, as the material id is today. | `pnpm test:browser:3d`, and the Mac gate on both backends |
| K4 | The cap of 0.45 and the clamp at the frustum make a near splat grow where 0.35 held it. | Medium | Medium | The other answer of `D2`: 0.35 and 1.35, which are constants. | The pan test of M4A.0h |
| K5 | Sorting costs too much on a phone. | Medium | Medium | A lower `translucentSplats`. At 0 every see-through splat is ordered coverage, which needs no sort. | The times in M4A.0i, from a real phone |
| K6 | A skinned figure sorts wrongly in a strong pose. | Medium | Low | The worst case is shown. A sort by posed places every eighth frame is the next step, in a later unit. | The fixture of M4A.0i |
| K7 | Levels differ between engines. | Low | Medium | The Jacobi sweeps use no trigonometry. If bytes still differ, every sum is rounded with `Math.fround` after each step. The levels are never baked (`D4`). | The three-run test of M4A.0j |
| K8 | Levels add too much memory. | Medium | Medium | Level 2 alone, which adds a quarter. | The GPU bytes in M4A.0j |
| K9 | The table picks a wrong neighbour that the eye can see. | Low | Low | It is off by default. A table of 128 cells is a later setting. | The share of differing pixels in M4A.0l |
| K10 | The terms of the palette's source forbid redistribution. | Low | Medium | The unit stops and reports, because `art` ships the same colours already. The table is proved on a palette of the framework's own. The credit is added in any case. | Reading the terms at the source in M4A.0l |
| K11 | A normal from depth is wrong at the edge of a thing and gives a false seam. | Medium | Low | The nearer of two neighbours is used. Seams stay off by default. | The sphere of M4A.0n |
| K12 | The `owner` picture has no free channel for the region. | Medium | Low | Seams are creases alone. | The first commit of M4A.0n |
| K13 | `meshoptimizer` gives other bytes on another platform. | Low | High | WebAssembly has one result for these operations. If the digests still differ, one named platform bakes and the result is committed, as Spec A section 8.6 allows for the baker. If the pictures are worse, `levels.ts` stays, which is the "no" of section 8.6. | The digests of three platforms in M4A.0p |
| K14 | The override breaks `@types/three`. | Low | Low | Two exact versions and one test that names them. | `pnpm typecheck` |
| K15 | `Trait<Schema>` is not accepted where `koota` wants its own default. | Medium | Low | Narrow at the one signature, or an allow list of one line. | `pnpm typecheck`, `bun test tests/declaration-types.test.ts` |
| K16 | A trim breaks a test that reads an example. | Medium | Low | The helper stays exported one more unit, marked for removal, and the trim is redone. | `pnpm test`, `pnpm test:browser:3d` |
| K17 | A later unit breaks the lamp contract after `RL-5` has started. | Low | High | The contract test fails first. It may not be edited without a note in the `RL` spec. | `bun test packages/3d/tests/features/look/lamp-contract.test.ts` |
| K18 | A module crosses 700 lines. | Medium | Low | Section 10.5 gives each unit its number. A unit that needs more splits the module in its own first commit. | `bun scripts/check-line-budgets.ts` |
| K19 | The Vintage record of M4A.0f1 is too large to review in one pull request. | Medium | Medium | The record is split by stock name into review pages, in the same unit. The code does not split further. | The first commit of M4A.0f1 |
| K20 | The Mac gate cannot run for a unit. | Low | High | The unit waits. No rendering unit merges without it. | `pnpm test:browser:3d:webkit` on a Mac |
| K21 | WebGL2 cannot read the splat rows by `order` in the vertex stage on a reference phone. | Medium | Medium | The instance buffer is rewritten in order, 1 MiB for 16,384 splats, with the same rule for when the sort runs. | The first commit of M4A.0i, on both backends |
| K22 | A lamp array whose length follows a parameter breaks a program that shares a buffer with another. | Low | Medium | The array keeps one length for every program, at the capacity: 16,208 B, still inside a block. The upload of 1,104 B at `low` is then lost and the unit reports it. | The shader record and the Mac gate on both backends in M4A.0d |
| K23 | The ranked cut moves more frames than the list of M4A.0d's first commit shows. | Low | Medium | A frame that moves outside the list is a failure of the unit and is fixed before the merge. | The frame comparison of M4A.0d |
| K24 | The owner rejects a provisional picture after later units have built on it. | Medium | High | A fix unit for that picture, with its own review. The record names the unit of every picture, so the fix is found. This is the cost of `D12`, taken knowingly. | The batch of section 1.3 |
| K25 | A lightmap that some game baked itself has more than one `IDAT` chunk. | Low | Medium | `atlas.ts` reads one chunk today and still does, so nothing is lost that worked. The writer's test holds one chunk for every file the framework writes. | `atlas.test.ts` |

### 11.2 Locked decisions

Each was open in Revision 1. Each is now locked on the recommendation that the independent audit verified, under the owner's directive of 2026-12-27. The last column is what it costs to take the other answer when the owner reviews the batch.

| | Decision | Locked answer | The other answer, and its cost later |
| --- | --- | --- | --- |
| D1 | Which numbers the one material keeps where the two tables differ | The physical ones for the 10 shared names. **The cost is on both lights:** every Vintage frame of a stock material moves in M4A.0f1, and every Modern frame of the 12 other names, of a worn mesh, of a mesh with no `condition` and of a wall with mortar moves in M4A.0f2 (section 3.1). | The Vintage numbers. A fix unit edits the 26 files and records again. No code changes. |
| D2 | The cap of 0.45 and the clamp at 1, where the code has 0.35 and 1.35 | As A24 says, with the frames recorded again | Today's numbers. Two constants and a record. |
| D3 | What "bloom with two keys" means | A brightness key and a warmth key, as the retro `halo` has today | Two brightness keys, each with its own radius. A new unit. |
| D4 | Splat levels are built on load and not baked | **Built on load.** No digest moves. There is no fallback that bakes them. | Baked. It would need a second change of bake encoding, which Spec A forbids without a new decision. |
| D5 | `automata56` leaves the code and becomes a palette file | Yes, in `packages/core/presets/palettes/`. A24 allows no palette in code. | It is deleted with its look. One file and one look. |
| D6 | `resurrect64` as a stock palette file | Yes, in `packages/core/presets/palettes/`. The credit to Kerrie Lake and the Lospec palette list is added without condition. | A palette of the framework's own for the fixtures. One file. |
| D7 | The dispositions of the trims in section 3.8, the lost calibration view among them | As the table says | Keep a named export, with its reason. One line of an entry file. |
| D8 | The stock pictures are made once from the two generators and are then pictures | Yes, with wrapped cells, the mortar colour and the roughness factor of section 6.2 | New pictures from a public source with a checked licence. 45 files and a record. |
| D9 | `fflate` 0.8.4 and `meshoptimizer` 1.3.0 in `world-builder` | Yes. Both are the latest, MIT, with no dependency, and are authorized by the directive of 2026-12-27. | `levels.ts` and the own encoder stay. A revert of M4A.0p. |
| D10 | Row filters in the PNG writer, as part of the one refresh | Yes, **with the lightmap reader `atlas.ts` taught all five filters in the same unit** | Filter 0, as today. A revert of M4A.0p. |
| D11 | The override that gives `@types/three` the same `meshoptimizer` | Yes | Two exact versions and one test |
| D12 | Who reviews a recorded picture, and when | **Option 2.** An independent visual review before the merge of every rendering unit. Every capture is tagged provisional in `frames-m4a-0.snap`. The owner reviews once, in one batch, after M4B. `RL-5` unlocks when M4A.0c and M4A.0d are merged and `lamp-contract.test.ts` passes. | A signature for each unit. It would stop the work at the first rendering unit until the owner is back. |

---

## 12. Verification commands

```sh
pnpm install --frozen-lockfile
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts                    # against the table of section 10.5
git diff --check

# A rendering unit
pnpm test:browser:3d
node scripts/preview.ts build "$(mktemp -d)"        # from a clean checkout, then serve it and play it in WebKit
pnpm test:browser:3d:webkit                          # on a Mac with Apple WebKit, before the merge
pnpm test:browser:3d:webkit --project=webkit-webgl2  # M4A.0d, e, i, l and m: the same Mac, WebGL2. The project exists from M4A.0d on.

# Single checks that this spec names
bun test tests/no-shims.test.ts                      # tests/gate-a-shims.test.ts before M4A.0f2
bun test tests/declaration-types.test.ts
bun test tests/material-kinds.test.ts tests/package-boundaries.test.ts tests/licences.test.ts tests/open-boundary.test.ts
bun test packages/3d/tests/features/look/lamp-contract.test.ts          # C1 to C11. `RL-5` may start when it passes on main.
bun test packages/3d/tests/features/look/notes.test.ts                  # the key walk, from M4A.0q1 on
bun test packages/3d/tests/features/baked-light/atlas.test.ts           # every baked lightmap, from M4A.0p on
bun test packages/world-builder/tests/levels.test.ts packages/world-builder/tests/architecture.test.ts
npm view fflate version license && npm view meshoptimizer version license     # 0.8.4 MIT, 1.3.0 MIT on 2026-12-27
git grep -n -i hybrid -- packages tests docs/api     # nothing after M4A.0c
git grep -n -E "retro\??:" -- packages/3d/src packages/core/src                 # nothing after M4A.0f1
git grep -n -E "physical\??:" -- packages/3d/src packages/core/src              # nothing after M4A.0f2
git grep -n '"status": "provisional"' -- tests/characterization/frames-m4a-0.snap | wc -l   # the size of the owner's batch
```

---

## 13. Where the base commit differs from the planning text

1. **Names.** The code has `Material`, `Light`, `LookSettings`, `PassSettings`, `Atmosphere`, `LookDefinition` and `RenderNode`. Spec A and the brief write them with `3D`.
2. **The Vintage generator has moved and changed kind.** Spec A names `material-shaders/material.ts` of Vintage. It is `packages/3d/src/shaders/vintage/scene/material.ts` now, and it is a procedural TSL shader that makes no picture. `bandLimit` already exists there.
3. **The Modern generator** is `packages/3d/src/modern/materials/tiles.ts`, where Spec A names `material-settings/tiles.ts`.
4. **The hybrid screen** is `packages/3d/src/vintage/screen/screen.ts` and the feature `HYBRID` of `shaders/vintage/screen/`, where Spec A names `hybrid-screen/screen.ts` and `reconstruction/shaders.ts`.
5. **The shim of the light is in `core`** as well: `packages/core/src/scene-fields/appearance.ts`. Spec A places all four in `3d`.
6. **Splat numbers.** A24 asks for a cap of 0.45 and a clamp at the frustum. The code has a cap of 0.35 and clamps and culls at 1.35. The floor of 0.75 pixels and a cull at the near plane exist already.
7. **No splat sorter exists.** Spec A section 5.6 says "the splat reader and the sorter are kept". A search finds no sort of splats in `packages/3d/src`.
8. **`fflate` is installed already,** at 0.8.4, for `tools` alone, and a test allows only `tools/src/sync/zip.ts` to import it. M4A.0p must widen that test.
9. **`meshoptimizer` is in the lockfile already,** at 1.1.1, through the development package `@types/three`. Spec A's 1.3.0 is still the latest.
10. **The simplifier is two files:** `levels.ts`, 135 lines as Spec A says, and `edges.ts`, 51 lines, which only it uses.
11. **A palette is written into code:** `automata56` in `packages/3d/src/shaders/plain/palette.ts`, marked provisional. A24 allows none.
12. **`resurrect64` has no notice.** It ships in `art` and `THIRD_PARTY_NOTICES.md` does not name it.
13. **The trim candidates are not marked in any audit** at the base commit. `docs/superpowers/audits/a-33b/README.md` lists them as renamed exports. All are public and all are used by tests or examples.
14. **No preset sets** `directOnly`, `calibration`, `baked`, `shine`, `tint` or `referenceRoughness`, though the shim types hold them.
15. **`passNotes3D` is a chain of conditions,** not a table. It says the retro light reads three pass settings, and the retro light reads `lights` as well.
16. **`modernTier` returns `'low'` on WebGL2 with no test of the device.**
17. **`AGENTS.md` asks for design questions before a spec.** Revision 1 held them as section 11.2. Revision 2 locks them under the directive of 2026-12-27, and the owner reviews them with the batch.
18. **The lightmap reader accepts one PNG filter.** `packages/3d/src/modern/baked-light/atlas.ts` throws on any row that is not Sub-filtered. Spec A section 8.6 does not name it among the files of the encoding refresh.
19. **No content file holds `Light.retro`.** Its users are source and tests.
20. **The stage hands lamps to a look twice a frame,** and each look keeps only the last call.
21. **The two lights cut their lamps differently,** and neither ranks before it cuts.
22. **The physical light draws 12 of the 22 stock materials as grey stone.**
23. **The two lights disagree about a mesh with no `condition`,** and the retro `wear` is 0, 1 or 2.
24. **The physical lamp array has one length for every program,** 9,040 B, whatever the level.
25. **The Mac gate does not run WebGL2.** `playwright.webkit.config.ts` has two projects and neither turns WebGPU off.

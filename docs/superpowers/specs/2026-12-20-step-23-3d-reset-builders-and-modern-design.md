# Step 23: the 3D reset. Builders, real figures and two looks

This spec resets how 3D scenes and characters are made and drawn. It replaces the box and stick-figure fixtures
with real base figures, a four-layer environment builder, a character authoring compiler with a 60 Hz procedural
runtime, and two first-class looks: **Vintage** and **Modern**. It is one unified spec, ready for an independent
design review and the owner's approval. No code is written before both.

**Approved.** The independent design review passed on its third round, and on 2026-12-20 the owner approved this
spec and every default in [Decisions for the owner](#decisions-for-the-owner). The gates that K12, K14, K17 and
K24 set inside units still stand.

**Amended, 2026-12-20.** The owner changed Vintage's default to a realistic PS2- and PSP-era look on a native
640 × 360 grid, in true colour with bilinear filtering. The silhouette edge, the Resurrect 64 palette pass and the
CRT and LCD screen became options that are off by default, and a recipe's colours became `custom` by default
(K10). The owner also approved the `/looks/` target pictures (K24). No part, budget or criterion number changed.

**Amended, 2026-12-20: example routes first.** The owner ruled that a milestone stands up its playable example
route first, or alongside its first visible unit, so the first preview link of every visual pull request opens a
live build of what that pull request changed. [Units](#units) now stands up `/looks/` in R2-6, R3's routes from
R3-1 to R3-5, R4's in R4-5 and R4-6 with authored characters on `/figure/` from R4-4, and `/modern/` in R5-1. No
part, budget or criterion number changed.

**Amended, 2026-12-22: one renderer, presets only.** The owner ruled that every look draws on one render
graph, and that looks, quality levels and camera rigs are starting presets over settings that a game
overrides one at a time. The [framework refactor](2026-12-22-framework-architectural-refactor-design.md)
lands those settings and presets before its Gate A, with every approved frame held equal. Straight after
Gate A, M4A.0 deletes the four shims that held those frames still, and both procedural texture generators.
The owner also approved additions to Modern Phases 2, 3, 5, 7 and 8.
[Amendments (2026-12-22)](#amendments-2026-12-22--presets-only-unified-renderer--post-gate-a-enhancements) holds
both. R1 to R5-6 and RST-1 to RST-96 stand as the record of what was built. No part, budget or criterion
number changed.

Base: `main` at `f809dab60f39d2c1b6bc733536bfbd88a9fe19eb`. It builds on the audited
[M1](2026-12-20-step-15-3d-stage-surfaces-look-scene-design.md),
[M2](2026-12-20-step-15a-m2-figures-and-bake-design.md),
[M3](2026-12-20-step-16-m3-physics-capsule-pose-worlds-design.md),
[M4](2026-12-20-step-17-m4-cameras-and-photo-mode-design.md),
[M5](2026-12-20-step-20-m5-cutscenes-and-skip-design.md) and
[M6](2026-12-20-step-21-m6-beautify-and-3d-sample-game-design.md) specs. Where this spec and one of them disagree,
this spec wins, and [What the reset supersedes](#what-the-reset-supersedes) lists each place.

The owner's standing rule is that design questions are asked before a spec is written. The owner answered them as
six locked decisions and one later direction, recorded in [Locked owner decisions](#locked-owner-decisions).
What this spec had to decide beyond them is listed in [Decisions for the owner](#decisions-for-the-owner). Ten of
those are the owner's to confirm: K2, K3, K4, K6, K9, K12, K14, K17, K21 and K24.

## Amendments (2026-12-21)

A companion spec,
[ports and adapters, one configurable look and five public seams](2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md),
amends this one and adds a refactor phase, RF-1 to RF-13, between R5-6 and R5-7. Where the two disagree, the
companion wins. It is a draft until its design review and the owner's approval. It changes these places here:

- **The palette.** Palette conversion moves into the art pipeline, and Vintage's display-stage palette pass is
  removed. RST-22, RST-26 and RST-77 are amended.
- **The looks.** Vintage and Modern become the `"vintage"` and `"modern"` presets of one `LookSettings3D`.
  RST-25, RST-45 and RST-46 are amended, and RF-9 moves R5-5 onto the presets.
- **The grade.** The parametric grade, six filters and five moods are specified, and specular occlusion from
  ambient occlusion joins Phase 1. Colour lookup tables and `colour-tables` leave Phase 7. Motion blur stays
  there. RST-60 is amended.
- **Characters.** Stitched garment panels in layers replace the single shell, and secondary motion of at most
  128 nodes replaces XPBD cloth. Finger, eye, lid and brow intents are added. RST-39 and RST-43 are amended.
- **Seams.** A figure may have 128 joints. `_REGION`, `registerFigure3D`, `updateFigure3D` and a whole
  `FigureBatch3D` are public.
- **Previews.** RST-86 names the coarse bake profile that previews use.

New criteria run from RST-97 to RST-121, and new decisions from K25 to K37.

## Amendments (2026-12-22 — Presets-Only Unified Renderer & Post-Gate-A Enhancements)

On 2026-12-22 the owner approved two changes to the work around Gate A, the owner's check-in at the end of
the [framework refactor](2026-12-22-framework-architectural-refactor-design.md).

- **Presets only**, which is decision A12 of the refactor. Looks, quality levels and camera rigs are
  starting presets over settings that a game overrides one at a time, on one render graph. The refactor
  lands all of it before Gate A and holds every approved frame equal. A new unit here, M4A.0, then deletes
  what only held those frames still.
- **Features for Modern Phases 2, 3, 5, 7 and 8**, which the owner approved in five bundles after a
  comparison with a current general-purpose engine. The refactor makes each bundle's contract and seam
  before Gate A, as its decision A13, and each is off, empty or absent by default. The phases here add the
  heavy passes and solvers that use them.

The decisions are the owner's. The wording of this section is a draft until its independent design review.

**The north star (2026-12-22).** This is a code-first framework for coding agents. A game is built and
checked end to end through TypeScript, canonical JSON, `.wgsl` and `.glsl` files, the command line and MCP,
and no editor is required. A visual tool serves only the refinements that need a person's eye and hand. So
every setting, preset and addition below is a file, a field or a command first, as L1 asks.

**What stands.** No frame changes before Gate A, because the refactor holds every frame equal through that gate.
R1 to R5-6, RF-1 to RF-13 and RST-1 to RST-121 stand as written. They record what was built and how it was
tested. Where this section disagrees with the body of this spec or with the 2026-12-21 companion, this
section wins. [What M4A.0 supersedes](#what-m4a0-supersedes) lists each rule that is replaced, and says
whether the refactor replaces it before Gate A or M4A.0 replaces it after. No part, budget or criterion
number of R1 to R5-6 changes.

**The order of the work around Gate A.**

| Step | What it is |
|---|---|
| Before Gate A | The refactor lands the flat `LookSettings3D` and `PassSettings3D` with `qualityPresets3D` (A-24a), every pass setting changed alone with the capability-bound `fit` and `lowered` (A-24b), the shading modes `lit`, `unlit` and `raw` (A-24e), lit 2D sprites through the same look (A-25c) and `cameraPresets3D` (A-26). It also makes the seams that the phases below use: `warmPipelines` (A-21a), `stencil`, `globalUniforms`, `instanceUniforms` and `deband` (A-24c), `boneMap` (A-17c), `blendSpaces`, `modifiers` and `propertyTracks` (A-28a), `audioBusLayout` and the four sound sources (A-27c, A-27d), and `navigationLink3D` and `navigationObstacle3D` (A-28b). Every approved frame, hash and bake digest stays equal |
| Gate A | The owner's check-in. The refactor keeps every frame equal up to here |
| M4A.0 | It deletes the four Gate A shims and both procedural texture generators, and the owner approves the target pictures. It merges before R5-10, before any example is rebuilt and before M5.0 |
| M4A.1 | The roadmap's, and not specified here. It adds the solvers for the modifiers after `twoBoneIK`, and `retarget` through two bone maps. Phase 8 below builds on it |
| M4B.0 | The Phase 1 baseline, taken with `automata measure` on the devices at hand. A device nobody has is written "not measured" (K17). The budget notes of K20 read this baseline |
| R5-10 to R5-16 | Modern Phases 2 to 8. The roadmap calls them M4B.1 to M4B.7, in the same order |
| M5.0 | The owner's first npm publish of the 3D packages. The display mask is out of this repository before it |

The roadmap's other M4A units, M4A.2 to M4A.4, are not specified here either.

### M4A.0: one renderer, presets only

M4A.0 adds no feature that a player sees. It adds no setting, no preset and no type, because the refactor
has made those by Gate A. It does three things and nothing else:

1. It deletes the four Gate A shims that the refactor's `tests/gate-a-shims.test.ts` lists:
   `Material3D.retro`, `Material3D.physical`, `Light3D.retro`, and the retired display field of `LookSettings3D` with the
   display mask behind it and the combined CRT and LCD part of `reconstruction/shaders.ts`.
2. It deletes both procedural texture generators, Vintage's and Modern's, and gives every preset one set of
   shared, real, cleared texture files.
3. It goes through the mixes of settings that the flat file allows, and the owner approves target pictures
   for them and for both presets on the shared textures (K24).

The table says what stands at Gate A, with the unit of the refactor that lands it, and what M4A.0 changes.
A file path in this section is the one on `main` today. The refactor moves those files and renames their
folders before Gate A. So M4A.0's checks name symbols, shader features and behaviour, and never an old path.

| Thing | At Gate A | After M4A.0 |
|---|---|---|
| Look settings | `LookSettings3D` is one flat file of the kind `look3D` (A-24a). Its settings are `preset`, `lighting`, `atmosphere`, `textures`, `textureFilter`, `edges`, `toneMap`, `filters` and `passes`, the four optional fields `gridLines?: number`, `jitter?: boolean`, `ditherFades?: boolean` and `splatSky?: number`, and the optional display mask shim. `gridLines` is the count of lines along the short side of the picture on which the scene is drawn: `gridLines: 360` in the `vintage` preset, and left out in `modern`, which draws at the size of the canvas. `jitter: false` holds the camera still under temporal anti-aliasing. `ditherFades` fades a thing through an ordered pattern of whole pixels in place of blending. `splatSky` is the share of the sky's light that a splat figure takes, from 0 to 1. None of the four is a shim. `bark` names single draws, so it is no field of the file: it is `bark?: boolean` in `Placement3D` (for `drawModel3D` and shape draws) and `FigureOptions3D`. `preset` is a label that nothing reads. `lighting` picks the node that draws the light, and every other field is free of that choice. No field is refused because of another, which ends the refusal of K30 of the companion and of RST-112. Only the `vintage` and `modern` presets at the four levels are approved pictures | The same type without the optional display mask. `gridLines`, `jitter`, `ditherFades` and `splatSky` stay, and so does `bark` in `Placement3D` and `FigureOptions3D`. The unit goes through the mixes of settings, and the owner approves target pictures for them (K24). No field, preset or rule is added |
| Pass settings and 3D quality | `passes` holds one `PassSettings3D` for each of `low`, `medium`, `high` and `ultra`. `qualityPresets3D` holds the four starting presets, with the numbers of today's tiers (A-24a). `PassSettings3D` has 21 lines: `shadowCascades`, `shadowReach`, `localShadows`, `shadowSize`, `shadowTaps`, `lights`, `clusteredLights`, `skyCubeSize`, `lightFieldCoefficients`, `ambientOcclusion`, `specularOcclusion`, `bloom`, `antiAliasing`, `hdr`, `refraction`, `caustics`, `waves`, `exposure`, `pixelRatio`, `resolutionScale` and `minimumScale`. Each line is changed alone (A-24b). `pixelRatio?: number` is the one optional line. `qualityPresets3D` leaves it out at all four levels, and so do the files of `vintage` and `modern`, and the count stays 21. Where a look sets the cell, it takes the place of the shell's cap. The `vintage` file writes `bloom: 1` at each level, and no `pixelRatio`. `reflections` and `motionBlur` are names kept for later lines, and no file may use them yet. `modernTiers3D` keeps only its ten budgets, and `effectQuality3D` is deleted (A-24b) | No change. `reflections` becomes a line in R5-11, which is M4B.2, and `motionBlur` in R5-15, which is M4B.6, each with the pass that reads it |
| Backends | WebGPU and WebGL2 are a capability bound, never a look or a mode (A-24b). `fit` of a look sets each line that the device cannot run to the value that it can. The file keeps its value. `Render3D.lowered` and `LookPort.lowered` list each line with its reason, and nothing throws. On WebGL2 the physical light has the programs of the `low` column and no others. So there `fit` of `modernLook3D()` sets each line that differs from the `low` value of `qualityPresets3D` to that value, whether the file asks for more or for less, and gives A4 of the refactor as the reason. `shadowReach` shows that "more" is not the test: `medium` holds 8 and `low` holds 16, so `shadowReach` becomes 16 on WebGL2, which is what its one cascade covers. In the same way `shadowSize` becomes 1024, `skyCubeSize` becomes 64, and `clusteredLights` goes off, so the compute pass `light-clusters` leaves the graph. Three lines are kept as the file has them, because they are sizes and no program depends on them: `pixelRatio`, `resolutionScale` and `minimumScale`. WebGL2 turns on no extension (K16, RST-85) | No change. Both backends and the automatic fallback stay |
| 2D light quality | A lit 2D scene reads the `passes` of its `look3D`, with `qualityPresets3D` as the start. Decision A17 of the refactor withdrew the separate table of 2D presets before it was code (A-25c) | No change |
| Camera | `cameraPresets3D` holds five starting presets: `isometric`, `topDown`, `overShoulder`, `firstPerson` and `fixedAngle`. Each fills `mode` and `projection` of a `CameraRig3D`, and `pitch`, `yaw` and `turns` where its row gives them. An author changes any field after (A-26). The modes are `orbit`, `shoulder`, `firstPerson`, `rail` and `fixed` | No change |
| Atmosphere | `Atmosphere3D` is one file for both lights (A-24a). It holds `time`, `sky` with `top`, `horizon` and `ground`, `fog` with `colour`, `density`, `height` and `falloff`, `rain`, `wind`, `sun`, `meter`, `gains`, `figureRim` and `grade`. It also holds the optional `daylight`, `knee`, `emissiveReflection`, `lowSun`, `lightKey` and `ambientStrength?: number`, which the retro light reads. `ambientStrength` says how strong the light of the sky and of the baked light field is for the retro light, and it is 1 when left out. It is not the `ambient` of a sun, which is the share of the sky for the physical light. None of those six is a shim. `meter` is the lux that sets the exposure at every value of the `exposure` line but `off` | No change. The unit deletes none of the six optional fields |
| Lights | `Light3D` is one type in physical units (A-24): `lumens` and `range` for a point, a spot and an area light, and `lux` for a sun. Any light may carry `linearColour?: LinearColour3D`, `shadow?: boolean`, `flicker?: { amount: number; speed: number; seed?: number }` and `lamp`, which is `exterior` or `interior`. A spot carries `cone: { inner: number; outer: number }`. The two are the cosines of its half-angles, as `innerCos` and `outerCos` of today's retro light are, so `inner` is the larger number. A sun may carry `kelvin`, `ambient`, `sunKey` and `shadowRadius`. `sunKey` is the sun key of the baked light field, and it overrides `atmosphere.lightKey` when set. `shadowRadius` is the half-width in metres of the orthographic sun shadow map around the focus, and it defaults to 8 in the retro light. None of those eight optional fields is a shim. The shim is `retro?: { strength: number; radius?: number }`, which keeps the numbers of today's Vintage lights. The schema asks for `radius` on a point, a spot and an area light and takes none on a sun, whose reach is `shadowRadius` | The `retro` block is deleted from the type and, in the file's version step, from every file. The documented conversion from `lumens` and `range` is the only way. The eight optional fields stay, and a cone stays two cosines |
| Material textures | `Material3D` is one type (A-24) with two shims. Beside `colour` and `emissive` it carries `linearColour?: LinearColour3D`, the exact three numbers of the colour, and `emissiveStrength?: number`, which is 1 when left out. Neither is a shim. `retro` is a partial `RetroMaterial3D`. It holds `texture`, the name of the picture that Vintage makes for itself in a shader, in `material-shaders/material.ts` today, with `shine`, `tint` and `linearTint?: LinearColour3D`, the exact three numbers of `tint`. The 22 stock files carry their colour in the top-level `linearColour` and write no `tint` and no `linearTint`. That pair stays the retro override, for a file whose own colour is not the one that the retro light was approved with. `physical` is a partial `PhysicalMaterial3D`. It holds `directOnly: boolean`, `calibration: boolean` and `baked: string`. It holds the four numbers that Modern keeps apart for a material: `albedo?: LinearColour3D`, `emission?: number`, `roughness?: number` and `normalStrength?: number`. `emission` is one number and no colour, because its shader takes one. It holds the tile that Modern makes for itself, in `material-settings/tiles.ts` today, as `tile?: string` and `referenceRoughness?: number` | Both blocks and both generators are deleted. `linearColour` and `emissiveStrength` stay. Every material reads one set of prepared texture files under every preset. A shader feature is on when the material carries the map or the value that needs it. What a look needs beyond that, it works out from the material and the pass settings |
| Display mask | The retired display field of `LookSettings3D` is the fourth shim, off by default. Behind it are the display mask and the combined CRT and LCD part of `reconstruction/shaders.ts`. The rest of that file is Vintage's display stage | The setting and the display mask code are removed from this repository. Vintage's display stage stays. Only the generic `crtFilter` and `lcdFilter` and the `ScreenFilter` seam stay public |

**Rules that already hold at Gate A.** The refactor makes them, and M4A.0 changes none.

- **A preset is data.** `qualityPresets3D` and `cameraPresets3D` are frozen tables, and
  the `vintage` and `modern` presets are `look3D` files. Choosing a preset writes its values. An override
  made afterwards stays until the game chooses a preset again. `preset` in a file is a label for people,
  and nothing is read through it. So settings typed out by hand with a preset's values draw the same frame
  as the preset chosen by name (M4A.0-3), and nothing in the renderer can depend on a preset's name.
- **The live toggle stays.** `?look=`, the `look` action and `Render3D.setLook`, which takes the place of
  the companion's `setLook3D`, apply a preset or a partial change. A switch turns nodes on and off in the
  one graph. A node that goes off frees its GPU memory, so the count that RST-47 reads still returns to
  within 1 MB.
- **The bound is capability.** A float target, a compute pass and a storage buffer need WebGPU, and WebGL2
  still turns on no extension. `fit` sets a line that the device cannot run to the value that it can. On
  WebGL2 that is the line's `low` value, which may be the larger number, as 16 is for `shadowReach`. The
  file keeps its value, so the same file gives more on a better device. `lowered` names the line, the
  value asked for, the value drawn and the reason, and the shell prints it beside the setting. It throws
  nothing. A value outside a line's own range is still a problem that names the line.
- **A look that is not mounted is turned down, never refused.** A `look3D` file may name a `lighting` whose
  look the game did not put in `looks`, such as `physical` in a game that imports only `/vintage`.
  `module3D` then draws with the first look of `looks`. `lowered` gets one entry with `pass: 'lighting'`,
  the file's value in `from`, that look's `lighting` in `to`, and the reason. Nothing throws, and the file
  keeps its value. This takes the place of RST-113's refusal. `looks` with no look at all is still an error
  when the plan is built.
- **Budgets belong to presets.** The tier table and the worst-case sets describe each preset as shipped. A
  preset with no override still fits its caps by construction, RST-48 asserts its exact set, and the device
  gates measure it (K17). `modernTiers3D` keeps its ten budgets, and nothing reads one while it draws. A
  game that overrides a pass setting has left the preset and owns its frame time. Dynamic resolution and
  the fallback order still run for that game.
- **The fallback order, read with presets.** A late frame lowers the resolution scale, then applies the quality
  preset below, then applies the `vintage` preset where the game's build holds that look. Each step is said
  once in the debug window. A step changes what is running and never a saved file.
- **Tree-shaking follows looks.** A game's build holds the nodes and shaders of the looks in its `looks`,
  and of the nodes it adds itself. A game that imports only `/vintage` ships no Modern shader, which is
  what RST-45 protected. A bundle test of the refactor holds it.
- **Never in the state.** No look setting, quality setting or override is in `state.game`. RST-46 widens: a
  recorded play gives the same hash at every tick under any settings (M4A.0-5).
- **One cap sizes the canvas.** The canvas has `Math.min(devicePixelRatio, cap)` device pixels for one CSS
  pixel. `cap` is the `pixelRatio` cell of the level that runs, when the look has one. When the cell is
  left out, `cap` is the number that the shell gave to `Stage.limitPixelRatio`: 1 for `low`, 1.5 for
  `medium`, and no cap for `high` and `ultra` (`pixelRatioCap`,
  `packages/shell/src/features/stage-open/open.ts:41`). The two are never joined, so a cell of 1.5 on
  `low` gives 1.5 and not 1. No preset writes the cell. The tier table's caps (`1.5`, `2` and `2` today, since `modernTier3D` returns `low`, `medium` or `high`, with
  `2.5` kept in the `ultra` cell) reach a canvas in `examples-3d/modern` alone, which sets the four cells in
  both of its looks.
- **`gridLines` is a size of the look, and no line of a level.** `module3D` sizes the scene targets by
  `gridLines / Math.min(width, height)`, and the screen pass of the look scales the picture up to the
  canvas. With a grid, nobody reads `resolutionScale` and `minimumScale`, and the trace says so. Left out
  or 0, the targets have the size of the canvas times `resolutionScale`. So the physical light on the grid
  of 360 lines is one file, `lighting: 'physical'` with `gridLines: 360`, and no unit adds a setting for it.
- **Under the retro light, `bloom` is a flag.** The retro light has no bloom chain. Its screen pass draws
  a halo of its own. With `lighting: 'retro'`, any `bloom` above 0 turns that halo on and 0 turns it off.
  The number of steps is not read. No `bloom-down` and no `bloom-up` node joins the graph, because both
  belong to the physical light and read its colour picture of 16 bits. The `vintage` preset writes
  `bloom: 1` at each level.
- **The meter of the air sets the exposure.** `Atmosphere3D.meter` is the lux that the exposure takes, for
  `areas`, `reduction` and `bloom-histogram` alike. The composite then multiplies by 1 in place of the
  measured light (`packages/modern-3d/src/features/temporal-aa/post.ts:48`). The pass that the `exposure`
  line names still runs, and its result changes no pixel. `exposure: 'off'` is the one value that reads no
  meter: the exposure is 1, and no pass measures.
- **One rule says which colour a material takes.** The retro light takes `retro.linearTint`, else
  `retro.tint`, else `linearColour`, else `colour`. The physical light takes `physical.albedo`, else
  `linearColour`, else `colour`. `automata check` holds `colour` to the rounding of `linearColour`, and
  `tint` to that of `linearTint`. The glow of the retro light is `emissiveStrength`, and it is 0 when
  `emissive` is `#000000`. The glow of the physical light is `physical.emission`, else the same number.
- **One rule says which colour a light takes.** For a sun the physical light takes `kelvin`, else
  `linearColour`, else `colour`. The retro light takes `linearColour`, else `colour`, and so do both lights
  for a light that is no sun. A light with both `kelvin` and `linearColour` is a problem in
  `automata check`.
- **A cone is two cosines, and a flicker has a seed.** `cone.inner` and `cone.outer` are packed as the
  file holds them, with no `Math.cos` on the way, and both lie between -1 and 1. A `flicker` multiplies
  the strength by `Math.max(0, 1 + amount * Math.sin(time * speed * 2 * Math.PI + seed))`. `seed` is a
  phase in radians, and it is 0 when left out. Less motion holds the flicker still.
- **The retro light reads its mood from the file, never by its name.** The `vintage` preset has five
  `atmosphere3D` files, `vintage-day` to `vintage-fog`. The `modern` preset has six, `day`, `dusk`, `night`,
  `rain`, `fog` and `day-outdoors`, and they leave the six optional fields out. Any look may name any file.
  The table gives its field to each value that Vintage took from the name of a mood, and to
  `ambientStrength`, which a game gave beside the mood.

| What Vintage reads today | In `atmosphere3D`, from `vintage-day` to `vintage-fog` |
|---|---|
| The daylight colour of the mood | `daylight`, three linear numbers |
| The zenith and the horizon of the sky | `sky.top` and `sky.horizon`. `fog.colour` holds the horizon's three numbers |
| The haze | `fog.density`. `height` and `falloff` are 0 |
| The knee of the lamps | `knee`: 0.3, 0.3, 0.83, 0.55 and 0.3 |
| The glow, dimmed by day | `gains.emission`: 0.42 in `vintage-day`, and 1 in the other four |
| The light that a glowing surface gives back by day | `emissiveReflection`: 0.24 in `vintage-day`, and left out in the other four |
| The cool and warm tone of dusk, and its low horizon | `lowSun`: 1 in `vintage-dusk`, and left out in the other four |
| The drops, the wet ground and the screen of rain | `rain`: 1 in `vintage-rain`, and 0 in the other four. Any value above 0 counts |
| The name of the mood as the key of the baked light field | `lightKey`: `day`, `dusk`, `night`, `rain` and `fog`. A sun's `sunKey` overrides it |
| The ambient strength that a game gives beside the mood | `ambientStrength`. The five files leave it out, which is 1. Three examples hold their own: 1, 0.78, 3.7, 2.35 and 1 from day to fog in `examples-3d/looks`, 2.8 at night in `examples-3d/sectors`, and 1.45 in `examples-3d/physics` |

**Rules for what M4A.0 itself does.**

- **The shims go together, and no fifth appears.** One merge deletes all four. The refactor's shim test
  then holds an empty list, and it still fails on a planted block.
- **Shared textures are cleared assets.** Each texture that replaces a procedural material comes in through
  `asset prepare` with its `SOURCE.md` row and its clearance (K12, K23). The unit lists the files, their sizes
  and their sources for the owner before it merges. Which prepared copy of a picture is bound follows a
  setting, never a look's name. The copies are the full-size one, the one pre-filtered for the native grid and
  the optional palette one.
- **The pictures change, so the owner approves them.** Deleting the generators changes approved frames. The
  owner approves new target pictures for `/looks/` and `/modern/` before the unit's first shader commit, as K24
  asks. The set covers both presets on the shared textures, and the mixes that the unit goes through. There
  is at least one mix for each direction: the retro light with a pass that only the `modern` preset turns
  on, and the physical light on the native grid with `edges`. The native grid is the refactor's
  `LookSettings3D.gridLines: 360`. So the second mix is one file with `lighting: 'physical'`,
  `gridLines: 360` and `edges: true`, and it needs no new setting. A mix with no approved picture still
  draws. It is no target picture, and the trace names what it left out. The unit's frames become the
  baselines at its gate.
- **A player's controls wait on a mockup.** A game sets overrides in its files and in its code. A settings row
  that lets a player change one pass setting needs a mockup approved at real device sizes first (K14).

**The display mask leaves this repository.** M4A.0 deletes the optional display mask setting, the display mask
behind it, the combined CRT and LCD part of `reconstruction/shaders.ts` and the half of RST-26 that tests
them. The rest of that shader file is Vintage's display stage. It is not touched, and it keeps its bilinear
scaling and its soft bloom. The unit merges before M5.0, so the first published 3D package never holds the
display mask code. What stays public is generic and MIT: `crtFilter` and `lcdFilter`, written from signal
equations and off by default, on the `ScreenFilter` seam, over 2D and 3D pictures. The refactor's unit A-25
builds and tests them. A custom combined CRT and LCD reconstruction is a private `ScreenFilter`, kept in a
private package outside this repository. The roadmap's M4B.8 shows, outside this repository, that it plugs
in through the public seams alone. This repository holds none of its code, names, settings or pictures,
and no public test depends on it.

**M4A.0 is done when these pass.** They take no RST number, because the RST numbers after RST-121 are given out
by units outside this file. Each check names a symbol, a shader feature or a behaviour. None names a file
path, because the refactor has moved and renamed every file of `main` by Gate A.

- **M4A.0-1.** Browser, both backends: under the `vintage` preset and under the `modern` preset, each material
  of the shared table binds the same texture bytes for the same prepared copy. The test hashes what each binds,
  as RST-111 does. Every texture that a material binds in a frame was loaded from a prepared file, and the
  test finds none that code filled with pixels at run time. The composed text of every program of both
  presets holds none of the generators' functions, which the unit's description lists by name. No export,
  type, schema field or content file holds `RetroMaterial3D`, `PhysicalMaterial3D`, or a `retro` or
  `physical` block of a material. Every shared texture passes `tests/no-content.test.ts` (RST-84).
- **M4A.0-2.** Node, and browser on both backends: the unit commits its list of mixes. It holds at least
  each setting of `modern` laid alone over `vintage`, and each setting of `vintage` laid alone over
  `modern`, `gridLines: 360` among them. Each mix builds a graph and draws, and none throws. For each one
  the trace names what was left out, and `automata check` writes a note and no problem. A mix with a target
  picture matches it.
- **M4A.0-3.** Browser, both backends: settings typed out with a preset's values give the same frame hash as
  the preset chosen by name, for both look presets and for each quality preset the backend can run.
- **M4A.0-4.** Node, and browser on both backends: the refactor's tests of the settings pass with no change
  to what they assert. A line of `PassSettings3D` changed alone changes what the refactor's table names for
  that line, and nothing else. Each of `gridLines`, `jitter`, `ditherFades` and `splatSky` changed alone
  changes what the refactor names for it. On WebGL2, `lowered` names each line that `fit` set to its `low`
  value with its reason, `clusteredLights` among them and `shadowReach`, which goes from 8 to 16. The
  three sizes `pixelRatio`, `resolutionScale` and `minimumScale` are kept as the file has them. The file
  keeps its value and nothing throws. A game with only `vintageLook3D()` and a file with
  `lighting: 'physical'` draws with the first look, and `lowered` holds the one entry with
  `pass: 'lighting'`.
- **M4A.0-5.** Node and browser: a recorded play gives the same hash at every tick under both look presets,
  under each quality preset and under ten sets of overrides drawn from a committed seed.
- **M4A.0-6.** Node: after the version step no content file holds a `retro` or `physical` block of a
  material, a `retro` block of a light or an optional display mask setting. Running the step a second time changes
  no byte. The shim test holds an empty list and fails on a planted block. A light that had a `retro` block
  draws through the documented conversion from `lumens` and `range`.
- **M4A.0-7.** Node and browser: the refactor's tests of a lit 2D scene against plain TypeScript, and of the
  five `cameraPresets3D`, pass with no edit. The unit changes no file of the 2D stage or of the camera rig.
- **M4A.0-8.** Node: the schema snapshots of `Atmosphere3D` and `Light3D` differ from those of Gate A by
  the `retro` block of a light alone. `daylight`, `knee`, `emissiveReflection`, `lowSun`, `lightKey` and
  `ambientStrength` stay on an atmosphere, each optional. `linearColour`, `shadow`, `flicker` with its
  optional `seed`, and `lamp` stay on a light. `cone` stays on a spot, as two cosines. `kelvin`, `ambient`,
  `sunKey` and `shadowRadius` stay on a sun. The snapshot of `Material3D` differs by its `retro` and
  `physical` blocks alone, and `linearColour` and `emissiveStrength` stay. The snapshot of
  `LookSettings3D` differs by the optional display mask alone, and `gridLines`, `jitter`, `ditherFades` and
  `splatSky` stay. `bark` stays in `Placement3D` and `FigureOptions3D`. The snapshot of `PassSettings3D` is equal, with its
  21 lines, of which `pixelRatio` alone is optional.
- **M4A.0-9.** Node and browser: no export, type, schema field or content file under `packages/` holds the
  name the optional display mask. The composed text of every Vintage program holds none of the combined CRT and LCD
  functions, which the unit's description lists by name, and it still holds the display stage's own.
  Vintage still draws that stage: its bilinear scaling and its soft bloom give the frames approved for the
  unit, and what stands of RST-26 without the display mask passes. `crtFilter` and `lcdFilter` pass their
  own tests with no edit. The private names check passes on the unit.
- **M4A.0-10.** Owner: the gate shows `/looks/` and `/modern/` beside the approved target pictures on a phone,
  a tablet and a computer, with the pictures of the mixes and the list of shared textures and their
  clearance. The unit merges after the owner's go, and before M5.0.

### What M4A.0 supersedes

Each rule in the first column stands as written for the work named in the second. The third column says what
replaces it and from when. The refactor replaces most of them before Gate A, with every frame held equal.
M4A.0 replaces the rest after it.

| Rule | Stands for | What replaces it, and from when |
|---|---|---|
| L5, and L9 of the companion: two looks, kept apart behind two adapters | R1 to R5-6 and RF-1 to RF-13 as built. Their frames stand through Gate A | From A-23 and A-24a of the refactor, before Gate A: one render graph. `vintage` and `modern` are starting presets of one flat `LookSettings3D`. The live toggle applies a preset |
| K9: the look decides the whole frame, and an area carries one lighting for each look | the same | From A-24a, before Gate A: one `LookSettings3D` value still decides a whole frame, and no frame mixes two by area. From M4A.0: an area carries one physical lighting, which every preset reads, because `Light3D.retro` is gone |
| K15, and the tier table's note on Desktop Ultra: Ultra is not a fourth setting | Phase 1 as built | From A-24a and A-24b, before Gate A: `ultra` is the fourth starting preset of `qualityPresets3D`, offered where `fit` turns down nothing in it |
| K16: on WebGL2, Modern runs the Low set only | Phase 1 as built | From A-24b, before Gate A: the WebGL2 column of the capability matrix is a capability bound, not a tier. `fit` applies it line by line and `lowered` reports it. With the `modern` preset, each line that differs from its `low` value is set to that value, and the three sizes `pixelRatio`, `resolutionScale` and `minimumScale` are kept. That still leaves `low` alone. WebGL2 still turns on no extension, for `warmPipelines` too (RST-85) |
| K30 of the companion, and RST-112: the settings are a union on `lighting`, and a knob of the other model is refused | RF-9 as built | From A-24a, before Gate A: one flat type. The two settings types and their `RangeError` are deleted, and no setting is refused because of another. A-24b proves it with a mix in each direction. A value outside a line's own range is still a problem |
| RST-113 of the companion, its last sentence: settings that ask for physical lighting with only the retro adapter handed in throw | RF-9 as built | From A-24a and A-24b, before Gate A, by section 5.2 of the refactor: a `look3D` whose `lighting` names a look that is not mounted in `looks` falls back to the first included look, and `lowered` records one entry with `pass: 'lighting'`. It never throws. The rest of RST-113 stands |
| RST-45: neither look package imports the other | RF-9 as built | From A-09, before Gate A: one package with `/vintage` and `/modern`, which never import each other. A build holds the looks in `looks`, and a bundle test fails on a shader of the other look |
| RST-46: one hash in both looks and at every tier | unchanged | It stands, and it widens to any settings, preset or override |
| RST-47: a look switch frees the old pipeline's GPU memory | Phase 1 as built | From A-24a, before Gate A: a switch turns nodes on and off in the one graph. A node that goes off frees its memory |
| RST-48, RST-54 and the tier table: exact sets and caps for each tier | Phase 1 as built | From A-24a and A-24b, before Gate A: they hold for each preset of `qualityPresets3D` with no override, and `modernTiers3D` keeps its ten budgets. The table's pixel-ratio cap is the one row that no preset holds: `pixelRatio` is an optional line that every preset leaves out, so the shell's cap sizes the canvas. A game that overrides a line owns its frame time |
| `effectQuality3D`, and the half of `modernTiers3D` that says which pass a tier may run | Phase 1 as built | From A-24a and A-24b, before Gate A: the 21 lines of `PassSettings3D`. `effectQuality3D` is deleted with its test case, because no renderer reads it |
| RST-53, and the fallback order in the rules for tile-based renderers: it ends at Vintage | Phase 1 as built | It ends at the `vintage` preset, where the build holds that look |
| RST-26, RST-60, R2-6, K24 and the `screen` part: the optional display mask | R2-6 as built, until M4A.0 merges | From M4A.0: removed from this repository, with the combined CRT and LCD part of `reconstruction/shaders.ts`. `crtFilter` and `lcdFilter` are the public CRT and LCD, tested under A-25 of the refactor. Less motion reaches them through each filter's `safe` values |
| Look A's materials row, and Modern's `material-settings` tiles: procedural materials | R2-4 and R5-1 as built, through Gate A | From M4A.0: both generators and the `Material3D.retro` and `Material3D.physical` blocks are deleted. Every material reads one set of prepared, cleared texture files |
| Vintage lights in `strength` and `radius` | R2-4 as built, and through Gate A in the `Light3D.retro` block | From M4A.0: the block is deleted. The documented conversion from `lumens` and `range` is the only way |

### Additions to Modern Phases 2 to 8

Each addition lands in the unit of its phase. Phase 6 gains nothing here. Phase 4 gains nothing and loses
one thing, which the note under the table records. Where the refactor has made a contract or a seam before
Gate A, the phase adds only what uses it.

| Unit | Phase | Added on 2026-12-22 |
|---|---|---|
| R5-10 | 2, atmosphere and weather | Localized `FogVolume` shapes: a box, a sphere or a custom shape of fog placed in a scene, for ground mist, room smoke and a shaft in a doorway. A volume may name a custom volumetric fog shader |
| R5-11 | 3, reflections and real-time global illumination | Floating-point `.hdr` and `.exr` environment maps, decoded and then filtered at run time for split-sum image-based light. Bicubic filtering of lightmaps. Baked shadows that take the tint of the clear thing the light passed through, such as stained glass and leaves |
| R5-13 | 5, materials and decals | Per-material `nextPass` stacking, with an optional `grow`. The Phase 5 users of four seams that the refactor has made: `stencil`, `globalUniforms` and `instanceUniforms` (A-24c), and `warmPipelines` (A-21a). The phase adds no second API for any of the four |
| R5-15 | 7, post and the camera | Per-camera and per-volume overrides of `atmosphere3D` and of the physical camera, blended smoothly. Chromatic aberration as a configurable option that a game opts into, off under Less motion. The choice of whether a preset turns on `deband`, the `grade` control that A-24c of the refactor has made |
| R5-16 | 8, effects, characters, tracing and sound | For GPU compute particles, as presentation only: trails, collision with the depth buffer and with a heightmap, sub-emitters and attractors. The `physicalBone` ragdoll blend, on the `modifiers` list of A-28a. Effects on a bus, HRTF panning, occlusion by walls, reverb and Doppler, on the `audioBusLayout` and the sound sources of A-27c and A-27d. Walkers that cross a `navigationLink3D` and steer round a `navigationObstacle3D` by RVO, where M4A has not added it |

**What the refactor and M4A.1 hold instead.** The first wording of this section listed these under a phase.
Each is made earlier, so the phase's unit does not build it.

| Was listed under | Thing | Made by |
|---|---|---|
| R5-13 | The stencil pass API | A-24c: `stencil` on `DrawState`, on `Material3D` and on `RenderNode3D` |
| R5-13 | Global and per-instance shader uniforms | A-24c: `globalUniforms` with `setGlobalUniform3D`, and fields marked `per: 'instance'` with `instanceUniforms` |
| R5-13 | The pipeline pre-warming manifest | A-21a: `warmPipelines`, the kind `pipelines` and `automata shot --pipelines` |
| R5-15 | Debanding of the final output | A-24c: `deband` in the settings of `grade`, off by default |
| R5-16 | The ordered modifier stack | A-28a: the `modifiers` list, with `twoBoneIK` on today's solver. M4A.1: the solvers for `lookAt`, `aim`, `fabrikIK`, `splineIK`, `springBone` and `boneConstraint` |
| R5-16 | Humanoid retargeting | A-17c: `boneMap` with `HumanBone3D` on a base figure template. M4A.1: the modifier `retarget`, through two bone maps |
| R5-16 | Tracks for any property | A-28a: `propertyTracks` in `clip3D` and `clip2D` |
| R5-16 | Blend spaces | A-28a: `blendSpaces` with `blendWeights3D`, on a line and in a field |
| R5-16 | The bus layout and the four audio combinators | A-27c: the kind `audioBusLayout`, with routing and gain, and the sources `randomizer` and `playlist`. A-27d: the sources `synchronized` and `interactive`, with `tempo`, `transitions` and stingers |
| R5-16 | Navigation links and obstacles as data | A-28b: the components `navigationLink3D` and `navigationObstacle3D`, their checks, and the links in the built file |

**Phase 4, R5-12, after Gate A (2026-12-22).** The owner excluded distant billboarding at run time. No prop
is swapped for an impostor card at a distance, and Phase 4 blends no impostor views. A far prop keeps real
geometry at each of its levels of detail. The
[3D re-review of 2026-12-21](../audits/2026-12-21-3d-re-review.md) found that distant props turn flat, and
`docs/superpowers/audits/2026-12-21-3d-re-review.md:20` asks for real geometry at both `lod0` and `lod1`.
The owner's decision of 2026-12-22 made that the rule for Phase 4. It covers R3-4's far card too. The
`impostors` part is not built, and the phase's budget note re-plans its 200 lines (K20). The 16-view atlas
that `asset prepare` writes stands as a prepared file (RST-94). No frame draws it.

**Rules that hold for every addition.**

- Each rendering addition is a render node or a `ScreenFilter` on the one render graph. Each authored thing
  is a content kind. Both are the shapes the refactor gives the later phases. None adds a pipeline or a mode.
- Each one is off or absent by default, in every preset. A scene that does not use an addition draws the same
  frame before and after the unit that brings it. Tinted baked shadows are the one exception, under R5-11.
- Each one is bounded by capability, as every setting is from the refactor on. `fit` turns it down on a
  device that cannot run it, and `lowered` says why.
- The eight phases stay eight (K20). An addition's parts, line budgets and pass counts, and the value each
  quality preset gives it, are planned estimates. The phase's budget note fixes them, and the owner approves
  that note before the phase opens. The note adds the phase's rows to the capability matrix and the phase's
  passes to RST-48's lists. No Phase 1 number changes.
- No dependency joins without the owner's leave.
- A name in code font that the refactor has made is that name. Any other is a working name. Each unit fixes
  its exported names under the repository's naming rule, with a `2D` or `3D` ending wherever both forms can
  exist.

**R5-10, Phase 2.** A fog volume is written into the froxel fog's grid, inside the one compute group that fog,
clouds and the sky's tables already share, so it adds no group. A custom fog shader is a `shader` content file,
held to the refactor's rules for one. What a volume draws where froxel fog is off is set in the phase's budget
note. This phase's fog is also the first node that reads `fog.height` of `atmosphere3D`, which the refactor
holds at 0 until then.

**R5-11, Phase 3.**

- `environment light` and the asset door read `.hdr` and `.exr` files as floating-point pictures. The phase's
  budget note names which `.exr` compressions are read. A decoder of our own is the default, as K4 chose for
  JPEG, and a decoding dependency needs the owner's leave.
- The split-sum filter runs when an environment map loads or is swapped, never every frame. RST-48's rule that
  no pass updates a reflection probe in a frame stands.
- Bicubic lightmap filtering is a setting. It changes how a lightmap is read, not what is baked.
- Tinted baked shadows change what `environment light` writes for any scene with a clear material between a
  light and a surface. The unit bakes every example again, and the owner approves the new pictures at the
  phase's gate.
- `reflections` becomes a line of `PassSettings3D` here, with the pass that reads it. The refactor keeps the
  name for this phase, and no pass setting lives outside `PassSettings3D`.

**R5-13, Phase 5.** The refactor makes four seams before Gate A, and this phase uses them. It adds `nextPass`
and `grow`, and no second API for a stencil, a uniform or pre-warming.

- **New here.** `nextPass` names a second material that is drawn over the same mesh, and `grow` moves that
  pass out along the normals. Together they give an outline, a hit flash, a Fresnel highlight and an X-ray
  view as data. Each pass is a draw call and counts against the preset's cap. The budget note caps the
  length of a chain.
- **The stencil, used.** `stencil` on a material and on a render node exists from A-24c of the refactor, on
  both backends. A `nextPass` chain writes and tests it. So an outline shows through a wall, and a mask or
  a portal needs no extra render target.
- **Global and per-instance values, used.** `globalUniforms` with `setGlobalUniform3D`, and fields of a
  `shader` file marked `per: 'instance'` with `instanceUniforms`, exist from A-24c. Phase 5 declares the
  names that its materials read, such as wetness and wind. It marks the fields that vary for each instance,
  such as tint and wear, so one draw call varies them. A block holds at most 16 numbers, as the refactor
  rules. Both are presentation. They may read the state, and nothing in the state reads them.
- **Warm pipelines, used.** `warmPipelines` and the kind `pipelines` exist from A-21a. Phase 5 adds its
  programs to each look's manifest: one entry for each pass of a `nextPass` chain and for each material
  variant, with the whole key that the refactor asks of an entry. A game writes its own list to
  `config/pipelines.json` with `automata shot --pipelines`, from what a shot has seen. `environment build`
  writes no pipeline list. The file is a hint. Without it a program compiles at first use, and no picture
  changes. On WebGPU, warming calls `createRenderPipelineAsync`. On WebGL2 it turns on no extension and
  compiles one program between two frames of the loading screen (RST-85, K16).
  `KHR_parallel_shader_compile` stays off. Only a later decision of the owner could allow it, and no phase
  assumes one.

**R5-15, Phase 7.**

- A camera or a volume in a scene may carry a partial `atmosphere3D` and partial physical-camera settings,
  which are aperture, shutter and sensitivity. The renderer blends them in and out by weight as the shot
  changes or as the camera enters the volume. The blend is presentation and is never in the state. It
  builds on the refactor's `atmosphere3D`, `CameraRig3D` and `SecondView3D`, and adds no second camera stack.
- Chromatic aberration is a `ScreenFilter` that a game opts into. Its strength is 0 until a game raises it.
  The game sets it across the whole range, with no cap that holds it to a faint value. With Less motion on,
  the filter's `safe` values turn it off, whatever its setting says.
- Debanding needs no code here. `deband` is a control of `grade` from A-24c of the refactor. It is a fixed
  pattern of less than one 8-bit step, anchored to the pixel and still from frame to frame, that costs no
  pass and is off by default. Phase 7 only decides whether a preset turns it on. That changes approved
  frames, so the choice goes in the phase's budget note with the owner's approval of the new pictures.
  Until then it is off in every preset, which keeps RST-22's frame.
- `motionBlur` becomes a line of `PassSettings3D` here, with the pass that reads it. The refactor keeps the
  name for this phase.

**R5-16, Phase 8.** The refactor and M4A.1 hold the data and the first solvers. This phase adds four things
on top of them.

- **Particles.** Trails, depth and heightmap collision, sub-emitters and attractors belong to the GPU compute
  particles only, inside the particles' one compute group. They are presentation. No rule reads a particle,
  a hit on the depth buffer feeds nothing back to physics, and none of it enters a hash. The seeded,
  closed-form `emitter` of the refactor (A-25f) stays the way to make a burst that play or a replay depends
  on.
- **The ragdoll blend.** A figure's ordered `modifiers` list exists from A-28a of the refactor, and the
  order is the whole contract. Its kinds are `twoBoneIK`, `lookAt`, `aim`, `fabrikIK`, `splineIK`,
  `springBone`, `boneConstraint`, `retarget` and `physicalBone`. A-28a moves joints with `twoBoneIK`. M4A.1
  adds the solvers for `lookAt`, `aim`, `fabrikIK`, `splineIK`, `springBone` and `boneConstraint`, and
  `retarget` through two bone maps. Phase 8 adds the last kind, `physicalBone`. It hands joints to the
  physics, up to a whole ragdoll, and blends back. It uses Rapier 3D, which the physics package already
  ships, so no dependency joins. It loads only for a figure that lists it. Its bodies are stepped in the
  tick with the game's other bodies, so a replay holds them. A figure that lists no modifier keeps its pose
  numbers (RST-36). The unit places the part under the layer rules in force then.
- **Sound.** The kind `audioBusLayout` and the sources `randomizer`, `playlist`, `synchronized` and
  `interactive` exist from A-27c and A-27d, with routing and gain. Phase 8 adds what a bus does to its
  sound: a list of effects on a bus, such as an equaliser, a reverb, a low-pass and ducking. It also adds
  HRTF panning, occlusion by walls, convolution reverb by sector and Doppler, as the capability matrix
  lists them, on the same buses and sources. `sound.heard` of the refactor then gives `wall` as a reason.
  None of it enters the simulation, and a replay sounds the same. Sound stays outside the look, as before.
- **Navigation.** The components `navigationLink3D` and `navigationObstacle3D` exist from A-28b, with their
  checks and the links in the built file. Phase 8 adds the run-time work, where M4A has not already added
  it. A walker finds a route across a link and plays the move, for a jump, a ladder, a climb or a portal.
  RVO steering takes walkers round each other and round a `navigationObstacle3D`. Both are simulation,
  unlike the rest of this phase. They run in the tick with deterministic maths, and the replay hash holds
  them.

### What stays outside this spec

The fifth bundle of the comparison is not 3D work, and no phase here holds it. It is stable `ResourceUID`
references kept in each asset's `.meta.json`, overrides in `automata.json` scoped by tag, action buttons in the
Inspector, debug monitors for extensions, 9-slice skinning for UI panels, and context keys, plurals and
right-to-left layout for translated text. The framework refactor's contracts and the roadmap's M4A and M5
milestones own them. Step 23 only stays compatible with them. Every file that an addition above names, whether
a texture, an environment map, a clip or a sound, is named as every other asset is. A stable id therefore
reaches it with no change to a phase.

The refactor's development bridge, `Remote`, is outside this spec too, and no unit here touches it. It keeps
its 55 methods and its one topic, `develop.monitors`. `sound.preview` is one of the 55. The refactor's
A-30c makes it, for the adaptive audio of its F-25. Two of those methods are the read seams that a tool
uses for this section. `render.look` answers the look, its `lowered` list and the declared `globalUniforms`.
`plan.order` answers the order of the plan and the declared monitor channels. M4A.0 and the phases add no
method and no topic. What a phase turns down on a device shows in the same `lowered` list.

## Outcome

A person or a coding agent makes a 3D scene and its characters from plain JSON recipes and commands, with no editor
window. A scene is polygon sectors, dressed with parametric trim, furnished with prepared `.glb` props and softened
with splats only where something is soft. Models, pictures and sounds from any outside source come in through one
door that cleans, checks and budgets them. A character is one of two real base figures plus an appearance recipe,
and it moves by a procedural runtime at 60 ticks a second. An agent renders native frames headlessly and audits
their visual craft before a human sees anything.

Every scene draws in two looks that a player can switch between while playing. Vintage is a realistic PS2- and
PSP-era retro look on a native 640 × 360 grid, with an optional 64-colour palette pass. Modern is a physically
based renderer with global illumination, designed to hold 60 frames a second on the newest iPhone Pro Max at High and on the newest iPhone SE at Low. That is a target this spec
budgets for, and it becomes a fact only when the real-device gates measure it (K17). Neither look ever touches the
game's state, so a replay is the same under both.

Every 3D example and the Lantern Yard sample game are rebuilt through that workflow. No example shows a box figure.
Every pull request's first link opens the exact 3D example it changes.

## Locked owner decisions

| # | Decision | Where this spec holds it |
|---|---|---|
| L1 | Authoring is the command line, MCP tools and agent skills first. No viewer or editor window is ported | [The authoring workflow](#the-authoring-workflow) |
| L2 | `@automataframework/base-3d` ships the two cleared 87-joint figures, `automata_boy.glb` and `automata_girl.glb`. The prepare script and the gate handle their embedded JPEG textures and generator metadata. No box figure in any example | [The base figures](#the-base-figures) |
| L3 | The environment builder has four layers: sector shell, parametric anatomy, prepared `.glb` assets from any source, and splats only for soft things | [The environment builder](#the-environment-builder-four-layers) |
| L4 | The character recipe compiler and the independent 60 Hz procedural runtime are ported, on both skinned meshes and opt-in baked weighted splats | [Characters](#characters-the-recipe-and-the-60-hz-runtime) |
| L5 | Two first-class looks with a live toggle, kept apart: Vintage, and Modern with global illumination, phased, with iPhone budgets | [Two looks](#two-looks-kept-apart) |
| L6 | Every 3D example and Lantern Yard are rebuilt through the new workflow. Preview links open the changed example directly. Visual audits judge craft. Every milestone pauses for the owner | [Rebuilding the examples](#rebuilding-the-examples-and-lantern-yard), [Preview links and visual-craft audits](#preview-links-and-visual-craft-audits) |
| L7 | Later direction: external assets of all three kinds (3D meshes, 2D pictures, sound) come in through one provider-agnostic door, with an Asset Brief going out and clearance recorded for what is stored | [External assets](#external-assets-three-kinds-one-door) |

## What was checked

Checked on 2026-12-20 against the repository at the base commit, the two owner-supplied base figures, and the two
reference authoring toolkits the owner pointed to. Nothing was installed, and no reference code was run.

### This repository

| Fact | Where |
|---|---|
| The commands are one list. The command line and the MCP server are both built from it, so a tool that is not a command cannot exist | `packages/tools/src/features/commands/registry.ts` |
| `tools` is counted whole and is at 2,996 of 3,000 lines. Its features are `keys` (36), `github` (78), `check` (1,765), `browser` (117) and `commands` (898); the entries and `lib` are 102 | `bun scripts/check-line-budgets.ts`, a count of `packages/tools/src` |
| `packages/3d` is 6,157 of 11,750 lines over 70 parts. `packages/worlds` is 1,092 of 2,310, `packages/physics` 1,216 of 2,220, `packages/sample-3d` 285 of 1,580 | the same script |
| `Stage.quality?(level: 1 \| 2 \| 3)` and `limitPixelRatio(cap)` are built. `core/stage` is 205 of 220 | `packages/core/src/features/stage/stage.ts` |
| A look is `Look3D`: a name, an optional grid and one present shader over the colour, depth and owner targets | `packages/3d/src/look/look.ts` |
| Physics layers are names in the game's settings. `collisionGroups(layers, layer, mask)` builds the groups, and `world` is always present | `packages/physics/src/features/layers/` |
| The camera sweep takes a `WorldAsk3D`, so what it collides with is already a parameter | `packages/3d/src/cameras/collision.ts` |
| An `environment3D` file has box sectors, portals and crafted or model pieces, each with an optional `surface` | `packages/worlds/src/features/environment-schema/` |
| `scripts/prepare-base-figure-3d.ts` reads PNG only and stops on a JPEG. It downscales to 2,048 or less, dilates the UV gutter, drops metadata and prunes unweighed joints by four rules | the script |
| `scripts/check-base-figure-3d.ts` is the gate: 63 joints, every one weighed, 22 landmarks, a texture of 1,024 to 2,048, a painted gutter, clean metadata, a fresh bake | the script |
| `packages/base-3d` does not exist. M2-8 waited on the owner's files and clearance | a search of the repository |
| The preview comment's first link is always the 2D test game. Eleven 3D routes follow it | `scripts/preview.ts`, `headline` and `commentBody` |
| The orbit room locks the pointer on a canvas click and releases it on Escape, through the play input reader | #394, `packages/3d/src/cameras/look.ts` |
| Seven scene-agnostic pull requests are open as drafts: #396, #398, #400, #403, #405, #407 and #409 | `gh pr list` |
| `tests/no-content.test.ts` refuses pictures, sounds and fonts under `packages/` by file ending, with a short allowed list. `.glb` is not in its list; M2-8 planned to hold `.glb` files to `packages/base-3d/models/` and test fixture folders | the test, and M2-8's planned change to it |
| The tools already depend on `playwright-core` at one pinned version, and reach a headless browser through their `browser` feature | `packages/tools/package.json` |
| Neither backend asks for a WebGL2 extension | M1's rule, held by FIG-26 |

### The two base figures

Both files were read as bytes, with their JSON chunk parsed and their weights counted. They are alike in every
row but size.

| Fact | `automata_boy.glb` | `automata_girl.glb` |
|---|---|---|
| File size | 1,614,832 bytes | 1,669,712 bytes |
| Nodes, skins, joints | 89, 1, 87 | 89, 1, 87 |
| Joints that weigh a point | 63 | 63 |
| Joints no point weighs | 24: `root`, 16 twist joints, 7 IK joints | the same 24 |
| Animations | 0 | 0 |
| Meshes and primitives | 1 and 1 | 1 and 1 |
| Vertices and triangles | 6,503 and 10,406 | 6,381 and 10,232 |
| Attributes | `POSITION`, `NORMAL`, `TEXCOORD_0`, `JOINTS_0` (bytes), `WEIGHTS_0` (floats); 16-bit indices | the same |
| Base colour texture | one embedded `image/jpeg`, baseline, 4,096 × 4,096, 1,184,520 bytes | the same kind, 1,246,874 bytes |
| Material | metallic 0, roughness 0.5, double sided, named after its generator | the same |
| Size in the file | one unit tall: `y` runs from 0 to 0.9995 | the same |
| Metadata | `asset.generator`, and an AI-content provenance block under `asset.extras` | the same |

Four things follow. The 87 to 63 prune M2 planned is exactly right: the 24 unweighed joints are the ones its four
rules remove. The files have no clips, so every motion is procedural. The texture is a JPEG, which the scripts and
the baker refuse today. And each figure is one unit tall, not a person's height in metres.

### The reference architectures

The owner pointed to two private authoring toolkits whose public, clean-room parts were read for their
architecture, schemas and pipelines only. No private file, palette, catalog or name was read into this spec, and
no reference code is copied: every part below is written fresh against this repository's types, names and rules.

| Reference | What it proves works | What this spec takes |
|---|---|---|
| The sector and surface compiler | A JSON plan of counterclockwise polygon sectors with clockwise holes, sloped floors and ceilings and openings on shared walls compiles to validated walls, portals, regions and routes, with a content hash as its revision | the plan's shape and the checks: geometry, clearance, reachability |
| The surface compiler | Floors and ceilings triangulate, walls split at openings into upper, lower and middle spans, and every surface gets a material and UVs in metres | Layer 1's surfaces |
| The vertex-light baker | Sixteen fixed rays in two rings give one sky-visibility byte a vertex, camera-free and deterministic, bound to the scene by a hash | Vintage's baked light, extended with irradiance probes |
| The anatomy compiler | A blueprint language (`let`, `if`, `repeat`, `forEach`, `use`, and primitives such as beveled box, frame, panel with hole, lathe, tube, louvre bank and fasteners) compiles to batched mesh groups, and an audit refuses coplanar and overlapping faces | Layer 2's kits, blueprints and audit |
| The reference renderer | Procedural materials, sky-visibility light, up to 32 point lights, a baked sun shadow map with contact pools, day, dusk, night, rain and fog, a 64-colour palette applied after lighting on the native grid, and a display mask reconstruction | the Vintage look, with the palette and the screen reconstruction kept as options that are off by default |
| The character authoring compiler | A version 1 `Appearance` JSON with `body`, `face`, `garment` and `hair`, limits for every control, strict validation with no silent clamp, and a provenance record of source and recipe hashes | the recipe and the compiler's contract |
| The independent 60 Hz player | A motion intent solved into a pose each tick, foot planting, two-bone limbs, XPBD cloth after the pose, two-actor scenes, scripted ensembles and a speech channel of ticks and mouth values | the procedural runtime |
| The headless inspection tools | Native frames rendered without a window, with colour counts and palette membership measured | `automata inspect` |

## What the reset keeps

Nothing solid on `main` is rewritten. The reset plugs into these seams.

| Foundation | State | How it plugs in |
|---|---|---|
| Core, the shell, 2D and multiplayer | built | Untouched. Core gains two optional `Stage` members. A 2D game downloads none of the reset |
| `@automataframework/physics` | built | The compiled sector shell and prepared assets become its bodies through `scene-bodies`. Two layer names are added by convention, with no new code path |
| M1's stage, targets, backends, surfaces and glTF readers | built | Both looks draw through `GraphicsBackend3D`. Built scenes are `.glb` files read by the readers that exist |
| M2's figures, rigs, poses, clips and the bake | built | The base figures are `figure3D` files. The procedural runtime is a `PoseLayer3D` handed to `stepFigures3D(world, more)`. Opt-in splats are `automata bake` of the authored mesh |
| M3's capsule, movement, pose solver, feet, reach and look | built | The procedural runtime builds on `pose-solver`, `pose-feet`, `pose-reach` and `pose-look` and replaces none of them |
| M3's worlds: paths, walkers, brains, areas, portals and world play | built | The sector compiler writes the same world questions, paths and areas they already read |
| M4's shoulder and orbit cameras, spring arm, look input, aim help and 3D sound | built | Used as they are. Camera collision asks the `world` layer only |
| M6's effects file, light areas and retro light | built | Lamps and light areas stay the authored lights of both looks |
| #396 rail cameras, #400 camera director, #403 cutscene camera settle, #407 cutscene runners | paused drafts | Resume unchanged. They read shots and scenes, not geometry. Each one's playable demo moves into a rebuilt example |
| #398 photo camera and filters, #405 headless compass | paused drafts | Resume unchanged. Photo filters run at the frame hook both looks call |
| #409 whole-wall fade | paused draft | Resumes unchanged. A compiled sector wall is one owner, so "a whole blocking wall" is one wall span |

Bendy and its variants stay as code-made test fixtures, because exact numbers need them. They never appear on a
preview route or in an example again (RST-71).

### What the reset supersedes

| Earlier decision | Now |
|---|---|
| M2 E1: a figure's `surface` defaults to `splat` | It defaults to `mesh`. Splats are opt-in everywhere (K1) |
| M2 E5: a JPEG texture is refused | A baseline JPEG is decoded by the framework's own decoder (K4). WebP and progressive JPEG go through the pinned platform decode (K21) |
| M2-8: figures named `automata-base-female` and `automata-base-male`, with clips | `automata-girl` and `automata-boy`, with no clips: R1-5 |
| M6: retro and modern lighting mixed in one picture by area | The look decides the whole frame. An area may carry a lighting for each look |
| M6-5 modern lighting with four lamps, M6-6 the grade and the retro screen | Modern Mode's clustered lights and post chain; Vintage's atmosphere with its grade, and its optional display mask |
| M6's `lighting` switch in the sample, a recorded input | The look toggle, a presentation setting that is never recorded |
| M6-19 the final figures in Lantern Yard | R5-7, which rebuilds the whole game |
| M1's `automataLook3D` and M6-4's flat retro light as what examples show | `vintageLook3D`. The old look stays for the tests that pin it and is deleted when its last caller moves (R5-8) |

## Design

Patterns, of the three kinds the owner's rule asks for:

| Kind | Pattern | Where |
|---|---|---|
| Software design | Strategy, Builder, Flyweight, Command, Memento | a look behind one slot; the anatomy builder; one prepared asset shared by every placement; every authoring step as a command; a recipe plus its provenance record |
| Software architecture | Pipes and Filters, Ports and Adapters, Plugin, Layered | recipe to compiler to built files to runtime; the frame pipeline port with two adapters; command packs; the four environment layers and the parts tables |
| Game programming | Type Object, Update Method, Data Locality, Dirty Flag, Spatial Partition | a quality tier's table; the 60 Hz step; batched anatomy and clustered lights; made-file marks that say what is stale; sectors, light clusters and probe grids |

### Packages and what a game pays

Five packages are new. Each has its own parts and budgets, so no existing budget is raised.

| Package | Kind | Holds | `dependencies` |
|---|---|---|---|
| `@automataframework/base-3d` | content, published | the two base figures, their figure files and bakes | none |
| `@automataframework/build-3d` | Node only, published | the environment compiler (sectors, surfaces, light, anatomy, splats), the one door for external models, pictures and sounds, inspection, and its command pack | `core`, `3d`, `zod` |
| `@automataframework/characters-3d` | published, three entries | `.` the procedural runtime (Node-safe); `./draw` cloth and secondary motion; `./author` the recipe compiler (Node only) and its command pack | `core`, `3d`, `zod` |
| `@automataframework/vintage-3d` | browser, published | Look A | `core`, `3d` |
| `@automataframework/modern-3d` | browser, published | Look B | `core`, `3d` |

`packages/examples-3d` is a sixth, private workspace package that holds the rebuilt examples. It is never
published.

- **No third-party package joins.** No runtime and no dev dependency is added anywhere. `build-3d` reaches a
  browser for inspection through the tools' existing browser layer.
- **No vendor, no key.** No package names a generator, a vendor, a paid service or an API key, holds a vendor's
  SDK or credits a tool. Every external asset is a file a person or an agent exported to the game's local intake
  folder, whatever made it.
- **A game pays for what it uses.** A 2D game downloads none of this. A Vintage-only game never downloads
  `modern-3d`, and the other way round. `build-3d` and the `./author` entry are `devDependencies` of a game: they
  run on the maker's machine and ship nothing to a player.
- **The two looks never import each other.** An architecture test in each fails on any import of the other
  (RST-45).

### The authoring workflow

One loop, the same for a scene and for a character:

1. **Write a recipe.** A JSON file under `public/content/`, strict and versioned, checked in plain words.
2. **Run a command.** It compiles the recipe into made files under `public/built/`. The same recipe always gives
   the same bytes, on any machine.
3. **Inspect.** `automata inspect` renders native frames from the recipe's camera stations with no window and
   writes pictures and numbers.
4. **Audit, then show.** The agent reads the pictures and the numbers against the visual-craft list. Only then
   does a human see a link.

**Made files are never edited by hand.** Each built folder has a `manifest.json` with the sha256 of every file and
of every source it came from. `automata check` fails on a missing, stale or hand-changed built file with the
sentence M2's bake uses: "… was baked from an older … Run `automata environment build`."

**Made files are generated, never committed.** `public/built/` and `intake/` are in both starters' `gitignore` and
in this repository's. A game makes its built files with `automata environment build`. This repository makes them in
`scripts/preview.ts build`, before the examples are bundled. That build has a time budget: every example's made
files together take 6 minutes or less on the CI runner, the path trace included, and R2-7 and each unit that adds
an example report the real time (RST-86).

**Browser tests build their own made files, in a Playwright `globalSetup`.** It is wired in
`playwright.config.ts`, so `.github/workflows/ci.yml` is not edited. It uses one fixed test bake profile: the same
seed, a low fixed sample count and a coarse probe grid, so it is the same bytes on every run. The profile is for
tests only. The preview build and a game's own build never use it.

- **It builds only what was selected.** It reads the list of tests Playwright was given and builds the examples
  those tests open, and no others.
- **It skips what is fresh.** An example whose `public/built/` already matches its manifest for the test profile
  is not built again.
- **It runs once for each Playwright invocation.** A shard runs Playwright twice, for its `piece.txt` list and
  for its `alone.txt` list. Each run is capped at 60 seconds, so a shard spends 120 seconds at most, and the
  second run mostly skips. A run over its cap fails in one sentence that names the slowest example.
- **A local full run stays inside the cap the same way.** It selects every example, so its first cold run is the
  largest build there is; the test profile keeps that inside 60 seconds, and RST-86 measures exactly that case.
  Every later run skips what is fresh. If the examples outgrow it, the profile is made coarser. The cap is not
  raised and the setup never builds an example that no selected test opens.

**If the path trace cannot fit that budget,** the way out is fixed here so nobody invents one. Only `light.bin` is
then committed, beside its manifest, in a folder of its own, `public/light/`, which the build reads in place of
making it. `public/built/` stays untracked without exception. `tests/no-content.test.ts` allows `public/light/`
under the example and sample folders for a hashed `light.bin` and its manifest only, and passes that tracked
`light.bin` only when its first 32 bytes equal the hash CI computes from the plan, the shell and the anatomy it has
just rebuilt. Every other made file stays generated. Taking that way out is said in the unit's report and needs the
owner's go.

**Command packs.** `tools` has four lines of room, so it cannot hold the authoring commands, and its budget is not
raised. R1-1 does two things:

- **It removes a duplicate first.** `check/models.ts`, `check/physics.ts` and `check/worlds.ts` each carry their
  own copy of the code that finds a package beside the game. They become one function, `beside(cwd, name,
  entry)`, in `lib/`, which the checks and the packs share.
- It moves `tools` from one whole budget to parts that add up to exactly 3,000:
  `keys` 36, `github` 78, `check` 1,745, `browser` 117, `commands` 904 and `rest` 120.
- It adds one new part, `command-packs` (60), which uses `beside` to find `commands3D` exported by `build-3d`
  and `characters-3d`, and appends them to the one command list.
- **Loading is now asynchronous.** The list was a constant. It becomes `loadCommands(cwd)`, awaited once in
  `main` before the command line is built and once in the MCP server before its tools are registered.

**A pack reaches a browser through `Io`, not through `tools`.** `Io` gains one optional member:

```ts
export type Io = {
  // ...as today
  /** A headless page from the tools' own browser. Absent when no browser is installed. */
  browser?(): Promise<Page>
}
```

`tools` fills it from its `browser` feature when it runs a pack's command. `build-3d` declares the few page
methods it calls (`goto`, `evaluate`, `screenshot`, `close`) as its own small structural type, so it imports
nothing from `tools` or from the browser library at run time and there is no cycle with `command-packs`. Only
`inspect`, `measure` and the platform decode use it, and each says how to get a browser when it is absent.

So the registry's rule holds: the command line and the MCP server are still built from one list, and a pack's
command is both or neither (RST-2). A pack's command is named `<group> <verb>` and its tool `<group>_<verb>`.

**Commands and tools.** Every row is one `Command` with a Zod input, plain words out and a `Result`.

| Command | MCP tool | Pack | What it does |
|---|---|---|---|
| `automata environment check [id]` | `environment_check` | build | Checks a sector plan, its anatomy, placements and splats. Writes nothing |
| `automata environment build [id]` | `environment_build` | build | Compiles a plan into its built folder: world, shell, anatomy, assets, splats, light and the manifest |
| `automata environment light [id]` | `environment_light` | build | Bakes light again without recompiling geometry |
| `automata anatomy list` | `anatomy_list` | build | Lists every kit, its parameters, their limits and what it snaps to |
| `automata anatomy audit [id]` | `anatomy_audit` | build | Reports coplanar faces, overlaps, open edges and texel density |
| `automata asset brief <class> <id>` | `asset_brief` | build | Writes a provider-agnostic Asset Brief: exactly what to make, how to export it and the intake path to drop it at |
| `automata asset prepare <intake file> <id>` | `asset_prepare` | build | Turns an exported model, picture or sound into a prepared asset of its class: cleaned, normalised, checked and inside its budget |
| `automata asset inspect <id>` | `asset_inspect` | build | Prints an asset's class, sizes, budgets, origin and clearance; for a model its triangles and collision shapes, for a sound its loudness and length |
| `automata asset place <id> <plan> <sector>` | `asset_place` | build | Adds a placement to a plan: snapped to the floor, inside the sector, with its camera layer |
| `automata asset list` | `asset_list` | build | Lists prepared assets of all three kinds, their clearance and where each is used |
| `automata asset budget [plan]` | `asset_budget` | build | Adds up triangles, texture memory and sound memory by sector and by tier, and fails over a budget |
| `automata splats scatter [id]` | `splats_scatter` | build | Makes a plan's soft volumes: canopies, bushes, moss, clouds and vistas |
| `automata figure limits <base>` | `figure_limits` | characters | Prints every control's least, neutral and most |
| `automata figure check [id]` | `figure_check` | characters | Checks an appearance recipe. Writes nothing |
| `automata figure author [id]` | `figure_author` | characters | Compiles a recipe on its base figure into a skinned `.glb` and its figure file |
| `automata figure record <id>` | `figure_record` | characters | Prints an authored figure's provenance: source hash, recipe hash, counts |
| `automata figure pose <id>` | `figure_pose` | characters | Steps a motion script headlessly and prints joint places at named ticks |
| `automata bake [id]` | `bake_figures` | built in | Unchanged from M2. It is how a figure or a soft asset gets its opt-in splats |
| `automata inspect [id]` | `inspect_frames` | build | Renders native frames at a plan's or a figure's stations in one look and writes pictures and numbers |
| `automata inspect compare <a> <b>` | `inspect_compare` | build | Compares two inspection folders and names what changed |
| `automata measure [route]` | `measure_frames` | build | Runs the fixed camera path and records frame times, pass times and memory, locally or from a real phone |

**Headless native-frame inspection.** `automata inspect` opens the game's own build in the tools' headless browser,
puts the camera at each `station` the recipe lists, and for each look writes:

- the native frame as a PNG (640 × 360 for Vintage, the tier's internal size for Modern) and a copy grown by a
  whole number, the longer side at most 1,920, as the pixel-art rule for saved files asks. Vintage's copy is
  grown three times, to 1,920 × 1,080;
- `inspect.json` with numbers a craft audit can use: the value histogram and its three-band split, the count of
  distinct colours and, when a palette is on, how many are in it, the share of the frame each owner covers, the figure's
  silhouette contrast against what is behind it, the share of pure black and pure white, the depth split into
  near, middle and far, the lights in view, and the triangles and draw calls;
- a **flicker number** in the same file. With the camera and the game held still for 30 frames, it is the share
  of pixels whose colour changes at all. Over a fixed slide of the camera, 30 frames of one whole native pixel
  each, it is the mean share of pixels that differ from the frame before moved by that one pixel. Shimmering
  textures and crawling dither are measured, not guessed.

The numbers are evidence, never a verdict. The `inspect-before-showing` skill tells an agent to look at the
pictures, read the numbers and fix what is weak before it gives anyone a link.

**Skills.** Each lives in `packages/tools/skills/` and is copied into both starters, under `.claude/skills/` and
`.agents/skills/`, by `scripts/sync-starter-skills.ts`. Markdown is not in a line budget.

| Skill | When an agent reads it | Unit |
|---|---|---|
| `use-the-tools` (changed) | always: it names every command, the packs included | R1-1 |
| `inspect-before-showing` | before showing any 3D picture or link to a person | R1-7 |
| `build-an-environment` | to make or change a scene: sectors first, then anatomy, props, splats, light | R3-8 |
| `dress-with-anatomy` | to add trim that snaps to edges and openings | R3-8 |
| `prepare-a-prop` | to bring in a `.glb` from any outside source | R3-8 |
| `brief-an-asset` | before asking any person or outside generator for a model, a picture or a sound | R3-12 |
| `prepare-a-texture` | to bring in a texture, a PBR map set, a decal or a sign | R3-12 |
| `prepare-a-sound` | to bring in an effect, an ambience, music or a voice line | R3-12 |
| `author-a-character` | to make a character from a base figure and an appearance recipe | R4-9 |
| `direct-a-performance` | to script motion, a two-actor scene, an ensemble or speech | R4-9 |
| `choose-a-look` | to set up Vintage and Modern, their atmosphere and tiers | R5-5 |
| `measure-on-a-phone` | to run the measurement gates on real hardware | R5-9 |

### The base figures

`@automataframework/base-3d` is M2's seam, built at last, with the owner's two files.

```text
packages/base-3d/
  figures/automata-boy.json, automata-girl.json     two figure3D files, "surface": "mesh"
  models/automata-boy.glb, automata-girl.glb        prepared: 63 joints, PNG texture of 2,048, clean
  models/automata-boy.splat.glb, automata-girl.splat.glb   baked by automata bake, for opt-in splats
  src/index.ts                                      automataBase3D: the two ids and the files each needs
  SOURCE.md, README.md, tests/gate.test.ts
```

**The prepare script gains five steps.** `scripts/prepare-base-figure-3d.ts <source.glb> <out.glb>` keeps its four
pruning rules and its box filter. It now also:

1. **Decodes an embedded `image/jpeg`.** It uses the `jpeg` part of `build-3d`: baseline, 8 bits a channel, with a
   fixed integer inverse transform, so the same file gives the same pixels on every machine. It reads grey
   pictures and colour pictures sampled 4:4:4, 4:2:2 and 4:2:0, and refuses CMYK and YCCK files in one sentence.
   The script takes
   only that exact path: a progressive or 12-bit JPEG stops it with "automata_boy.glb's texture is a progressive
   JPEG. Save it as a baseline JPEG or a PNG."
2. **Downscales** by a whole factor with the box filter to the largest size of 2,048 or less. For these files that
   is a factor of 2, to 2,048 × 2,048.
3. **Dilates the UV gutter eight layers deep.** Each texel no triangle's UVs cover takes the mean of its covered
   neighbours, eight times over, as today.
4. **Encodes a PNG**, colour type 2 with no alpha, and points the image at `image/png`. The PNG is compressed
   by the framework's own fixed `deflate` part, not by `node:zlib`, whose output differs between Node and Bun.
   So the script, the tests under Bun and CI all write the same bytes (RST-5).
5. **Strips generator metadata cleanly.** `asset.generator`, everything under `asset.extras`, every other
   `extras`, and `copyright` are dropped. A material, mesh, node or image named after a generator is renamed by
   its role (`body`, `skin`). Nothing unused is left.

And it **scales the figure to metres**: `--height 1.76` for the boy and `--height 1.64` for the girl (K2).

- **Height is measured, not read from a field.** It is the `y` extent of the skinned mesh in its rest pose, feet
  to crown. The scale `s` is the asked height over that extent.
- **The outer armature node is folded first.** Its translation, rotation and scale are multiplied into the
  joints below it, as M2's rig reader folds plain nodes, so the file's top joint has no parent transform.
- **Then every length is multiplied by `s`, and nothing else.** Each position is scaled. Each joint's rest
  translation is scaled; its rotation and scale are untouched. Each inverse bind matrix keeps its upper three by
  three and has only its translation column multiplied by `s`. That is the matrix conjugated by the scale, not
  multiplied by it, so every skinned point lands exactly `s` times where it was (RST-4) and no node carries a
  scale.
- **The neutral recipe agrees.** `defaultAppearance3D` gives each base its own height, 176 and 164 centimetres,
  so a neutral recipe changes no vertex.

**One set of parts.** The script's decode, downscale, dilation, PNG and metadata steps are the same `build-3d`
parts `automata asset prepare` uses for every model, so a game's own rigged figure goes through the same door
with `--class figure`. The script adds only what is special to the two base figures: the pruning rules and the
gate.

**The joints.** Rule 1 marks all 24 unweighed joints for removal, `root` among them. Rule 2 then decides how each
goes: the 23 twist and IK joints have no kept joint under them and are simply dropped, and `root`, which has
`pelvis` under it, has its rest transform folded into `pelvis` before it goes. With no clips, rules 3 and 4 have
nothing to do. The result is exactly 63 joints, inside the 64 a rig may have.

**The gate.** `scripts/check-base-figure-3d.ts` keeps every check and adds three: the image is `image/png`; the
figure stands between 1.2 and 2.2 metres tall; no name in the file holds a word from a short list of generator
marks the test keeps. The gate still fails on any `extras`, `copyright` or `generator`.

**`SOURCE.md` records the clearance in the open.** It says the two figures were made with a third-party AI 3D
generator and rigged to UE5 joint names. It quotes the owner's written confirmation, with its date, that the
generator's licence permits commercial use and redistribution. It lists each committed file's sha256, the script
and options that made it, and the two source files' sha256. It names no generator unless the owner says to (K3).
The provenance that was a block inside the file is therefore stated in a public file instead of being hidden.

**Size.** A 2,048 × 2,048 PNG of painted skin is several megabytes. R1-5 reports each file's size, and the
package's unpacked size must stay under 24 MB (RST-10). At Quality 1 a look uploads the next mip down, 1,024.
The two committed bakes stay at M2's default of 20,000 points. A denser bake for close-up splats, described under
[Layer 4](#layer-4-selective-splats-splats), is counted inside the same 24 MB.

**No box figure in any example.** Every example and Lantern Yard draws `automata-boy` or `automata-girl`, bare or
authored. RST-71 scans every example's source and built output for the test figure's names.

### The environment builder: four layers

A scene is one `sectors3D` file. Its four layers are four top-level lists, compiled in order, each reading only
the layers before it.

```json
{
  "format": 1,
  "id": "lantern-yard",
  "kind": "sectors3D",
  "seed": 7,
  "start": "quay",
  "reach": ["roof"],
  "sectors": [
    {
      "id": "quay", "region": "harbour", "use": "outside", "walkable": true,
      "loop2D": [[0, 0], [14, 0], [14, 9], [0, 9]],
      "floor": 0, "floorSlope2D": [0, -0.04], "ceiling": 12,
      "surfaces": { "floor": { "material": "cobble" }, "walls": { "material": "brick", "condition": "weathered" } }
    }
  ],
  "openings": [
    { "id": "hall-door", "from": "quay", "to": "hall", "kind": "door", "a2D": [4, 9], "b2D": [5.2, 9], "height": 2.2 }
  ],
  "anatomy": [
    { "id": "hall-door-frame", "kit": "door-frame", "on": "opening:hall-door", "parameters": { "depth": 0.18 } },
    { "id": "quay-curb", "kit": "curb", "on": "edge:quay/0" }
  ],
  "assets": [
    { "id": "crate-1", "asset": "crate", "sector": "yard", "position2D": [3.2, 4], "turn": 20 }
  ],
  "splats": [
    { "id": "elm-canopy", "kind": "canopy", "on": "asset:elm-1", "radius": 2.4, "count": 9000 }
  ],
  "decals": [
    { "id": "hall-sign", "picture": "chandlery-sign", "on": "wall:hall-s-1", "at2D": [1.4, 2.6], "size2D": [1.8, 0.5] }
  ],
  "stations": [
    { "id": "hero", "position3D": [2, 1.6, -3], "lookAt3D": [7, 1.2, 6], "lens": 38 }
  ]
}
```

Everything is in metres with `y` up. A point on the plan is `[x, z]` and its name ends in `2D`. The object is
strict: an unknown field is a mistake with its line.

#### Layer 1: the sector shell (`sectors`, `openings`)

- **Sectors** are polygons: a counterclockwise `loop2D`, optional clockwise `holes2D`, a `floor` and a `ceiling`
  height, each with an optional slope, a `use` (`outside`, `interior`, `roofed`), `walkable`, a `region` for
  streaming and light, and `surfaces` for the floor, the ceiling and the walls.
- **Openings** sit on a wall two sectors share: `open`, `step`, `door`, `window` or `partition`, with a `sill` and
  a `height`. The compiler cuts the wall into the spans above, below and beside the opening, and makes a portal.
- **What the compiler checks**, each in one sentence with the line: a loop that crosses itself or winds the wrong
  way; a hole outside its loop; an opening not on a shared wall; a walkable sector a figure's capsule cannot
  stand in; a sector in `reach` that cannot be walked to from `start`; two sectors that overlap in plan and
  height.
- **What it writes:**

| Built file | Holds |
|---|---|
| `world.json` | sectors, walls with ids, portals, regions and what each depends on, routes, the nav graph and path data M3's walkers read, light areas, stations, and the revision: a hash of the plan |
| `shell.glb` | floors and ceilings as triangles and walls as quads split at openings, one primitive a material, UVs in metres, a second UV set for lightmaps, each wall's id as its owner |
| `colliders.json` | one convex hull a wall span, floor and ceiling piece, each on the `world` layer; openings left open; steps as ramps the capsule can climb |
| `light.bin` | baked light, described below |

- **The nav graph** is the walkable sectors' polygons joined at portals, with a clearance for each edge. It is
  written in the form `paths-3d` and `walker-3d` already read, so brains, walkers and `walk-to-3d` work unchanged.
- **Light areas** are sectors or regions carrying M6's `lightArea3D` data, one lighting for each look.

**Baked light.** `automata environment light` writes `light.bin`, whose first 32 bytes are a sha256 over the
plan's revision, the shell, the anatomy and the samples, so a stale file is refused.

| In `light.bin` | Made by | Read by |
|---|---|---|
| Sky visibility, one byte a vertex | fixed rays in two rings from each vertex, against sector planes, walls and static anatomy | Vintage, and Modern at Quality 1 |
| Bent normal, two bytes a vertex | the mean direction of the rays that saw sky | sky light on both looks |
| Irradiance probes, spherical harmonics, nine RGB coefficients a probe | a probe grid a sector, 2 metres apart and 1 metre near openings, gathered by a seeded path trace of two bounces from the sky, each sun key and every static lamp | figures and moving things on both looks, at every tier |
| Lightmaps, one atlas a region, RGBM in PNG | the same path trace gathered on the shell's second UV set | Modern, static surfaces |
| Sun keys | the bake repeated for up to four named sun positions, such as `day`, `dusk` and `night` | time of day blends between them |

The bake is camera-free, seeded and written with the deterministic sums the M2 baker uses, so the same plan gives
the same bytes anywhere (RST-18). Doors and other moving pieces never block it.

**Who makes the second UV set.** `build-3d` does, in its `lightmap-unwrap` part. No artist and no look does. Every
floor, ceiling and wall span of the shell is flat, so each is one chart, laid out in metres at the region's texel
density: 16 texels a metre, and 8 where a region is marked `far`. Charts have a two-texel gutter and are placed by a
shelf packer that sorts by height and then by id, into atlases of 2,048 at most, so the layout is the same on every
machine. The gather dilates into the gutters. A region that would overflow one atlas halves its density, and the
build says so.

**Anatomy and assets have no second UV set.** They are lit beside lightmapped walls like this: anatomy by its own
sky byte and bent normal a vertex and by the irradiance probes, and a placed asset by the probes, sampled at each
vertex of anything longer than 2 metres and once at the pivot of anything shorter. So a long railing does not take
one flat colour along a wall whose light changes. A lightmap holds only bounced light and static lamps. The sun, its
shadow and moving lamps are live on every surface, so a wall and the crate against it meet at the same brightness
(RST-87).

#### Layer 2: parametric anatomy (`anatomy`)

Anatomy is architectural trim that knows the size of what it attaches to. An entry names a **kit**, what it snaps
to, and parameters.

- **Snapping.** `on` is `opening:<id>`, `edge:<sector>/<index>`, `corner:<sector>/<index>`, `floor:<sector>` or
  `wall:<id>`. The compiler hands the kit the measured span: width, height, sill, wall thickness, the slope, the
  normal. A window frame therefore fits its window when the window changes.
- **The first kits:**

| Snaps to | Kits |
|---|---|
| an opening | `window-frame`, `mullions`, `door-frame`, `door-leaf`, `shutters`, `awning`, `lintel` |
| an edge | `curb`, `molding`, `skirting`, `cornice`, `railing`, `pipe-run`, `gutter` |
| an edge or a step opening | `stairs`, `ramp`, `fire-escape` |
| a floor or a corner | `streetlight`, `bollard`, `downpipe`, `column` |

- **Blueprints.** A kit is a JSON blueprint, kept in `packages/build-3d/kits/`: parameters with limits, and a body
  of `let`, `if`, `repeat`, `forEach` and `use` nodes over primitives (`box`, `beveledBox`, `frame`,
  `panelWithHole`, `lathe`, `ring`, `tube`, `prism`, `wedge`, `louverBank`, `fasteners`). Numbers may be small
  expressions over the parameters and the measured span. A game adds its own kits under `public/content/kits/`.
- **What it writes.** `anatomy.glb`: every kit's triangles batched by material, with clean UVs at one texel
  density, and an instance table for kits that repeat. Each part is tagged `structural` or `detail`. Structural
  parts (stairs, railings, columns) get hulls on the `world` layer; detail parts (pipes, moldings) get none.
- **The audit.** `automata anatomy audit` refuses coplanar faces that would flicker, parts that overlap, open
  edges, and UVs off the density. `environment build` runs it and stops on a finding.
- **Materials** are named entries of one table: `brick`, `plaster`, `cobble`, `wood`, `iron`, `brass`, `glass`
  and more, each with a `condition` of `pristine`, `weathered` or `worn`. One table feeds both looks: Vintage
  samples it procedurally, and Modern reads the same names as PBR parameters, with optional texture sets.

**Decals and signs (`decals`).** A scene with bare walls tells no story, so the plan has one more list. A decal
names a prepared `decal` or `sign` picture, the wall, floor or opening it is on (`wall:<id>`, `floor:<sector>` or
`opening:<id>`), where on that surface it sits in metres (`at2D`), its size (`size2D`) and an optional `turn`. The
compiler makes each one a quad on its surface, clipped to the span and lifted 2 mm off it, and batches a region's
decals into `anatomy.glb` under their own material group. It refuses, in one sentence, a decal that hangs off its
wall, covers an opening it is not on, or names a picture of another class. Both looks draw them from that one list,
and a decal carries its wall's owner.

#### Layer 3: prepared `.glb` assets (`assets`)

A prop is any `.glb` exported to the intake folder. `automata asset prepare` is the only door, it treats every
source the same, and [External assets](#external-assets-three-kinds-one-door) describes the door for all three
kinds. For a model it runs these steps.

| Step | What it does |
|---|---|
| Read | Reads the `.glb` with the readers that exist. Decodes PNG, JPEG and WebP textures. Refuses, in one sentence with the fix, a format it cannot read |
| Clean | Drops the generator name, every `extras`, `copyright`, cameras, lights, unused nodes, images and buffers. Renames generator-named materials by role |
| Normalise | Puts the asset in metres with `y` up and its pivot at the centre of its footprint on the ground. `--height`, `--longest` or `--scale` sets the size; with none, a size outside 0.05 to 50 metres is refused |
| Simplify | Makes `lod0` and `lod1` by quadric edge collapse to triangle targets, keeping UV seams and silhouettes |
| Impostor | Renders a hemi-octahedral impostor: a 4 × 4 grid of 16 views over the upper hemisphere, each 128 × 128 (64 × 64 for `prop-small`), in one 512 × 512 atlas of base colour with alpha and one of normal with depth. It is drawn by the software rasteriser in `asset-impostor`, so it needs no GPU and is the same bytes everywhere. From R3-4, `built-scene` draws the nearest single view as a camera-facing card beyond the class's far distance, under both looks. Blending three views with depth is Modern Phase 4. **After Gate A (2026-12-22):** the owner excluded distant billboarding at run time, so no far card is swapped in and Phase 4 blends none. The atlas stays a prepared file |
| Collide | Fits the tightest of a box, a capsule or up to eight convex hulls, and sets the camera layer, `world` or `props`, explicitly in the manifest |
| Textures | Downscales to the tier sizes with a box filter, dilates UV gutters eight layers, writes PNG. Base colour, normal, and one packed occlusion, roughness and metallic texture |
| Budget | Checks triangles and texture memory against the asset's class, and fails over it |
| Mark | Writes `public/models/<id>/` with a manifest of hashes (the source's, the options' and each output's), the origin and the clearance |

**Asset classes and budgets.**

| Class | `lod0` triangles | `lod1` | Texture | Default camera layer | May be a splat |
|---|---|---|---|---|---|
| `prop-small` (a lantern, a bottle) | 1,500 | 400 | 512 | `props` | no |
| `prop` (a crate, a bench, a barrel) | 4,000 | 1,000 | 1,024 | `props` | no |
| `prop-large` (a cart, a boat) | 12,000 | 3,000 | 2,048 | `props` | no |
| `structure` (a shed, a gate house) | 20,000 | 5,000 | 2,048 | `world` | no |
| `tree` (trunk and boughs) | 6,000 | 1,500 | 1,024 | `props` | no; its canopy is Layer 4 |
| `foliage`, `soft` (a bush, moss, a cloth heap) | 3,000 | 800 | 1,024 | none | yes |

**The camera layers.** Two layer names are a convention every built scene follows:

- `world`: the sector shell, structural anatomy and `structure` assets. The capsule collides with it and the camera
  collides with it.
- `props`: everything else that is solid. The capsule collides with it. **The camera never does.**

The spring arm and both cameras sweep with `mask: ['world']`. So a lamp post, a railing, a crate or a tree trunk
between the camera and the player never pulls the camera in. **The collision sweep also skips `world` walls
marked fadeable**, as #409's orbit sweep already does, and it does so on the shoulder camera as on the orbit
camera. So the collision sweep stops at solid, unfadeable `world` only, and everything it skips, fadeable walls
and props alike, belongs to the fade.

**What hides the player is faded, by a second sweep.** A prop the camera ignores can still stand in front of the
player, and the collision sweep can no longer see it. So a new part, `fade-sweep`, runs a separate sweep every
frame: from the player's focus point to the camera's final place, with `mask: ['props']` plus the `world` bodies
marked fadeable. A wall span is fadeable when the plan says `"fade": true`; partitions are by default. Its hits feed
only the fade list, by owner, so it fades exactly the two things the collision sweep skips: fadeable `world`
walls and blocking props. It never moves the camera, and the collision sweep never reads it. **Both the shoulder
camera and the orbit camera call it**, and the fade pass #409 built draws the listed owners dithered. A prop between
the camera and the player therefore fades and the camera stays where it was (RST-34).

An asset may override its layer with `"camera": "world"` or
`"camera": "props"`. A check has no warning level, so a doubtful case must be said out loud: an asset larger than
3 metres in every direction, and any `structure`, fails `automata check` until its placement or its manifest
states `camera` (RST-27).

**Placing.** `automata asset place` writes a placement into a plan: inside the named sector, on its floor at that
point, turned by `turn` degrees. `environment build` refuses a placement outside its sector or sunk into a wall.

#### Layer 4: selective splats (`splats`)

Splats are for soft, organic and painterly volume, and nothing else.

| Kind | What it makes |
|---|---|
| `canopy` | a tree's leaves around a `tree` asset's boughs |
| `bush`, `moss`, `ivy` | ground and wall growth, scattered by area on a floor or a wall span |
| `cloud`, `mist` | volumes in the sky or low over the ground |
| `vista` | a far backdrop beyond the walkable sectors |

A figure may also opt in with `"surface": "splat"` in its figure file, baked by `automata bake` as M2 built it.

**A splat figure is painted, and its detail follows its distance.** The bake's default stays M2's 20,000 points,
so M2's and R1's tests and the two committed bakes do not change by a byte. Vintage's `figure-splats` is a
normal-aware, painterly splat painter: each splat is lit and turned by the normal of the triangle it was sampled from,
so a figure reads as brushed form and not as a cloud of dots. Its scale and density follow the figure's size on
the screen. A figure near the camera draws its densest level with small splats, and a figure meant for close-ups
may raise its bake's `count`, up to 48,000 points at that near level. Farther away the painter falls back to
coarser levels: fewer splats, each scaled up to cover the same area. Any denser bake that `base-3d` ships is
inside its 24 MB cap (RST-10).

**Splats are never forced on hard things, by construction.** Sectors, openings and anatomy have no `surface` field
at all: they are always meshes. An asset has one only in the classes `foliage` and `soft`. A `sectors3D` file
therefore cannot express a splat wall, floor, building or hard prop, and M3's `environment3D` pieces lose the
`splat` default with K1 (RST-29).

### External assets: three kinds, one door

Everything a game takes from outside comes in the same way, whether a person modelled it, recorded it, licensed
it or exported it from any generator. The framework never talks to a provider. It reads local files.

```text
my-game/
  intake/                    raw exports, dropped here by a person or an agent. Never shipped, never committed
    models/crate.glb
    textures/cobble.albedo.png, cobble.normal.png, cobble.orm.png
    sounds/lantern-hum.wav
  public/models/crate/       prepared models and their manifests
  public/textures/cobble/    prepared pictures
  public/sounds/lantern-hum/ prepared sounds
  SOURCE.md                  one row a prepared asset: origin, clearance, hashes
```

1. **Brief.** `automata asset brief` writes what to make.
2. **Export.** A person or an agent makes it anywhere and saves the file at the brief's intake path.
3. **Prepare.** `automata asset prepare` reads the intake file and writes the prepared asset.
4. **Check.** `automata check` fails on anything raw, stale, hand-changed, over budget or without a clearance.

**Prepared files are written by allowlist.** A prepared file is never a copy of the intake file. It is written
fresh from the decoded content: a `.glb` through the deterministic writer with only the fields the framework
knows, a picture as a PNG with only its header, palette, transparency and data chunks, a sound as a WAV with only
its format and data chunks. So EXIF, XMP, C2PA manifests, ID3 tags, generator names, AI-content blocks, comments
and thumbnails cannot pass through. Nothing has to know their names to remove them.

**Decoding.** PNG, baseline JPEG and WAV are read by the framework's own exact readers, so they give the same
bytes on any machine. WebP, progressive JPEG, MP3 and Ogg are read through the **platform decode**: the pinned
headless browser the tools already ship. Its version is written in the asset's manifest, and `automata check`
holds such an asset by its output hashes (K21).

#### Models (`.glb`)

Layer 3's steps above. The classes are the six prop classes and `figure`, for a game's own rigged character,
which keeps its skin and is checked for 64 joints or fewer and four weights a point.

#### Pictures (`.png`, `.jpg`, `.webp`)

| Class | Colour space | Channels | Largest side | Checks of its own |
|---|---|---|---|---|
| `albedo` | sRGB | RGB | 2,048 | no baked light: the value range and the darkest and brightest shares are reported; an alpha channel is refused |
| `normal` | linear | RGB | 2,048 | each texel is a unit vector within 4 in 100, with blue at least a half; `--flip-green` turns a map made the other way up |
| `orm` | linear | occlusion, roughness, metallic | 2,048 | three channels that differ; metallic is near 0 or near 1 on 95 in 100 of texels |
| `emissive` | sRGB | RGB | 1,024 | at least 80 in 100 of texels are black, or the picture is refused as an albedo |
| `height` | linear | one channel | 1,024 | more than 16 distinct levels |
| `decal` | sRGB, with alpha | RGBA | 1,024 | some alpha is 0 and some is 255; colour under clear texels is dilated so edges do not fringe |
| `sign` | sRGB, with alpha | RGBA | 1,024 | as `decal`; the brief's safe margin is clear |
| `cubemap` | sRGB or linear | six faces or one equirectangular picture | 1,024 a face | sizes agree; Modern's image-based light is filtered from it |

Every picture is also held to the same four rules:

- **Power of two.** Both sides are powers of two. With `--fit`, a picture that is not is box-filtered down to
  the next power of two; without it, it is refused with both sizes and the fix.
- **Resolution caps.** The class's largest side above, and a tier copy at half size for Quality 1.
- **Colour space is checked, not assumed.** A `normal`, `orm` or `height` whose file says it is sRGB, or an
  `albedo` with an embedded profile that is not sRGB, is refused with the fix. A grey `albedo` named `.normal`
  fails the unit-vector check.
- **Seamless tiling, when asked.** With `--tiling`, the step across each wrapped edge must be no larger than
  the 95th percentile of the steps inside the picture. A picture that does not tile is refused with the worse
  edge named. It is never repaired silently.

**The Vintage copy.** `--vintage` also writes `<id>.vintage.png`: the albedo box-filtered to the look's texel
density, with its true colour kept. A Vintage material may name it in place of its procedural sample, so a
prepared sign or a hand-painted wall is filtered once and does not shimmer. With `--palette` as well, the copy is
then quantised to Resurrect 64 and dithered with the same ordered table the look's palette pass uses. That is a
64-colour copy, the same bytes on every run, for a game that turns the palette pass on (RST-77).

#### Sounds (`.wav`, `.mp3`, `.ogg`)

| Class | Channels | Rate | Loudness | Longest | Largest file | Use |
|---|---|---|---|---|---|---|
| `emitter` | **mono** | 44,100 | -16 LUFS | 6 s | 530 kB | an effect placed in the world: a lantern's hum, a step, a call |
| `voice` | **mono** | 22,050 | -18 LUFS | 20 s | 900 kB | a spoken line, placed or not |
| `interface` | mono | 44,100 | -18 LUFS | 2 s | 180 kB | a sound with no place |
| `ambience` | **stereo** | 32,000 | -24 LUFS | 30 s | 3.9 MB | a looping bed for a sector or a region |
| `music` | **stereo** | 44,100 | -18 LUFS | 90 s | 15.9 MB | a music bed |

- **Mono or stereo by use, on purpose.** A sound placed in the world is mono, because the panner gives it its
  place; a stereo source there is mixed down, and refused if its two sides cancel (a correlation below -0.5).
  A bed is stereo and is never placed.
- **Loudness and headroom.** Integrated loudness is measured the ITU-R BS.1770 way and brought to the class's
  target with one gain. The true peak, measured at four times the rate, is then held at -1 dBFS or under by
  lowering the gain, never by clipping. The numbers before and after are in the manifest.
- **Dead silence is trimmed.** Leading and trailing sound under -60 dBFS is cut, leaving 5 ms before the first
  sound and a 2 ms fade at each end. A loop is not trimmed.
- **Loops are checked.** With `--loop`, the last sample must meet the first: the step across the seam must be no
  larger than the largest step inside the last 10 ms. A loop that clicks is refused, or with `--crossfade 50` is
  given an equal-power crossfade of that many milliseconds from its own tail, and checked again.
- **Rate and size.** The sound is resampled to the class's rate with a fixed windowed-sinc filter and written as
  16-bit PCM. A sound over its class's length or size is refused with both numbers.
- **What comes out** is a WAV (K22). M4-7's emitters take an `emitter` or `voice`; the reverb and occlusion parts
  read the same files.

#### The Asset Brief

A brief is what a maker hands to any person, tool or generator. `automata asset brief <class> <id>` writes it as
Markdown to read and as JSON for a tool, and prints both. It names no provider and holds no prompt syntax of any.

```json
{
  "format": 1,
  "kind": "assetBrief",
  "id": "quay-crate",
  "class": "prop",
  "subject": "a weathered wooden shipping crate with rope handles",
  "deliver": { "file": "intake/models/quay-crate.glb", "format": "binary glTF, one file, textures embedded" },
  "size": { "longest": 0.8, "unit": "metres" },
  "must": ["one object, centred, standing on the ground", "even, shadowless light in the base colour", "..."],
  "mustNot": ["a ground plane or backdrop", "baked shadows or highlights", "text or logos", "..."],
  "budget": { "triangles": 4000, "texture": 1024 },
  "then": [
    "automata asset prepare intake/models/quay-crate.glb quay-crate --class prop --longest 0.8",
    "automata check"
  ]
}
```

| For | The brief states |
|---|---|
| A model | one object, centred, on the ground, `y` up; its real size in metres; the triangle and texture budget of its class; even, shadowless base colour; no ground plane, backdrop, text or baked light; one material where it can be; for a `figure`, a neutral pose with arms away from the body and the joint names the rig map reads |
| A reference picture for a model | a three-quarter front view, the whole object in frame with a margin, a plain neutral background, even light, no cast shadow |
| A texture | the class and its colour space; a power-of-two size; a flat, straight-on view with no perspective and no light direction; whether it must tile, and in which directions; the texel density in pixels a metre; one file a map, named `<id>.<class>.png` |
| A decal or a sign | a transparent background; a safe margin of 4 in 100; for a sign, the exact words and their language |
| A sound | one event a file, dry: no reverb, no music under it, no other sound; mono for a placed sound and stereo for a bed; 44,100 samples a second or more; WAV where the source allows; peaks under full scale; for a loop, its length and that its end must meet its start; for a voice, the exact line, its language and its manner |

The `subject` is the maker's own words, given with `--subject`. Everything else is the class's rules, so a brief
is right for whatever makes the asset. The `then` list is the exact commands to run after the export.

#### Storing prepared assets, and what the repository accepts

**In a game.** Prepared assets live under `public/models/`, `public/textures/` and `public/sounds/`, each with
its manifest. `intake/` is in the starters' `gitignore`. `SOURCE.md` at the game's root has one row an asset,
written by `asset prepare`:

| Column | Holds |
|---|---|
| Asset | its id and class |
| Origin | one of `made by hand`, `recorded`, `licensed`, `generated`. No tool or vendor is named |
| Clearance | the maker's own sentence that they may use and ship it commercially, with its date. `--clearance` gives it |
| Source | the intake file's sha256 |
| Prepared | each prepared file's sha256 |

`automata check` fails on a file under those three folders that no manifest lists, on a manifest whose hashes
do not match, and on an asset with an empty clearance: "quay-crate has no clearance. Run `automata asset prepare`
again with `--clearance`, or remove it."

**In this repository.** `tests/no-content.test.ts` keeps refusing pictures and sounds under `packages/` by file
ending, and gains `.glb`. Its allowed list gains exactly these folders, and only for validated prepared files:

| Folder | May hold |
|---|---|
| `packages/base-3d/models/` | the two prepared figures and their bakes |
| `packages/sample-3d/public/{models,textures,sounds}/` | Lantern Yard's prepared assets |
| `packages/examples-3d/*/public/{models,textures,sounds}/` | an example's prepared assets |

The test lists the files git tracks, with `git ls-files`, and no longer walks the disk. So an ignored `intake/`
or `public/built/` on a developer's machine neither fails it nor hides anything, and a tracked file under
either fails it. One more folder is allowed under a rule of its own: `packages/modern-3d/tables/` holds two
lookup tables as `.bin` files, which pass only when the script that makes them writes the same bytes (RST-95).
And if the way out for a slow path trace is ever taken, `public/light/` under a sample or example folder may hold
a hashed `light.bin` and its manifest, and nothing else.

A file in one of those folders passes only when all of these hold, and the test says which one failed:

1. **Listed.** A manifest beside it lists it, and its sha256 matches.
2. **Stripped.** Read again by the test, it holds only allowlisted content: a `.glb` with no `extras`,
   `generator` or `copyright`; a PNG with only header, palette, transparency and data chunks; a WAV with only
   format and data chunks.
3. **Cleared.** The package's `SOURCE.md` has its row, with the same hashes, an origin and a clearance that
   quotes the owner with a date.
4. **Prepared, not raw.** Its ending is `.glb`, `.png` or `.wav`. A `.jpg`, `.webp`, `.mp3` or `.ogg`, and any
   folder named `intake`, is refused anywhere under `packages/`.
5. **Inside its budget.** Its class budget holds.

So a raw export, a file with metadata left in, and a file nobody cleared each fail the fast gate before review.

### Characters: the recipe and the 60 Hz runtime

#### The appearance recipe

A character is a content file of kind `appearance3D`. In code it is the same data passed to `appearance3D(data)`.

See the [complete format 2 recipe](../../examples/appearance3D.json) and the
[stitched panel amendment](2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md#garments-layers-and-motion).

| Section | Holds |
|---|---|
| `base`, `seed`, `skin` | which base figure; a whole number; `source` to keep the figure's own skin tones, or a colour |
| `body` | about twenty controls from 0 to 1 (frame, muscle, shoulders, hips, legs, arms, neck, hands, feet, posture, age and more), with `height` in centimetres and `headTilt` in degrees |
| `face` | about eighteen controls from 0 to 1 (width, jaw, chin, cheeks, bridge, nose, lips, brows, eye size, spacing and tilt, asymmetry) |
| `outfit` | 1 to 30 garments listed from skin out, each with a slot, fabric, panels and optional seams |
| `hair` | a `guide` of triples (the half turn from forehead to nape, width as a share of the skull's radius, drop from the crown in head heights), a `part`, a `taper`, a count of `locks`, optional cubic `pieces`, and two colours |

- **`controlLimits3D(base)`** returns each control's least, neutral and most. `defaultAppearance3D(base)` is every
  control at neutral with a complete outfit. `automata figure limits` prints the same table.
- **`validateAppearance3D`** is strict. An unknown field, a missing field or a number outside its limits is a
  `Problem` with its line. Nothing is clamped silently. A recipe must keep a complete outfit.
- **Colours.** With `"colours": "custom"`, the default, any `#rrggbb` is allowed. `"colours": "automata"` opts
  into Resurrect 64, the palette of Vintage's optional palette pass: every colour must then be one of the 64, and
  a colour outside them is refused in a sentence that names the nearest of the 64 (K10).

#### The compiler

```ts
authorFigure3D(base: PreparedFigure3D, appearance: Appearance3D): Result<AuthoredFigure3D>
authorRecord3D(figure: AuthoredFigure3D): AuthorRecord3D
```

- **It always compiles from the prepared base, never from an earlier result.** The base's sha256 is checked
  against `base-3d`'s `SOURCE.md` before anything is fitted.
- **It writes a skinned mesh.** The body is the base mesh with its joints' rest places moved by `body` and its
  vertices displaced by `body` and `face`. The garment is a closed shell fitted outside the body at each section
  with its ease, skinned by the body's nearest weights. Hair is tapered strips along the guides and pieces,
  bound to `head`. Everything stays on the base's 63 joints, with at most four weights a vertex.
- **One texture atlas.** Skin, fabric with its pattern, hair and shoes are painted into one 2,048 atlas, so a
  character is one material and one draw.
- **Splats are a bake of that mesh.** `"surface": "splat"` on the authored figure runs M2's `automata bake` on
  the authored `.glb`. There is one compiler and one source of truth, and the two surfaces cannot drift apart.
- **Provenance.** `AuthorRecord3D` is `{ base, baseSha256, recipeSha256, format, vertices, triangles }`, written
  into the output's mark as M2's bake writes its own. `automata check` fails when the recipe or the base changed
  after the figure was authored, and when the output was changed by hand.
- **Deterministic.** The same base and recipe give the same bytes on any machine (RST-33).

#### The 60 Hz procedural runtime

The base figures have no clips, so motion is solved, not played. The runtime is in two halves, split by one rule:
**what can change play is in the game's state; what is only seen is not.**

**In play** (the `.` entry: Node-safe, deterministic, saved, replayed):

```ts
export const motion3D = trait('motion3D', () => ({ intent: restIntent3D(), feet: restFeet3D() }))
proceduralLayer3D(entity: Entity, figure: Figure3D, ground: GroundQuery3D): PoseLayer3D
```

- A game sets a **motion intent** each tick: where the figure stands and faces, its speed and travel direction,
  its gait phase, `idle`, `breath`, `shift`, `lean`, `crouch`, `react`, a `lookAt3D`, a target and a grip for
  each hand, a face, and at most one **action** with its progress (`wave`, `reach`, `point`, `guard`, `recoil`,
  `balance`, `fall`, `recover`).
- `proceduralLayer3D` turns the intent into a pose and is handed to `stepFigures3D(world, more)`, the door M2 left
  open. It runs after any clips, so a game with clips layers both.
- It **builds on M3's solver**, not beside it: feet plant through `pose-feet` against a ground query answered by
  the world, limbs solve through `two-bone`, hands reach through `pose-reach`, the head turns through
  `pose-look`. What is new is gait, body motion, hands, faces, actions and the intent itself.
- Every sum uses the operations M2 allows, and core's `sine`, `cosine` and `arcCosine` where an angle is needed,
  so the pose is the same bits in every browser and in Node (RST-36).
- **`LivePair3D`** steps two figures as one scene: an approach, facing, a handoff with a shared grip, and contact
  that keeps hands out of bodies. **`Troupe3D`** steps a scripted ensemble: each actor's waypoints, gait, stands
  and action cues against one tick count. Both are plain data in the state, and both seek by stepping.
- **Speech.** A speech channel is a list of cues, each an absolute tick and a mouth value from 0 to 1. The mouth
  follows it. Sound playback is separate, so a muted game still moves its lips.

**Only seen** (the `./draw` entry, never in the state):

- **XPBD cloth.** A garment is simulated on a lattice of at most 256 particles, pinned along its sections and
  collided with capsules built from the rig. It is stepped once for each game tick that draws, at the fixed tick
  length, after the pose is solved. Its offsets reach the shader in one small float texture read with
  `texelFetch`, which needs no WebGL2 extension.
- **Secondary motion.** Hair pieces and soft regions follow spring chains bound to joints by region.
- **Why it is not in the state.** Cloth decides nothing in play, a save would grow by thousands of numbers, and
  the owner's rule is zero visual state in `state.game`. After a load, a seek or a look change, the cloth is
  reset and settled for 30 silent steps. The game's hash is the same with cloth on, off or reset (RST-39).

**Both surfaces, and the bake's format 2.** `authorFigure3D` binds every garment and hair vertex to four cloth
particles with four weights, in its `cloth-bind` part, stored in the figure's files beside the joints as two
custom glTF attributes. glTF asks that a custom attribute's name start with an underscore, so they are
`_CLOTH_PARTICLES` and `_CLOTH_WEIGHTS`, with `_CLOTH_TRIANGLE` on a splat. `glb-write` writes them, `gltf-skins`
reads them, and `figures` hands them to the look. A baked
splat needs the same binding, and format 1 of the bake does not carry it. So the bake gains **format 2**:

- `bake-splats` records, for each splat, the triangle it was sampled from and its three barycentric weights. It
  blends that triangle's cloth bindings exactly as it already blends joints: the four heaviest particles, made to
  sum to one with the deterministic sums.
- `gltf-splats` reads the two attributes and the triangle index. `glb-write` writes them.
- **`automata bake` writes format 1 when the figure has no cloth binding, and format 2 only when it has one.** So
  the base figures' bakes and every existing bake test keep their exact bytes, and `base-3d` is not re-prepared.
- A format 1 bake of a figure that has a garment still draws, with no cloth, and `automata check` says so:
  "keeper.splats.glb is a format 1 bake and has no cloth. Run `automata bake` again."

**Who draws cloth.** M1's `mesh-surface` and `splat-surface` and their vertex layouts do not change by one line.
A cloth-bound figure, mesh or splat, is drawn only by a look's own figure parts, through `native()`, with the
look's own vertex layout that carries the binding:

| Look | Cloth-bound meshes | Cloth-bound splats |
|---|---|---|
| Vintage | `figure-shaders` | `figure-splats` |
| Modern, from Phase 1 | `skinned-pbr` | `skinned-splats` |

**Cloth is not drawn under the plain look or M1's old Automata look.** There a clothed figure is drawn by M1's
surfaces in its fitted rest shape, moving with its joints only. A mesh figure and a splat figure of the same
recipe follow the same cloth under Vintage and under Modern (RST-43, RST-88).

`figure-splats` and `skinned-splats` reuse M1's exported splat sorting and packing as they are. Each adds only its
own vertex layout, the cloth read and its shader pair in WGSL and GLSL, which is what lets each fit in 250 lines.
In `figure-splats` that shader pair is also the painter of [Layer 4](#layer-4-selective-splats-splats): it lights
each splat from its normal and sets its scale and density by level of detail, inside the same 250 lines.

### Two looks, kept apart

**Amended 2026-12-22.** This section records the two-pipeline design that R1 to R5-6 built, and it
stands for that work. The framework refactor puts both looks on one render graph as starting presets of one
flat `LookSettings3D`, and makes the quality tiers starting presets. It does so before Gate A, with every
frame equal. M4A.0 then deletes the four shims and both texture generators, and takes the display mask out
of this repository. [What M4A.0 supersedes](#what-m4a0-supersedes) lists each rule below that is replaced,
and from when.

**The seam.** M1's `Look3D` is one present shader. A rich look needs to own the frame, so the 3D package gains one
port, in a new part, `frame-pipeline`:

```ts
export type FramePipeline3D = {
  name: string
  grid?: Look3D['grid']
  open(backend: GraphicsBackend3D, scene: BuiltScene3D | null, quality: QualityTier3D): void
  draw(frame: DrawList3D, shot: Shot3D, hooks: FrameHooks3D): void
  /** The colour, depth and owner targets of the frame just drawn. */
  targets(): FrameTargets3D
  resize(width: number, height: number): void
  close(): void
}
```

**What the backend gives a pipeline.** `GraphicsBackend3D` gains two members, so a look can build its own
buffers, textures and passes without the backend learning each look:

```ts
native():
  | { kind: 'webgpu'; device: GPUDevice; context: GPUCanvasContext }
  | { kind: 'webgl2'; gl: WebGL2RenderingContext }
/** Adds to, or with a negative number takes from, the GPU bytes the backend reports. */
account(bytes: number): void
```

- **Every pipeline writes the three targets.** A `FramePipeline3D` owns its passes, but it must fill the same
  colour, depth and `r16uint` owner targets M1 defines and hand them back through `targets()`, which
  `readTargets`, the owner tests (RST-68) and M4's frame hooks read. Modern's forward pass therefore has the
  owner target as one of its attachments at every tier: two targets at Low (colour, owner) and four at Medium
  and above (colour `rgba16float` 8, motion `rg16float` 4, normal with roughness `rgba8unorm` 8 by WebGPU's own count,
  owner `r16uint` 2), 22 bytes a sample, inside WebGPU's promised 32.
  `R16UI` is a core colour format in WebGL2, so no extension is needed. Depth is stored whenever a hook or a
  reader is registered for the frame.
- **Vertex data reaches a look as plain arrays.** `built-scene` joins `shell.glb`, `anatomy.glb` and `light.bin`
  into `BuiltMesh3D`: positions, normals, tangents, the two UV sets, one sky byte and a two-byte bent normal a
  vertex, and the owner. Tangents are computed at build time from the first UV set, a triangle at a time, with
  the deterministic sums. Each look packs those arrays into its own vertex buffers through `native()` and
  declares its own attribute layout. M1's surfaces and their layouts do not change.
- **Cloth offsets** are one `rgba32float` texture a figure, made and bound by the look through `native()` and
  read with `texelFetch` or `textureLoad`. A skinned vertex and a splat each carry four cloth particles and four
  weights in the look's own vertex buffers, never in M1's surfaces, described under [The 60 Hz procedural runtime](#the-60-hz-procedural-runtime).
- **Everything a look allocates is accounted.** Each buffer and texture calls `account`, so the backend's count
  is true under both looks and RST-47 can hold it.
- **No WebGL2 extension, in either look.** The test that fails on `getExtension` covers `vintage-3d` and
  `modern-3d` as it covers the 3D package (RST-85).

- `vintageLook3D` and `modernLook3D` are the two adapters. `openStage3D({ looks: [...] })` takes them as it takes
  looks today. `plainLook3D` and M1's `automataLook3D` keep working through a small wrapper, so nothing built
  breaks.
- **Both call M4's frame hooks at the same two points**: after the solid pass, for the fade pass, and before the
  present, for photo filters. #409 lands first, and R1-9 re-hosts its fade pass on the pipeline's post-solid
  hook, so the fade and #398's filters work under both looks.
- **The live toggle.** `Stage` gains one optional member in core, `look?(name: string): void`, two lines in
  `core/stage`. The 3D stage closes one pipeline and opens the other on the next frame, keeping the scene, the
  camera and the game untouched. Until the settings row has an approved mockup (K14), an example switches with
  `?look=modern` and one action in its own controls file, `look`, on a key, a pad button and a touch button.
- **Never in the state.** The look, the quality tier and every frame's temporal history live in the stage. A play
  recorded in Vintage at Low replays to the same hash at every tick in Modern at High (RST-46).
- **One scene, two readings.** Both looks read the same built files and the same material and lamp names. A scene
  is authored once.

#### Look A: Vintage

A realistic PS2- and PSP-era retro look, on a native grid, replacing the flat M1 and M6-4 look in every example.
By default it draws true, naturalistic colour with bilinear filtering. The hard pixel look is three options, each
off by default: the silhouette edge, the colour palette pass and the display mask.

| Stage | What it does |
|---|---|
| Native grid | 640 × 360 in landscape and 360 × 640 in portrait: a 16:9 grid. On any other ratio the grid matches the display's shape around 360 rows on its short side. Everything up to the display stage happens at that size |
| Materials | every material of the shared table, `brick`, `plaster`, `cobble`, `wood`, `iron`, `brass`, `glass` and more, is sampled in the shader from its UVs in metres: colour, a bump and a roughness, with detail at more than one scale and the three conditions, `pristine`, `weathered` and `worn`. A material may name a prepared picture's Vintage copy in place of its procedural colour |
| Baked sky light | each vertex's sky-visibility byte and bent normal, coloured by the current sky and weather; figures and props take the irradiance probes |
| Point lights | up to 32 at once, per pixel, each with a radius, a colour, a strength and an optional downward cone. That is 96 uniform vectors, inside the 224 a WebGL2 fragment stage promises |
| Emissive | a material's `glow` is added after lighting and before the grade, so lit windows, lamp glass and glowing signs stay bright at night and spread into the display stage's soft additive bloom |
| Decals and signs | the plan's `decals` are drawn on their wall or floor after the surfaces and before glass: posters, painted signs, stains, numbers. Each is a prepared `decal` or `sign` picture's Vintage copy |
| Glass and transparency | opaque first, then decals, then glass and other clear things far to near, with depth tested and not written. A window shows the room behind it, tinted |
| The sun | one cast shadow map from the sun, read soft, so shadows fall as real diagonals across floors and walls, with soft radial contact pools under props and figures |
| Atmosphere | `day`, `dusk`, `night`, `rain` and `fog`: sky colour, haze by distance, rain streaks, wet floors that darken and shine, and each one's naturalistic colour grade. Nothing clamps the graded frame to a fixed palette, and nothing dithers it |
| Texture filtering | bilinear, with mipmaps. A prepared picture is pre-filtered to the grid's texel density and sampled from the mip that matches one texel a pixel, so textures do not shimmer |
| Silhouette edge (`edges`, default `false`) | off, no outline is drawn, so a realistic figure reads cleanly with no hard pixel line round it. A game may turn it on: where the `r16uint` owner target changes from a figure to anything else, the figure's one-pixel edge is darkened one step, a palette step when the palette is on. It is read from the owner target and costs no pass |
| Colour palette pass (`palette`, default `'off'`) | `palette` is `'off'`, `'resurrect64'` or a game's own list of colours. On, every surface and frame colour is converted to Resurrect 64, or to the game's palette, after lighting on the native grid with an ordered dither. The dither table is anchored to the native grid and to the surface's own texels, never to the screen position of a moving thing, so a still camera gives a still picture and a walking figure does not crawl |
| Display | the native frame is scaled to the display with bilinear filtering and a soft additive bloom with halation, as a PS2 picture had. With `palette` on and the optional display mask off, it is scaled by crisp whole-number nearest pixels and nothing is blended, so every display pixel keeps an exact palette colour |
| Display mask (default `false`) | an optional CRT and LCD reconstruction from the native frame to the display: scanline and mask structure, crisp at whole multiples. Its mean colour stays within 4 of 255 of the same frame with it off |

Vintage costs three passes: the sun's shadow, the native scene, and the display stage, which holds the scaling,
the bloom and, when it is on, the reconstruction. It runs the same at every quality tier and on both backends,
and it is the look a device falls back to if Modern cannot hold its budget.

#### Look B: Modern

A physically based forward renderer on WebGPU, with a WebGL2 fallback. It takes everything of a modern rendering
stack that a browser can run. Two things are outside browser APIs and are mapped to what a browser has: hardware
ray-tracing cores, mapped to compute-shader BVH and distance-field tracing; and vendor upscalers, mapped to the
framework's own temporal upscale.

**The tiers.** The shell's graphics setting already resolves to a level of 1, 2 or 3 and hands it to the stage.

| | Low, Quality 1 | Medium, Quality 2 | High, Quality 3 | Desktop Ultra |
|---|---|---|---|---|
| Target device at 60 frames a second | the newest iPhone SE | a mid-range phone or tablet | the newest iPhone Pro Max | a desktop with a discrete GPU |
| Backend | WebGL2 or WebGPU | WebGPU; on WebGL2 it runs the Low set | WebGPU | WebGPU |
| Colour target | `rgba8unorm`, tone mapped in the surface shader | `rgba16float` | `rgba16float` | `rgba16float` |
| Pixel-ratio cap | 1.5 | 2 | 2 | 2.5 |
| Dynamic resolution, share of the cap | 0.67 to 1 | 0.67 to 1 | 0.67 to 1, upscaled | 0.75 to 1 |
| Render passes at half size or more, every colour copy counted, shadows apart | 3 at most | 6 at most | 10 at most | 16 at most |
| Smaller passes (bloom, pyramids) | 0 | 8 at most | 12 at most | 24 at most |
| Compute dispatch groups | 0 | 2 at most | 6 at most | no cap |
| Triangles in view | 150,000 | 400,000 | 1,000,000 | 3,000,000 |
| Draw calls | 150 | 300 | 600 | 2,000 |
| Lights on screen | the sun and 4 points | the sun and 16 clustered | the sun and 64 clustered, 4 with shadows | 256 clustered, 8 with shadows |
| Shadow passes, counted apart | 1 cascade of 1,024, no local light | 2 cascades of 1,024, no local light | 3 cascades of 2,048 and 1 atlas pass for local lights | 4 cascades of 2,048 and 2 atlas passes |
| Skinned figures | 4 | 8 | 16 | 32 |
| Texture memory | 96 MB | 192 MB | 384 MB | 1,024 MB |
| All GPU memory | 160 MB | 320 MB | 640 MB | 1,536 MB |
| JavaScript heap | 120 MB | 160 MB | 256 MB | 512 MB |
| GPU time a frame | 11 ms | 11 ms | 11 ms | 11 ms |

Desktop Ultra is not a fourth setting. It turns on when the level is High, WebGPU is present, the device has no
touch screen, the game's modern settings say `"ultra": true`, and dynamic resolution has held 1.0 with a third of
the frame to spare for 120 frames (K15). Before Gate A, the framework refactor (A-24a, A-24b) makes `ultra`
the fourth starting preset of `qualityPresets3D`, as K15's row now says. M4A.0 changes none of the four.

**Rules for Apple's tile-based deferred renderers.** They hold the pass counts above.

- One forward pass shades everything opaque. There is no depth prepass: hidden surface removal already does that
  work, and a second geometry pass would double the tiling cost.
- Every pass clears what it does not need to load and discards what nobody reads. Depth is stored only at tiers
  that read it.
- No pass is restarted to add a target.
- At Medium and above, that forward pass writes its four targets at once, the owner target among them.
- A stored target is read back at most once in a frame. Water and glass read one copy of the colour, made once.
  That copy is a full-size pass and is counted as one. Low makes none.
- No other full-size blit. The bloom chain and the ambient occlusion run at half size or smaller, and the depth
  pyramid is one compute pass.
- Ambient occlusion and contact shadows are read from the frame before, moved by the motion vectors, because a
  forward renderer with no prepass has no depth to read before it shades.
- The fallback order when the frame is late: lower the resolution to 0.67, then drop to the tier below, then
  fall back to Vintage. Each step is said once in the debug window and never changes play.

**The worst case always fits.** The caps are held by construction, not by hope. Features that would not fit
together are put in groups of which a scene or a shot turns on one, and the tier table lists the whole active
set. **The table is the worst case once Phase 8 has shipped.** A phase's own set holds only what that phase and
the ones before it deliver, so it is the same or smaller, and RST-48 asserts the exact set phase by phase.

| Tier | Passes at half size or more | Smaller passes | Compute groups |
|---|---|---|---|
| Low | forward with fog, water and tone mapping; present with FXAA and upscale; one hook pass (fade or photo). **3** | none. Exposure comes from the scene's light areas | none |
| Medium | forward; the colour copy; clear things and water; temporal anti-aliasing; composite; one hook pass. **6** | bloom at 3 levels, 6 passes; screen-space god rays, 1; exposure reduction, 1. **8** | light clusters; the sky's lookup tables from Phase 2, refreshed only when the sun or the weather moves. **2** |
| High | forward; ambient occlusion with contact shadows at half size; reflections; the colour copy; clear things and water; temporal upscale; composite; fade hook; photo hook or one shot effect; one spare. **10** | bloom at 4 levels, 8 passes, with flare and the exposure histogram folded into the chain; occlusion blur, 2; reflection resolve, 1; cloud apply, 1. **12** | light clusters; the single-pass depth pyramid; froxel fog with quarter-size clouds and the sky's lookup tables; probe global illumination; culling; particles. **6** |

The groups that make those sets true on a phone:

- **Global illumination.** High runs probe global illumination. Screen-space global illumination is Ultra only.
  They are never stacked on a phone.
- **Reflections.** A scene picks hierarchical-depth reflections or one planar reflection. High never runs both.
- **Reflections cost no compute.** Reflection probes are baked by `environment light` and only sampled. No pass
  and no compute group updates one in a frame.
- **Volumes.** Froxel fog, quarter-size clouds and the sky's lookup tables share one compute group. The tables
  are refreshed inside it only when the sun or the weather moves.
- **Shot effects.** Depth of field and motion blur run in photo mode and in cutscene shots, one at a time. Neither
  runs during play at High. Each is one pass in the shot slot. Motion blur at High is a single-pass gather with
  no tile reduction pass, so it adds no smaller pass and the 12 hold.
- **One hook pass at Low and Medium.** The fade and photo filters would compete for it. So while photo mode is
  on at Low or Medium, wall and prop fade is suspended, and it resumes when photo mode closes. High has a hook
  pass for each.
- **Subsurface.** At High it is wrapped light in the surface shader. The screen-space pass is Ultra only.
- **Bloom and exposure.** Medium has 3 levels. High has 4, with flare and the histogram inside the chain. Low has
  neither and reads exposure from its light areas.

Ultra has no phone to protect and may stack them inside its own caps.

**WebGPU and WebGL2.** WebGL2 keeps M1's rule: no extension is turned on. So on WebGL2, Modern runs the Low set in
`rgba8unorm`, with lights in a fixed list of four instead of clusters. Everything that needs a float target, a
compute pass or storage buffers is WebGPU only, and the capability matrix names each one. Optional WebGPU
features are probed, never assumed: `timestamp-query` for pass times (CPU frame times stand in without it), and
`indirect-first-instance` for indirect draws of meshlets (Ultra only, with instanced draws standing in).

**The capability matrix.** Every feature of the stack, its tier and its phase. "yes" means on; a number is a
count or a size; "baked" means computed by `environment light`; "-" means off at that tier.

| Feature | Low | Medium | High | Ultra | WebGL2 | Phase |
|---|---|---|---|---|---|---|
| **Global illumination** | | | | | | |
| Baked lightmaps | yes | yes | yes | yes | yes | 1 |
| Spherical-harmonic irradiance volumes for moving things | 4 coefficients | 9 | 9 | 9 | 4 | 1 |
| Screen-space global illumination | - | - | - | half size | - | 3 |
| Probe-based global illumination, updated by compute (a radiance cache) | - | - | 1 volume, 8 probes a frame | 4 volumes | - | 3 |
| **Lighting** | | | | | | |
| Image-based light, split-sum, from cube maps | 64 cube | 128 | 256 | 256 | 64 | 1 |
| Sky light with bent normals | yes | yes | yes | yes | yes | 1 |
| Physical sun in kelvin and lux, analytic sky | yes | yes | yes | yes | yes | 1 |
| Rayleigh and Mie sky, time of day | gradient | lookup tables | lookup tables | lookup tables | gradient | 2 |
| Clustered forward lights | fixed list of 4 | 16 | 64 | 256 | fixed list of 4 | 1 |
| Directional and point lights in lumens | yes | yes | yes | yes | yes | 1 |
| Spot lights, IES profiles and cookies | spots | all | all | all | spots | 6 |
| Area lights by linearly transformed cosines | - | - | 4 | 16 | - | 6 |
| Light portals | baked | baked | baked | baked | baked | 6 |
| **Shadows and occlusion** | | | | | | |
| Cascaded shadow maps with cascade blending | 1 | 2 | 3 | 4 | 1 | 1 |
| Percentage-closer filtering | 4 taps | 9 taps | 16 taps | 16 taps | 4 taps | 1 |
| Percentage-closer soft shadows | - | - | yes | yes | - | 6 |
| Contact shadows | - | - | yes | yes | - | 6 |
| Capsule shadows for figures | yes | yes | yes | yes | yes | 6 |
| Cloud shadows | - | yes | yes | yes | - | 2 |
| Baked ambient occlusion | yes | yes | yes | yes | yes | 1 |
| Ground-truth ambient occlusion, half size | - | - | yes, with contact shadows | full size | - | 1 |
| Specular occlusion from bent normals | - | yes | yes | yes | - | 3 |
| **Reflections and tracing** | | | | | | |
| Fresnel | yes | yes | yes | yes | yes | 1 |
| Parallax-corrected reflection probes | 1 | 4 | 8 | 16 | 1 | 3 |
| Hierarchical-depth screen-space reflections | - | - | half size, or planar | full size | - | 3 |
| Stochastic glossy reflections | - | - | - | yes | - | 3 |
| Planar reflections | - | - | 1 plane, or screen-space | 2 planes | - | 3 |
| Specular anti-aliasing | yes | yes | yes | yes | yes | 3 |
| Compute tracing of a BVH or a distance field | - | - | - | yes | - | 8 |
| Temporal, variance-guided denoising | - | - | - | yes | - | 8 |
| **Materials** | | | | | | |
| Multi-scatter GGX, metallic and roughness | yes | yes | yes | yes | yes | 1 |
| Normal maps | yes | yes | yes | yes | yes | 1 |
| Detail, roughness and height maps | - | yes | yes | yes | - | 5 |
| Parallax occlusion mapping | - | - | 8 steps | 24 steps | - | 5 |
| Triplanar and anti-tiling | - | yes | yes | yes | - | 5 |
| Layered and height-blended materials | 2 layers | 3 | 4 | 4 | 2 | 5 |
| Clear coat, anisotropy, sheen, iridescence | - | coat and sheen | all | all | - | 5 |
| Subsurface scattering for skin | wrapped light | wrapped light | wrapped light | screen space | wrapped light | 5 |
| Foliage translucency | yes | yes | yes | yes | yes | 4 |
| Transmission and refraction | - | yes | yes | yes | - | 5 |
| Deferred and mesh decals | mesh, 16 | 64 | 256 | 1,024 | mesh, 16 | 5 |
| Weathering, wetness and puddles | wetness | all | all | all | wetness | 2 |
| **Geometry** | | | | | | |
| Levels of detail and impostors. **After Gate A (2026-12-22):** levels of detail only. The owner excluded impostor cards swapped in at a distance | yes | yes | yes | yes | yes | 4 |
| Hierarchical levels of detail by region | yes | yes | yes | yes | yes | 4 |
| Compute frustum and culling against a single-pass depth pyramid | CPU frustum | CPU frustum | compute | compute | CPU frustum | 4 |
| Indirect draws | - | - | yes | yes | - | 4 |
| Meshlets | - | - | - | yes | - | 4 |
| GPU grass, wind and foliage instancing | 2,000 blades | 10,000 | 40,000 | 200,000 | 2,000 | 4 |
| **Atmosphere and water** | | | | | | |
| Exponential height fog | yes | yes | yes | yes | yes | 1 |
| Froxel volumetric fog | - | - | 160 × 90 × 48 | 240 × 135 × 64 | - | 2 |
| God rays | - | screen space | from froxels | from froxels | - | 2 |
| Clouds | a painted layer | 2 layers | volumetric, quarter size, with the fog | volumetric, half size | a painted layer | 2 |
| Weather: rain and wind | yes | yes | yes | yes | yes | 2 |
| Water: Gerstner waves, flow, depth colour, foam | 2 waves | 4 | 6 | 8 | 2 waves | 1 |
| Water: refraction and caustics | - | refraction | both | both | - | 1 |
| **Post, anti-aliasing and camera** | | | | | | |
| High dynamic range targets | - | yes | yes | yes | - | 1 |
| ACES and AgX tone mapping | in the surface shader | yes | yes | yes | in the surface shader | 1 |
| Auto exposure in EV100 | from light areas | one reduction | histogram in the bloom chain | histogram | from light areas | 1 |
| Dual-Kawase bloom | - | 3 levels | 4 levels | 6 levels | - | 1 |
| Motion vectors and temporal anti-aliasing | - | yes | yes | yes | - | 1 |
| FXAA | yes | - | - | - | yes | 1 |
| Dynamic resolution scaling | yes | yes | yes | yes | yes | 1 |
| Temporal upscale | - | - | yes | yes | - | 7 |
| SMAA | - | - | - | optional | - | 7 |
| 3D colour lookup tables | 16 cube | 32 | 32 | 32 | 16 cube | 7 |
| Anamorphic flare | - | - | in the bloom chain | yes | - | 7 |
| Depth of field with bokeh | - | - | half size, shots only | full size | - | 7 |
| Motion blur | - | - | shots only | yes | - | 7 |
| Physical camera: aperture, shutter, ISO | yes | yes | yes | yes | yes | 7 |
| **Characters, effects and engine** | | | | | | |
| Skinning, cloth and secondary motion | yes | yes | yes | yes | yes | 1 |
| Skin and eye shading | - | yes | yes | yes | - | 8 |
| Morph targets | - | 4 | 8 | 8 | - | 8 |
| Compute particles | CPU, 256 | CPU, 512 | 20,000 | 200,000 | CPU, 256 | 8 |
| Render graph | yes | yes | yes | yes | yes | 1 |
| GPU timestamp profiling | where offered | where offered | where offered | where offered | CPU times | 1 |
| **Sound** | | | | | | |
| Positional sound with distance, as M4-7 built it | yes | yes | yes | yes | yes | built |
| HRTF panning | - | yes | yes | yes | follows the tier | 8 |
| Occlusion by walls | 2 voices | 8 | 16 | 32 | follows the tier | 8 |
| Convolution reverb by sector | - | 1 room | 2, cross-faded | 4 | follows the tier | 8 |
| Doppler | yes | yes | yes | yes | yes | 8 |
| Footsteps by floor material | yes | yes | yes | yes | yes | 8 |

Less motion keeps its M4 meaning under both looks: with it on, motion blur, the camera's part of depth of field,
flare and screen shake are off, and temporal anti-aliasing stays, because it steadies the picture.
From Phase 7, chromatic aberration is off with it too (added on 2026-12-22).

**Sound is not a look.** It works the same under Vintage and Modern and follows the quality tier only. It lives in
four new parts of the 3D package above M4-7's. Reverb impulses are made in code from a sector's volume and
materials. Placed sounds are prepared mono `emitter` and `voice` assets, and beds are prepared stereo `ambience`
and `music` assets.

**The phases.** Each phase is shippable alone, adds parts only, and ends at an owner gate with a measurement.

| Phase | Delivers | Gate |
|---|---|---|
| 1 | The render graph, HDR, PBR, baked lightmaps and irradiance volumes, image-based and sky light, the physical sun, cascaded shadows, clustered lights, height fog, water, exposure, ACES and AgX, bloom, temporal anti-aliasing and FXAA, dynamic resolution, ambient occlusion and GPU timing | 60 frames a second at High on the Pro Max and at Low on the SE, measured |
| 2 | The Rayleigh and Mie sky, time of day, froxel fog, god rays, clouds and their shadows, weather, wetness and puddles. Added 2026-12-22: localized `FogVolume` shapes and custom volumetric fog shaders | the same measurement, with fog and clouds on |
| 3 | Reflection probes, hierarchical-depth and glossy reflections, planar reflections, specular anti-aliasing, screen-space and probe global illumination, specular occlusion. Added 2026-12-22: floating-point `.hdr` and `.exr` environment maps with split-sum filtering at run time, bicubic lightmap filtering and tinted baked shadows | the same, with a lit room that changes when a lamp turns on |
| 4 | Levels of detail, impostors, compute culling, indirect draws, meshlets, grass, wind and foliage. **After Gate A (2026-12-22):** no distant billboarding at run time. The owner excluded impostor card swaps, so a far prop keeps real geometry | the same, in a scene of a million triangles before culling |
| 5 | Height and detail maps, parallax, triplanar, layered materials, coat, anisotropy, sheen, iridescence, subsurface, transmission, decals and weathering. Added 2026-12-22: `nextPass` stacking with `grow`, and the Phase 5 users of the refactor's `stencil`, `globalUniforms`, `instanceUniforms` and `warmPipelines` | the same, on the material board example |
| 6 | Spot lights with profiles and cookies, area lights, light portals, soft, contact and capsule shadows | the same, at night |
| 7 | Depth of field, motion blur, the physical camera, lookup tables, flare, temporal upscale and SMAA. Lookup tables left this phase on 2026-12-21 (K36 of the companion). Added 2026-12-22: per-camera and per-volume `atmosphere3D` and physical-camera overrides, opt-in chromatic aberration, and the choice of whether a preset turns on the refactor's `deband` | the same, in photo mode and in play |
| 8 | Compute particles, skin and eyes, morph targets, compute tracing and denoising, and the four sound parts. Added 2026-12-22: particle trails, collision, sub-emitters and attractors, the `physicalBone` ragdoll blend, bus effects on the refactor's `audioBusLayout`, and walkers that cross a `navigationLink3D` and steer by RVO | the same, with sound heard on headphones |

**Measured on real hardware.** Playwright emulation cannot establish device performance, so every gate is run on
the device itself, in iPhone Safari, through `automata measure`:

1. The command serves the example and prints an address for the phone on the same network.
2. The page runs a fixed camera path of 60 seconds after a 5 second warm-up, at a fixed tier with dynamic
   resolution reported, not hidden, then repeats it for 10 minutes for heat.
3. It posts back frame times, pass times where the device offers them, the resolution scale over time, the
   memory it could read and whether the tab was ever reloaded.
4. The command writes `measurements/<device>-<tier>-<commit>.json`, and the unit's report shows it.

| The gate passes when | Number |
|---|---|
| the 95th percentile frame time | is 16.7 ms or less |
| the 99th percentile frame time | is 20 ms or less |
| frames over 33.4 ms after warm-up | are none |
| the mean resolution scale | is 0.85 or more |
| the 95th percentile in minute 10 | is within 10 in 100 of minute 1 |
| the tab | was never reloaded or dropped for memory |

A device nobody has is written "not measured", never passed (K17).

### Rebuilding the examples and Lantern Yard

`packages/examples-3d` holds one folder an example. Each is a real game folder: recipes under `public/content/`,
built files made by the commands in the preview build, and the few lines of game code the example is about. Each
shows one thing, is touch first, and takes mouse look by a click on the canvas that locks the pointer, with
Escape to release it, through the one `look-input` reader #394 built. No example has its own pointer code.

| Old route | Fate | New route | What it shows | Built in |
|---|---|---|---|---|
| `/3d-figure/` | replaced | `/figure/` | both base figures, mesh and opt-in splats, bare and authored | R1-6, R4-4, R4-8 |
| `/3d/` | retired | `/sectors/` | a two-sector hall and terrace: loops, a hole, a slope, three openings, baked light | R2-9 |
| `/beautify/` | replaced | `/looks/` | one scene, the look toggle, day, dusk, night, rain and fog | R2-6, R2-9, R5-6 |
| `/world/` | replaced | `/world/` | the harbour as sectors: portals, the nav graph, a walker, anatomy on every edge | R3-1, R3-9 |
| `/camera/` | replaced | `/camera/` | the shoulder camera in a yard of posts, railings and trees that never pull it in | R3-2, R3-9 |
| `/orbit/` | rebuilt | `/orbit/` | the orbit camera in a sector room, with #409's whole-wall fade | R3-2, R3-9 |
| none | new | `/props/` | prepared assets: levels of detail, the impostor as a far card (blended from Modern Phase 4), collision shapes, budgets. **After Gate A (2026-12-22):** no far card is swapped in at run time, and Phase 4 blends none. The route shows real geometry at every level of detail | R3-3, R3-9 |
| `/pose/` | replaced | `/pose/` | the procedural runtime on a real figure: gait on a slope and stairs, reach, look | R4-5, R4-8 |
| `/capsule/` | rebuilt | `/capsule/` | the floating capsule course as sectors, walked by a real figure | R4-5, R4-8 |
| none | new | `/troupe/` | a two-actor handoff and a four-actor ensemble with speech | R4-6, R4-8 |
| `/physics/` | rebuilt | `/physics/` | prepared crates and barrels falling in a sector room | R3-5, R3-9 |
| none | new | `/modern/` | the Modern phases, one station a feature, with the tier switch | R5-1, R5-6 and each later phase |
| `/sample-3d/` | replaced | `/sample-3d/` | Lantern Yard | R5-7 |
| `/starter-3d/` | rebuilt | `/starter-3d/` | what `create-automata` makes: one sector room, one base figure, both looks | R5-6 |

**A route stands up before it is finished.** The first unit under **Built in** stands the route up: the example's
folder, built by the preview build and playable, showing what that unit made. The last unit finishes it for its
gate. A unit between them marks a step: authored characters on `/figure/` in R4-4, and `/looks/` ready for Gate R2
in R2-9. [Units](#units) gives each step. From the unit that stands a route up, the preview build writes the new
folder at that route.

An old route's fixture is deleted in the unit that finishes its replacement, so no caller is left on it. Unit
tests keep their small code-made fixtures.

**Lantern Yard** keeps M6's design: light three lanterns, slip past the watchman at the gate, climb to the roof.
Everything it is made of changes.

| Part of the game | Was | Is now |
|---|---|---|
| The set | boxes in an `environment3D` file | one `sectors3D` plan: the quay with a sloped slip, the hall, the arch, the yard, the gate, a stair and the roof |
| Trim | none | anatomy on every opening and edge: door and window frames, the quay's curb and bollards, railings, the stair, pipes, streetlights |
| Props | box crates | prepared `.glb` crates, barrels, a cart, a boat and the three lanterns, all on the `props` layer |
| Trees | whole-tree splats | prepared trunks with splat canopies; ivy on the arch; a vista across the water |
| The keeper | a box figure | `automata-girl` with an appearance recipe, a mesh by default, with a `?surface=splat` switch |
| The watchman | a box figure | `automata-boy` with his own recipe |
| Motion | two clips | the procedural runtime: gait, a reach to each lantern, a head turn to the watchman, cloth on both coats |
| Light | flat areas | Vintage at dusk with baked sky light, a cast sun and a lamp for each lantern; Modern with the same lamps, lightmaps and probes; the toggle in the controls |
| The camera | collides with everything | sweeps the `world` layer only; pointer lock and Escape |

Its line budgets in `scripts/check-line-budgets.ts` do not change: the game's code shrinks, because the set moves
from code into recipes. Its prop sources need the owner's clearance like the base figures (K12). Until a prop is
cleared, the anatomy kits make it: a lathed lantern, planked crates, a coopered barrel. Those are crafted, not
placeholders, and the game is complete with them.

### Preview links and visual-craft audits

Two structural rules, encoded so they do not depend on anyone remembering.

**1. A pull request's first link opens what it changes.** `scripts/preview.ts` gains `primaryRoute(changed)`:

- It fetches the pull request's changed paths itself, with `GET repos/{repo}/pulls/{pr}/files`, 100 a page
  until a short page, using the `GH_TOKEN`, `GITHUB_REPOSITORY` and `PR` the workflow already hands it.
  **`.github/workflows/preview.yml` is not edited** (K19). A failed fetch fails the job in one sentence.
- A table then maps a path prefix to a route: `packages/vintage-3d/` to
  `/looks/`, `packages/characters-3d/` to `/figure/`, `packages/sample-3d/` to `/sample-3d/`,
  `packages/examples-3d/<name>/` to `/<name>/`, and so on for every 3D package.
- `headline(link, route)` then reads "Play the looks example for this pull request" and links `<link>/looks/`.
  The comment and the line atop the pull request's text both use it. The 2D test game moves down the list.
- A line `<!-- automata-preview-route: /camera/ -->` in the pull request's text overrides the table, for a change
  that touches several packages.
- **It fails closed.** A test lists every 3D package and example folder and fails if one has no route. A pull
  request that changes 3D files and resolves to `/` fails the preview job with a sentence that says which line to
  add (RST-63).
- A pull request that changes no 3D file keeps today's link. This one does.
- **Two limits are stated, not hidden.** The preview job does not run for a pull request from a fork, so such a
  pull request gets no link and its review says so. And GitHub's own "View deployment" button always opens the
  deployment's root, `/`, whatever the route; nothing in this repository can change that, so the line atop the
  pull request's text and the comment are the links to use.

**2. A visual audit judges craft.** `REVIEW.md` gains a section, "Visual craft", under Experience:

- **Composition.** The frame has a subject, and the eye lands on it first.
- **Leading lines.** Edges, paths and light lead towards where the player should go.
- **Value hierarchy.** Squint: three readable bands of dark, middle and light, and the subject is in the strongest
  contrast.
- **Colour scripting.** Each area has a colour idea, and it changes on purpose from area to area.
- **Silhouette readability.** Every figure and every thing to use reads as a shape against what is behind it.
- **Lighting atmosphere.** The light says the time and the mood, and shadows have a direction.
- **Material separation.** Brick, wood, metal, cloth and skin look different from each other.
- **Camera feel.** The camera frames the player, never snaps, and never zooms in on a thin prop.
- **Interactivity.** The scene answers the player: things to use are plain, and they react.
- **Pixel clarity and temporal stability.** Edges are clean at the native size, nothing shimmers or crawls when
  the camera is still or moves slowly, and the flicker number agrees.
- **Detail density, signage and storytelling.** Surfaces carry signs, marks, wear and small things that say who
  uses the place. No wall is a bare material, and no corner is empty by accident.

A review that reports only clipping, contrast and overlap has not done a visual audit, and the section says so.
Each finding uses the file's existing finding format, with the inspection picture as its evidence.

**3. Every milestone pauses for the owner.** At the end of R1, R2, R3, R4 and each phase of R5, the last unit
posts the direct preview links and the inspection pictures, and no unit of the next milestone merges until the
owner has looked and said to go on. Work that the pause does not touch continues.

**4. A target picture comes before a look is built.** A look built with no target has nothing to be judged against.
Before R2-4 starts, the owner approves three target mockup frames for `/looks/`, at the native 640 × 360 with their
2× enlargements and previews of the optional palette and CRT screen: day, dusk and night. On 2026-12-20, before
R2-4 began, the owner reviewed and approved the second version of that set: the PS2- and PSP-era look with the real
`automata-boy` and `automata-girl` meshes at day, dusk and night, and the optional Resurrect 64 palette pass.
Before R5-7 starts, the owner approves the same three for Lantern Yard, and that gate still stands. They are made
in the design pass, posted on the pull request that asks for the approval, and are not
committed. Each later visual audit puts its inspection picture beside its target, and a finding may be "this does
not yet reach the target" (K24).

**5. A milestone's example route stands up first.** On 2026-12-20 the owner ruled that a milestone stands up its
target playable example route first, or alongside its first visible unit. The first link of every visual pull
request then opens a live build of what that pull request changed. R2-4 and R2-5 merged before `/looks/` existed,
so their first links were sent to `/figure/` with the marker line. From R2-6 on, the marker is for a change that
touches several packages and names the route that shows the change. It is never used because the right route
does not exist yet: the unit stands that route up. [Units](#units) names the unit that stands up each route.

### Parts, budgets and layers

Every new line sits in a feature with its own budget in `scripts/check-line-budgets.ts`. **No budget that exists
on `main` is raised, and no new part is over 300.** A part that outgrows its budget is split, never raised, and
the unit says so in its report. Each table is in layer order, lowest first: a feature imports only features above
it.

**`packages/build-3d`** (Node only), 51 parts:

| Part | Budget | Holds |
|---|---|---|
| `jpeg` | 300 | the baseline JPEG decoder with a fixed integer transform |
| `deflate` | 150 | a fixed deflate writer of our own, so a PNG is the same bytes under Node and Bun; `node:zlib` is not used to write |
| `pictures` | 250 | the box downscale, the eight-layer gutter dilation, the allowlist PNG writer |
| `wav` | 200 | the exact PCM reader and the allowlist WAV writer |
| `platform-decode` | 200 | WebP, progressive JPEG, MP3 and Ogg through the pinned headless browser |
| `expressions` | 250 | the small expression language of blueprints |
| `plan-schema` | 250 | the `sectors3D` schema and kind |
| `plan-geometry` | 200 | loops, holes, triangulation, slopes, a point in a sector |
| `plan-compile` | 300 | walls, openings, portals, regions, routes, the revision |
| `plan-check` | 200 | the plain-word mistakes: geometry, clearance, reachability |
| `surfaces` | 300 | floors, ceilings and wall spans with UVs and materials |
| `plan-decals` | 150 | decals and signs: the quad on its surface, the clip, the checks |
| `colliders` | 200 | hulls and their layers |
| `nav` | 200 | the nav graph in the form `paths-3d` reads |
| `materials` | 250 | the one material table and its procedural samples |
| `kit-primitives` | 300 | the primitives' geometry |
| `kit-builder` | 250 | the mesh builder: UVs, groups, part tags |
| `blueprint-schema` | 250 | the blueprint's schema |
| `blueprint-compile` | 300 | `let`, `if`, `repeat`, `forEach`, `use` |
| `anatomy-snap` | 250 | measuring what a kit snaps to |
| `anatomy-pack` | 250 | batching, the instance table, `anatomy.glb` |
| `anatomy-audit` | 250 | coplanar faces, overlaps, open edges, density |
| `asset-read` | 200 | reading, cleaning and normalising a `.glb` |
| `asset-quadrics` | 200 | the error quadrics, the edge costs and their heap |
| `asset-simplify` | 300 | the collapse loop to the two levels of detail, keeping UV seams and silhouettes |
| `asset-impostor` | 250 | the 16-view hemi-octahedral impostor, drawn in software |
| `asset-collision` | 250 | fitting a box, a capsule or hulls |
| `asset-budget` | 150 | the classes and their budgets |
| `asset-place` | 150 | placements and their checks |
| `picture-classes` | 250 | the eight picture classes: channels, colour space, power of two, caps |
| `picture-tiling` | 120 | the seam check |
| `picture-vintage` | 150 | the Vintage copy: the pre-filter, and the optional palette quantising with its dither |
| `loudness` | 200 | BS.1770 loudness and the true peak |
| `sound-shape` | 300 | trim, mixing down, the resampler, the crossfade |
| `sound-classes` | 200 | the five sound classes, loop checks and budgets |
| `asset-brief` | 250 | the brief by class, as Markdown and JSON |
| `asset-source` | 200 | manifests, `SOURCE.md` rows, the stripped scan |
| `asset-door` | 200 | one `asset prepare` that picks the steps by class |
| `splat-scatter` | 300 | canopies, growth, clouds and vistas |
| `light-occlusion` | 250 | the occlusion index and its ray tests |
| `light-sky` | 200 | sky visibility and bent normals |
| `light-trace` | 300 | the seeded path trace |
| `light-probes` | 200 | the probe grid and its harmonics |
| `lightmap-unwrap` | 250 | the second UV set: one chart a flat span, the gutters, the shelf packer |
| `lightmaps` | 250 | the gather into the atlas and its dilation |
| `build` | 250 | the order, the manifest, the made-file marks |
| `inspect-metrics` | 200 | the histogram, the bands, the owner shares, the silhouette contrast, the flicker number |
| `inspect` | 300 | stations, native frames, the files it writes |
| `measure` | 200 | the camera path and the results from a phone |
| `commands` | 300 | the command pack |
| `rest` | 80 | the entries |

**`packages/characters-3d`**, 26 parts. Entry `.` is Node-safe, `draw` is the browser's, `author` is Node only.

| Part | Budget | Holds | Entry |
|---|---|---|---|
| `motion-intent` | 150 | the intent, the action, the trait `motion3D` | `.` |
| `gait` | 250 | the walk and run cycle, the phase, the stride | `.` |
| `body-motion` | 200 | idle, breath, shift, lean, crouch, react | `.` |
| `hands` | 150 | grips, curls and hand targets | `.` |
| `face-motion` | 150 | gaze, blinks, brows, the mouth | `.` |
| `actions` | 200 | the eight actions by progress | `.` |
| `motion-layer` | 150 | `proceduralLayer3D` | `.` |
| `speech` | 120 | cues of ticks and mouth values | `.` |
| `live-pair` | 250 | `LivePair3D` | `.` |
| `troupe` | 300 | `Troupe3D` | `.` |
| `xpbd` | 150 | particles, distance constraints, capsules | `draw` |
| `cloth` | 300 | the lattice, pins, limits, the settle | `draw` |
| `secondary` | 200 | spring chains by region | `draw` |
| `cloth-draw` | 150 | the offsets texture and its shader chunk | `draw` |
| `appearance-schema` | 250 | the schema, the kind, the limits, the defaults | `author` |
| `palette` | 80 | Resurrect 64 and the nearest colour | `author` |
| `body-shape` | 250 | rest places and displacements from `body` | `author` |
| `face-shape` | 200 | displacements from `face` | `author` |
| `garment-fit` | 300 | the closed shell from sections and ease | `author` |
| `cloth-bind` | 150 | four cloth particles and weights for each garment and hair vertex | `author` |
| `garment-pattern` | 150 | solid, stripe and sash in the atlas | `author` |
| `hair-build` | 250 | strips along guides and pieces | `author` |
| `atlas` | 200 | the one texture atlas | `author` |
| `author` | 250 | `authorFigure3D`, the record, the mark | `author` |
| `commands` | 250 | the command pack | `author` |
| `rest` | 80 | the three entries | |

**`packages/vintage-3d`**, 17 parts:

| Part | Budget | Holds |
|---|---|---|
| `settings` | 150 | the atmosphere presets with their grades, and the look's settings: `edges`, `palette` and the optional display mask, each off by default |
| `material-shaders` | 250 | the procedural material chunk with `glow`, in WGSL and GLSL |
| `geometry` | 250 | packing built surfaces and anatomy with their light |
| `point-lights` | 250 | choosing 32, their uniforms, flicker |
| `sun-shadow` | 250 | the sun's map and contact pools |
| `atmosphere` | 250 | sky, haze, rain, wet floors |
| `scene-shaders` | 300 | the scene's shader pair |
| `figure-shaders` | 200 | figures and props lit by probes, with cloth on a mesh |
| `figure-splats` | 250 | splat figures with their cloth binding, painted from their normals at a scale and density set by level of detail, drawn through `native()` |
| `decals` | 200 | decals and signs on their surfaces |
| `transparency` | 150 | glass and clear things, sorted far to near, depth tested and not written |
| `edges` | 120 | the optional silhouette edge, read from the owner target; off by default |
| `palette` | 150 | the optional palette pass: Resurrect 64 or a game's own palette, and the dither anchored to the native grid; off by default |
| `screen` | 250 | the display stage: bilinear scaling with the soft bloom and halation, crisp whole-number pixels under a palette, and the optional CRT and LCD reconstruction |
| `pipeline` | 250 | the frame's order and targets |
| `look` | 150 | `vintageLook3D` |
| `rest` | 60 | the entry |

**`packages/modern-3d`**, 84 parts, by phase. Phase 1's budgets are locked by this spec. The budgets of Phases 2 to
8 are planned estimates: each is confirmed or re-planned against Phase 1's real-device measurements before the
phase's first unit opens, in a short note the owner approves (K20). A re-plan may split a part or add one. It never
raises a budget that exists.

| Phase | Parts and budgets | Lines |
|---|---|---|
| 1 | `render-graph` 300, `frame-targets` 200, `tier-table` 150, `dynamic-resolution` 150, `gpu-timing` 120, `material-settings` 200, `pbr-shaders` 300, `pbr-shaders-low` 250, `pbr-surface` 250, `skinned-pbr` 150, `skinned-splats` 250, `lightmaps` 200, `irradiance-volumes` 200, `image-light` 250, `sun-sky` 200, `shadow-cascades` 300, `shadow-filter` 150, `light-clusters` 300, `forward-lights` 150, `height-fog` 120, `water` 300, `water-low` 150, `exposure` 150, `tone-map` 150, `bloom` 200, `motion-vectors` 150, `temporal-aa` 250, `fxaa` 100, `ambient-occlusion` 250, `look` 200, `rest` 60 | 6,150 |
| 2 | `sky-atmosphere` 300, `time-of-day` 150, `froxel-fog` 300, `god-rays` 150, `clouds` 300, `weather` 250 | 1,450 |
| 3 | `depth-pyramid` 150, `screen-reflections` 300, `reflection-probes` 250, `planar-reflections` 200, `specular-aa` 80, `screen-gi` 300, `probe-gi` 300, `bent-normals` 150 | 1,730 |
| 4 | `detail-levels` 200, `impostors` 200, `gpu-culling` 300, `indirect-draws` 200, `meshlets` 300, `grass` 300, `wind` 150, `foliage` 200. **After Gate A (2026-12-22):** the `impostors` part is not built, because the owner excluded impostor card swaps at run time. The phase's budget note re-plans its 200 lines (K20) | 1,850 |
| 5 | `parallax` 150, `detail-maps` 150, `triplanar` 120, `anti-tiling` 120, `layered-materials` 250, `coat-sheen` 250, `subsurface` 250, `transmission` 200, `decals` 300, `weathering` 200 | 1,990 |
| 6 | `spot-lights` 200, `area-lights` 300, `light-portals` 100, `soft-shadows` 200, `contact-shadows` 150, `capsule-shadows` 150, `ltc-tables` 100 | 1,200 |
| 7 | `depth-of-field` 250, `motion-blur` 200, `physical-camera` 120, `colour-tables` 150, `lens-flare` 150, `temporal-upscale` 300, `smaa` 300, `smaa-tables` 100 | 1,570 |
| 8 | `gpu-particles` 300, `skin-eyes` 250, `morph-targets` 200, `trace-structures` 300, `compute-trace` 300, `denoise` 250 | 1,600 |

**Why seven of those parts exist.** `pbr-shaders` and `water` hold the WebGPU shaders only. The WebGL2 Low set has its
own smaller shaders in `pbr-shaders-low` and `water-low`, so neither pair shares a 300-line part. `triplanar`,
`anti-tiling` and `weathering` are parts of their own, not lines squeezed into `detail-maps` and `decals`. The
lookup tables that area lights and SMAA need are data, not code: a script under `scripts/` makes them, seeded and
the same bytes on every machine, into `packages/modern-3d/tables/` as `.bin` files of about 130 KB and 180 KB,
outside `src/` and so outside the line budget. `ltc-tables` and `smaa-tables` only read them, and a test remakes
them and compares the bytes (RST-95).

**New parts in existing packages.** Each is a new row. No row that exists changes its number.

| Package | New part | Budget | Holds |
|---|---|---|---|
| `tools` | `command-packs` | 60 | appending a pack's commands, found with `beside` |
| `3d` | `backend-native` | 80 | `native()` and `account`, attached by the opener from the device or context it already holds |
| `3d` | `draw-list` | 120 | `DrawList3D`, `Shot3D`, `BuiltMesh3D` and `FrameTargets3D` |
| `3d` | `frame-pipeline` | 150 | `FramePipeline3D`, the wrapper for a plain look, the switch |
| `3d` | `fade-sweep` | 80 | the fade-only sweep both cameras call |
| `3d` | `built-scene` | 250 | reading `shell.glb`, `anatomy.glb` and prepared assets into draw lists |
| `3d` | `light-field` | 200 | reading `light.bin`; `irradianceAt3D`, Node-safe |
| `3d` | `sound-space` | 200 | HRTF panning and Doppler |
| `3d` | `sound-occlusion` | 150 | muffling by walls through the world query |
| `3d` | `sound-reverb` | 200 | impulses made from a sector, and the cross-fade |
| `3d` | `sound-surfaces` | 120 | footsteps by floor material |
| `worlds` | `built-world` | 250 | reading `world.json` and `colliders.json` into world questions, bodies, paths and areas |
| `base-3d` | the whole package | 60 | `src/index.ts`, as M2 set |
| `examples-3d` | one part an example, 12 parts | 120 each | each example's own code. Lantern Yard and the starter keep their own packages |

**The totals, summed by script from these tables before the commit.**

| Package | New parts | New budget lines | Largest |
|---|---|---|---|
| `build-3d` | 51 | 11,700 | 300 |
| `characters-3d` | 26 | 5,130 | 300 |
| `vintage-3d` | 17 | 3,480 | 300 |
| `modern-3d` | 84 | 17,540 | 300 |
| `examples-3d` | 12 | 1,440 | 120 |
| `base-3d` | 1 | 60 | 60 |
| new parts in `tools`, `3d` and `worlds` | 12 | 1,860 | 250 |
| In all | 203 | 41,210 | 300 |

**Existing parts the reset changes, each inside its budget.** Each count is at the base commit. A second count in
brackets is the same part after #409, measured from that pull request's head, because R1-8 and R1-9 build on it.
Every row's sum stays inside the budget on `main`, and no budget in this table changes.

| Part | At the base (after #409) | The reset adds at most | Why |
|---|---|---|---|
| `tools`, whole | 2,996 of 3,000 | 0 | it becomes six parts that add up to 3,000 (`keys` 36, `github` 78, `check` 1,745, `browser` 117, `commands` 904, `rest` 120). The three copies of the resolver become one, which frees the lines the pack call and `Io.browser` need |
| `3d/backend` | 124 (127) of 150 | 10 | the two members' types on `GraphicsBackend3D` |
| `3d/backend-webgpu` | 281 (257) of 300 | 0 | nothing: `backend-native` builds its members from the device and context the opener holds |
| `3d/backend-webgl2` | 255 (299) of 300 | 0 | nothing, for the same reason. It has one line free after #409, so no reset line may land in it |
| `3d/webgpu-pipeline` (new in #409) | (74) of 100 | 0 | the reset's passes live in the look packages |
| `3d/backend-open` | 23 of 60 | 14 | it attaches `native()` and `account` to the backend it opens, and asks for the optional WebGPU features an adapter offers in `requestDevice()`: `timestamp-query` and `indirect-first-instance` |
| `3d/draw` | 170 (187) of 200 | 6 | it hands a pipeline its draw list; the types move to `draw-list` |
| `3d/bake-splats` | 81 of 200 | 30 | each splat's triangle, barycentric weights and blended cloth binding |
| `3d/gltf-splats` | 87 of 150 | 25 | reading the two cloth attributes and the triangle index |
| `3d/glb-write` | 114 of 200 | 20 | writing the `_CLOTH_*` attributes on meshes and splats |
| `3d/gltf-skins` | 100 of 200 | 15 | reading the `_CLOTH_*` attributes of a skinned mesh |
| `3d/figures` | 92 of 200 | 15 | carrying a figure's cloth binding to the look that draws it |
| `3d/splat-surface`, `3d/mesh-surface` | 144 (150) of 300, 121 (127) of 250 | 0 | nothing. Cloth is drawn by the looks' own figure parts, so M1's surfaces and layouts stay as they are |
| `3d/bake` | 110 of 200 | 10 | format 2 only when a binding is present, and the format 1 sentence |
| `3d/wall-fade` | 2 (28) of 120 | 40 | the fade list fed by `fade-sweep`, by owner |
| `3d/fade` (new in #409) | (9) of 120 | 20 | the fade pass re-hosted on the pipeline's post-solid hook |
| `3d/shoulder-camera` | 167 of 300 | 15 | it calls `fade-sweep` after it settles |
| `3d/orbit-camera` | 167 (170) of 250 | 6 | the same call |
| `3d/frame-hooks` | 6 (7) of 80 | 10 | hooks receive the pipeline's `targets()` |
| `core/stage` | 205 of 220 | 2 | `look?` on `Stage` |
| `shell/stage-open` | 42 of 60 | 2 | it calls `stage.look?.(name)` |
| `physics/layers` | 13 of 60 | 4 | `props` beside `world` when a built scene is loaded |
| `3d/camera-collision` | 16 of 100 | 6 | the `world` mask as the default ask |
| `3d/spring-arm` | 57 of 120 | 4 | it passes that ask |
| `3d/figure-schema` | under 120 | 0 | the default surface changes one word |
| `3d/stage` | 176 (179) of 300 | 20 | opening and switching a pipeline |
| `3d/rest` | 60 of 100 | 12 | one export line a new part |
| `worlds/environment-schema` | 114 of 200 | 0 | the default surface changes one word |
| `worlds/rest` | 26 of 80 | 2 | one export line |
| `create-automata/template-3d` | 435 of 700 | 200 | the starter's plan, one appearance and the two looks |
| `sample-3d`, every part | 285 of 1,580 | within each part | the rebuild; no part's number changes |

`scripts/` is not in a line budget, so the two base-figure scripts, the table script and `preview.ts` grow
freely. `tests/` is not either.

Rules that hold the layers:

- `build-3d` and the `author` entry may import `node:` modules. No other new part does, and none of them names
  `document`, `window` or `navigator`.
- `vintage-3d` and `modern-3d` import the 3D package and core only, and never each other.
- No new package imports `@automataframework/physics`, `@automataframework/worlds` or
  `@automataframework/extensions`. `built-world` lives in `worlds` for that reason.
- The `.` entry of `characters-3d` names no `Math.` member but `sqrt` and `floor`, as M2's play parts do.
- `examples-3d` and `sample-3d` are imported by no package.

## Units

Each unit is one pull request that can be checked alone. A unit starts when every unit it waits on is merged. A
row marked **Gate** is where a milestone pauses for the owner's preview inspection.

**Example routes come first.** A milestone stands up its example routes in or beside its first visible units, not
in its last (the owner's rule of 2026-12-20). Three words in the tables carry it:

- A unit that **stands up** a route lands that example's folder in `packages/examples-3d`, inside its 120 lines,
  built by the preview build and playable. Its pull request's first link opens that route.
- A unit that **adds to** a route shows its own work there and links there.
- The unit that **finishes** a route completes it for the gate and deletes the old fixture.

A unit that stands up a route also waits on what a built example needs: the `examples-3d` package (R1-6),
`environment build` (R2-7) and, for a route drawn in Vintage, `vintageLook3D` (R2-6). A unit that makes a layer
of the plan and shows it on a route teaches `environment build` to compile that layer, inside the `build` part's
budget. R3-7 still joins the layers: one build order, light that sees anatomy and assets, and the decals.

### R1: foundations and the real figures

| Unit | Waits on | Result |
|---|---|---|
| R1-1 | nothing | the one resolver, `beside`; `tools` in six parts; `command-packs`; the awaited command list in `main` and the MCP server; `Io.browser`; `use-the-tools` names the packs |
| R1-2 | nothing | `primaryRoute` in `scripts/preview.ts`, the fail-closed test, and "Visual craft" with its eleven points, the milestone pause and the target pictures in `REVIEW.md` |
| R1-3 | nothing | `build-3d` exists with `jpeg`, `deflate` and `pictures`, proven on code-made JPEGs under Node and Bun |
| R1-4 | R1-3 | the prepare script and the gate handle a JPEG, metres, PNG and generator names, proven on a code-made heavy figure with a JPEG |
| R1-5 | R1-4, and the owner (K2, K3) | `@automataframework/base-3d` with the two figures, `SOURCE.md` and the gate test |
| R1-6 | R1-5, R1-2 | figures default to `mesh`; the `/figure/` example with both figures replaces `/3d-figure/` |
| R1-7 | R1-1, R1-3 | `automata inspect` and `inspect compare` with the flicker number; the `inspect-before-showing` skill |
| R1-8 | #409 | the `props` layer beside `world`; cameras sweep `world` only; `fade-sweep` in the shoulder and orbit cameras |
| R1-9 | #409 | `backend-native`, `draw-list`, `frame-pipeline` with its three targets, `Stage.look?`, `?look=`, with the looks that exist; #409's fade pass re-hosted on the post-solid hook |
| **Gate R1** | R1-5 to R1-9 | the owner looks at both figures on `/figure/`, as a mesh and as splats |

### R2: the sector shell and the Vintage look

| Unit | Waits on | Result |
|---|---|---|
| R2-1 | R1-1, R1-3 | the `sectors3D` plan: schema, geometry, compile, check; `environment check` |
| R2-2 | R2-1, R1-8 | surfaces with their lightmap UV set, colliders, the nav graph; `built-world` and `built-scene` read them |
| R2-3 | R2-2 | sky visibility, bent normals, the path trace, probes; `light-field`; `environment light` |
| R2-4 | R1-9, and the owner (K24) | Vintage's materials with `glow`, geometry, scene and figure shaders, glass and filtered textures, on the native grid |
| R2-5 | R2-3, R2-4 | Vintage's point lights, the sun's shadow and contact pools |
| R2-6 | R2-5, R2-7, R1-6 | Vintage's atmosphere and grade, the display stage with its soft bloom, and the three options that are off by default: the silhouette edge, the palette pass with its anchored dither and the display mask; `vintageLook3D`; stands up the live `/looks/` example (`packages/examples-3d/looks`, 120 lines or fewer) on one built scene, so this unit and every later `vintage-3d` pull request link `/looks/` first, with no marker sending them to `/figure/` |
| R2-7 | R2-2, R2-3 | `environment build`, the manifest with relative paths and the made-file checks; `public/built/` ignored and built in the preview build inside its time budget; the Playwright `globalSetup` and its test bake profile |
| R2-8 | R2-6, R2-7, R1-7 | inspection works on a built plan in Vintage |
| R2-9 | R2-8, R1-6 | stands up the `/sectors/` example, finishes `/looks/` for the gate and retires the old `/3d/` and `/beautify/` fixtures |
| **Gate R2** | R2-9 | the owner looks at `/sectors/` and `/looks/` in all five atmospheres |

### R3: anatomy, props and selective splats

| Unit | Waits on | Result |
|---|---|---|
| R3-1 | R2-1 | expressions, primitives, the builder and blueprints; stands up `/world/` as the harbour's sector plan with its portals, nav graph and walker, which needs nothing new from R3, so the milestone has a live route from its first unit |
| R3-2 | R3-1, R2-2 | snapping, the first kits, `anatomy.glb`, the audit; `anatomy list` and `anatomy audit`; the plan's `decals`; adds the first kits to `/world/`'s edges and stands up `/camera/` and `/orbit/` with their posts and railings |
| R3-3 | R1-3, R1-8 | `asset prepare` for models: read, clean, normalise, textures, collision and the stated camera layer; manifests and `SOURCE.md` rows; stands up `/props/` with the first prepared model and its collision shape |
| R3-4 | R3-3 | levels of detail, the 16-view impostor and its far card, the budgets; `asset inspect` and `asset budget`; adds the levels, the far card and the budgets to `/props/` |
| R3-5 | R3-4, R2-2 | placements; `asset place` and `asset list`; stands up `/physics/` with placed crates and barrels in a sector room |
| R3-6 | R2-2 | `splats scatter` and the rule that only soft things are splats |
| R3-7 | R3-2, R3-5, R3-6, R2-7, R3-10 | `environment build` compiles all four layers and the decals, light sees anatomy and assets, and Vintage draws decals and signs; adds the trees with their splat canopies to `/camera/` and moves the five R3 routes to the full build |
| R3-8 | R3-7 | the three environment skills (`build-an-environment`, `dress-with-anatomy`, `prepare-a-prop`), in both starters |
| R3-9 | R3-7, R2-9 | finishes `/world/`, `/camera/`, `/orbit/`, `/props/` and `/physics/` for the gate and deletes their old fixtures |
| R3-10 | R3-3 | `asset prepare` for pictures: the eight classes, the four rules, the Vintage copy; the platform decode |
| R3-11 | R3-3 | `asset prepare` for sounds: the five classes, loudness, trim, mono and stereo, loops, budgets |
| R3-12 | R3-10, R3-11 | `asset brief`; the storage rules in `automata check` and in `tests/no-content.test.ts`, which now lists files with `git ls-files`; the three asset skills |
| **Gate R3** | R3-9, R3-12 | the owner walks `/world/` and `/camera/` and checks that no prop pulls the camera in |

### R4: characters

| Unit | Waits on | Result |
|---|---|---|
| R4-1 | R1-5 | the `appearance3D` schema, limits, defaults and validation; `figure limits` and `figure check` |
| R4-2 | R4-1 | body and face shape on the base mesh |
| R4-3 | R4-2 | the garment's fit, cloth binding and pattern, hair, and the atlas |
| R4-4 | R4-3 | `authorFigure3D`, the record and the mark; `figure author` and `figure record`; opt-in splats by `automata bake`; adds the two authored characters to `/figure/` |
| R4-5 | R1-5 | the motion intent, gait, body motion, hands, faces and actions as one `PoseLayer3D`; `figure pose`; stands up `/pose/` and `/capsule/`, walked by the base figures |
| R4-6 | R4-5 | `LivePair3D`, `Troupe3D` and speech; stands up `/troupe/` with the handoff and the ensemble on the base figures |
| R4-7 | R4-4, R4-5 | XPBD cloth and secondary motion, drawn under Vintage on a mesh and on splats (`figure-splats`); the bake's format 2; adds cloth to the authored characters on `/figure/` |
| R4-8 | R4-6, R4-7, R3-9 | authored characters with their cloth walk `/pose/`, `/capsule/` and `/troupe/`; finishes those three and `/figure/` for the gate and deletes the old `/pose/` and `/capsule/` fixtures |
| R4-9 | R4-8 | the two character skills, in both starters |
| **Gate R4** | R4-8 | the owner looks at two authored characters walking, reaching and handing off |

### R5: Modern Mode, every example and Lantern Yard

| Unit | Waits on | Result |
|---|---|---|
| R5-1 | R1-9, R2-3 | Phase 1a: the render graph, targets, the tier table, dynamic resolution, timing, PBR, skinned figures and splat figures with cloth, lightmaps and irradiance volumes; stands up the live `/modern/` example (`packages/examples-3d/modern`, 120 lines or fewer) with its first station, so every Modern pull request from Phase 1 to Phase 8 links `/modern/` first |
| R5-2 | R5-1 | Phase 1b: image and sky light, the sun, cascaded shadows, clustered and forward lights |
| R5-3 | R5-2 | Phase 1c: height fog, water, exposure, tone mapping, bloom, motion vectors, temporal anti-aliasing, FXAA, ambient occlusion |
| R5-4 | R5-3, R2-7 | lightmaps in `environment light`; `automata measure` |
| R5-5 | R5-4 | `modernLook3D`, the live toggle in every example, the `choose-a-look` skill |
| R5-6 | R5-5, R4-8 | adds Modern and the look toggle to `/looks/`; finishes `/modern/` for Phase 1 with both looks and the tier switch; the starter rebuilt |
| R5-7 | R5-6, and the owner (K12, K24) | Lantern Yard rebuilt |
| R5-8 | R5-7 | every old fixture route, M1's flat look as an example look and its callers removed; the feature map updated |
| R5-9 | R5-7, and the owner (K17) | the Phase 1 measurement on a real iPhone Pro Max and a real iPhone SE; the `measure-on-a-phone` skill |
| **Gate R5, Phase 1** | R5-8, R5-9 | the owner plays Lantern Yard in both looks and sees the measurements |
| M4A.0 | Gate A of the [framework refactor](2026-12-22-framework-architectural-refactor-design.md), and the owner (new target pictures and texture clearance) | Added on 2026-12-22. It deletes the four Gate A shims, which are `Material3D.retro`, `Material3D.physical`, `Light3D.retro`, and the retired display field of `LookSettings3D` with the combined CRT and LCD part of `reconstruction/shaders.ts`. It deletes both procedural texture generators for shared prepared textures. The owner approves target pictures for both presets and for the mixes of settings (K24). The flat settings and every preset are the refactor's, landed before Gate A. It merges before M5.0. [M4A.0](#m4a0-one-renderer-presets-only) holds it |
| R5-10 | After the [framework refactor](2026-12-22-framework-architectural-refactor-design.md) and owner approval at Gate A. The owner’s 2026-12-22 decision removes Lantern Yard (R5-7) and Gate R5, Phase 1 as prerequisites for Modern Phases 2–8 (R5-10–R5-16). The owner still confirms each phase’s budget (K20) and reviews its measurements at a separate gate. The 2026-12-22 amendment adds M4A.0 as a prerequisite. | Phase 2: atmosphere and weather, with localized `FogVolume` shapes and custom volumetric fog shaders |
| R5-11 | R5-10 | Phase 3: reflections and real-time global illumination, with floating-point `.hdr` and `.exr` environment maps filtered at run time for split-sum image-based light, bicubic lightmap filtering and tinted baked shadows |
| R5-12 | R5-11 | Phase 4: geometry at scale and foliage. **After Gate A (2026-12-22):** without distant billboarding at run time. The owner excluded impostor card swaps at a distance |
| R5-13 | R5-12 | Phase 5: materials and decals, with per-material `nextPass` stacking and its optional `grow`, and the Phase 5 users of the refactor's `stencil`, `globalUniforms`, `instanceUniforms` and `warmPipelines` |
| R5-14 | R5-13 | Phase 6: lights and shadows |
| R5-15 | R5-14 | Phase 7: post and the camera, with per-camera and per-volume `atmosphere3D` and physical-camera overrides that blend smoothly, chromatic aberration as a configurable opt-in that is off by default and off under Less motion, and the choice of whether a preset turns on `deband` of the refactor's `grade` |
| R5-16 | R5-15 | Phase 8: effects, characters, tracing and sound, with presentation-only GPU compute particle trails, depth and heightmap collision, sub-emitters and attractors; the `physicalBone` ragdoll blend on the refactor's `modifiers` list, whose other kinds (`twoBoneIK`, `lookAt`, `aim`, `fabrikIK`, `splineIK`, `springBone`, `boneConstraint` and `retarget`) the refactor and M4A.1 solve; bus effects, HRTF panning, wall occlusion, reverb and Doppler on the refactor's `audioBusLayout` and its four sound sources; and walkers that cross a `navigationLink3D` and steer round a `navigationObstacle3D` by RVO, where M4A has not added it |

Each of R5-2 to R5-4 adds its stations to `/modern/`, which R5-1 stood up, and links there.

Each of R5-10 to R5-16 ends at its own owner gate with the phase's measurement, adds a station to `/modern/`, and
may be split into one pull request a part. Each opens only after its budget note is confirmed against the
measurements so far (K20).
A phase's 2026-12-22 additions are part of its unit and of its budget note.

**What runs beside what.** R1-1, R1-2 and R1-3 start together. R1-8 and R1-9 start as soon as #409 is merged.
R2-4 waits only on R1-9 and its target pictures, so the Vintage shaders are built beside the sector compiler.
R2-6 stands up `/looks/` on a built scene, so it also waits on R2-7 and R1-6, and both are merged. R3-1 to R3-2,
R3-3 to R3-5 and R3-6 are three lines of work side by side, and R3-10 and R3-11 run beside each other once R3-3
is in. The first two lines have a route from their first units: `/world/` in R3-1, `/camera/` and `/orbit/` in
R3-2, `/props/` in R3-3 and `/physics/` in R3-5. R3-6 writes files only, because a canopy sits on a tree that
R3-5 places, so R3-7 is the first unit to draw splats, on `/camera/`. R4-1 to R4-4 (the compiler) and R4-5 to
R4-6 (the runtime) wait only on R1-5, so characters may start as soon as the figures land. Their routes add only
what a built example needs, and all of that merges before Gate R2. The seven paused pull requests resume at once
and wait on nothing here. **#409 lands before R1-8 and
R1-9**, which build on its `webgpu-pipeline` and `fade` parts and on its edits to the backends, `stage` and
`draw`. Nothing in the reset edits those files until it is in.

## Verification criteria

Each is a test or a measured number. "Node" is `bun test`. "Browser" is Playwright on software WebGL2 and, where
marked both, software WebGPU. Browser tests read targets as numbers; none takes a screenshot of a canvas.
"Device" is a real phone in the unit's report, or the words "not measured".

**R1, foundations and the real figures**

- **RST-1.** Node: `bun scripts/check-line-budgets.ts` prints six rows for `tools` that add up to 3,000, a
  `command-packs` row, and no row with a larger budget than on the base commit. Every later unit repeats this
  check on its own base.
- **RST-2.** Node: with a pack beside the game, the command list and the MCP tool list both gain exactly its
  commands, each named `<group> <verb>` and `<group>_<verb>`. Without it, both lists are unchanged and
  `automata environment build` says which package to add.
- **RST-3.** Node: `jpeg` decodes code-made baseline JPEGs with 4:4:4 and 4:2:0 sampling and with restart
  markers to committed pixels. Two runs and two machines give the same bytes. A progressive, a 12-bit and an
  arithmetic-coded file are each refused in one sentence.
- **RST-4.** Node: the prepare script turns a code-made 87-joint figure with a 4,096 JPEG, one unit tall, with
  generator metadata and a generator-named material, into a file the gate passes: 63 joints, `root` folded into
  `pelvis`, a 2,048 PNG, a gutter painted eight layers deep, the given height in metres, no metadata. Every
  point's skinned place in the rest pose is the same before and after, times the scale, within `1 / 65536`.
- **RST-5.** Node: run twice, the prepare script writes the same bytes. It reads and writes only the two paths
  it is given.
- **RST-6.** Node: the gate prints one sentence and exits 1 for each of: a JPEG image; a figure 0.9995 units
  tall; a generator's name in a material; any `extras`; a `generator`; and each failure M2's BASE-1 lists.
- **RST-7.** Node: `packages/base-3d/tests/gate.test.ts` passes both committed figures, and `SOURCE.md` lists
  each file's sha256, which the test compares.
- **RST-8.** Owner: `SOURCE.md` quotes the owner's written clearance with its date and says the figures were
  made with an AI 3D generator. The pull request shows both figures as a mesh and as splats on a phone, a tablet
  and a computer. The unit does not merge without both.
- **RST-9.** Node: the diff of R1-5 touches no file under `packages/3d/src` or `packages/tools/src`.
- **RST-10.** Node: `packages/base-3d` unpacked is under 24 MB, and the unit's report names each file's size.
- **RST-11.** Node and browser: a figure file with no `surface` draws as a mesh. Changing only that word to
  `splat` draws the bake. M2's FIG-25 passes with the default turned round.
- **RST-12.** Node: `automata inspect` on the `/figure/` example writes, for each station, a native PNG, a
  whole-number copy no longer than 1,920, and an `inspect.json` with every number the design lists. Run twice it
  writes the same numbers.
- **RST-13.** Browser, both backends: with a post, a railing and a tree trunk on the `props` layer between the
  camera and the player, the spring arm's length does not change. With a wall there, it shortens. The capsule is
  stopped by all four.
- **RST-14.** Browser: `stage.look('plain')` then `stage.look('automata')` switches the picture on the next
  frame, and the game's state hash is the same before and after.

**R2, the sector shell and the Vintage look**

- **RST-15.** Node: the schema accepts the plan in this spec and refuses, each with its line and a fix: an
  unknown field, a `format` of 2, a loop with two points, a clockwise loop, a hole outside its loop.
- **RST-16.** Node: the compiler refuses, in one sentence each: a self-crossing loop, an opening not on a shared
  wall, a walkable sector too low for the capsule, a `reach` sector with no route from `start`, two overlapping
  sectors.
- **RST-17.** Node: a wall with a door and a window is split into the spans the design names, with no triangle
  inside an opening; floor and ceiling triangles cover each loop less its holes exactly, by area within
  `1 / 65536`; a sloped floor's heights match the slope at every vertex.
- **RST-18.** Node: `environment build` twice, in one process and in two, writes the same bytes for every file.
  The manifest holds no time, no machine name and no absolute path: every path in it is relative to the game's
  root, with forward slashes. A test builds one plan in two folders of different names and depths and compares
  every byte. CI runs it on Linux, and the report names a second machine.
- **RST-19.** Node: `built-world` turns `world.json` and `colliders.json` into bodies on the `world` layer and
  into paths. An M3 walker walks from `start` to every `reach` sector through the portals. M3's world-play tests
  pass on a built world.
- **RST-20.** Node: sky visibility is 1 in the open, 0 under a closed ceiling, and between the two under a roof
  opening and beside a window, each within 8 of 255 of a committed number. A probe in a lit room is brighter than
  one in a closed room.
- **RST-21.** Node: `automata check` says the right sentence when a built file is missing, when the plan changed
  after the build, and when one byte of a built file was changed by hand. After a build it says none.
- **RST-22.** Browser, both backends: Vintage draws the `/sectors/` hall on a 640 × 360 native grid in landscape
  and 360 × 640 in portrait. With the default, `palette: 'off'`, the frame is true PS2- and PSP-era naturalistic
  colour with bilinear filtering: it holds colours outside the 64 and no ordered dither. With
  `palette: 'resurrect64'`, every pixel of the frame after the palette pass is one of the 64 Resurrect 64
  colours. WebGL2 and WebGPU agree off edge pixels, with the palette off and on.
- **RST-23.** Browser: a 33rd point light is not drawn and the 32 nearest are. The fragment stage declares at
  most 224 uniform vectors (a Node test counts them). No WebGL2 extension is turned on.
- **RST-24.** Browser: with the sun low, a column's cast shadow lies along the sun's direction on the floor
  within 2 pixels, and it moves when the sun key changes.
- **RST-25.** Browser: each of `day`, `dusk`, `night`, `rain` and `fog` changes the frame's mean value and hue
  in the direction a committed table says, and `rain` darkens the floor.
- **RST-26.** Browser: with the optional display mask off and `palette` on, each native pixel is a whole block of display
  pixels, scaled by crisp whole-number nearest pixels, and every display pixel is a palette colour. With
  the optional display mask on, the picture's mean colour is within 4 of 255 of the same frame with it off.
  **After Gate A (2026-12-22).** M4A.0 takes the optional display mask and the combined CRT and LCD part of the
  reconstruction shaders out of this repository before M5.0, and this criterion's second sentence goes with
  them. Vintage's display stage stays. The public `crtFilter` and `lcdFilter` are tested under A-25 of the
  framework refactor.

**R3, anatomy, props and selective splats**

- **RST-27.** Node: `automata check` fails in one sentence on an asset larger than 3 metres in every direction
  whose `camera` is not stated, and on a `structure` with none. Stating either layer clears it.
- **RST-28.** Node: a `window-frame` on an opening 1.2 by 1.5 metres and on one 2.7 by 1.9 fits each to within
  1 mm, from the same entry. Moving the opening moves the frame with no edit to the anatomy list.
- **RST-29.** Node: the `sectors3D` schema refuses `surface` on a sector, an opening and an anatomy entry, and
  on an asset of any class but `foliage` and `soft`. An `environment3D` piece with no `surface` draws as a mesh.
- **RST-30.** Node: the audit finds a planted coplanar pair, an overlap, an open edge and a part at twice the
  texel density, each in one sentence naming the entry. Every first kit passes it at its least, neutral and most
  parameters.
- **RST-31.** Node: `asset prepare` on a code-made source with a generator name, `extras`, `z` up, centimetres,
  an off-centre pivot and a 4,096 JPEG writes an asset in metres, `y` up, pivot on the ground, with two levels of
  detail inside the class budget, an impostor, a collision fit, PNG textures at the class size and no metadata.
  Run twice it writes the same bytes.
- **RST-32.** Node: the simplified levels stay within 2 in 100 of the source's bounding size and keep every UV
  seam closed; the collision fit holds every vertex and is no more than 15 in 100 larger than the tightest box.
  An asset over its class budget is refused with both numbers.
- **RST-33.** Node: `splats scatter` twice gives the same bytes; a canopy's points lie within its radius of the
  tree's boughs; no splat lies inside a wall or below a floor.
- **RST-34.** Device and browser: on `/camera/` and on `/orbit/`, a recorded walk past every post, railing and
  tree never changes the camera's distance by more than the spring arm's own smoothing: props never pull the
  camera in. The same walk into a wall does. **And** at each frame where a prop lies between the camera and the
  player, that prop's owner is in the fade list and its owner pixels are dithered, and it leaves the list
  within the fade's time once it is clear. A Node test of `fade-sweep` proves its hits never reach the
  collision sweep's result.

**R4, characters**

- **RST-35.** Node: the recipe in this spec is accepted. Each of these is refused with its line: an unknown
  field, a missing field, `height` outside its limits, two sections out of order, fewer than three sections, a
  colour outside the 64 in a recipe that says `"colours": "automata"` (the sentence names the nearest of the 64),
  a guide with one point. The same colour is accepted under the default, `"colours": "custom"`. Nothing is
  clamped.
- **RST-36.** Node and browser: the procedural layer, given a committed intent for 240 ticks, writes the same
  pose numbers in JavaScriptCore and in every browser the projects run, compared with `Object.is` against a
  committed list. The `.` entry names no `Math.` member but `sqrt` and `floor`.
- **RST-37.** Node: `authorFigure3D` twice gives the same bytes. Its output has the base's 63 joints, at most
  four weights a vertex adding up to 1, one material and one atlas. The record's hashes match the base and the
  recipe.
- **RST-38.** Node: at neutral controls the body's vertices are the base's, to the bit. `height` 174 makes the
  figure 1.74 metres tall within 1 mm. At each section the garment lies outside the body by its ease, within
  1 mm, and never inside it at 2,000 sampled points in the rest pose and in ten committed poses.
- **RST-39.** Node: a recorded play replays to the same hash at every tick with cloth on, with cloth off, and
  with the cloth reset every 60 ticks. No cloth or secondary value is in `state.game` (a test walks the state).
- **RST-40.** Node: on a flat floor at walking speed, a planted foot moves less than 5 mm while it is down. On a
  slope and on stairs from a built plan, both feet reach the ground within 10 mm and the hips never sink below
  the legs' reach.
- **RST-41.** Node: `LivePair3D`'s handoff brings both hands within 10 mm of the shared grip on the contact
  tick, and no hand capsule is inside the other figure's body on any tick. Seeking to a tick by stepping gives
  the same state as playing to it.
- **RST-42.** Node: `Troupe3D` runs four actors through a committed script; each reaches each waypoint on its
  tick within 20 mm, and the state's hash at the end equals a committed hash. A speech cue of 0.8 at tick 120
  opens the mouth to 0.8 on tick 120 with sound muted.
- **RST-43.** Browser, both backends: under `vintageLook3D`, and under `modernLook3D` once R5-1 is in, the cloth's
  offsets reach a mesh and a splat figure through the look's own buffers made with `native()`; with every offset
  zero the frame equals the frame with cloth off. Under the plain look the same figure draws with no cloth, and
  `mesh-surface` and `splat-surface` are unchanged files. WebGL2 turns on no extension. The lattice never exceeds 256
  particles.
- **RST-44.** Node: `automata bake` on an authored figure writes its splats, and M2's BAKE-16 passes on it: every
  splat follows its triangle through ten committed poses within `1 / 65536`.

**R5, the two looks together and Modern Mode**

- **RST-45.** Node: no file of `vintage-3d` imports `modern-3d` and none of `modern-3d` imports `vintage-3d`. A
  game that hands in only one look bundles none of the other (the test reads the bundle's module list).
- **RST-46.** Node and browser: Lantern Yard's recorded play gives the same hash at every tick in Vintage at
  Low, in Modern at Low, Medium and High, and with the look switched every 30 ticks. `state.game` holds no look,
  tier, exposure or history value.
- **RST-47.** Browser: switching the look keeps the camera, the scene and every entity, takes effect by the next
  frame, and frees the old pipeline's GPU memory (the backend's own count returns to within 1 MB of a fresh
  open).
- **RST-48.** Node, and browser on WebGPU: a test builds the render graph for each tier with every feature that
  has shipped turned on in its worst allowed combination, and asserts the exact active set, by name and count,
  with a colour copy counted as a pass and shadow passes counted apart. The set for a phase names only what that
  phase and the ones before it deliver. **At Phase 1:**
  - **Low:** forward; present; one hook pass. 3 passes at half size or more, 0 smaller, 0 compute groups, and 1
    shadow cascade.
  - **Medium:** forward; the colour copy; clear things and water; temporal anti-aliasing; composite; one hook
    pass. 6. Smaller: bloom at 3 levels, 6 passes; exposure, 1. 7. Compute: light clusters. 1. Shadows: 2
    cascades.
  - **High:** forward; ambient occlusion at half size; the colour copy; clear things and water; temporal
    anti-aliasing; composite; the fade hook; the photo hook. 8. Smaller: bloom at 4 levels, 8 passes, with the
    exposure histogram inside it; occlusion blur, 2. 10. Compute: light clusters. 1. Shadows: 3 cascades.

  **Each later phase adds only these, and the test's list grows with it:** Phase 2, god rays at Medium (8
  smaller) and the sky's lookup tables as Medium's second compute group (2 compute at Medium), cloud apply at High (11 smaller), and the one volumes group with the sky's tables (2 compute at
  High). Phase 3, the reflections pass (9) and its resolve (12 smaller), the single-pass depth pyramid and probe
  global illumination (4 compute). Phase 4, culling (5 compute). Phase 6, contact shadows inside the occlusion
  pass, and the 1 local shadow atlas at High. Phase 7, temporal upscale in place of temporal anti-aliasing,
  flare inside the bloom chain, and one shot effect sharing the photo hook's slot, with one pass left spare
  (10). Phase 8, particles (6 compute). That ends at the table's High row: 10, 12 and 6.

  The test also asserts each exclusion: no screen-space global illumination and no screen-space subsurface pass
  below Ultra; never both depth reflections and a planar reflection; no pass or compute group that updates a
  reflection probe; no depth of field or motion blur outside a photo or cutscene shot at High, never both at
  once, and motion blur as one gather pass with no tile pass; and at Low and Medium, no fade pass in a frame
  where photo mode is on. It fails when a pass is added that the list does not name.

  **Amended 2026-12-22.** Before Gate A, the framework refactor (A-24a, A-24b) makes `ultra` the fourth
  starting preset, and makes these sets the sets of each quality preset with no override, as its
  `qualityPresets3D` holds them. M4A.0 changes none.
  The counts above for Phases 2 to 8 are planned estimates. When a phase opens, its budget note (K20)
  updates them and names the passes of that phase's 2026-12-22 additions.
- **RST-49.** Browser, WebGPU: the forward pass at Medium and above begins once and writes its three targets;
  no pass loads a target it then clears; depth is stored only at tiers that read it (the test reads each pass's
  load and store operations).
- **RST-50.** Browser, WebGL2: Modern opens at the Low set in `rgba8unorm`, turns on no extension, and draws the
  Phase 1 scene with lightmaps, irradiance, one shadow cascade, four lights, fog and water.
- **RST-51.** Browser, both backends: a white sphere of roughness 0.5 under one light matches a committed
  reference within 2 of 255 at five angles; energy is kept within 2 in 100 from roughness 0.1 to 1.
- **RST-52.** Browser: a figure walking from a lit sector into a dark one darkens with the irradiance probes
  along the way, at every tier, with no real-time light on.
- **RST-53.** Browser: dynamic resolution lowers the scale when a planted slow pass makes the frame late, raises
  it when the pass is removed, and never leaves the tier's range. The fallback order runs to Vintage and is said
  once.
- **RST-54.** Node: the tier table holds every row of the capability matrix for Phase 1, and a test fails when a
  feature has no value at a tier.
- **RST-55.** Device: on the newest iPhone Pro Max in Safari at High, the Phase 1 gate passes every row of the
  measurement table on Lantern Yard and on `/modern/`. The report shows the file.
- **RST-56.** Device: on the newest iPhone SE in Safari at Low, the same.
- **RST-57.** Device: Vintage passes the same table on the iPhone SE.
- **RST-58.** Device: at each tier the peak texture memory and all GPU memory the backend counts are inside the
  tier table, and the tab is never reloaded in the 10 minute run.
- **RST-59.** Device, for each of Phases 2 to 8: before the phase opens, its budget note is confirmed against
  the measurements so far (K20). With the phase's features on at the tiers the matrix gives, the measurement
  table passes again on both phones, the phase's own picture test passes in a browser, and RST-48's exact sets
  still hold with the phase's passes named in them.
  **After Gate A (2026-12-22).** The budget note also names the phase's 2026-12-22 additions and a picture
  test for each. It updates the phase's pass-count tables and RST-48's lists before the phase opens. Each
  measurement is taken on a quality preset with no override.
- **RST-60.** Browser: with Less motion on, motion blur, flare and screen shake are off under Modern and the
  display mask's flicker is off under Vintage.
  **After Gate A (2026-12-22).** The display mask clause goes with M4A.0. From R5-15, chromatic aberration
  is off with Less motion on, whatever its setting says.
- **RST-61.** Browser: a sound behind a wall is quieter and duller than the same sound in the open; a sector's
  reverb tail is longer in a larger room; a footstep on wood and on stone picks different sounds. Every sound
  file under `packages/` is a prepared, cleared asset (RST-84).

**Examples, previews and discipline**

- **RST-62.** Node: `primaryRoute` gives `/looks/` for a change under `packages/vintage-3d/`, `/sample-3d/` for
  one under `packages/sample-3d/`, the folder's route for one under `packages/examples-3d/<name>/`, the marker's
  route when the text has one, and `/` for a change with no 3D file.
- **RST-63.** Node: a test lists every 3D package and example folder and fails when one has no route. With a 3D
  change that resolves to `/`, the preview job fails with the sentence.
- **RST-64.** Node: `headline` and `bodyWithLink` put the primary route's link first, in the comment and atop
  the pull request's text, and keep the `<!-- automata-preview-link -->` line.
- **RST-65.** Node: `REVIEW.md` has the "Visual craft" section with its eleven points, the milestone pause and
  the rule that a target picture comes first, and a test that reads it fails if a point is removed.
- **RST-66.** Node: `node scripts/preview.ts build <folder>` writes every route of the examples table, each made
  by running the commands on its recipes in that build. No old route is written after R5-8.
- **RST-67.** Browser: every example and Lantern Yard locks the pointer on a canvas click, releases it on
  Escape, and looks by touch drag, through the one reader. A search finds no `requestPointerLock` outside it.
- **RST-68.** Browser: every example loads, draws a figure owner pixel and a wall owner pixel where it has both,
  and answers its one main action by touch, keys and a pad.
- **RST-69.** Node: every skill of the inventory is in `packages/tools/skills/` and in both starters, twice
  each, and `automata check --fix` puts a changed copy back.
- **RST-70.** Agent: a fresh agent given only the starter and the sentence "make a small courtyard with a
  fountain and a guard" produces a plan, a character, a build and an inspection folder with no editor and no
  human step. The owner approves each paid run.
- **RST-71.** Node: no file under `packages/examples-3d`, `packages/sample-3d` or `packages/create-automata`
  names the test figure or imports from a `tests/` folder, and no built example holds a figure with fewer than
  63 joints.
- **RST-72.** Owner: each milestone gate shows the direct links and the inspection pictures, and the next
  milestone's first merge is after the owner's go.
- **RST-73.** Lantern Yard, browser and device: the game is won from a cold start by touch on a small phone, in
  both looks; the keeper and the watchman are the two base figures with their recipes; every prop is prepared or
  made by a kit; the only splats are canopies, ivy, mist and the vista.
- **RST-74.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the
  reached browser tests pass on every unit. Each unit's report says what a real device showed, or "not measured".

**External assets**

- **RST-75.** Node: a prepared `.glb`, PNG and WAV each hold only allowlisted content. A source carrying EXIF,
  XMP, a C2PA manifest, an ID3 tag, a generator name, an AI-content block, a comment and a thumbnail comes out
  with none of them, and a byte search of each output for each planted string finds nothing.
- **RST-76.** Node: each picture class accepts its own code-made picture and refuses, in one sentence with the
  fix: a 1,000 by 1,000 picture without `--fit`; one over its cap; an `albedo` with alpha; a `normal` that is not
  unit length; a `normal` marked sRGB; an `orm` whose three channels are the same; a `decal` with no clear
  texel. With `--fit` the 1,000 picture comes out 512.
- **RST-77.** Node: `--tiling` passes a code-made tile and refuses the same tile shifted by half with a hard
  edge, naming the edge. `--vintage` writes a copy pre-filtered to Vintage's texel density with its colours not
  quantised. With `--palette` as well, every texel of the copy is one of the 64 Resurrect 64 colours, dithered.
  Two runs of each give the same bytes.
- **RST-78.** Node: an `emitter` prepared from a stereo source is mono; one whose sides cancel is refused. An
  `ambience` is stereo. Each comes out at its class's rate as 16-bit PCM.
- **RST-79.** Node: a code-made tone at -6 LUFS comes out within 0.5 of its class's target, with a true peak of
  -1 dBFS or under and no clipped sample. Half a second of silence at each end is cut to 5 ms and a 2 ms fade.
  A sound over its class's length or size is refused with both numbers.
- **RST-80.** Node: `--loop` passes a tone whose end meets its start and refuses one that clicks. With
  `--crossfade 50` the clicking one passes, its length is unchanged and its seam step is inside the limit.
- **RST-81.** Node: PNG, baseline JPEG and WAV sources give the same prepared bytes in two processes. A WebP,
  a progressive JPEG, an MP3 and an Ogg source each prepare through the platform decode, the manifest names its
  version, and `automata check` holds each by its output hashes. Without a browser the sentence says how to get
  one, and nothing is written.
- **RST-82.** Node: `automata asset brief` for each class writes Markdown and JSON with the intake path, the
  class's rules and the exact `then` commands. A test searches every brief, every skill and every new package's
  source and built output for a list of vendor and tool names the test keeps, and for the words `apiKey` and
  `sdk`, and finds none. Running a brief's `then` commands on a code-made export passes `automata check`.
- **RST-83.** Node: in a game, `automata check` fails, each in one sentence, on: a file under `public/models/`,
  `public/textures/` or `public/sounds/` no manifest lists; a prepared file changed by one byte; an asset with
  no clearance; an asset over its budget. An intake file changed after its asset was prepared fails too, but
  only when that intake file is on this machine. Where it is absent, as on a fresh clone and in CI, the check
  holds the prepared files to their manifest and passes. `intake/` and `public/built/` are in both starters'
  `gitignore`.
- **RST-84.** Node: `tests/no-content.test.ts` passes a prepared, listed, stripped, cleared file in each allowed
  folder, and fails on each of: the same file with an `extras` field, a text chunk or an ID3 chunk added; a file
  with no `SOURCE.md` row; a row with no clearance; a `.jpg`, `.webp`, `.mp3` or `.ogg` anywhere under
  `packages/`; a folder named `intake`; a prepared file outside the allowed folders. Each failure says which
  rule failed. The test lists files with `git ls-files`, not by walking the disk, so an ignored `intake/` or
  `public/built/` on a developer's machine neither fails it nor hides anything, and a tracked file under either
  fails it.

**Added by the design review**

- **RST-85.** Node and browser: the test that fails on `getExtension` covers `vintage-3d` and `modern-3d` as it
  covers the 3D package. `native()` returns the WebGPU device and context on one backend and the WebGL2 context
  on the other. Under each look and each backend, `targets()` gives colour, depth and an `r16uint` owner
  target, and a figure pixel and a wall pixel read back their owners. A buffer made through `native()` and
  accounted raises the backend's byte count by its size, and freeing it lowers it.
- **RST-86.** Node and browser: no file under `public/built/` or `intake/` is tracked by git anywhere in the
  repository. `scripts/preview.ts build` makes every example's built files, and the job fails when that takes
  more than 6 minutes on the CI runner. Browser tests get theirs from a Playwright `globalSetup` wired in
  `playwright.config.ts`, with no edit under `.github/`. It runs once for each Playwright invocation, so twice
  a shard, builds only the examples the given test list opens, skips an example whose built files match its
  manifest, uses the fixed test bake profile, and writes the same bytes on two runs. It fails over 60 seconds a
  run, so a shard spends 120 seconds at most. A cold local run of every example is measured against the same 60
  seconds, and a second run builds nothing. The unit's report gives the times.
  If the way out is taken, the tracked file is
  `public/light/light.bin` with its manifest, and nothing else is tracked there.
- **RST-87.** Node and browser: no two lightmap charts overlap, every chart has its two-texel gutter, and the
  atlas is the same bytes on two machines. On `/sectors/`, a crate against a lit wall and the wall beside it
  differ in brightness by less than 10 in 100 at four stations.
- **RST-88.** Node and browser: `automata bake` writes format 1, with the bytes it writes today, for a figure
  with no cloth binding, the two base figures among them, and format 2 only for a figure that has one. For one
  clothed recipe, drawn through `vintageLook3D` and `modernLook3D` with buffers made by `native()`, the cloth
  offset of each splat equals the offset blended from its source triangle's vertices within `1 / 65536` through
  ten committed poses, and the mesh figure and the splat figure cover the same owner pixels within 2 in 100. A
  format 1 bake of a figure with a garment fails `automata check` with the sentence above, and still draws.
- **RST-89.** Browser, both backends, Vintage: a `glow` material at night is brighter than its lit neighbour; a
  decal's pixels lie on its wall and carry the wall's owner; a figure behind glass is tinted and a figure in
  front is not; with the optional `edges` on, a figure's edge pixels against a wall are darkened one step, and
  with the default, `edges: false`, no hard one-pixel outline is drawn; and the flicker number is 0 with the
  camera still and under 2 in 100 on the slide, on `/looks/` in all five atmospheres.
- **RST-90.** Node: one function finds a package beside a game, and the three checks and `command-packs` call
  it. The command line and the MCP server list the same commands, packs included, and both await the list once.
  With no browser installed, `inspect`, `measure` and the platform decode each fail in one sentence that says
  how to install one. `build-3d` imports nothing from `tools` or the browser library.
- **RST-91.** Node: the JPEG decoder gives the same bytes under Node and Bun for code-made greyscale, 4:4:4,
  4:2:2 and 4:2:0 files, and refuses CMYK, YCCK and progressive files with the fix. A PNG written under Node
  and under Bun is the same bytes. A prepared base figure in its rest pose is 1.76 or 1.64 metres from its
  lowest to its highest skinned vertex, has no outer armature node, and skins to the same shape as the source
  scaled, within `1 / 65536`.
- **RST-92.** Node: with a stubbed fetch, `primaryRoute` pages through `pulls/{pr}/files` and picks the route; a
  failed fetch fails in one sentence. The unit's diff holds no file under `.github/`.
- **RST-93.** Owner: the three target pictures for `/looks/`, at 640 × 360, are approved before R2-4's first
  commit, as they were on 2026-12-20, and the three for Lantern Yard before R5-7's. Each gate's report shows the inspection pictures beside them.
- **RST-94.** Node and browser: a prepared asset's impostor is two 512 × 512 atlases of 16 views, the same bytes
  on two machines. On `/props/`, beyond its class's far distance an asset is drawn as one card whose owner
  pixels are the asset's.
- **RST-95.** Node: the table script, run twice and on two machines, writes the same bytes as the committed
  `.bin` tables. `tests/no-content.test.ts` allows `.bin` only at `packages/modern-3d/tables/` and, if the way
  out in RST-86 is taken, a hashed `light.bin` under `public/light/`.
- **RST-96.** Node: the tracked prepared sounds of `sample-3d` are 12 MB or less together, and of each example
  2 MB or less. The test names the largest file when it fails.

**Criteria to units**

| Criteria | Units | Kind |
|---|---|---|
| RST-1, RST-2 | R1-1 | Node |
| RST-62 to RST-65 | R1-2 | Node |
| RST-3 | R1-3 | Node |
| RST-4 to RST-6 | R1-4 | Node |
| RST-7 to RST-10 | R1-5 | Node, and the owner |
| RST-11 | R1-6 | Node and browser |
| RST-12 | R1-7 | Node |
| RST-13 | R1-8 | Browser |
| RST-14 | R1-9 | Browser |
| RST-15 to RST-17 | R2-1, R2-2 | Node |
| RST-18, RST-21 | R2-7 | Node |
| RST-19 | R2-2 | Node |
| RST-20 | R2-3 | Node |
| RST-22 to RST-26 | R2-4 to R2-6 | Browser |
| RST-27 to RST-30 | R3-2, R3-5, R3-6 | Node |
| RST-31, RST-32 | R3-3, R3-4 | Node |
| RST-33 | R3-6 | Node |
| RST-75, RST-81 | R3-3, R3-10, R3-11 | Node |
| RST-76, RST-77 | R3-10 | Node |
| RST-78 to RST-80 | R3-11 | Node |
| RST-82 to RST-84 | R3-12 | Node |
| RST-34 | R3-9 | Browser and device |
| RST-35, RST-37, RST-38, RST-44 | R4-1 to R4-4 | Node |
| RST-36, RST-40 | R4-5 | Node and browser |
| RST-41, RST-42 | R4-6 | Node |
| RST-39, RST-43 | R4-7, R5-1 | Node and browser |
| RST-45 to RST-54 | R5-1 to R5-5 | Node and browser |
| RST-55 to RST-58 | R5-9 | Device |
| RST-59 | R5-10 to R5-16 | Device and browser |
| RST-60, RST-61 | R5-5, R5-16 | Browser |
| RST-66 to RST-69, RST-71 | each unit that adds an example; R5-8 | Node and browser |
| RST-70 | R3-8, R4-9 | Agent, owner-approved |
| RST-72 | every gate | Owner |
| RST-73 | R5-7 | Browser and device |
| RST-74 | every unit | the whole suite |
| RST-85 | R1-9, R2-6, R5-5 | Node and browser |
| RST-86 | R2-7 | Node |
| RST-87 | R2-3, R5-4 | Node and browser |
| RST-88 | R4-7, R5-1 | Node and browser |
| RST-89 | R2-4 to R2-6, R3-7 | Browser |
| RST-90 | R1-1 | Node |
| RST-91 | R1-3, R1-4 | Node |
| RST-92 | R1-2 | Node |
| RST-93 | R2-4, R5-7 | Owner |
| RST-94 | R3-4 | Node and browser |
| RST-95 | R5-14, R5-15 | Node |
| RST-96 | R3-12 | Node |
| M4A.0-1 to M4A.0-10 | M4A.0 | Node, browser and the owner |

## Decisions for the owner

Each is reversible before its unit is built. "Owner" marks the ten that were the owner's to
confirm: K2, K3, K4, K6, K9, K12, K14, K17, K21 and K24.

**The owner's answer, 2026-12-20: every default is approved.** That is K2's two heights, K3's wording with no
generator named, K4's own JPEG decoder, K6's split of `tools`, K9's one look a frame, and K21 as written, with
the platform decode kept behind `Io.browser`. Four of the ten keep a gate of their own inside their units, and
this approval does not stand in for any of them:

- **K12:** each prop source still needs its written clearance and a stated spend before it is used.
- **K14:** the settings row still needs its mockup approved at real device sizes.
- **K17:** each measurement gate still needs the two real phones, or is written "not measured".
- **K24:** each set of target pictures is still approved when shown. The `/looks/` set was approved on 2026-12-20,
  before R2-4 began. Lantern Yard's set still waits, before R5-7.

**The owner's decisions of 2026-12-22.** The framework refactor's presets supersede K9, K15 and K16 before
Gate A, with every frame held equal, and M4A.0 then deletes the shims. K20's notes carry the additions to
Phases 2, 3, 5, 7 and 8. Each of those rows keeps its first wording, which stands for R1 to R5-6, and then
says what replaces it. [What M4A.0 supersedes](#what-m4a0-supersedes) has the whole list.

<a name="k16-and-the-renderer-library"></a>

**K16 and the renderer library (2026-12-24). This note overrides every other line of this spec on WebGL2
extensions.** The owner approved `three` 0.188.0 as the renderer in unit A-21 of the framework refactor, and
answered that K16 binds the framework's own code only. So every line here that says WebGL2 turns on no extension
binds only what Automata writes. That includes the lines of RST-23, RST-50 and RST-85 and the lines on
`KHR_parallel_shader_compile`. None of them binds the twelve names that `three` asks for when it starts:
`EXT_color_buffer_float`, `WEBGL_clip_cull_distance`, `OES_texture_float_linear`, `EXT_color_buffer_half_float`,
`WEBGL_multisampled_render_to_texture`, `WEBGL_render_shared_exponent`, `WEBGL_multi_draw`, `OVR_multiview2`,
`EXT_clip_control`, `EXT_disjoint_timer_query_webgl2`, `KHR_parallel_shader_compile` and
`OES_draw_buffers_indexed`. `tests/lib/three-extensions.ts` records them, and a test fails on any other name.

- The framework's own code asks for one extension, `WEBGL_lose_context`, when the owner of a canvas is destroyed.
- The fixtures of the render owner also run with every extension answered by `null`, and give the same pictures.
- Pages that still draw through the old layer allow no extension until the unit that moves each one to `three`.

| # | Decision | Why | To overrule |
|---|---|---|---|
| K1 | Every surface defaults to `mesh`. A figure, a foliage asset or a soft asset says `"surface": "splat"` to opt in. `figure3D` stays format 1 | L3 and L4 make splats opt-in. The packages are previews whose formats may change, and no public example depends on the old default | Bump `figure3D` to format 2 and keep format 1's old default |
| K2 | The prepare script scales the boy to 1.76 metres and the girl to 1.64 | The files are one unit tall. Physics, the capsule and every budget are in metres | **Owner:** give the two heights |
| K3 | `SOURCE.md` says the figures were made with a third-party AI 3D generator and quotes the clearance, but names no generator. The shipped manifest keeps `"origin": "generated"` as a field a program can read, so the fact travels with the file | The repository's rule keeps tool credits out of public files, and the embedded provenance block is removed, so the fact is stated openly instead | **Owner:** name the generator, or confirm that its terms and any labelling rule that applies allow the embedded block to be removed |
| K4 | The framework has its own baseline JPEG decoder, about 300 lines, in `build-3d`, beside its PNG and WAV readers. Those three are exact on every machine | Both base figures embed baseline JPEGs, and the base-figure gate needs the same bytes everywhere. No dependency joins | **Owner:** allow one JPEG decoding dependency in `build-3d` instead |
| K5 | KTX2 textures and Draco or meshopt compression inside a source `.glb` are refused with the fix in the first version | Each is a decoder as large as the JPEG one, and every exporter can turn them off | Add them as later parts of `build-3d` |
| K6 | The three copies of the package resolver in `tools`' checks become one. `tools` becomes six parts that add up to its 3,000, plus one new 60-line part, `command-packs`. Every authoring command lives in a pack in a new package, the command list is awaited once in `main` and once in the MCP server, and a pack reaches a browser through `Io.browser` | `tools` has four lines free. This follows the shell's split of 2026-12-02: existing rows keep their sum and a new feature gets a new row | **Owner:** move the 3D checks out of `tools` into the 3D packages first, so `tools` shrinks and needs no new row |
| K7 | Built scenes are `.glb` files and one `light.bin`, not custom mesh formats | The readers and the deterministic writer exist, and any viewer or modelling tool can open the result | Write one packed binary a scene for faster loads |
| K8 | A new kind, `sectors3D`, sits beside M3's `environment3D`, which stays for the games that use it | M3's file accepts exactly format 1, and box sectors with crafted pieces still work for a blockout | Retire `environment3D` once every example is rebuilt |
| K9 | The look decides the whole frame. M6's mixing of retro and modern lighting by area in one picture is dropped; an area carries one lighting for each look. **Amended 2026-12-22:** superseded. Before Gate A the framework refactor makes every look a starting preset of one flat `LookSettings3D` on one render graph (A-24a), with every frame equal. One settings value still decides a whole frame. M4A.0 then deletes `Light3D.retro`, so an area carries one physical lighting that every preset reads. The first wording stands for R1 to R5-6 | L5 asks for a live toggle with the looks kept apart. It is also the 2026-12-02 rule, held at the package level | **Owner:** keep mixed areas inside Modern as a later phase |
| K10 | A recipe's colours are `"custom"` by default: any `#rrggbb` is allowed. `"colours": "automata"` opts into Resurrect 64 and refuses a colour outside the 64, naming the nearest | Vintage draws true colour by default and its palette pass is optional, so a recipe is held to the 64 only when its maker asks | Make `automata` the default |
| K11 | Cloth, secondary motion and every temporal buffer are outside `state.game` and are reset after a load | Zero visual state in the game's state. Cloth decides nothing in play | Put cloth in the state for a game whose rules read it |
| K12 | Lantern Yard's prop sources need the owner's written clearance, recorded in a `SOURCE.md`, as the base figures do. Until then the kits make each prop | The repository holds no cleared prop, and generating one may cost money | **Owner:** supply or approve the prop files and say what may be spent |
| K13 | The examples live in a private workspace package, `packages/examples-3d`, and move to the Examples repository by M6's checklist | They must build from the workspace with no publish, as the sample does | Build them only in the Examples repository |
| K14 | The look toggle is `?look=` and an action in each example's own controls until a settings row has a mockup approved at real device sizes | The owner's rule for new shell UI | **Owner:** approve the mockup when shown. Nothing else waits on it |
| K15 | Desktop Ultra is not a fourth graphics setting. It turns on by itself above High on a desktop with headroom when the game allows it. **Amended 2026-12-22:** superseded. `low`, `medium`, `high` and `ultra` are the four starting presets of `qualityPresets3D` over the 21 lines of `PassSettings3D`, which a game overrides one at a time, bounded only by what the GPU can run. The framework refactor lands them before Gate A (A-24a, A-24b), and M4A.0 changes none. A player-facing control for them still needs its mockup (K14). The first wording stands for Phase 1 as built | A fourth setting changes core's `quality` signature and the shell's settings screen | Add Ultra as a setting, with a mockup |
| K16 | On WebGL2, Modern runs the Low set only, with no extension. **Amended 2026-12-24:** no line on extensions binds the library `three`. [The note above](#k16-and-the-renderer-library) overrides the rest of this row on that point. **Amended 2026-12-22:** the no-extension rule stands, for `warmPipelines` too (RST-85). The capability matrix's WebGL2 column is a capability bound on settings, not a tier. With the `modern` preset, `fit` sets each line that differs from its `low` value to that value, so `shadowReach` becomes 16, and it keeps the three sizes `pixelRatio`, `resolutionScale` and `minimumScale`. `lowered` gives the reason, from A-24b of the framework refactor, before Gate A | M1's rule that no extension is turned on, and the tests that hold it | Allow the half-float colour buffer extension where a device offers it |
| K17 | "The newest iPhone Pro Max" and "the newest iPhone SE" mean the newest of each on sale when a gate is measured. A gate with no such device is written "not measured" | The owner's record says the owner has an iPad and no iPhone. Emulation cannot stand in | **Owner:** say which two phones will be used and who holds them, or accept iPad Safari with the gap written down |
| K18 | Each milestone ends at an owner gate, and the next one's first merge waits for the owner's go | L6 | Gate only R2, R4 and R5 |
| K19 | R1-2 edits no workflow. `scripts/preview.ts` fetches the changed paths from `GET repos/{repo}/pulls/{pr}/files` with the `GH_TOKEN` and `PR` it is already given | Workflow changes need the owner's leave, and this needs none. Fork pull requests get no preview today and still get none, and GitHub's "View deployment" button always opens `/` | Pass the paths from the workflow instead, with the owner's leave |
| K20 | The phases of Modern Mode are fixed at eight. Phase 1's part budgets and tier caps are locked now. Those of Phases 2 to 8 are planned estimates, confirmed or re-planned against Phase 1's real-device measurements in a short note the owner approves before each phase opens. **Added on 2026-12-22:** the additions to Phases 2, 3, 5, 7 and 8 stay inside the eight phases, and each phase's note plans their parts, budgets and pass counts | Nobody has measured this renderer on a phone yet, so later numbers are honest only as estimates. A re-plan splits or adds parts and never raises a budget that exists | Lock every phase now |
| K21 | WebP, progressive JPEG, MP3 and Ogg are decoded by the pinned headless browser the tools already ship. The manifest records its version, and such an asset is held by its output hashes | Writing four more decoders is thousands of lines, and a dependency needs the owner's leave. The browser is already there and pinned. The cost is that these four are exact for one pinned browser, not for every machine | **Owner:** choose. The design review recommends the smaller first version: intake in PNG, baseline JPEG and WAV only, with the platform decode left out until it is wanted. This spec keeps the platform decode, behind `Io.browser`, because makers export WebP, MP3 and Ogg often. Either way no decoding dependency joins without leave |
| K22 | A prepared sound is 16-bit PCM WAV. A compressed copy for delivery is a later part. This repository tracks at most 12 MB of prepared sound for Lantern Yard and 2 MB an example | WAV plays in every browser, is exact, and needs no encoder. The class budgets and the repository's cap keep it small, and git history keeps every version of a binary for good | Add an encoder dependency and prepare a compressed copy |
| K23 | An asset with no clearance sentence fails `automata check` in every game, not only in this repository | The owner's direction rejects unlicensed files, and a check has no warning level | Hold clearance only in this repository's `no-content` test |
| K24 | The owner approves three target mockup frames, day, dusk and night, at 640 × 360 with 2× enlargements and previews of the optional palette and CRT screen, for `/looks/` before R2-4 and for Lantern Yard before R5-7. The `/looks/` set, in its second version, was approved on 2026-12-20; Lantern Yard's gate still stands. **After Gate A (2026-12-22):** M4A.0 changes approved frames, so the owner approves new target pictures before its first shader commit, for both presets on the shared textures and for the mixes of settings that the unit goes through. The public CRT preview is then `crtFilter` | The design review found the craft rubric had nothing to be measured against. A target picture is the cheapest way to agree on a look before a shader is written | **Owner:** approve each set when shown, or say that the gates alone are enough |

## Boundaries

- No viewer or editor window is built or ported. The Editors repository is untouched.
- No generator, vendor, paid service, SDK or API key is named, called, credited or required by any package,
  skill or brief. A game's maker may use anything they like to export a model, a picture or a sound into
  `intake/`.
- The framework generates no model, picture or sound from a prompt. It briefs, prepares and checks.
- No private file, palette, catalog, effect or name from the reference toolkits is read or carried over, and no
  reference code is copied. The private names check runs on every unit.
- After M4A.0 this repository holds no combined CRT and LCD reconstruction. A custom one is a private
  `ScreenFilter` in a private package outside this repository. Only the generic `crtFilter` and `lcdFilter`
  and the `ScreenFilter` seam are public, and no public test, example or picture depends on the private one.
- The additions of 2026-12-22 name no engine, editor or vendor. A name in code font is the framework
  refactor's where it has made the thing, and a working name otherwise.
- No third-party runtime or dev dependency joins without the owner's leave (K4 is the one named).
- Not in this spec: buying, the remake's own story and names, the move to the Examples repository beyond M6's
  checklist, publishing any new package to npm (the owner's step), and store builds.
- Not in the first version, which is R1 to R5-6: animation clips on the base figures, facial morph targets,
  layered outfits with pieces removed one by one, destruction, streaming of regions beyond what `world.json`
  describes. Layered outfits came in on 2026-12-21. Morph targets are Phase 8's (R5-16). A clip made for
  another rig reaches a base figure before that, through the `retarget` modifier of the roadmap's M4A.1 over
  the framework refactor's `boneMap`. This line bars no facial expression work that the roadmap places
  before Phase 8.
- Not in this spec's phases: stable resource ids, tag-scoped project overrides, Inspector action buttons,
  extension debug monitors, 9-slice UI skinning and the translation work of the fifth bundle. The framework
  refactor and the roadmap's M4A and M5 milestones own them.
- `docs/queue.md`, the roadmap and the owner rules are updated outside feature branches. This spec changes none.
- Only the files each unit lists. No `.svelte` file and no mockup-approved screen changes before K14.

## Risks

- **This is a large reset.** 203 new parts and about 41,000 lines of budget. The units are ordered so each
  milestone ships something a player can see, and the gates stop a wrong direction after one milestone, not five.
- **The iPhone gates may not be runnable.** If no Pro Max or SE is at hand, the gates stay "not measured" and
  Modern's 60 frames a second is a design target, not a fact (K17).
- **WebGPU on iPhone Safari is young.** A missing feature drops that phone to the WebGL2 Low set, which the
  matrix and RST-50 keep whole. Compute features at High are probed, and each has a tier that stands in.
- **Removing embedded provenance may be regulated somewhere the game ships.** Preparing an asset drops every
  embedded label, C2PA manifests and AI-content blocks included. `SOURCE.md` states each asset's origin openly
  in their place, `generated` among them, and K3 asks the owner to confirm the terms and any labelling rule.
- **The platform decode is exact for one pinned browser only.** A browser update may change a decoded WebP or
  MP3 by a level. The manifest names the version and the check holds the outputs, so nothing drifts silently.
- **A clearance sentence is a statement, not proof.** The check can see that it is there and dated, not that it
  is true. Review reads `SOURCE.md` for every new asset.
- **WAV beds are large.** A 30 second ambience is 3.9 MB. The budgets cap it, and K22 names the way out.
- **A garment fitted as a mesh shell may clip in extreme poses.** RST-38 samples ten poses; cloth limits and the
  ease hold the rest. A recipe that clips is fixed by its ease, with no code change.
- **Our own JPEG decoder must match nothing but itself.** It will differ by a level or two from other decoders.
  That is allowed by the format, and the gutter and the bake only need it to be the same everywhere.
- **The baked path trace may be slow on a large plan.** It is seeded with a fixed sample count, so its time is
  known. Built files are made in the preview build inside 6 minutes (RST-86). R2-3 reports the time for Lantern
  Yard, a plan may lower its probe density, and the one fixed way out is a committed, hashed `light.bin` under `public/light/`.
- **Later Modern phases are estimates.** Their pass caps and part budgets are re-confirmed against real phones
  before each opens (K20). A phase that cannot fit is re-planned, cut or moved to Ultra, and never ships late
  frames to keep a feature.
- **Cloth looks slightly different after a load.** It resettles in half a second. Play and the hash do not
  change, and RST-39 holds that.
- **PNG textures of 2,048 make `base-3d` large.** RST-10 caps it and the report shows the sizes. Compressed GPU
  textures are a later part, not a format change. Each re-prepare would add about 20 MB to git history for
  good. So the script is proven on code-made figures first (R1-4), the real figures are prepared once, after K2
  and K3 are answered, and a later re-prepare needs the owner's go.
- **A prop on the `props` layer can still hide the player.** The camera no longer zooms in for it, so the
  fade-only sweep must cover it. RST-34 checks both halves on `/camera/` and `/orbit/`, and an asset may be
  moved to `world`.
- **Two looks are two sets of shaders to keep true to one scene.** One material table, one lamp list and one set
  of built files feed both, and `/looks/` shows them side by side at every gate.
  From the framework refactor on, one render graph draws both presets. After M4A.0, one set of textures
  does too.
- **The paused pull requests may conflict in `scripts/preview.ts`.** R1-2 lands first and small, and each of
  them then adds one row to the route table.
- **M4A.0 changes every approved frame at once.** Deleting the procedural materials moves both presets to
  new textures in one unit. The owner approves target pictures before the first shader commit, and the
  unit's gate compares against them (M4A.0-10).
- **A mix of settings is a picture that nobody approved.** The flat file allows far more than the two
  presets. Only the presets are approved through Gate A. M4A.0 goes through the mixes, the owner approves
  target pictures for them, and the trace names what any other mix left out.
- **An override can cost a frame budget.** Only a preset with no override is measured (K17). Dynamic
  resolution and the fallback order still protect the frame of a game that overrides a pass setting.
- **The 2026-12-22 additions make Phases 2 to 8 larger.** Each phase's budget note plans them against real
  measurements. An addition that cannot fit is cut, moved to `ultra` or moved to a later note, and never
  ships late frames (K20).
- **Pipeline pre-warming is slower on WebGL2 with no extension.** Loading compiles one program between two
  frames. The framework's own code turns on no extension for it (RST-85, K16), and no phase assumes a later
  exception. [The K16 note](#k16-and-the-renderer-library) says what the library `three` may ask for.

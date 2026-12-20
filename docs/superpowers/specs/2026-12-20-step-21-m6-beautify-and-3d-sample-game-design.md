# Step 21, M6: Beautify, shared effects and the public 3D sample game

This spec covers the sixth 3D milestone, **M6**: roadmap rows `22-t` (Beautify: retro looks, grading for each level,
characters lit by their area, two lighting modes), `22-effects` (material, light and particle settings shared by
code and JSON) and `21` (the public 3D game) ([roadmap, 3D](../roadmap-details.md#3d)). The owner moved Beautify
ahead of step 21 on 2026-12-18, so the game is built with it. This spec is ready for an independent audit. Buying
(`22`, `EP-b`) is out of scope.

Base: `main` at `7a13315741029721fe5125a75dc2aaf18a1158a1`. It holds the audited
[M1 spec](2026-12-20-step-15-3d-stage-surfaces-look-scene-design.md),
[M2 spec](2026-12-20-step-15a-m2-figures-and-bake-design.md),
[M3 spec](2026-12-20-step-16-m3-physics-capsule-pose-worlds-design.md),
[M4 spec](2026-12-20-step-17-m4-cameras-and-photo-mode-design.md) and
[M5 spec](2026-12-20-step-20-m5-cutscenes-and-skip-design.md), and seven built pieces: M0's stage seams (#352),
M1-1's 3D stage (#355), M1-2's glTF meshes (#358), M1-5's 3D hints (#359), M3-1's physics core (#357), M3-11's
two-bone sum (#361) and M4-14's split of `Shell.svelte` (#360).

The owner's standing rule is that design questions are asked before a spec is written. This spec was asked for as
one piece, so its questions are answered here and listed for the owner in
[Decisions for the owner](#decisions-for-the-owner). Six of them are the owner's to confirm: H3, H9, H14, H17, H19
and H21. None of them stops a unit that has no owner gate. The owner gates are listed once, in
[Owner gates](#owner-gates): the final `automataBase3D` figures, the final Automata 56 colours, four mockups, the
remake's own story and names, the skip prompt's mockup, the npm publishes and the walk on real devices. Each gate holds one small unit, and
the whole playable slice (M6-13) is built and tested without any of them.

## Outcome

A 3D game has a look beyond the pixel grid. A room is lit the retro way, by the region a thing stands in, or the
modern way, by lamps that shine in real time, and never by both. A character walking from a lit quay into a shaded
arch darkens with the arch. Each level has its own colour grade, and a game may add grain, dither and scanlines.
Materials, lights and particles are written once, in code or in one JSON file, and checked by `automata check` in
plain words. The same cue draws the same sparks on every machine, at every quality level and with Less motion on.

The public 3D sample game is a small stealth walk, working title **Lantern Yard**: light three lanterns, slip past
the watchman at the gate and climb to the roof. It uses every 3D milestone at once and plays from a preview route,
`<folder>/sample-3d`, built from the workspace with nothing waiting on npm. It moves to the Examples repository by
a written checklist once the owner has published the packages it needs.

## What was checked

Checked on 2026-12-20 against the repository at the base commit and the five merged specs. Nothing was installed.

| Fact | Where |
|---|---|
| A surface writes `lit` into the colour target's alpha with one sum, `ambient + (1 - ambient) * max(dot(normal, sun), 0)`, in GLSL and in WGSL | `packages/3d/src/features/mesh-surface/mesh.ts` |
| `Light3D` is `{ sunDirection3D, ambient }`, and `Surface3D.draw` takes one for each draw | `packages/3d/src/features/surfaces/surfaces.ts` |
| The draw pool keeps one light a frame, `sunlight` unless `light3D` is called | `packages/3d/src/features/draw/draw.ts` |
| `readTargets` packs depth into a spare `RGBA8` target, 24 bits, red lowest, and `unpack3D` reads it | `packages/3d/src/features/backend/backend.ts` |
| Neither backend asks for an extension | a search of `packages/3d/src` for `getExtension` finds nothing |
| `LinkCheck` is `{ kind, locate(file, lineOf), problems({ manifest, files }) }` and returns `Problem[]` | `packages/core/src/features/extensions/extensions.ts` |
| Core's seeded generator is `random(state)`, which moves `state.seed`. A second copy, `seededRandom(seed)`, sits in the sound feature, is used by `audio.ts` alone and is not exported | `packages/core/src/features/game/random.ts`, `audio/voices.ts`, `audio/audio.ts` |
| Core's `sine`, `cosine`, `arcCosine` and `angleOf` are built (M3-1) | `packages/core/src/features/angles/` |
| The graphics setting is Auto, Low, Medium or High. The shell resolves it to a level 1 to 3 and tells the stage only a pixel-ratio cap, `stage.limitPixelRatio(cap)` | `packages/shell/src/features/graphics/graphics.ts`, `stage-open/open.ts` |
| Less motion is 0, 1 or 2 in the shell's settings. No call hands it to a game today; M4-3 adds `setMotion` and `motionLevel` to core | `packages/shell/src/features/settings/settings.ts`, the M4 spec |
| `tests/no-content.test.ts` refuses pictures, sounds, fonts and words files under `packages/`, except a short allowed list that holds the shell's test game | `tests/no-content.test.ts` |
| The workspace is `packages/*`. A package marked `"private": true` is never published | `pnpm-workspace.yaml`, `scripts/publish-preview.ts` |
| The preview is built by `build(to)`, which copies the test game into named folders and builds the starter | `scripts/preview.ts` |
| The shell's test game makes its sounds with a script, plain tones from code | `packages/shell/tests/fixtures/test-game/make-sounds.ts` |
| Every 3D browser test is named in the root Playwright config | `playwright.config.ts` |
| The shell ships its words in `en`, `es`, `pt`, `ja`, `zh` and `ko` | `packages/shell/messages/` |

Line budgets at the base commit, from `bun scripts/check-line-budgets.ts`, for every existing part M6 touches:

| Part | Lines | Part | Lines |
|---|---|---|---|
| `core/stage` | 204 of 220 | `3d/backend` | 106 of 150 |
| `core/audio` | 502 of 550 | `3d/backend-webgpu` | 238 of 300 |
| `core/rest` | 1,855 of 2,100 | `3d/backend-webgl2` | 201 of 300 |
| `tools` | 2,607 of 3,000 | `3d/surfaces` | 23 of 80 |
| `shell/stage-open` | 39 of 60 | `3d/mesh-surface` | 120 of 250 |
| `3d/draw` | 96 of 200 | `3d/splat-surface` | 0 of 300 |
| `3d/stage` | 157 of 300 | `3d/rest` | 23 of 100 |

`shell/root` is 187 of 350 and `shell/root-input` 189 of 250 since M4-14, and M6 changes neither. `tools` has 393
lines free.

## What M6 builds on

M6 changes the meaning of no seam below. If one lands under another name, the first M6 unit that uses it takes that
name and nothing else in this spec changes.

| From | Seam | Unit | Used by |
|---|---|---|---|
| M0 | `Stage`, `OpenStage`, the parts registry | M0 | the quality seam; the sample |
| M1 | the three targets; colour's alpha is `lit`; `drawSurfaces`, `readTargets`, `writeTargets`, `readFrame`, the reference backend | M1-1 | both lighting modes and every test of them |
| M1 | `meshSurface3D`, `splatSurface3D`, the one word `"surface"` | M1-2, M1-3 | lighting treats mesh and splat pixels alike |
| M1 | `Look3D`, `automataLook3D`, `plainLook3D`, a look's `grid` | M1-4 | the Beautify pass runs before the look |
| M1 | `scene3D`, `sceneKind3D({ components })`, `resolveScene3D`, `changeObject3D`, an object's `region` and `tags`, `drawScene3D` | M1-6 | light areas, lamps and materials are components |
| M1 | the tools' 3D check file | M1-2 | the effects kind and its link check |
| M2 | `figure3D`, `drawFigure3D`, `stepFigures3D(world, more)`, `playClip3D`, `PoseLayer3D`, `bendyFull` | M2-1 to M2-4 | characters lit by their area; the sample's figure |
| M2 | `automata bake`, the baked `.splat.glb`, the deterministic `.glb` writer in `/bake` | M2-5, M2-6 | the sample's made models |
| M2 | `@automataframework/base-3d` | M2-8, owner-gated | the figure swap (M6-19) |
| M3 | core's `angles`; `WorldQuery3D` | M3-1, built | particle directions; the sample |
| M3 | `physics3D`, `movement3D`, `floatingCapsule3D`, `worldQuery3D()` | M3-2 to M3-5 | the sample's player |
| M3 | `environment3D`, `compileEnvironment3D`, `worldQuestions3D`, `setPortal3D`, `area3D`, `start3D`, world play, `sees3D`, `walk-to-3d`, `poseSolverLayer3D` | M3-7 to M3-12 | the sample's world, gate, watchman and poses |
| M4 | core's `setMotion(level)` and `motionLevel()` | M4-3 | what Less motion changes in Beautify |
| M4 | the frame order: solid pass, fade pass, photo pass, look; `drawFaded`, `filterColour`, the `filtered` target, `frame-hooks` | M4-11, M4-13 | the Beautify pass joins this order |
| M4 | the shoulder, orbit and rail cameras, camera areas, blends, `listenFrom3D`, the compass, photo mode, aim help | M4-3 to M4-17 | the sample |
| M5 | a cutscene is a `sequence` file; the six camera steps (`camera.cut`, `camera.move`, `camera.orbit`, `camera.rail`, `camera.blend`, `camera.reset`); `cutsceneSteps3D`, `createCutsceneCamera3D`, `cutsceneShot3D`, `cutsceneRunning3D`, `settleCameras3D`; `createWalker3D`, `walkerFor3D`, `settleWalker3D`; a `say` shown as a subtitle | M5-1, M5-3, M5-4, proven together in M5-5 | the sample's intro and ending (M6-17) |
| M5 | `skippable` on a sequence, the `sequences.skip` command, `sequencesUi` and its prompt | M5-1, M5-7 (mockup S) | hold to skip in the sample (M6-18) |

The 3D package still never imports physics, worlds or `extensions`. Every Beautify function takes plain data.

## Design

Patterns, of all three kinds the owner's rule asks for:

| Kind | Pattern | Where |
|---|---|---|
| Software design | Strategy, Flyweight, Memento, Command | the two lighting modes behind one slot in the draw pool; a named material, lamp or particle setting shared by every use; live cues as plain JSON in the state; a cue asked for by name |
| Software architecture | Ports and Adapters, Layered, Pipes and Filters | `Stage.quality` in core with its adapter in the 3D stage; the parts tables; grade, photo and screen as filters before the look |
| Game programming | Type Object, Update Method, Object Pool, Event Queue | a quality level's table; `stepEffects3D` once a tick; particles drawn from M1's pool; cues |

### Packages and what a game pays

One package is new, and it is never published.

| Package | Gains | `dependencies` | `devDependencies` |
|---|---|---|---|
| `@automataframework/core` | `Stage.quality?`, `seededRandom` exported | unchanged | unchanged |
| `@automataframework/3d` | the effects file, light areas, lamps, materials, particles, grades and the screen effects in `./scene`; the lighting shaders, the Beautify pass and `beautify3D` in `.` | unchanged: `@automataframework/core` and `zod` | unchanged |
| `@automataframework/shell` | two lines: the level reaches the stage | unchanged | unchanged |
| `@automataframework/tools` | the effects kind, components and link check in the 3D check | unchanged | unchanged |
| `@automataframework/sample-3d` (new, `"private": true`) | the sample game | `@automataframework/core`, `shell`, `3d`, `physics`, `worlds` and `extensions`, each `workspace:*` | `@automataframework/tools` as `workspace:*`, and `vite` at the starter's pin, `8.4.0` |

No third-party package joins under either heading. `vite` is already a `devDependencies` entry of the starter at
the same pin. The sample is a game, not a library: it has no `exports`, and `scripts/publish-preview.ts` skips it
because it is private (BFY-1, G3D-1).

A 2D game downloads none of M6. A 3D game that never calls `beautify3D` draws the frame it drew before M6, byte
for byte (BFY-24).

### One file for materials, lights and particles (`22-effects`)

One content kind, `effects3D`. In JSON it is a file under `public/config/`. In code it is the same object passed to
`effects3D(data)`, which is typed, checks it with the same schema and returns it, as `scene3D(data)` and
`cameras3D(data)` do. There is no second builder.

```json
{
  "format": 1,
  "id": "effects",
  "kind": "effects3D",
  "materials": {
    "brass": { "color": "#c9a24a", "shine": 0.6 },
    "ember": { "color": "#ffb060", "glow": 1 }
  },
  "lightings": {
    "quay-dusk": { "mode": "retro", "level": 0.42, "sun": 0.7, "direction3D": { "x": 0.4, "y": 0.8, "z": 0.4 }, "tint": "#ffd9b0" },
    "arch-shade": { "mode": "retro", "level": 0.22, "sun": 0 },
    "hall-lamps": { "mode": "modern", "ambient": 0.1 }
  },
  "lamps": {
    "lantern": { "kind": "point", "color": "#ffb060", "strength": 1.4, "radius": 6, "flicker": 0.15 },
    "beam": { "kind": "spot", "color": "#fff4d6", "strength": 2, "radius": 12, "cone": 28 }
  },
  "particles": {
    "sparks": {
      "count": 24, "life": 0.6, "size": 0.06, "speed": { "least": 1.5, "most": 3 }, "spread": 35,
      "direction3D": { "x": 0, "y": 1, "z": 0 }, "gravity": -6, "colors": ["#ffd27a", "#ff7a3c"],
      "material": "ember", "fade": "shrink", "lessMotion": "still", "seed": 7
    }
  },
  "grades": {
    "dusk": { "gain": "#ffe6cc", "lift": "#0a1020", "saturation": 0.9, "contrast": 1.05 },
    "dawn": { "gain": "#fff2e0", "saturation": 1.1 }
  },
  "screens": { "crt": { "grain": 0.25, "dither": 0.5, "scanlines": 0.15 } },
  "levels": { "harbour": { "grade": "dusk", "screen": "crt" }, "roof": { "grade": "dawn" } }
}
```

**The schema, format 1.** Every block is optional and strict: an unknown field is a mistake with its line. The
schema accepts exactly `format: 1`, a newer file is refused by the schema itself and M6 writes no upgrade. What a
later number means is row `9-data`'s to define, as M1's D16 says for the scene file. A name is
`^[a-z][a-z0-9-]*$`.

| Block | A named entry holds | Defaults |
|---|---|---|
| `materials` | `color`, a `#rrggbb` multiplied into the surface's own colour; `glow`, 0 to 1, the least `lit` the surface ever has; `shine`, 0 to 1, a highlight from lamps, used in modern lighting only | `#ffffff`, 0, 0 |
| `lightings` | either `{ "mode": "retro", level, sun, direction3D, tint }`, with `level` and `sun` each 0 to 1, or `{ "mode": "modern", ambient, sun, direction3D, sunColor }`, with `ambient` 0 to 1 and `sun` 0 to 8. The two shapes are a union on `mode`, each strict, so a retro entry cannot hold a modern field | `level` 0.38, `sun` 1, the direction M1 uses, `#ffffff`; `ambient` 0.1, `sun` 0 |
| `lamps` | `kind` (`point` or `spot`), `color`, `strength` (over 0, at most 8), `radius` in metres (over 0, at most 64), `cone` in degrees for a spot (1 to 89), `flicker` 0 to 1 | `point`, `#ffffff`, 1, 6, 30, 0 |
| `particles` | `count` (1 to 256), `life` in seconds (over 0, at most 10), `size` in metres (over 0, at most 4), `speed` in metres a second (`least` and `most`, each 0 to 100, `least` not over `most`), `spread` in degrees (0 to 180), `direction3D`, `gravity` in metres a second squared (-100 to 100), `colors` (1 to 8), `material`, `fade` (`shrink` or `none`), `repeat` in seconds (0.05 to 60), `lessMotion` (`still` or `none`), `seed` (a whole number, 0 to 2,147,483,647) | 12, 0.5, 0.05, 1 and 2, 30, up, -9.8, white, none, `shrink`, none, `still`, 1 |
| `grades` | `gain` and `lift` (colours), `saturation` (0 to 2), `contrast` (0.5 to 1.5), `litLift` (-0.2 to 0.2) | `#ffffff`, `#000000`, 1, 1, 0 |
| `screens` | `grain`, `dither` and `scanlines`, each 0 to 1; `scanlineRows`, a whole number 1 to 8 | 0, 0, 0, 1 |
| `levels` | for a level's id: `grade` and `screen`, each a name from this game's effects files | none |

**Bad numbers are refused, never clamped in silence**, each in one plain sentence with the field and the fix, as
M4's camera settings are: a number that is not finite, a value outside the range above, a `direction3D` of length
0, `speed.least` over `speed.most`, a colour that is not `#rrggbb`, an unknown field. `automata check` prints them
with the file and the line, and `effects3D(data)` throws the same sentence in code. For example:
"sparks has a count of 400. A particle effect has 1 to 256 particles. Lower it, or split it into two effects."

**Several files, one set of settings.** A game may list more than one `effects3D` file. `readEffects3D(files)`
merges them into one `EffectSettings3D`, with every default filled in and every colour turned into numbers. A name
defined twice is refused with both files. The settings are plain data and are never put in the state.

**Three components carry the settings into a scene.** `effectComponents3D` is handed to
`sceneKind3D({ components })`, as M3's and M4's components are:

| Component | On | Data |
|---|---|---|
| `lightArea3D` | an object with a `region` | `{ "lighting": "<name>", "priority": 0 }` |
| `lamp3D` | any object | `{ "lamp": "<name>", "on": true }`. The light sits at the object's place and points along its own `-z` |
| `material3D` | an object with a `model` | `{ "material": "<name>" }` |

In code the same three are the options a drawing call already takes: `drawModel3D(asset, { ..., material: 'brass' })`
and `beautify3D({ areas, lamps })` below. A lantern is lit by the game with M1's own call,
`changeObject3D(sceneState, path, { components: { lamp3D: { lamp: 'lantern', on: true } } })`, so a lit lamp is in
the state and in every save.

**`automata check`, in plain words.** `effect-check` is the only part that walks these references. It lists them
as rows, `{ from, field, to, kind }`, and hands core one `LinkCheck` (`kind`, `locate` and `problems`), whose
`locate` records each row's line and whose `problems` gives one `Problem` for each broken row. That is the shape
M1's `scene-check` has, so M1-6b's later move to `9-data`'s registry covers it the same way. The checks, each with
the file, the line and the fix:

| Mistake | The sentence |
|---|---|
| a `lightArea3D` names no lighting | "hall asks for the lighting "hall-lamp", but no effects file has it. Did you mean "hall-lamps"?" |
| a `lightArea3D` on an object with no `region` | "hall has lightArea3D but no region. Give it a region, so the game knows where the light is." |
| a `lamp3D` names no lamp | "lantern-1 asks for the lamp "lantern", but no effects file has it." |
| a `lamp3D` whose place is in a retro area, or in no area | "lantern-1 is a lamp, but it stands in "quay", which is lit the retro way. Lamps shine only in a modern area. Move it, or set "mode": "modern" on quay-dusk." |
| a `material3D` or a particle's `material` names no material | the same shape as the lamp's |
| a level under `levels` that is no level of the game, when `levels` is listed | "effects.json sets a grade for the level "roofs", but the game has no such level." |
| a `grade` or `screen` that names nothing | the same shape as the lamp's |
| one name in two files | "Two effects files define the particle effect "sparks": effects.json and effects-roof.json. Rename one." |
| an `effect-3d` action that names no particle effect, or whose `at` names no scene object | "The rule "light-lantern" plays the effect "spark", but no effects file has it." |

`tools` gains at most 40 lines for this, in M1-2's 3D check file: it takes `effectKinds3D`, `effectComponents3D`
and the link check from `@automataframework/3d/scene`, found beside the game. Every rule itself lives in the 3D
package. `tools` is at 2,607 of 3,000 with M1-2's check file built. M2 adds at most 170, M3 at most 120, M4 at most
20 and M5 at most 2, so with M6 that is at most 2,959. If the room left when M6-1 or M6-2 starts is less than it needs, that unit first
moves `tools` from a whole budget to parts that add up to exactly 3,000, the rule M2 set. The number 3,000 is not
raised.

### Lighting: two modes, kept apart (`22-t`)

The owner's rule (2026-12-02 15:27 UTC) is that lighting has two looks, kept apart. M6 holds that in four places:

1. **In the file.** A lighting is retro or modern by its `mode`, and each shape refuses the other's fields.
2. **In the scene.** A `lamp3D` in a retro area, or in none, fails `automata check`.
3. **In the code.** `retro-light` and `modern-light` are two parts. Neither imports the other (BFY-35), and each
   draw is lit by exactly one of them.
4. **In the picture.** A thing takes the mode of the one area that holds its place. Nothing is ever lit by a sum of
   a retro light and a lamp (BFY-36).

**Which area holds a place.** `sceneLighting3D(resolved, settings)` lists a resolved scene's light areas and lamps,
sorted by object path. It is pure. `areaAt3D(lighting, position3D)` picks, among the areas whose region holds the
place, the highest `priority`, then the lowest path. A region is M1's box or sphere, turned by the object's world
matrix, and the test is plain arithmetic: the 3D package asks no physics. A place in no area gets the frame's own
light, the one M1's `light3D` sets, which counts as retro.

**What is lit by what.**

| Drawn thing | Its place | Its light |
|---|---|---|
| a scene object | its world position | the area that holds it, fixed while the object stays put |
| a figure | its root, where it stands | the area it stands in (part 63) |
| a shape or a model drawn by hand | its `position3D` | the area that holds it |
| a particle | its cue's place | the area that holds the cue |

**Retro: light by region.** A retro lighting is one `Light3D` for everything in the area. The sum is M1's with one
more number: `lit = level + (1 - level) * sun * max(dot(normal, direction), 0)`. With `sun` 1 it is M1's sum to the
bit. `tint` is multiplied into the surface's colour as display values, as M1 multiplies colours. So a retro room
costs nothing M1 did not already cost: one light for each draw, chosen on the CPU.

**Characters lit by the area they stand in (part 63).** A figure's light is its area's. Within `feather`, 0.5 m, of
the area's edge it is a blend: with `depth` the distance from the figure's place to the nearest face of the region,
the area's share is `clamp(depth / feather, 0, 1)` and the rest is the next area that holds the place, or the
frame's light when there is none. The blend is of `level`, `sun`, `direction3D` and `tint`, each straight. It is a
sum of the place alone, so it keeps no state, needs no clock and gives the same picture for the same game state.
Scene objects do not feather: a wall's light never changes as the player walks. A blend is only ever between two
retro lights. At an edge with a modern area the figure takes the mode of the area that holds its place, with no
blend.

**Modern: real-time lights.** In a modern area a surface is lit, pixel by pixel for a mesh and splat by splat for a
splat, by the area's `ambient`, its sun when `sun` is over 0, and up to four lamps:

```text
light  = ambient * white + sunColor * sun * max(dot(normal, direction), 0)
       + for each lamp: color * strength * reach * cone * (max(dot(normal, toLamp), 0) + shine * highlight)
reach  = square(max(1 - square(distance / radius), 0))
cone   = 1 for a point; for a spot, clamp((dot(-toLamp, lampForward) - cosine(cone)) / 0.1, 0, 1)
highlight = square(square(square(max(dot(normal, halfway), 0))))
most   = max(light.red, light.green, light.blue)
lit    = max(min(squareRoot(most), 1), glow)
colour = surface colour * material color * squareRoot(light / most)   when most > 0
colour = surface colour * material color                              when most = 0
```

- **No light is a rule, not a division.** With `ambient` 0, no sun and no lamp in reach, `most` is 0. The stage
  tests `most > 0.0` and never divides by it: the colour is the surface's own times the material's, and `lit` is
  `glow`, 0 unless the material glows. So a dark room is the same pixels on both backends and in the reference,
  and no `0 / 0` reaches a target (BFY-38).

- **It is a linear-light sum that fits M1's targets.** Light adds up as linear values, and a display value is its
  square root (M1 left linear-light maths to Beautify). The surface still writes its colour and one `lit` number,
  so M1's contract holds, no target is added and both looks work unchanged: `plainLook3D` shows `colour * lit`,
  which is the square root of the surface's linear colour times the light, and `automataLook3D` turns `lit` into
  its five steps and the colour into the 56.
- **No shader function a backend may round its own way is used beyond `sqrt`.** There is no `pow`, `exp`, `sin` or
  `cos` in either lighting chunk. A spot's `cosine(cone)` is worked out on the CPU with core's `cosine`.
- **Which lamps.** `lampsFor3D(lighting, area, position3D, reach, most)` picks, among the lamps that are `on`, stand
  in the same area as the drawn thing and reach it (`distance <= radius + reach`), the `most` strongest by
  `strength / (1 + square(distance))`, ties by path. `most` is the quality level's number below. A lamp never
  lights a thing in another area, so a lantern in the hall does not shine through the wall into the yard.
- **Flicker** is a lamp's `strength` times `1 - flicker * share`, where `share` comes from `seededRandom` seeded by
  the lamp's path and `floor(tick / 6)`. It is the same number at the same tick on every machine.
- **No shadows.** M6 casts none (H3). A thing behind a pillar is lit as if the pillar were not there.

**How a frame gets its lighting.** One call from `draw`, beside `camera3D` and `light3D`:

```ts
beautify3D(frame: {
  settings: EffectSettings3D
  lighting?: SceneLighting3D // from sceneLighting3D(resolved, settings)
  level?: string // the level's id, for its grade and screen
  levelChange?: { from: string; ticks: number } // the level before, and the ticks since it changed
  tick: number
}): void
```

`beautify3D` fills one slot in M1's draw pool: a function from a place to a `DrawLight3D`, which is a retro light
or a modern one with its lamps. `draw` holds the slot and its type, which lives in `surfaces`. `draw` imports
nothing of Beautify, and a frame with an empty slot lights every draw with the frame's one light, as M1 does.
`drawScene3D`, `drawModel3D`, `drawFigure3D` and the shapes each ask the slot once for a draw. A draw M4 fades uses
the same light in the fade pass, so a fading wall keeps its lighting.

**In the shaders.** A new part, `light-shaders`, holds two chunks of WGSL and two of GLSL, `retroLit` and
`modernLit`, the way M2's `skin-shaders` holds `skinMatrix`. A surface's fragment stage calls one or the other by a
`mode` number in the draw's uniforms. The mesh surface passes the fragment its world position, and the splat
surface lights each splat at its centre with its M1 normal. With `mode` retro and `sun` 1 the stage runs M1's sum
on M1's numbers.

| | WebGPU | WebGL2 |
|---|---|---|
| The lamps of a draw | `array<vec4f, 12>` in the draw's uniform buffer: place and radius, colour and strength, forward and the cone's cosine, for four lamps | `uniform vec4 lamps[12]` |
| The world position | one more `@location` between the stages | one more `out` and `in` |
| The mode | a `u32` in the draw's uniforms | a `uniform int` |

WebGL2 promises 224 uniform vectors in a fragment stage. A Node test counts what each lit fragment stage declares
and fails above 224, as M2's FIG-21 does for the vertex stage (BFY-34). No extension is turned on.

### Grading and the retro screen (`22-t`, part 26)

**One pass, before the look.** M4 put depth of field, exposure and filters before the look, so a picture keeps the
look. Beautify does the same for the same reason: under `automataLook3D` a graded, dithered frame is still the 56
colours on the grid. The frame's order becomes:

1. the solid pass (M1), with each draw's light;
2. the fade pass (M4), when something fades;
3. **the grade** (M6), when the level has one;
4. the photo pass (M4), while photo mode is open;
5. **the retro screen** (M6): dither, grain and scanlines, when the level's screen has any;
6. the look (M1).

Steps 3 and 5 are one shader pair, `beautify-pass`, with two switches. With photo mode shut they run as one
full-screen triangle. With it open they run as two, either side of the photo pass, so a blurred background is
blurred before it is dithered and a photo keeps the level's grade.

**Reading and writing through M1's targets.** Each step is M4's `filterColour(program, uniforms)`: it reads the
colour, depth and owner by whole pixel and writes an `RGBA8` `filtered` target. M6 changes one thing in it: a
second call in the same frame reads the first call's output as its colour and writes a second `filtered` target,
and a third writes the first again. The second target is made the first time a frame runs two steps. The look
reads the last one written. Depth and owner are never written, so the outline is M1's. M1's spare target stays
`readTargets`' own, for the packed depth, and `readTargets()` returns the last written `filtered` target's bytes as
its `colour`, as M4 says, so a test reads a step's output the way it reads any frame. A frame with no grade, no
screen and no photo runs none of this and is M1's frame.

| | WebGPU | WebGL2 |
|---|---|---|
| A `filtered` target | an `rgba8unorm` texture | an `RGBA8` texture on a framebuffer of its own |
| Reading the targets | `textureLoad` | `texelFetch` |
| The whole-number hash | `u32` arithmetic | `uint` arithmetic, part of GLSL ES 3.00 |

No float target, no multisampling and no extension is used. A test reads every file of `packages/3d/src` and fails
on `getExtension(`, a float texture format or a `requiredFeatures` entry (BFY-41).

**The grade.** `gradeTable3D(grade)` turns a grade's five fields into the 3 by 4 number table M4's photo filters
already use, and one number for `lit`:

- `saturation` and `contrast` are the usual tables: saturation mixes each channel with the pixel's grey
  (`0.299, 0.587, 0.114`), and contrast scales about 0.5.
- `gain` multiplies each channel and `lift` is added, scaled by `1 - channel`.
- `lit` becomes `clamp(lit + litLift, 0, 1)`.

Two tables multiply into one, so a level's grade and nothing else costs one matrix a pixel. When the level changes,
`beautify3D` mixes the old table and the new straight, over 30 ticks, from `levelChange.ticks`.

**The retro screen.** All three effects change only `lit`, by whole-number rules on the pixel's place, so the
colours stay the surface's own and the look does the rest. With `x` and `y` the pixel's place divided by `cell`:

- **Dither.** `lit += dither * 0.2 * ((bayer[(x & 3) + 4 * (y & 3)] + 0.5) / 16 - 0.5)`, with the 4 by 4 table
  `0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5`. 0.2 is one of the look's five steps, so at full strength a
  band's edge dithers across one step and no further.
- **Grain.** `lit += grain * 0.2 * (hash(x, y, pattern) / 16777216 - 0.5)`. The hash is whole-number:
  `h = x * 374761393 + y * 668265263 + pattern * 2246822519`, then `h = (h ^ (h >> 13)) * 1274126177`, then
  `h ^ (h >> 16)`, its low 24 bits, all in unsigned 32-bit arithmetic. `pattern` is `floor(tick / 4)`, 15 patterns
  a second, from the tick `beautify3D` was given. So the grain of tick 240 is the same grain on every machine and
  in every replay.
- **Scanlines.** A row is dark when `floor(y / scanlineRows)` is odd, and a dark row's `lit` is multiplied by
  `1 - scanlines`.

`cell` is 1 under a look with a grid, where a target pixel is a grid pixel. Under a look with none it is
`max(1, floor(height / 264))`, so the pattern is about the size it has on the grid. The pass is compared with a
reference twin in TypeScript within 1 of 255 a channel, as M4's photo pass is. The look after it stays exact for
what it was given.

### Quality and Less motion

**The level reaches the stage through one new member.** Today the shell tells a stage only a pixel-ratio cap.
`Stage` gains `quality?(level: 1 | 2 | 3): void`, one line in core's `stage` part, and the shell's `stage-open`
calls it beside `limitPixelRatio`, in the subscription that is already there: 2 lines, 39 of 60 today. The 3D
stage keeps the level and `beautify3D` reads it. The 2D stage has no such member and nothing changes for it. Auto
is the shell's business: it resolves to 1, 2 or 3 before the call, and steps down on a slow device as it does
today.

**What each level changes** (Type Object, one table in `effect-settings`):

| | Low (1) | Medium (2) | High (3) |
|---|---|---|---|
| The share of an effect's particles that are drawn | a quarter | a half | all |
| The most particles in a frame | 64 | 128 | 256 |
| The most lamps on one draw | 1 | 2 | 4 |
| `shine` | off | on | on |
| Grain | off | on | on |

Retro lighting, the grade, dither and scanlines are the same at every level: they cost one light a draw and at most
one pass.

**What Less motion changes** (the level is M4's `motionLevel()`):

| | Off (0) | Less motion 1 | Less motion 2 |
|---|---|---|---|
| Grain | moves, 15 patterns a second | still: `pattern` is 0 | off |
| A lamp's flicker | on | off | off |
| Particles | as written | every speed and `gravity` halved | the effect's `lessMotion`: `still` or `none` |
| A grade changing with the level | 30 ticks | 15 ticks | at once |

Dither, scanlines and the feather at an area's edge do not move by themselves and are unchanged.

**Neither setting is ever in the state.** Both are read in `draw`. `update` runs the same sums at every level, so a
play recorded at High with Less motion off and replayed at Low with Less motion 2 gives the same hash at every
tick (BFY-58). This is M4's rule for the camera, kept.

### Particles, and the same cue twice (`22-effects`)

**A cue is plain JSON in the game's own state.**

```ts
export type EffectCue3D = {
  id: number
  effect: string
  /** The tick it began, and the seed its particles come from. */
  tick: number
  seed: number
  position3D: Vector3D
  rotation3D?: Quaternion3D
}
export type Effects3D = { count: number; cues: EffectCue3D[] }

createEffects3D(): Effects3D // { count: 0, cues: [] }
playEffect3D(effects: Effects3D, settings: EffectSettings3D, tick: number, effect: string, placement: { position3D: Vector3D; rotation3D?: Quaternion3D }): number
stopEffect3D(effects: Effects3D, id: number): void
stepEffects3D(effects: Effects3D, settings: EffectSettings3D, tick: number): void
particlesAt3D(setting: ParticleSetting3D, cue: EffectCue3D, tick: number, level: { quality: 1 | 2 | 3; motion: 0 | 1 | 2 }, into: Particle3D[]): Particle3D[]
```

- `playEffect3D` is called from `update`. The cue's `seed` is the effect's own `seed` mixed with `effects.count`,
  `(seed + imul(count + 1, 0x9e3779b1)) | 0`, and `count` then goes up by one. It does not draw from the game's
  dice, so adding a puff of sparks never changes what the next enemy rolls.
- `stepEffects3D`, called once a tick, drops a cue older than its effect's `life`. A cue of an effect with
  `repeat` lives until `stopEffect3D`. At most 64 cues are kept, and the oldest that does not repeat gives way.
- Core saves, hashes and replays `Effects3D` with no new part, because it is in the state. A save made in the
  middle of a burst loads and draws the rest of the same burst.

**A particle has no state of its own.** `particlesAt3D` is a closed sum of the cue and the tick. For particle
`index` of a cue, with `age = (tick - cue.tick) / 60` seconds:

1. Its dice are `seededRandom((cue.seed + imul(index + 1, 0x85ebca6b)) | 0)`, drawn in a fixed order: the turn
   round the direction, the lean off it, the speed, the colour.
2. Its direction is `direction3D` leaned by up to `spread` and turned by a whole turn, from core's `sine` and
   `cosine`. Degrees become radians by one multiply, `degrees * 0.017453292519943295`.
3. Its place is `position3D + direction * speed * age + (0, gravity, 0) * age * age / 2`, turned by the cue's
   `rotation3D`.
4. Its size is `size * (1 - age / life)` for `shrink`, and `size` for `none`. It is gone when `age >= life`.
5. An effect with `repeat` is a train of bursts: burst `floor(age / repeat)` has the cue's seed mixed with its own
   number, and `age` is counted from that burst's start.

So nothing is stepped, nothing drifts, and a frame drawn at tick 300 from a save equals the frame drawn at tick
300 after playing every tick before it.

**The same cue gives the same effect, at the chosen quality and Less motion.** That is the row's test, and three
rules make it hold:

- Every number comes from `seededRandom`, core's `sine` and `cosine`, `+`, `-`, `*`, `/` and `Math.sqrt`. No file
  in `particles`, `modern-light`, `retro-light`, `light-areas`, `grades` or `retro-screen` calls `Math.random`,
  `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2`, `Math.acos`, `Math.asin`, `Math.exp`, `Math.pow` or
  `Math.hypot`, reads a clock, or has a module-level `let`, `var` or written collection (BFY-16).
- **Quality takes a prefix.** At a share of a half, the particles drawn are indexes 0 to `ceil(count / 2) - 1`, and
  each is the particle it is at High. Low is a part of Medium, which is a part of High (BFY-19).
- **Less motion is a rule of the level, not of the machine.** At level 1 each speed and `gravity` is halved in the
  sum. At level 2 a `still` effect shows every particle at its place at `age = life * 0.35`, not moving and not
  shrinking, for the effect's `life`, and a `none` effect shows nothing (BFY-20).

`particlesAt3D(setting, cue, tick, level)` called twice gives the same numbers to the bit, in Node and in every
browser (BFY-17, BFY-56).

**Drawing them.** `drawEffects3D(effects)` is called from `draw` after `beautify3D`. For each cue it asks
`particlesAt3D` at the frame's tick, quality and motion, and draws each particle as one small box from M1's pool,
with the effect's `material`, one `owner` for the cue and the light of the cue's place. They go in M1's solid pass
with depth and owner like every other solid, so they sort against meshes and splats with no blending and no new
pass (H7). M3's `drawPuff3D` and `drawLandingMark3D` are unchanged.

**From JSON.** A game with no code of its own for it cues an effect from a rule or a step with the action
`effect-3d`: `{ "name": "effect-3d", "params": { "effect": "sparks", "at": "lantern-1" } }`, where `at` is a scene
object's path.

- **Where it is registered.** `registerEffectAction3D(rules, read)` takes core's `RuleManager` and calls its
  `registerAction('effect-3d', run, effectActionParams3D)`, with neither option: it is not a player command, and it
  is not `presentation`, because it writes a cue into the state. `read(subject)` gives the run the game's
  `Effects3D`, the settings, the resolved scene and the tick. The 3D package takes the manager as a parameter and
  imports nothing of `extensions`.
- **Its values.** `effectActionParams3D` is a strict object: `effect`, a name by the pattern above, and `at`, a
  scene object's path. An unknown field, or a missing one, is refused with the field's name.
- **How `automata check` learns the name.** `./scene` exports `effectActions3D`, `{ 'effect-3d': effectActionParams3D }`,
  the shape an extension's `actions` has. The tools' 3D check file hands it to the rules check beside the listed
  extensions' `actions`, so `effect-3d` is a known action with checked values in a rules file and in a sequence's
  `run` step, and an unknown action name is still refused. The link check above then reads its `effect` and its
  `at`.

`seededRandom` moves from core's sound feature to `game/random.ts`, beside `random`, and is exported. `audio.ts`,
its one caller, imports it from there. `core/audio` falls by about 10 lines, and `core/rest` gains about 12.

### The sample game (`21`): Lantern Yard

**What it is.** One short level and a roof, three to five minutes, for a first-time player. It is an original
slice with placeholder names. The owner's remake supplies its own story, names and level later, as content files
(H19, [Owner gates](#owner-gates)).

**The minute-to-minute.** You are the keeper. Night is coming and the harbour's three lanterns are out.

1. **The quay.** You start on the quay at dusk. A hint over the first lantern says "Light it". Walk to it and hold
   the action: the keeper reaches up, sparks fly, the lantern glows and the goal line reads "Lanterns 1 of 3".
2. **The hall.** A door leads into a dark hall watched from a rail. The second lantern is here. Lighting it turns
   on a real lamp, and the hall goes from near black to warm. This is the one modern room.
3. **The yard.** The third lantern is past the gate, and a watchman walks round it. If he sees you he calls out,
   and you are put back at the last checkpoint with nothing lost. Stay behind the crates and move when his back is
   turned, or wait in the shade of the arch, where you are darker and he sees less far. The arch is a scene object
   with a `region` and the tag `shade`. The watchman's range is `shadeRange` while the keeper's place is in a
   region with that tag, read from `query.areasAt`, so the rule is the world's and needs no Beautify. M6-12 later
   puts a `lightArea3D` on the same object, which is what makes the keeper look darker there.
4. **The gate and the roof.** The third lantern opens the gate. The stairs behind it lead to the roof, a second
   level with a dawn grade, and the win area ends the game.

One main action, one goal on screen, one thing that pushes back. That is the "drunk grandma" test of `REVIEW.md`:
the hint says what to do, the goal line counts, and a mistake costs a few seconds.

**What each milestone does in it.**

| Milestone | In the game |
|---|---|
| M1 | `openStage3D` with `automataLook3D` by default; `"surface"`: the walls, crates, lanterns, stairs and gate are meshes, the two trees and the sky dome are splats, and the keeper is drawn as splats with a `?surface=mesh` switch; the set is a `scene3D` file with a lantern prefab used three times; hints over lanterns through `project3D` |
| M2 | one `figure3D` file, `keeper`, on `bendyFull` until the final figures land; clips layered with `playClip3D`: `idle` under `walk`, `wave` on the upper body at the win |
| M3 | Rapier through `physics3D`; `floatingCapsule3D` and `movement3D`; the harbour is an `environment3D` file with crafted pieces; world play: two checkpoints, a `death` area under the quay's edge, a `door` to the roof, a `win` area, `start3D` places; the watchman is a systemic brain that walks round the gate with `walk-to-3d`, sees with `sees3D` and hears a run with `hears3D`; `poseSolverLayer3D` keeps the keeper's feet on the steps, reaches the hand to a lantern and turns the head to a place the game hands it, the watchman's once M6-10 is in |
| M4 | the shoulder camera on the quay and in the yard; a rail camera in the hall; an orbit camera on the roof; camera areas blend between them; 3D sound for the watchman's steps and call and each lantern's hum; the compass, photo mode and aim help once their mockups are approved |
| M5 | a ten-second intro and ending, each a `skippable` `sequence` file: `camera.rail` down the hall's rail, `camera.move` to the first lantern, two `say` lines, a `move` that walks the watchman to the gate through `walkerFor3D`, and `camera.reset`; the skip prompt through `sequencesUi` once mockup S is approved |
| M6 | the quay, arch and yard are retro areas and the hall is modern; `dusk` and `dawn` grades by level; the `crt` screen; `sparks` on lighting a lantern, `embers` repeating over a lit one, `dust` on a landing; `brass` and `ember` materials |

**Both lighting modes, in the room and by a switch.** The rooms are authored as above. The sample also has one
action, `lighting`, a button in its controls file with a key (L), a pad button and a touch button. It steps a
value in the game's state through "as authored", "all retro" and "all modern", and the game then picks one of
three lighting sets from the same effects file. It is a recorded input, so a replay shows the same switch on the
same tick. It uses the touch controls and the Controls screen that exist, so it needs no mockup (H17).

**Touch first, and every device.** The left stick moves, a drag on the picture looks and a double tap re-centers,
as M4-4 builds them, with two touch buttons, `act` and `jump`, and `lighting` under "…", inside the owner's rule
of two actions on the bar. Keys, the mouse, a trackpad and a gamepad use `controls3D`'s five actions with `act`,
`jump` and `lighting` added. Nothing walks by the pointer.

**Six languages.** `messages/{en,es,pt,ja,zh,ko}.json`, about 40 short lines each: the title, the goal line, the
hints, the watchman's call, the two win lines and the spoken lines. Every screen is one of the starter's, copied
from `template-3d`, so the shell's own words are already in all six.

**Accessibility.** The shell's settings do their work with no code in the game: Bigger text, Most contrast and
the dyslexia letters change the HUD, the hints and every screen. The game's part is that nothing needed to play is
told by light alone:

- each lantern has a hint and a goal mark, lit or not, and the goal line counts them;
- the watchman has a sound mark and a hit arc when he sees you, so he can be played muted;
- under Less motion the camera's widening, the grain, the flicker and the particles follow the tables above.

Beautify itself does not read the contrast setting: no seam hands it to a game today, and the owner's rule is that
a palette or contrast choice never filters the whole picture. The sample keeps its grain and scanlines low enough
that the HUD's own contrast check passes over them (G3D-43).

**Where it lives.** `packages/sample-3d/`, a private workspace package, so it resolves the six packages it uses
from the workspace with no publish:

```text
packages/sample-3d/
  package.json, index.html, vite.config.ts, tsconfig.json, README.md
  make-assets.ts            writes public/models/*.glb and public/sounds/*.wav from code, at build
  messages/{en,es,pt,ja,zh,ko}.json
  public/automata.json
  public/config/{controls,physics,movement,cameras,effects}.json
  public/content/{harbour,harbour-set,roof,levels,goals,brains,rules}.json
  public/figures/keeper.json
  public/screens/{flow,hud,menu,pause,save,saves,win}.json
  src/main.ts, src/game.ts, src/features/<part>/**
  tests/**
```

- **No picture, sound, font or model file is committed.** `make-assets.ts` writes them, as the shell's test game
  makes its sounds: the keeper's `.glb` from `bendyFull`'s code with M2's deterministic writer and its baked
  splats with M2's baker, two splat trees and a sky dome written point by point, and eight short sounds as plain
  tones. The same inputs give the same bytes, and `public/models/` and `public/sounds/` are in the package's
  `.gitignore`. Crafted pieces need no file: they are parts in `harbour.json`.
- **The words are committed.** Six `messages` files are words files under `packages/`, which
  `tests/no-content.test.ts` refuses. M6-8 adds `packages/sample-3d/messages/` to that test's allowed folders, as
  the test game's folder is (H14).
- **`automata.json`** has `"size": [640, 360]`, the six languages, no `look3D` (so it is `automata`), and
  `"extensions": ["life", "levels", "goals", "paths", "brains", "maps"]`, with `"compass"` added by M6-14 and
  `"talk"` and `"sequences"` by M6-17. M6-18 hands in `sequencesUi`, which is listed under the same `sequences`
  name.

**Parts and budgets of the sample.** It is parted from its first commit, and its table is its layer order:

| # | Part and folder | Budget | Holds | Imports |
|---|---|---|---|---|
| 1 | `settings` | 120 | reading the config files into the settings each package takes; the frame-time budget | |
| 2 | `world` | 200 | compiling the harbour, its bodies, areas and start places, world play, the gate | `settings` |
| 3 | `player` | 200 | the capsule, movement, the figure's clips and the pose intents | `settings`, `world` |
| 4 | `lanterns` | 150 | reach, lighting a lantern, its lamp and cue, the goal | `settings`, `world`, `player` |
| 5 | `watchman` | 150 | the brain's facts, the walk, being seen | `settings`, `world`, `player` |
| 6 | `cameras` | 120 | the look input, the director, the listener | `settings`, `world`, `player` |
| 7 | `lighting` | 150 | the three lighting sets, the level's grade and screen, the cues | `settings`, `world`, `lanterns` |
| 8 | `story` | 120 | the intro and the ending | `settings`, `lanterns`, `cameras` |
| 9 | `view` | 250 | `draw`: the scene, the figures, Beautify, the effects | `settings`, `world`, `player`, `lanterns`, `watchman`, `cameras`, `lighting`, `story` |
| 10 | `rest` | 120 | `main.ts` and `game.ts` | |

That is 1,580 lines over 10 parts, none over 300.

**The frame-time budget.** 16.7 ms a frame at Medium on a mid-range phone, and never over 33.3 ms, measured with
`automata smooth` on real hardware, as `AGENTS.md` asks. The numbers it is held to are in `settings`: at most 40
crafted pieces, 3 figures, 4 lamps and 128 particles in view at Medium. A software renderer reports "not
measured", never a pass.

**The same game in code and in JSON.** The queue's rule is to run the same inputs through code alone and through
hand-written JSON. The sample ships its files as JSON. `tests/lib/in-code.ts` writes the effects, the camera
settings and the whole roof level again in code, through `effects3D(data)`, `cameras3D(data)`, `scene3D(data)`
and `environment3D(data)`, and the same recorded inputs must give the same hash at every tick both ways, after a
save and a reload in the middle (G3D-39).

### The preview route and the move to Examples

**The preview route.** `scripts/preview.ts build <folder>` runs the sample's `make-assets.ts`, builds
`packages/sample-3d` with the shell's `buildGame` into `<folder>/sample-3d`, and adds "Play the 3D sample game" to
the preview comment. The Beautify fixture, a small scene with two retro areas, a modern room and one bendy, is
`<folder>/beautify`. Both are behind Cloudflare Access with the rest of the preview.

**The move to Examples** is M6-20. It is a copy, run from a checklist in `packages/sample-3d/README.md`, and it
starts only when every line of the gate is true:

| # | Gate | Whose |
|---|---|---|
| 1 | `@automataframework/extensions`, `3d`, `physics` and `worlds` each have a first npm version and a Trusted Publisher. `core`, `shell` and `tools` are already published | the owner |
| 2 | M6-13 is merged and green on `main`, and a preview version that holds it is on npm | the full suites on `main` |
| 3 | The owner has walked the slice on a small phone, a tablet and a computer, each way up, and recorded frame times at Medium | the owner |
| 4 | The owner has said which story and names the public game carries (H19) | the owner |

The checklist, each line checked in the Examples pull request:

1. Copy `packages/sample-3d` to the Examples repository's folder for it, without `node_modules`, `dist` and the
   made `public/models` and `public/sounds`.
2. In `package.json`, replace each `workspace:*` with the one preview version of gate 2, drop `"private"` only if
   the Examples repository's own rule asks for it, and keep `vite` at its pin.
3. Run `make-assets.ts` once and commit what it writes. Examples holds content, and a copy there has no workspace
   test library to import. If M6-19 has landed, copy `@automataframework/base-3d`'s files instead of the made
   keeper, as that package's README says.
4. Run `automata check`, the Node replay and the three journeys against the installed packages, with no path into
   this repository left in any file (a search for `packages/` and `workspace:` finds nothing).
5. Add the readme, the Site preview and the feature map link, as the queue's "What counts as done" asks.
6. Capture real screenshots on a small phone, a tablet and a computer in each supported orientation and show them
   in the pull request.

Nothing in the checklist changes a line of the game. If a step would, that is a bug in M6-13 and is fixed here
first.

### Owner gates

Each gate holds exactly the unit named and nothing else. Every other unit is built, tested and merged without it.

| Gate | What stands in until then | The unit it holds | What the swap changes |
|---|---|---|---|
| The final `automataBase3D` figures (M2-8) | `bendyFull`, written in code | M6-19 | `public/figures/keeper.json` and the lines of `make-assets.ts` that make the keeper. No source file under `src/` |
| The final Automata 56 colours (M1's D7) | M1-4's 56 provisional values | none in M6 | M1's `automata-56.ts`. The sample names no palette colour, so its pictures are shot again and nothing else changes (G3D-44) |
| Mockup A, the aim help slider (`17-q`) | the game has no aim targets listed | M6-16 | three `aimTarget3D` components |
| Mockup B, the compass bar (`17-compass`) | the goal marks and the goal line | M6-14 | one HUD item and one word in `"extensions"` |
| Mockup C, photo mode (`18a`) | no Photo row | M6-15 | one row in `pause.json` |
| Mockup S, the skip prompt (`20-q`), through M5-7 | the intro and ending play through, and the `sequences.skip` command skips them in a test | M6-18 | `sequencesUi` handed in: one line of `src/game.ts` |
| The remake's story and names (H19) | the placeholder words | M6-20 | words and content files |
| The npm publishes and Trusted Publishers | the workspace | M6-20 | `package.json` in the Examples copy |
| The walk on real devices | emulation, labelled as emulation | M6-20 | nothing: it is evidence |

### Parts, budgets and layers

Every new line sits in a feature with its own budget in `scripts/check-line-budgets.ts`. **No budget that exists on
`main`, in M1, in M2, in M3, in M4 or in M5 is raised, and no new budget is over 300.** Each table is in layer order,
lowest first, and its "Imports" column lists every feature of the same package a part may reach. Each one is above
it in the order block that follows.

**`packages/3d`**, 13 new parts:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `effect-schema` | 250 | `effects3D`, its schema and kind, the bad-number sentences | | scene |
| `effect-settings` | 120 | `readEffects3D`, `EffectSettings3D`, the defaults, the quality table | `effect-schema` | scene |
| `effect-scene` | 150 | `effectComponents3D`, `sceneLighting3D` | `maths`, `scene-schema`, `scene-resolve`, `effect-schema`, `effect-settings` | scene |
| `effect-check` | 150 | the rows and the one `LinkCheck` | `scene-schema`, `scene-resolve`, `effect-schema`, `effect-settings`, `effect-scene` | scene |
| `light-areas` | 120 | `areaAt3D`, a region's depth, the mode of a place | `maths`, `effect-settings`, `effect-scene` | scene |
| `retro-light` | 100 | a place's retro light, the feather | `maths`, `effect-settings`, `light-areas` | scene |
| `modern-light` | 150 | `lampsFor3D`, the flicker, a lamp's numbers | `maths`, `effect-settings`, `light-areas` | scene |
| `particles` | 250 | `Effects3D`, the four calls, `particlesAt3D`, `registerEffectAction3D` | `maths`, `effect-settings` | scene |
| `grades` | 100 | `gradeTable3D`, mixing two tables | `effect-settings` | scene |
| `retro-screen` | 100 | the dither table, the hash, the scanline rule, what a level turns off | `effect-settings` | scene |
| `light-shaders` | 150 | `retroLit` and `modernLit` in WGSL and GLSL, the lamp uniforms | `backend` | main |
| `beautify-pass` | 200 | the grade and screen shader pair and its numbers | `grades`, `retro-screen`, `backend`, `look` | main |
| `beautify` | 200 | `beautify3D`, the light slot's filler, `drawEffects3D` | `effect-settings`, `light-areas`, `retro-light`, `modern-light`, `particles`, `grades`, `retro-screen`, `backend`, `surfaces`, `beautify-pass`, `draw` | main |

That is 2,040 lines: 1,490 over 10 parts in the Node-safe entry and 550 over 3 in the browser entry.

**The order, lowest first.** A name from M1 to M5 keeps the place its own spec gave it.

```text
3d: maths, two-bone, scene-schema, scene-resolve, glb, gltf-meshes, gltf-splats, gltf-skins, gltf-clips, scene-check, bone-names, rig, clips, pose, pose-intent, pose-feet, pose-reach, pose-look, pose-solver, figure-schema, figure-read, figure-check, camera, grid, camera-settings, controls, camera-angles, look-input, camera-collision, spring-arm, aim-help, camera-feel, shoulder-camera, wall-fade, orbit-camera, rail, rail-camera, camera-blend, camera-scene, camera-director, cutscene-camera, cutscene-steps, cutscene-check, photo-filters, photo-camera, effect-schema, effect-settings, effect-scene, effect-check, light-areas, retro-light, modern-light, particles, grades, retro-screen, png, bake-sample, bake-splats, glb-write, bake, backend, backend-webgpu, backend-webgl2, backend-open, skin-shaders, light-shaders, surfaces, mesh-surface, splat-surface, look, plain-look, automata-look, photo-pass, beautify-pass, shapes, assets, draw, effects, figures, fade, photo-port, beautify, frame-hooks, stage, run
sample-3d: settings, world, player, lanterns, watchman, cameras, lighting, story, view
```

**The totals, summed by script from these tables before the commit.**

| Package | New parts | New budget lines | Largest |
|---|---|---|---|
| `packages/3d` | 13 | 2,040 | 250 |
| `packages/sample-3d` | 10 | 1,580 | 250 |
| In all | 23 | 3,620 | 250 |

**Existing parts M6 changes, each inside its budget, counted.** A part that would pass its budget is split, never
raised, and the unit says so in its report.

| Part | At the base | M6 adds at most | Why |
|---|---|---|---|
| `core/stage` | 204 of 220 | 1 | `quality?` on `Stage`. With M4's 2 that is 207 |
| `core/audio` | 502 of 550 | -10, then +2 | `seededRandom` leaves `voices.ts`, and `audio.ts`, its one caller, imports it from `game/random.ts` |
| `core/rest` | 1,855 of 2,100 | 12 | `seededRandom` in `game/random.ts` and its export. With M4's 70 that is 1,937 |
| `shell/stage-open` | 39 of 60 | 2 | it calls `stage.quality?.(level)` |
| `tools` | 2,607 of 3,000 | 40 | the effects kind, components and link check in M1-2's 3D check file; M2's rule above |
| `3d/backend` | 106 of 150 | 6 | a draw's lamps in `SurfaceFrame3D`; the second `filtered` target in the `filterColour` contract |
| `3d/backend-webgpu`, `3d/backend-webgl2` | 238 of 300, 201 of 300 | 15, 15 | the second `filtered` target. M4 adds 80 to each first, which takes WebGPU's to 318, so M2's rule applies: the unit puts these lines in a new part of at most 100 lines above the backend and reports it |
| `3d/surfaces` | 23 of 80 | 12 | `DrawLight3D`, `tint`, the slot's type |
| `3d/mesh-surface`, `3d/splat-surface` | 120 of 250, 0 of 300 | 20, 20 | the world position, the call to a lighting chunk, the uniforms |
| `3d/draw` | 96 of 200 | 14 | the light slot, the `material` option. With M4's 15 that is 125 |
| `3d/stage` | 157 of 300 | 6 | `quality`, and the level handed to the frame. With M4's 6 that is 169 |
| `3d/rest` | 23 of 100 | 13 | one `export * from` a part, under M2's rule for the entries: M2's 41, M3's 7, M4's 22, M5's 3 and M6's 13 are 86 |
| M2's `figures` | 200, not built | 6 | a figure asks the slot with its root's place |
| M4's `frame-hooks` | 80, not built | 8 | the grade before the photo pass and the screen after it. It gains one import, `beautify`, which sits right below it in the order and holds the call into `beautify-pass` |

`shell/settings`, `shell/formats`, `shell/screens`, `shell/root`, `Hud.svelte` and every `.svelte` file do not
change by a line. M3's `effects` part and both `worlds` entries do not change.

Rules that hold the layers:

- Every file `scene.ts` reaches is a part marked "scene", and no such part names `document`, `window`,
  `navigator`, `GPU` or `WebGL`. Each unit adds its Node-safe parts to the named list M2-1 made.
- No M6 part of `packages/3d` imports `@automataframework/physics`, `@automataframework/worlds` or
  `@automataframework/extensions`.
- `retro-light` and `modern-light` do not import each other, in either direction.
- `draw` imports no M6 part. `beautify` fills a slot whose type is in `surfaces`.
- `packages/sample-3d` is imported by no package.

## Units

Each unit is one pull request that can be checked alone. A unit starts when every unit in its "Waits on" cell is
merged, and for a unit with an owner gate when that gate is passed as well. Two units may be built at the same
time exactly when neither waits on the other, directly or through another unit. There is no other rule.

| Unit | Rows | Waits on | Result |
|---|---|---|---|
| M6-1 | `22-effects` | M1-2 | The effects file in code and in JSON; the settings; `seededRandom` out of the sound feature |
| M6-2 | `22-effects` | M6-1, M1-6 | The three components, a scene's light areas and lamps, the link check |
| M6-3 | `22-effects` | M6-1, M6-2 | Particles, headless: cues in the state, the closed sum, the `effect-3d` action |
| M6-4 | `22-t` | M6-2, M1-4, M2-4 | Retro lighting on both backends; characters lit by their area; the quality seam; the Beautify fixture |
| M6-5 | `22-t` | M6-4, M4-3 | Modern lighting on both backends; the two modes kept apart |
| M6-6 | `22-t` | M6-4, M4-13 | The grade and the retro screen, in order with the fade and the photo pass |
| M6-7 | `22-effects` | M6-3, M6-5, M6-6 | Particles and materials drawn; the same cue at each quality and Less motion level; the feature map |
| M6-8 | `21` | M1-7, M3-8, M3-9, M4-4 | The sample package: the harbour, the keeper's capsule walking it, the preview route |
| M6-9 | `21` | M6-8, M2-6, M3-12 | The keeper as a figure: layered clips and the pose solver |
| M6-10 | `21` | M6-8, M3-10, M4-7 | The play: lanterns, the watchman, the gate, checkpoints, the roof, sound |
| M6-11 | `21` | M6-8, M4-11, M4-17 | The rail camera in the hall, the orbit camera on the roof, camera areas |
| M6-12 | `21` | M6-7, M6-10 | Beautify in the game: areas, lamps, grades, the screen, cues, the lighting switch |
| M6-13 | `21` | M6-9, M6-10, M6-11, M6-12 | The whole slice: journeys on every device, six languages, accessibility, code and JSON, frame times |
| M6-14 | `21` | M6-10, M4-9 | The compass bar in the game (mockup B, through M4-9) |
| M6-15 | `21` | M6-12, M4-15 | Photo mode in the game (mockup C, through M4-15) |
| M6-16 | `21` | M6-10, M4-6 | Aim help in the game (mockup A, through M4-6) |
| M6-17 | `21` | M6-10, M6-11, M5-5 | The intro and the ending, with spoken lines |
| M6-18 | `21` | M6-17, M5-7 | Hold to skip in the game (mockup S, through M5-7) |
| M6-19 | `21` | M6-9, M2-8 | The final figures swapped in (owner-gated through M2-8) |
| M6-20 | `21` | M6-13, the four gates of the move | The game in the Examples repository |

Read from that table: M6-1 waits on one unit of another milestone, M1-2. M6-3 waits on M6-2 only for the link check its action joins, and
then runs beside M6-4.
M6-6 waits on M4-13, which is headless, and never on photo mode's mockup. M6-8 to M6-11 wait on nothing of
Beautify, so the game's world, figure, play and cameras are built beside it. M6-13, the whole playable slice,
waits on M6-9 to M6-12 and on no owner gate. M6-14 to M6-19 each wait on one gated or later thing and on nothing of each
other, and no unit waits on any of them but M6-18 on M6-17. M6-15 waits on M6-12 because its picture must keep
the level's grade. M6-20 is last.

Where a unit names a unit of another milestone, that is the last one it needs. M6-4 waits on M1-4 for the look and
splats and on M2-4 for a drawn figure. M6-5 waits on M4-3 for `motionLevel()`. M6-6 waits on M4-13 for
`filterColour`, the photo pass and `frame-hooks`, which brings M4-3 with it. M6-8 waits on M1-7 for `template-3d`'s
screens, on M3-8 for the compiled world and its doors, on M3-9 for world play and on M4-4 for the shoulder camera
with touch look. M6-9 waits on M2-6 for `automata bake` and on M3-12 for the pose solver. M6-10 waits on M3-10 for
the brains' senses and `walk-to-3d` and on M4-7 for 3D sound. M6-11 waits on M4-17, which brings the rail and the
orbit camera, and on M4-11 for the whole-wall fade, which M4-17 does not bring. M6-17 waits on M5-5, the gate
fixture, which brings the shapes (M5-1), the runners (M5-3) and the 3D walker (M5-4) and proves them together.
M6-18 waits on M5-7 for `sequencesUi`, and not on M5-8, which only adds the prompt to M5's own fixture.

The roadmap's waits hold. `22-t` and `22-effects` wait on step 20 in the roadmap. M6-1 to M6-7 need nothing of
step 20 and wait on M4 only where they use it (H21), and the owner's 2026-12-18 order is kept: Beautify is built
before the game, since M6-12 and M6-13 wait on M6-7. `21` waits on step 20 and Beautify: M6-13 waits on M6-12, and
the two cutscene units wait on M5-5 and M5-7.

**How paths are written below.** A path that starts with `<root>/` is from the top of the repository. A path that
starts with `packages/` is too. Every other path is under `packages/3d/` in M6-1 to M6-7 and under
`packages/sample-3d/` in M6-8 to M6-20.

### M6-1: the effects file

Adds: `src/features/{effect-schema,effect-settings}/**`, `tests/features/{effect-schema,effect-settings}/**`,
`tests/fixtures/effects/effects.{json,ts}` (the same settings twice);
`packages/tools/tests/features/check/effects.test.ts`.

Changes: `packages/core/src/features/game/random.ts` (`seededRandom`), `packages/core/src/features/audio/voices.ts`
(it leaves), `packages/core/src/features/audio/audio.ts` (it imports it from `game/random.ts`), `packages/core/src/index.ts`, `packages/core/tests/features/game/dice.test.ts` (the eight numbers); `src/scene.ts`,
`tests/architecture.test.ts` (the two parts after `photo-camera`); M1-2's 3D check file under
`packages/tools/src/features/check/` (the `effects3D` kind); `<root>/scripts/check-line-budgets.ts` (3D's two
parts), `<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over `3d/effect-schema`),
`<root>/tests/dimension-names.test.ts` (one more planted case: `lamp`, `lightArea` and `effects` from the package
`3d` are refused, and `lamp3D`, `lightArea3D` and `effects3D` pass).

`<root>/tsconfig.json` and `packages/3d/tsconfig.build.json` do not change in M6-1 to M6-7: no entry is new.
`<root>/knip.json` changes once in them, in M6-4, for the Beautify fixture's browser entry, and again in M6-8 for
the sample package.

Verify: BFY-1 to BFY-7.

### M6-2: components, light areas and the link check

Adds: `src/features/{effect-scene,effect-check,light-areas}/**`,
`tests/features/{effect-scene,effect-check,light-areas}/**`,
`tests/fixtures/lit-rooms/{scene.json,scene.ts}` (two retro areas, a modern room, three lamps, the same scene
twice).

Changes: `src/scene.ts`, `tests/architecture.test.ts`; M1-2's 3D check file under
`packages/tools/src/features/check/` (`effectComponents3D`, `effectActions3D` and the link check),
`packages/tools/tests/features/check/effects.test.ts`; `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`.

Verify: BFY-8 to BFY-14.

### M6-3: particles, headless

Adds: `src/features/particles/**`, `tests/features/particles/**`.

Changes: `src/features/effect-check/**` and its test (the `effect-3d` action's row), `src/scene.ts`, `tests/architecture.test.ts`;
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`.

Verify: BFY-15 to BFY-22.

### M6-4: retro lighting and the quality seam

Adds: `src/features/{retro-light,light-shaders,beautify}/**`, `tests/features/{retro-light,beautify}/**`,
`tests/lib/reference-lights.ts` (both lighting sums in TypeScript), `tests/fixtures/beautify/**` (the lit rooms
with one bendy, in code), `tests/features/retro-light.spec.ts`;
`packages/shell/tests/features/stage-open/open.test.ts` (the level reaches a stage that takes it).

Changes: `src/features/{surfaces,mesh-surface,splat-surface,draw,stage}/**`, M2's `src/features/figures/**`,
`tests/lib/reference-backend.ts`, `src/index.ts`, `src/scene.ts`, `tests/architecture.test.ts`;
`packages/core/src/features/stage/stage.ts` (`quality?`), `packages/shell/src/features/stage-open/open.ts`;
`<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/scripts/preview.ts` and
`<root>/tests/scripts/preview.test.ts` (`<folder>/beautify`), `<root>/knip.json` (the fixture's browser entry),
`<root>/docs/superpowers/features.md` (retro lighting, characters lit by their area),
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: BFY-23 to BFY-32.

### M6-5: modern lighting

Adds: `src/features/modern-light/**`, `tests/features/modern-light/**`, `tests/features/modern-light.spec.ts`.

Changes: `src/features/{light-shaders,beautify,backend,mesh-surface,splat-surface}/**`,
`tests/lib/reference-lights.ts`, `tests/lib/reference-backend.ts`, `tests/fixtures/beautify/**`, `src/scene.ts`,
`tests/architecture.test.ts`; `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/docs/superpowers/features.md` (modern lighting),
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: BFY-33 to BFY-40.

### M6-6: the grade and the retro screen

Adds: `src/features/{grades,retro-screen,beautify-pass}/**`, `tests/features/{grades,retro-screen}/**`,
`tests/lib/reference-beautify.ts`, `tests/features/beautify-pass.spec.ts`.

Changes: `src/features/{backend,backend-webgpu,backend-webgl2}/**` (the second `filtered` target),
`src/features/beautify/**`, M4's `src/features/frame-hooks/**`, `tests/lib/reference-backend.ts`,
`tests/fixtures/beautify/**`, `src/index.ts`, `src/scene.ts`, `tests/architecture.test.ts`;
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/docs/superpowers/features.md` (grading, the retro screen), `<root>/playwright.config.ts` (the new browser
test joins the 3D projects).

Verify: BFY-41 to BFY-51.

### M6-7: particles and materials drawn

Adds: `tests/features/effects.spec.ts`.

Changes: `src/features/beautify/**` (`drawEffects3D`, materials on a draw), `src/features/draw/**` (the `material`
option), `tests/fixtures/beautify/**`, `src/index.ts`; `packages/create-automata/template-3d/public/config/` and
`template-3d/src/game.ts` (one effects file with one `puff`, and one `beautify3D` call, inside the template's 700),
`packages/create-automata/tests/`; `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/docs/superpowers/features.md` (particles, materials, quality and Less motion),
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: BFY-52 to BFY-60.

### M6-8: the sample package

Adds: `package.json`, `tsconfig.json`, `index.html`, `vite.config.ts`, `README.md`, `.gitignore`,
`make-assets.ts`, `messages/{en,es,pt,ja,zh,ko}.json`, `public/automata.json`,
`public/config/{controls,physics,movement,cameras}.json`, `public/content/{harbour,harbour-set,levels}.json`,
`public/screens/**`, `src/main.ts`, `src/game.ts`, `src/features/{settings,world,player,cameras,view}/**`,
`tests/architecture.test.ts`, `tests/features/{world,player}/**`, `tests/journeys/walk.spec.ts`.

Changes: `<root>/scripts/check-line-budgets.ts` (the sample's ten parts), `<root>/tests/scripts/check-line-budgets.test.ts`
(a planted file over `sample-3d/view`), `<root>/tests/no-content.test.ts` (the one allowed folder, with a planted
case each way), `<root>/knip.json` (the package's entries), `<root>/pnpm-lock.yaml` (workspace links only),
`<root>/scripts/select-browser-tests.ts` and `<root>/tests/scripts/select-browser-tests.test.ts` (the sample's
journeys run when any package it uses changes), `<root>/scripts/preview.ts` and
`<root>/tests/scripts/preview.test.ts` (`<folder>/sample-3d` and its link), `<root>/playwright.config.ts` (the
sample's journeys on the three profiles), `<root>/docs/superpowers/features.md` (the sample game).

`<root>/tsconfig.json` changes only if the sample's own `tsconfig.json` must be excluded from the root's include,
as the starter's template is.

Verify: G3D-1 to G3D-9.

### M6-9: the keeper as a figure

Adds: `public/figures/keeper.json`, `tests/features/player/figure.test.ts`, `tests/journeys/figure.spec.ts`.

Changes: `make-assets.ts` (the keeper's model and its bake), `public/automata.json`, `src/features/{player,view}/**`,
`src/game.ts`; `<root>/playwright.config.ts`.

Verify: G3D-10 to G3D-14.

### M6-10: the play

Adds: `public/content/{roof,goals,brains,rules}.json`, `src/features/{lanterns,watchman}/**`,
`tests/features/{lanterns,watchman}/**`, `tests/journeys/play.spec.ts`, `tests/replays/through.json` (one recorded
play, start to win).

Changes: `make-assets.ts` (the sounds), `public/automata.json`, `public/content/{harbour,harbour-set,levels}.json`,
`public/screens/hud.json`, `messages/*.json`, `src/features/{world,player,view}/**` (the keeper's look is handed
the watchman's place), `src/game.ts`;
`<root>/playwright.config.ts`.

Verify: G3D-15 to G3D-24.

### M6-11: the cameras

Adds: `tests/features/cameras/**`, `tests/journeys/cameras.spec.ts`.

Changes: `public/config/cameras.json`, `public/content/{harbour-set,roof}.json` (the camera objects, the rail, the
camera areas), `src/features/{cameras,view}/**`; `<root>/playwright.config.ts`.

Verify: G3D-25 to G3D-28.

### M6-12: Beautify in the game

Adds: `public/config/effects.json`, `src/features/lighting/**`, `tests/features/lighting/**`,
`tests/journeys/lighting.spec.ts`.

Changes: `public/automata.json`, `public/config/controls.json` (the `lighting` action),
`public/content/{harbour-set,roof}.json` (the light areas, lamps and materials), `messages/*.json`,
`src/features/{lanterns,view}/**`, `src/game.ts`; `<root>/playwright.config.ts`.

Verify: G3D-29 to G3D-36.

### M6-13: the whole slice

Adds: `tests/lib/in-code.ts`, `tests/features/parity.test.ts`,
`tests/journeys/{through,keyboard,gamepad,touch,access,languages}.spec.ts`.

Changes: `README.md` (how to play, and the move checklist), `messages/*.json`, any part a finding names;
`<root>/playwright.config.ts`, `<root>/docs/superpowers/features.md` (the journeys).

Verify: G3D-37 to G3D-47.

### M6-14: the compass in the game (waits on M4-9)

Adds: `tests/journeys/compass.spec.ts`.

Changes: `public/automata.json` (`"compass"`), `public/screens/hud.json` (the compass item), `src/game.ts` (the
extension handed in); `<root>/playwright.config.ts`.

Verify: G3D-48 to G3D-49.

### M6-15: photo mode in the game (waits on M4-15)

Adds: `tests/journeys/photo.spec.ts`.

Changes: `public/screens/pause.json` (the Photo row), `src/features/view/**` (`photoBounds3D`);
`<root>/playwright.config.ts`.

Verify: G3D-50 to G3D-51.

### M6-16: aim help in the game (waits on M4-6)

Adds: `tests/journeys/aim.spec.ts`.

Changes: `public/content/harbour-set.json` (three `aimTarget3D` components, one a lantern),
`src/features/cameras/**` (the targets handed to the camera); `<root>/playwright.config.ts`.

Verify: G3D-52 to G3D-53.

### M6-17: the intro and the ending (waits on M5-5)

Adds: `public/content/{intro,ending,talk}.json` (two `skippable` `sequence` files and the `dialogue` file
`sequences` needs beside the game's own `paths` file), `src/features/story/**` (the runners registered with the sequencer, the cutscene camera, the
watchman's walker), `tests/features/story/**`,
`tests/journeys/story.spec.ts`.

Changes: `public/automata.json` (`"talk"`, `"sequences"` and the two files), `messages/*.json`,
`src/features/view/**`, `src/game.ts`; `<root>/playwright.config.ts`.

Verify: G3D-54 to G3D-57.

### M6-18: hold to skip in the game (waits on M5-7)

Adds: `tests/journeys/skip.spec.ts`.

Changes: `src/game.ts` (`sequencesUi` handed in); `<root>/playwright.config.ts`.

Verify: G3D-58 to G3D-59.

### M6-19: the final figures (owner-gated through M2-8)

Adds: nothing.

Changes: `public/figures/keeper.json`, `make-assets.ts` (it copies `@automataframework/base-3d`'s files and no
longer makes the keeper), `package.json` (`@automataframework/base-3d` as `workspace:*` under `devDependencies`,
since its files are copied at build and nothing of it runs in the game), `<root>/pnpm-lock.yaml` (workspace links
only), `README.md`.

Verify: G3D-60 to G3D-62.

### M6-20: the move to Examples (owner-gated)

In the Examples repository, by the checklist. In this repository it changes only
`<root>/docs/superpowers/features.md` (the example's link).

Verify: G3D-63 to G3D-67.

## Acceptance criteria

Each is a test or a measured number, and each belongs to exactly one unit. "Node" is `bun test`. "Browser" is
Playwright on software WebGL2 and, for the criteria marked both, software WebGPU with `--enable-unsafe-webgpu`.
"Hash" is core's state hash. "Twice" means two runs from the same seed and inputs. "Three profiles" are the phone,
tablet and computer profiles. "The reference" is M1's reference backend with `tests/lib/reference-lights.ts`.

**M6-1, the effects file**

- **BFY-1.** Node: `packages/3d/package.json` lists only `@automataframework/core` and `zod` under `dependencies`
  and gains nothing under `devDependencies`; `bun scripts/check-line-budgets.ts` prints a row for `3d/effect-schema`
  and `3d/effect-settings`, neither over its budget, and `tools` prints a count inside 3,000.
- **BFY-2.** Node: `effects3D(data)` and the same `effects.json` give equal settings from `readEffects3D`, and a
  field left out takes the default in the table.
- **BFY-3.** Node: each bad number of [the schema](#one-file-for-materials-lights-and-particles-22-effects) is
  refused in one sentence that names the entry, the field and the fix, by `automata check` with the file and the
  line and by a throw in code. An unknown field and a `format` of 2 are refused.
- **BFY-4.** Node: a retro lighting with `ambient` and a modern one with `level` or `tint` are each refused with
  the field's name.
- **BFY-5.** Node: two files that define the same name are refused with both file names; two files with different
  names merge into one set of settings.
- **BFY-6.** Node: `seededRandom(7)` gives the same first eight numbers as before it moved, written out in the
  test; every existing sound test passes untouched; `core/audio` prints fewer lines than before.
- **BFY-7.** Node: the planted names in `tests/dimension-names.test.ts` are refused and let through as written.

**M6-2, components, light areas and the link check**

- **BFY-8.** Node: `sceneKind3D({ components: effectComponents3D })` accepts the lit-rooms scene, and with no
  components handed in the same file is refused, as M1's 3D-44 says.
- **BFY-9.** Node: `sceneLighting3D` of the scene in code and from JSON are equal, with areas and lamps sorted by
  path. Twice gives the same order.
- **BFY-10.** Node: `areaAt3D` gives the area for a place inside one region, the higher `priority` inside two, the
  lower path at equal priority, and none outside all; a turned box region holds a place a straight one would not.
- **BFY-11.** Node: `automata check` refuses each mistake in
  [the table](#one-file-for-materials-lights-and-particles-22-effects) except the action's, each with file, line
  and fix, and a near name gets "Did you mean".
- **BFY-12.** Node: a `lamp3D` in a retro area, and one in no area, are each refused; the same lamp in a modern
  area passes.
- **BFY-13.** Node: a lamp switched on with `changeObject3D` reads `on` from `sceneLighting3D` after a save and a
  load, and the hash is the same twice.
- **BFY-14.** Node: the link check is one `LinkCheck` with `kind`, `locate` and `problems`, and its problems are
  built only from its rows: a row removed from the list removes its problem.

**M6-3, particles, headless**

- **BFY-15.** Node: `playEffect3D` adds one cue with the tick and a seed, `count` goes up by one, and the game's
  own `state.seed` is unchanged by it.
- **BFY-16.** Node: no file under `particles`, `light-areas`, `retro-light`, `modern-light`, `grades` or
  `retro-screen` calls `Math.random`, `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2`, `Math.acos`, `Math.asin`,
  `Math.exp`, `Math.pow` or `Math.hypot`, names `Date` or `performance`, or has a module-level `let`, `var` or
  written collection. The test reads the source, names the line, and runs in every later unit over the parts that
  exist.
- **BFY-17.** Node: `particlesAt3D` for the same setting, cue, tick and level gives the same numbers to the bit
  twice, and the first particle's place at three ticks is written out in the test.
- **BFY-18.** Node: a particle at `age` 0 is at the cue's place; its height follows `gravity * age * age / 2`
  within `1e-12`; it is gone at `life`; every direction is within `spread` of `direction3D`.
- **BFY-19.** Node: at quality 1, 2 and 3 the counts are a quarter, a half and all, rounded up, and each drawn
  particle equals the particle of the same index at quality 3.
- **BFY-20.** Node: at Less motion 1 every speed and `gravity` is half; at 2 a `still` effect gives the same
  places at every tick of its life and a `none` effect gives no particle.
- **BFY-21.** Node: a play with three cues, a save in the middle of a burst and a load gives the same hash and the
  same particles at every later tick as the play that never saved. A cue past its `life` is dropped, a repeating
  one stays until stopped, and the 65th cue drops the oldest that does not repeat.
- **BFY-22.** Node: the `effect-3d` action adds a cue at the named object's world place, and one that names no
  particle effect is refused with its sentence.

**M6-4, retro lighting and the quality seam**

- **BFY-23.** Node: `bun scripts/check-line-budgets.ts` prints rows for `3d/retro-light`, `3d/light-shaders` and
  `3d/beautify`; `core/stage`, `shell/stage-open`, `3d/surfaces`, `3d/mesh-surface`, `3d/splat-surface`, `3d/draw`
  and `3d/stage` each print a count inside the budget they had.
- **BFY-24.** Browser, both backends: the blockout fixture with no `beautify3D` call gives targets and a frame
  equal, byte for byte, to the ones it gave before this unit.
- **BFY-25.** Node, on the reference: a box in a retro area with `level` 0.2 and `sun` 0 has `lit` 51 on every
  face; with `sun` 1 its `lit` is M1's sum for the same direction.
- **BFY-26.** Browser, both backends: in the fixture a mesh pixel and a splat pixel in the same retro area, with
  the same normal, have the same `lit` within 1 of 255, and each matches the reference off the edges.
- **BFY-27.** Node: a figure 2 m inside an area has that area's light; at the edge it has the next light; at 0.25 m
  inside it has the half-way blend of `level`, `sun` and `tint`. The same place gives the same light twice.
- **BFY-28.** Node: a scene object's light does not change while a figure walks past it, and two retro areas that
  meet give a wall on each side its own area's light with no blend.
- **BFY-29.** Browser, both backends: bendy walked from the bright area into the shaded one has a lower mean `lit`
  in the shaded one, and the wall behind it keeps its `lit` in every frame.
- **BFY-30.** Node: a `tint` multiplies the colour written and leaves `lit` alone; a material's `color` does the
  same; `glow` 1 gives `lit` 255 in an area with `level` 0.
- **BFY-31.** Node, with a fake stage: the shell's `stage-open` calls `quality` with 1, 2 and 3 as the level
  changes and never calls it on a stage without the member; the 3D stage reports the level it was last given.
- **BFY-32.** Browser, three profiles: `<folder>/beautify` loads, and shots of the two retro areas under
  `automataLook3D` and `plainLook3D` are shown in the pull request.

**M6-5, modern lighting**

- **BFY-33.** Node, on the reference: a white floor under one white point lamp of `strength` 1 and `radius` 6, 3 m
  up, has `lit` from the sum in [the lighting section](#lighting-two-modes-kept-apart-22-t) straight below it,
  within 1 of 255, and `lit` equal to the area's `ambient` share at 6 m and beyond.
- **BFY-34.** Node: each lit fragment stage in GLSL declares at most 224 uniform vectors, and neither lighting
  chunk in WGSL or GLSL names `pow`, `exp`, `sin`, `cos`, `tan` or `atan`.
- **BFY-35.** Node: no file under `retro-light` imports `modern-light`, and none under `modern-light` imports
  `retro-light`.
- **BFY-36.** Node, on the reference: with a lamp 1 m from a wall that stands in a retro area, the wall's pixels
  equal the pixels with the lamp removed. With the lamp's area made modern and the wall inside it, they differ.
- **BFY-37.** Node: `lampsFor3D` gives at most 1, 2 and 4 lamps at quality 1, 2 and 3, the strongest first, ties
  by path, never a lamp that is off, out of reach or in another area. Twice gives the same list.
- **BFY-38.** Browser, both backends: in the fixture's modern room a mesh pixel and a splat pixel lit by the same
  lamp match the reference within 2 of 255 off the edges; a red lamp and a blue lamp give a colour between them
  where they overlap. With `ambient` 0, no sun and every lamp off, each pixel's colour is the surface's own times
  the material's and its `lit` is the material's `glow`, equal on WebGL2, WebGPU and the reference, with no pixel
  that differs from them by a not-a-number.
- **BFY-39.** Node: a lamp's flicker is the same number at the same tick twice, changes every 6 ticks, and is 1 at
  Less motion 1 and 2. A spot lights nothing outside its cone. `shine` adds nothing at quality 1 and nothing in a
  retro area.
- **BFY-40.** Browser, both backends: a figure standing on the edge between a retro area and the modern room is
  lit by exactly one of them in every frame of a walk across it, read from the fixture's page, which reports the
  mode of the figure's draw.

**M6-6, the grade and the retro screen**

- **BFY-41.** Node: no file under `packages/3d/src` names `getExtension(`, a float texture format
  (`rgba16float`, `rgba32float`, `RGBA16F`, `RGBA32F`) or `requiredFeatures`.
- **BFY-42.** Node: `gradeTable3D` of the default grade is the table that changes nothing; `saturation` 0 gives
  three equal channels; two tables mixed at a half are half-way, entry by entry.
- **BFY-43.** Node, on the reference twin: dither at strength 1 moves `lit` by at most half a step either way and
  by 0 on average over a 4 by 4 block; the 16 offsets are the table's.
- **BFY-44.** Node: the hash of three written-out pixels and patterns is the written-out number, the same from
  the TypeScript twin as from the GLSL and WGSL texts' whole-number steps read side by side in the test.
- **BFY-45.** Node: with `scanlineRows` 2, rows 2 and 3 are dark and rows 0, 1, 4 and 5 are not; `cell` is 1 with
  a grid and `max(1, floor(height / 264))` with none, which is 1 at a height of 200.
- **BFY-46.** Browser, both backends: targets filled with `writeTargets`, then the pass with a grade and a screen,
  read back with `readTargets`, match the reference twin within 1 of 255 a channel, and depth and owner are equal
  to what was written.
- **BFY-47.** Browser, both backends: under `automataLook3D` every pixel of a graded, dithered, grainy frame is one
  of the look's 56 colours.
- **BFY-48.** Browser, both backends: with a wall fading (M4-11) and a grade, the faded pixels are graded like
  their neighbours; with photo mode's pass on (M4-13) the order is grade, photo, screen, read from three
  `readTargets` calls the fixture's page makes between the steps.
- **BFY-49.** Browser, both backends: with no grade, no screen and photo mode shut, no `filtered` target is made
  and the frame equals M1's, byte for byte.
- **BFY-50.** Node: grain uses `floor(tick / 4)` at Less motion 0, pattern 0 at 1 and is off at 2 and at quality
  1; a grade change takes 30, 15 and 0 ticks; dither and scanlines are the same at every level.
- **BFY-51.** Browser, three profiles: shots of the fixture with the grade alone, the screen alone and both, under
  both looks, are shown in the pull request, and the 3D backends each print a count inside the budget they had or
  the split is reported.

**M6-7, particles and materials drawn**

- **BFY-52.** Node: `bun scripts/check-line-budgets.ts` prints every M6 part of `packages/3d` inside its budget,
  the 13 budgets add up to 2,040, and `create-automata/template-3d` is inside its 700.
- **BFY-53.** Browser, both backends: a `sparks` cue draws boxes whose owners are one number, whose depth sorts
  them in front of the wall behind and behind the crate in front, and whose `lit` is 255 with the `ember`
  material.
- **BFY-54.** Browser, both backends: the particle places the fixture's page reports at ticks 0, 12 and 30 equal
  `particlesAt3D` run in Node, to the bit.
- **BFY-55.** Browser: the same cue drawn at quality 1, 2 and 3 draws 6, 12 and 24 boxes, and each box at quality
  1 is at the place it has at quality 3.
- **BFY-56.** Browser, both backends and WebKit: the same cue gives the same reported places on Chromium WebGL2,
  Chromium WebGPU and WebKit.
- **BFY-57.** Browser: with Less motion 2 the `still` effect's boxes are at the same places in two shots 0.2 s
  apart and gone after its `life`; with Less motion 0 the two shots differ.
- **BFY-58.** Node: a play of the fixture recorded at quality 3 and Less motion 0 replays to the same hash at
  every tick at quality 1 and Less motion 2.
- **BFY-59.** Node: a scene object with `material3D` and a `drawModel3D` call with `material` give the same
  uniforms for the same material.
- **BFY-60.** Node: the feature map has a row for retro lighting, modern lighting, characters lit by their area,
  grading, the retro screen, particles, materials and the effects file, each naming a test that exists.

**M6-8, the sample package**

- **G3D-1.** Node: `packages/sample-3d/package.json` is `"private": true`, has no `exports`, lists exactly the six
  workspace packages under `dependencies` and `@automataframework/tools` and `vite` under `devDependencies`, and
  `scripts/publish-preview.ts` does not list it.
- **G3D-2.** Node: `bun scripts/check-line-budgets.ts` prints the sample's ten parts, none over its budget, and
  the ten budgets add up to 1,580; the sample's architecture test passes on the order in this spec.
- **G3D-3.** Node: `tests/no-content.test.ts` lets `packages/sample-3d/messages/ko.json` through and still refuses
  `packages/sample-3d/public/sounds/step.wav` and `packages/3d/messages/en.json`.
- **G3D-4.** Node: `make-assets.ts` run twice writes the same bytes, and no file it writes is tracked by git.
- **G3D-5.** Node: `automata check` passes on the sample, and fails with a plain sentence when one extension is
  taken out of `"extensions"`.
- **G3D-6.** Node: the harbour compiles to a scene, a `PathsFile` and a `MapFile` that pass their schemas, with at
  most 40 crafted pieces.
- **G3D-7.** Node: a recorded walk from the start place across the quay replays to the same hash twice, and a save
  in the middle loads to the same end.
- **G3D-8.** Browser, three profiles: `<folder>/sample-3d` loads to the menu and into play; the keeper's capsule
  walks by the touch stick, the keys and a pad; a drag looks and a double tap re-centers; the mouse looks after a
  click.
- **G3D-9.** Node: `node scripts/preview.ts build <folder>` writes `<folder>/sample-3d`, and the preview comment
  has the line "Play the 3D sample game".

**M6-9, the keeper as a figure**

- **G3D-10.** Node: the keeper's figure file passes `automata check`, its rig has 63 joints and all 22 landmarks.
- **G3D-11.** Node: with `walk` over `idle`, a joint `walk` has no track for keeps `idle`'s value, and the pose at
  three ticks is the same twice.
- **G3D-12.** Node: on the stairs each foot is within 0.02 m of the ground under it. With the reach intent aimed at
  the first lantern post's world place, a scene object M6-8's set already holds, the hand is within 0.05 m of it.
  With the look intent aimed at a fixed place written in the test, the head turns toward it inside its limits.
  Neither needs a lantern that can be lit or a watchman.
- **G3D-13.** Browser, both backends: the keeper drawn as splats and, with `?surface=mesh`, as a mesh stands in
  the same pixels within the edge tolerance of M1, and shots of both are shown.
- **G3D-14.** Node: a recorded play with the figure replays to the same hash in Node as in the browser.

**M6-10, the play**

- **G3D-15.** Node: holding the action within reach of a lantern for its hold time lights it in the game's state,
  plays its sound at its place and moves the goal's count by one; out of reach, or let go early, nothing changes.
- **G3D-16.** Node: the third lantern opens the gate: before it a route to the stairs is blocked and a body stops
  at the gate, and on the same tick after it both pass.
- **G3D-17.** Node: the watchman walks round the gate by `walk-to-3d` and returns to his first place; closing the
  gate re-routes him. Twice gives the same places at every tick.
- **G3D-18.** Node: in his cone, in range and in sight the keeper is seen; behind a crate the keeper is not; with the
  keeper's place in the region of the object tagged `shade`, his range is `shadeRange`, with no light area in the
  scene. Being seen puts the keeper at the last checkpoint with every lit lantern
  still lit.
- **G3D-19.** Node: a checkpoint autosaves once; walking off the quay brings the keeper back at the last
  checkpoint after 0.6 s; the door leads to the roof's start place; the roof's win area sets the outcome to `win`.
- **G3D-20.** Node: the recorded play `tests/replays/through.json` replays from start to win with the same hash at
  every tick, twice, and a save at five ticks along it loads to the same end.
- **G3D-21.** Browser: the watchman's steps are louder in the left channel when he is to the camera's left, and
  his sound mark points the same way.
- **G3D-22.** Browser, three profiles: a first-time path from the menu to the win screen is played by the journey
  with touch on the phone and tablet and keys on the computer, in under 5 minutes of game time.
- **G3D-23.** Browser: with the sound muted the journey still reaches the win, and each lantern's hint and goal
  mark and the watchman's mark are on the page when their thing is in view.
- **G3D-24.** Browser, in the sample's own box at 640 by 360, in `en` and `es`, at Normal and Bigger text 2 with
  the dyslexia letters: every word of the HUD and the hints stays whole and nothing is clipped.

**M6-11, the cameras**

- **G3D-25.** Node: the active camera is the shoulder camera on the quay and in the yard, the rail camera in the
  hall and the orbit camera on the roof, each from the tick the keeper's place enters its area.
- **G3D-26.** Node: the quay-to-hall change is a blend and the door to the roof is a cut; holding "up" through
  each keeps the keeper's world direction.
- **G3D-27.** Node: a recorded play through all three cameras replays to the same hash, and a save in the middle
  of the blend loads to the same end.
- **G3D-28.** Browser, three profiles: shots at the blend's start, middle and end and on the roof are shown, and a
  wall between the roof's orbit camera and the keeper fades out whole.

**M6-12, Beautify in the game**

- **G3D-29.** Node: `automata check` passes with the effects file, and fails with the lamp's sentence when a
  lantern's lamp is moved onto the quay.
- **G3D-30.** Node: as authored, the quay, the arch and the yard are retro areas and the hall is modern, and no
  place in the game is in two modes.
- **G3D-31.** Browser, both backends: lighting the hall's lantern raises the mean `lit` of the hall's floor, and
  changes no pixel of the quay.
- **G3D-32.** Browser: the keeper's mean `lit` in the arch is lower than on the quay, and the arch's wall keeps
  its `lit` while the keeper walks in.
- **G3D-33.** Node: the `lighting` action steps through the three sets, is a recorded input, and a replay shows
  the same set on the same tick; "all retro" lists no lamp and "all modern" lists no retro area.
- **G3D-34.** Browser: the harbour is drawn with the `dusk` grade and the roof with `dawn`, the change takes 30
  ticks, and every pixel of both is one of the look's 56 colours.
- **G3D-35.** Node: lighting a lantern sets its `lamp3D` to `on` through `changeObject3D`, still on after a save and
  a load, and adds one `sparks` cue and one repeating `embers` cue, a landing adds
  `dust`, and the play of G3D-20 recorded again with the cues replays to the same hash.
- **G3D-36.** Browser, three profiles: shots of each room in each of the three lighting sets are shown in the
  pull request.

**M6-13, the whole slice**

- **G3D-37.** Browser, three profiles and WebKit on the tablet: the whole game, menu to win screen, with the
  figure, the cameras and Beautify.
- **G3D-38.** Browser: separate keyboard-only and gamepad-only walks reach the win and every row of every screen
  with visible focus, and a touch-only walk does the same with no key pressed.
- **G3D-39.** Node: the effects, the camera settings and the roof written in code in `tests/lib/in-code.ts` and
  read from JSON give the same hash at every tick of the same recorded inputs, across a save and a reload.
- **G3D-40.** Node: all six `messages` files have the same keys, no value is empty, and no English value is left
  in another language's file except the names in an allowed list.
- **G3D-41.** Browser: in `en`, `es`, `pt`, `ja`, `zh` and `ko` the menu, the HUD and the win screen show no
  missing-word mark and no clipped word at 640 by 360.
- **G3D-42.** Browser: with Less motion 2 the camera's view does not widen, the grain is off, the lamps do not
  flicker and the sparks stand still, and the game is won the same way.
- **G3D-43.** Browser: at Most contrast the HUD and hints meet the shell's contrast check over the game's
  picture with the `crt` screen on; at Bigger text 2 with the dyslexia letters nothing is clipped on the three profiles.
- **G3D-44.** Node: no file under `packages/sample-3d/src` holds a `#rrggbb` colour, so a change of the look's
  palette changes no source file of the game.
- **G3D-45.** Node: the play of G3D-20 replays to the same hash at quality 1 with Less motion 2 as at quality 3
  with Less motion 0.
- **G3D-46.** Measured: frame times from `automata smooth` at Medium on a real phone are in the report beside the
  16.7 ms and 33.3 ms lines, or the report says "not measured" and why. A software renderer never counts.
- **G3D-47.** Node: the feature map has a row for each journey of the sample, each naming a test that exists.

**M6-14, the compass in the game**

- **G3D-48.** Browser, three profiles: the compass bar shows the camera's facing and a mark for the nearest unlit
  lantern, which moves as the camera turns.
- **G3D-49.** Browser: the game compared with mockup B at the three profiles is inside 8 px, and with the compass
  taken out of `"extensions"` the game plays as in G3D-37.

**M6-15, photo mode in the game**

- **G3D-50.** Browser: Pause has a Photo row; the photo camera stays within its ball of the keeper and stops at
  the hall's wall; the saved picture keeps the level's grade and the look's 56 colours.
- **G3D-51.** Browser: a play with one visit to photo mode replays to the same hash.

**M6-16, aim help in the game**

- **G3D-52.** Node: with a pad the look slows as it crosses a lantern and with a mouse it does not.
- **G3D-53.** Browser: the Aim help row shows under Controls in the sample, and did not before this unit.

**M6-17, the intro and the ending**

- **G3D-54.** Node: the intro and the ending pass `automata check` as `sequence` files that use only M5's six
  camera steps, `say`, `move`, `wait` and `run`; each `say` names a speaker and has words in all six languages;
  both are `skippable`, and neither has a `say` with a `card`.
- **G3D-55.** Node: the intro ends with the keeper at the quay's start place, the play camera holding the picture
  and play in the state G3D-7 starts from; a play recorded through the intro replays to the same hash; the
  `sequences.skip` command at any tick of it leaves the state of the intro watched to its end, with only the tick
  different.
- **G3D-56.** Browser, three profiles: the intro's camera steps run, its lines show as subtitles with the
  speaker's name, and the ending plays after the win area and before the win screen.
- **G3D-57.** Browser: Escape during the intro opens Pause with the music still playing, and Resume carries on
  from the same step; the keeper does not move by the stick while the intro runs.

**M6-18, hold to skip in the game**

- **G3D-58.** Browser: one press of `use` during the intro shows "Hold to skip" and skips nothing; a full hold
  fills the ring and skips, the line on screen leaves, and play starts in the state of G3D-55. With `use` set to
  tap, one press asks "Skip?".
- **G3D-59.** Browser: a skipped intro and an unskipped one reach the same hash one second into play.

**M6-19, the final figures**

- **G3D-60.** Node: `git diff` of the unit names no file under `packages/sample-3d/src`.
- **G3D-61.** Node: G3D-10 to G3D-12 pass on the final figure with no number changed in a test.
- **G3D-62.** Browser, three profiles: shots of the final keeper as splats and as a mesh are shown for the owner.

**M6-20, the move to Examples**

- **G3D-63.** In Examples: `package.json` names one published version for each of the six packages and no
  `workspace:`; a search of the copy for `packages/` finds nothing.
- **G3D-64.** In Examples: `automata check`, the replay of G3D-20 and the journeys of G3D-37 pass against the
  installed packages, with the same hash as in this repository.
- **G3D-65.** In Examples: real screenshots from a small phone, a tablet and a computer, each way up, are shown in
  the pull request, with the screen sizes.
- **G3D-66.** The owner's walk on real devices and its frame times are recorded in the pull request.
- **G3D-67.** Node, here: the feature map's row for the sample links the public example.

**Every unit.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the
reached browser tests pass. A walk on a real phone, and for the units with a fixture on a machine with a real GPU
on each backend, is run and shown in the report, or written "not tested".

## Decisions for the owner

There are 22, H1 to H22, for the owner to keep or overrule. Each is reversible before its unit is built. "Owner"
marks the six to confirm: H3, H9, H14, H17, H19 and H21.

| # | Decision | Why | To overrule |
|---|---|---|---|
| H1 | One content kind, `effects3D`, holds materials, lightings, lamps, particles, grades and screens | The row asks for settings shared across code and JSON. One schema, one `format`, one link check | One kind for each block: six schemas and six checks |
| H2 | It accepts exactly `format: 1`, writes no upgrade, and keeps every reference walk in `effect-check` behind one `LinkCheck` | M1's D16, so `9-data` moves it the same way as the scene file | Wait for `9-data` |
| H3 | Modern lighting casts no shadows. A lamp lights only things in its own area | A shadow map is a depth pass for each light on both backends. The area rule already stops a lamp shining through a wall, which is the leak that shows | **Owner:** ask for one sun shadow map. It is a unit of its own after M6-5, with no extension on WebGL2, and nothing in this spec changes |
| H4 | A modern surface writes a tinted colour and one `lit`, from a linear-light sum, into M1's targets | No fourth target, both looks unchanged, and coloured lamps still show | Add a light target and change the look contract |
| H5 | Lighting is chosen for each drawn thing by the area that holds its place, not for each pixel | It is what "light by region" means, it costs one lookup a draw, and it is what keeps the two modes from mixing in one thing | Light each pixel by its own world place |
| H6 | A character's light feathers over 0.5 m at an area's edge, by the place alone, and only between two retro lights | Part 63 with no popping, no clock and no state, so the picture is the same for the same game state | A hard edge, or a blend over time |
| H7 | Particles are small solid boxes in M1's solid pass, one owner a cue | M1 blends nothing, M3's D17 already draws dust this way, and no backend call is added | A pass of their own with no depth write and no owner |
| H8 | A cue is plain JSON in the game's state, and a particle is a closed sum of the cue and the tick | It is what makes "the same cue recreates the same effect" true after a save, a load and a replay | Keep particles in the stage and accept that a loaded save shows none |
| H9 | A cue's seed comes from the effect's own `seed` and a counter, not from the game's dice | Adding a decoration must not change what the game rolls next | **Owner:** say cues should draw from the game's dice. One line in `playEffect3D` |
| H10 | `seededRandom` moves from the sound feature to `game/random.ts` and is exported | Core then has one seeded generator a package may hold by itself, and no third copy is written | Write the generator again in the 3D package |
| H11 | The grade, the photo pass and the retro screen all run before the look | M4's F18: under `automataLook3D` the picture stays the 56 colours on the grid | Run the screen after the look, for `plainLook3D` only |
| H12 | Dither, grain and scanlines change only `lit`, by whole-number rules | They stay inside the palette, and the grain of a tick is the same on every machine | Change the colour too, after the look |
| H13 | The quality level reaches the stage through `Stage.quality?`, one new optional member | The shell tells a stage only a pixel-ratio cap today. Guessing the level from the cap would break when the caps change | Read the level off the cap and change neither core nor the shell |
| H14 | The sample's six words files are committed under `packages/sample-3d/messages/`, with that folder added to the allowed list of `tests/no-content.test.ts` | The workspace is `packages/*`, the game needs six languages, and the shell's test game is allowed the same way. No picture, sound, font or model is committed | **Owner:** this widens the no-content rule by one folder. Say no, and the sample moves to a root `samples/` folder with one more line in `pnpm-workspace.yaml` |
| H15 | The sample is a private workspace package, `@automataframework/sample-3d` | It must resolve six workspace packages with no publish, and a fixture inside one package cannot | A fixture under `packages/worlds/tests/`, which cannot reach the shell |
| H16 | The sample's models and sounds are written by `make-assets.ts` at build and never committed | No licence to carry, the same bytes every time, and the no-content rule holds for them | Commit them under an allowed folder |
| H17 | Both lighting modes are shown room by room, and by one `lighting` action that steps three sets | The brief asks for both, toggleable. An action uses the controls that exist, so it needs no mockup, and it is recorded | **Owner:** ask for a row on the Pause screen instead. That is new UI and waits on a mockup |
| H18 | Lighting for a compiled world is written as light areas in a `scene3D` file beside it. `environment3D` gains no field | No file of `packages/worlds` changes, and an area is found by place, so it need not be the sector's own object | Give a sector a `"lighting"` word, in a follow-up that changes worlds' schema and compiler |
| H19 | The slice ships with original placeholder names and story, working title Lantern Yard. The owner's remake supplies its own as content files at the move | The roadmap says the public game is the owner's remake. Its story is the owner's, and no private name may be in a public file | **Owner:** hand over the names, story and level that may be public, before M6-20, or say the placeholder stands |
| H20 | Code and JSON parity is shown on the effects, the cameras and the whole roof level, not on the harbour written twice | The harbour is the largest file, and writing it twice doubles the work without testing another path | Write the harbour in code too |
| H21 | M6-1 to M6-7 do not wait on step 20, though the roadmap has `22-t` and `22-effects` wait on it. They wait on M4 where they use it | Beautify uses nothing of cutscenes. The owner's order, Beautify before the game, is kept by M6-12 and M6-13 | **Owner:** hold M6-1 until M5 is merged |
| H22 | The fixtures and the sample are preview routes. The public game follows the owner's publishes, by the checklist | As M1, M3 and M4 | Publish from the workspace |

## Boundaries

- Not in M6: shadows (H3), reflections, fog, bloom, blended or soft particles, particle collisions, trails, decals,
  a sector's own lighting word (H18), baked light maps, spherical harmonics above degree 0, buying (`22`, `EP-b`).
- Not in M6: the remake's own story, names and levels (H19), and any change to `docs/queue.md`, the roadmap or the
  owner rules, which are updated outside feature branches, as the 2026-12-19 rule says.
- One new package, private and never published. No new third-party package under `dependencies` or
  `devDependencies` anywhere.
- No budget that exists today, or that M1, M2, M3 or M4 set, is raised, and no new budget is over 300.
- No `.svelte` file and no mockup-approved screen changes. The four mockups are M4's three and M5's one.
- No file under `packages/extensions`, `packages/physics` or `packages/worlds` changes.
- No workflow, protection or `publish.yml` changes. The publishes and Trusted Publishers are the owner's.
- No private name, file or number from the owner's own games, builders or the old template is in this spec or in
  M6's code.

## Risks

- **Most of M1 to M5 is not built yet.** M0, M1-1, M1-2, M1-5, M3-1, M3-11 and M4-14 are on `main`, and their
  names here are the built ones. The rest are taken from the five audited specs. Each M6 unit takes the names
  that land, and [What M6 builds on](#what-m6-builds-on) is the list to compare.
- **The line counts will move.** Every count here is from the base commit. M1-2 to M4-17 add to the same parts
  first, so each unit counts again, and splits and never raises. The two GPU backends are the likeliest to need
  the split, and the table of changed parts says so.
- **`filterColour` may land with another shape.** M6-6 needs a second step in a frame to read the first step's
  output. If M4-13 builds a chain of its own, M6-6 uses it and adds no target.
- **A modern sum may round differently between backends.** The tolerance is fixed here at 2 of 255 for lit pixels
  in a modern area, and 1 of 255 for retro ones and for the pass.
- **Five light steps can band under a lamp.** That is the look. Dither is what softens it, and BFY-51's shots show
  both.
- **Grain at one step of `lit` may read as too strong on the grid.** `grain` is a number in a file, and the
  sample's value is set against its shots.
- **The six languages are written by the unit's author.** G3D-40 and G3D-41 hold keys and clipping only. A native
  read of each is a follow-up before M6-20.
- **Stealth can frustrate.** Being seen costs a few seconds and nothing else, and M6-13's report gives the time a
  first play took.
- **Software rendering in CI never proves speed.** The reports say "not measured" for frame time, and G3D-46 and
  the owner's walk are the evidence.
- **Software WebGPU in CI may lose its device.** A both-backend criterion then reports "not measured" for WebGPU,
  never a pass, as M1 says.

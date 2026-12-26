# 2D radial lights and grounded sprite shadows

- **Status:** Draft for an independent design review and the owner's approval. No code is written before both.
- **Repository baseline:** `main` at `d050f785`. Every symbol, file and number below was read at that commit unless a line says otherwise.
- **Amends:** [Spec A](2026-12-22-framework-architectural-refactor-design.md), decision `A17`, as a documented amendment that takes effect after `[!]` Gate A. [How this spec amends Spec A](#how-this-spec-amends-spec-a) lists each place.
- **Starts after:** the owner approves `[!]` Gate A. No unit of this spec merges before that.
- **Ends before:** the public 2D sample game of M6, which uses torches, dynamic lights and character shadows.

**Evidence labels.** *Measured* means a command or a file at the baseline shows it. *Inferred* means it follows from code that was read. *Planned* means this spec proposes it and nothing has tested it yet. Every table of results is planned.

**Decision labels.** `D1` to `D3` are owner decisions and are fixed. `S1` onward are choices this spec makes to carry them out. The design review may reject any `S` choice. The open questions are in [Open questions for the owner](#open-questions-for-the-owner).

## Outcome

A 2D game adds one module and lights its stage. A torch, a lamp or a campfire is a point light that shines in every direction. A wall or a pillar with `occluder2D` throws a shadow behind itself, in the plane of the stage, away from the light. A flashlight or a headlamp is a spot light with a direction and a cone. A character stands on a shadow that is pinned to its feet and that leans away from the light.

The game needs no look and no file of `@automataframework/3d`. A game that does not import the new entry ships none of it, and its picture and its bundle stay as they are. A game that mounts `vintageLook3D` or `modernLook3D` keeps one light model. The look draws the light, and this spec gives the look the radial shadows.

A shadow edge is crisp and sits on the pixel grid unless a light asks for a soft edge. Nothing here is game state. No hash, no save and no replay changes.

## Locked owner decisions

The owner answered the design questions on 2026-12-26. This spec does not reopen them.

| Id | Owner decision |
| --- | --- |
| D1 | **Placement.** The work is scheduled after `[!]` Gate A, beside M4 and M5 and before the public 2D sample game. It changes nothing in the M3b units that remain before Gate A, which numbered 16 when the owner decided. It is a documented amendment of `A17` that takes effect after Gate A. |
| D2 | **Shadow edges.** Each light chooses its edge. The default is a crisp pixel-art edge. A light may give a soft penumbra radius instead. |
| D3 | **Four capabilities.** Point lights that shine through 360° with radial shadows behind `occluder2D`. Spot lights with a direction, a cone, a falloff and the same occlusion. Radial light with no 3D look, opt-in and at no bundle cost when unused, with clean composition when a look is mounted. Grounded sprite shadows that are pinned to the feet of a sprite. |

## What exists at the baseline

*Measured* in the files that each row names.

| Fact | Where |
| --- | --- |
| A light on a 2D stage is the component `light3D`. `stageLights` throws `Add module3D with a look to use light3D in a 2D scene.` when no look is mounted. | `packages/2d/src/stage/cards.ts` |
| `occluder2D` holds `polygon` and `oneWay`. The stage hands it to the look as an unseen mesh, and the mesh is drawn into the shadow maps of the look alone. | `packages/2d/src/scene/components.ts`, `packages/3d/src/stage/cards/occluders.ts` |
| A sprite that says `lit` with no look is drawn `unlit`, and the console warns once with `Drawing a lit sprite unlit. Add module3D with a look to light the stage.` | `packages/2d/src/renderer/renderer.ts` |
| The root of `2d` reaches no file of `three`. `module2D` loads the renderer with `await import(...)`. `waterShader2D` is exported by `@automataframework/2d/shaders` alone. | `packages/2d/src/index.ts`, `packages/2d/src/shaders.ts`, `packages/2d/package.json` |
| A module adds 2D components through `offers.components2D`. | `packages/core/src/engine/types.ts` |
| `packages/2d/modules.json` lists eight modules: `objects`, `scene`, `camera`, `composition`, `renderer`, `draw`, `stage` and `editor`. | `packages/2d/modules.json` |
| The 2D starter may hold at most 3,605,000 bytes of JavaScript. | `packages/physics/tests/bundles.test.ts` |
| A group and a back-buffer copy are drawn into `rgba8unorm` targets of the shared renderer on both backends. | `packages/2d/src/composition/pictures.ts` |

*Inferred* from `packages/3d/src/vintage/settings/adapter.ts` and `packages/3d/src/shaders/vintage/light/light.ts`: under the retro light only the sun has a shadow map. A point lamp casts no shadow, so its light passes through every `occluder2D`.

### Why the A-25i shadow picture looks wrong

`docs/superpowers/audits/a-25i-frames/shadow.png` shows three defects. Each one follows from the facts above. None is a bug of unit `A-25i`.

1. **A floating chevron on the tower.** The `gull` object in `examples/lit2d/src/effects.ts` is an `occluder2D` on the plane `shore`, at depth 0.7. The only light with a shadow is the moon, a `sun` with `direction3D` of `(-0.6, 0.3, 1)`. The shadow falls on the plane `island` at depth 0, so it lands 0.7 units behind the shape and to one side of it. The example paints no bird on purpose, and the browser test is named "the gull casts a sharp shadow without painting a bird". A shadow with no visible caster reads as a dark shape that is painted on the wall.
2. **Harsh light.** `examples/lit2d/src/main.ts` sets `ambientStrength: 0.23` and `lux: 115000` for the shadow view alone. The other views keep the dusk values and `lux: 55000`. The test needs a wing pixel under 100 beside a wall pixel over 150, and the dusk palette does not give that contrast. The stronger moon flattens the palette of the scene.
3. **Detached bars beside the lanterns.** `examples/lit2d/src/art.ts` paints the lamp posts into the picture `pines`. That picture is on the plane `shore`, which has `castsShadow: true`. Each post throws a moon shadow onto the plane behind it, with the same sideways shift as the gull. The lantern of a post casts nothing. So a dark bar stands beside each lantern and is shaped by the moon, not by the lantern.

The cause of all three is one gap. A lit 2D stage has one kind of shadow, a silhouette that one plane throws onto the plane behind it along the direction of the sun. It has no shadow inside a plane that points away from a lamp, and no shadow that is pinned to the feet of a figure. This spec adds those two.

## How this spec amends Spec A

`A17` stands as it is written through Gate A. After Gate A this spec changes the places below. Unit `RL-0` writes the changes into Spec A, as the owner decision of 2026-12-26 with the next free id, `A26`.

| Place in Spec A | Through Gate A | After this amendment |
| --- | --- | --- |
| `A17`, "the separate 2D light pipeline of A8.2 is not built" | Holds. | A small light entry for 2D is built, opt-in. It is not the withdrawn pipeline. It has no atmosphere kind, no lamp trait, no light node type, no bloom and no normal maps. A light is a component, as `light3D` is. |
| `A17`, one light model | Holds. | Holds in every game with a look. The look still draws all light. A game with no look has the 2D light entry as its one light model. No frame is lit by both. |
| `A17`, `2d` never depends on `3d`, and a game that lights nothing ships no shader of a look | Holds. | Holds. The light entry imports nothing of `3d`. A game that does not import the entry ships no byte of it. |
| `A8.2`, "opt-in render nodes for 2D light and shadow", replaced in part by `A17` | Replaced. | Restored in a narrow form. The opt-in part is the entry `@automataframework/2d/light`. Bloom, haze, palette snap and water stay where `A17` put them. |
| Section 3.6, a `lit` sprite with no look is drawn `unlit` with a note | Holds. | A `lit` sprite takes the light of the game. That is the light of a look when one is mounted, and the light of `lightModule2D` otherwise. With neither it is drawn `unlit`, and the note names both fixes. |
| Section 3.6, an `occluder2D` casts into the shadow maps of the look | Holds. | Still true, with no change, for every `light3D`. It also casts a radial shadow for every `light2D` on its plane. |
| Section 3.10 and acceptance 22 of section 10.3, the search for 2D names of lights | Holds. Unit `A-25c` and Gate A run it as written. | `RL-0` gives the search an allow list of exactly the names in [Public API and content schema](#public-api-and-content-schema). Every other withdrawn name still fails it. |
| Section 3.10, `packages/2d` holds at most eight modules and stays under 3,500 source lines | Holds. | The cap stays for the eight modules that the root reaches. The ninth module, `light`, is reached by its own entry alone and has its own cap of 1,200 source lines, shaders not counted. |
| Risk `K-56`, a lit 2D game ships the 3D package | Certain. | True only for a game that wants the light of a look. A game with radial light alone ships no file of `3d`. |
| Unit `A-25i`, the picture `shadow.png` | Provisional until Gate A. | [The A-25i shadow picture](#the-a-25i-shadow-picture) gives the disposition at Gate A and the later change of the example. |

**No M3b unit changes.** This spec adds no unit before Gate A and edits no unit row of Spec A. `A-25c`, `A-25g` and `A-25i` stay as they are. The files that they made keep their meaning, as [Existing files keep their meaning](#existing-files-keep-their-meaning) shows.

## Non-goals

- **No normal maps without a look.** A standalone light is flat. A sprite that needs a normal map takes the light of a look, as `A17` says.
- **No bloom, fog or haze here.** `bloom` stays a pass of a look. Haze stays a mix on the card.
- **No light that a rule of the game reads.** A guard that sees the player uses a ray of `@automataframework/physics/2d` in `onTick`. The radial shadow map is a picture and never answers a question of the simulation.
- **No global light bounce and no light shafts.** They stay in the examples (section 3.7 of Spec A).
- **No editor handles.** A light and a ground shadow carry the field notes that a tool needs. A handle for a cone or a radius comes with the example loop of the queue, when a scene needs it.
- **No second sprite and no second material.** A ground shadow is the one quad with a stock shader.

## Public API and content schema

Every name is a full word. A name that has or may have a 3D form ends in `2D`. A light is a component of an object in a `scene2D` file, as `light3D` and `occluder2D` are. It is not a trait, so it is not saved state.

### The entry and the module

**S1. One new entry, `@automataframework/2d/light`.** It follows `@automataframework/physics/2d` and its `physicsModule2D` (`A23`). The entry holds plain data, schemas and one module. Its import graph reaches no file of `three`, so `automata play` and `automata replay` load it in Node. The module loads its drawing code with `await import(...)` inside `openRenderer`, as `module2D` does.

```ts
// @automataframework/2d/light
import type { Module, QualityLevel, Renderer } from '@automataframework/core'
import type { Drawn2D, Occluder2D } from '@automataframework/2d'

export type LightModuleOptions2D = {
  /** The level that the game starts at. `medium` when left out. */
  quality?: QualityLevel
  /** Replaces single numbers of `lightQualityPresets2D`. A game changes a cap here and nowhere else. */
  presets?: Partial<Record<QualityLevel, Partial<LightQuality2D>>>
}
/** Needs `module2D`. Adds the components `light2D`, `groundShadow2D` and `tilemapOccluder2D`, and the action `light2D`. */
export declare function lightModule2D(options?: LightModuleOptions2D): Module

/** The caps of one level. The table in "Mobile frame-time budget and caps" has the starting numbers. */
export type LightQuality2D = {
  maximumLights: number
  maximumShadowLights: number
  maximumSegments: number
  /** Texels of one light in the radial shadow map, over all four faces. */
  shadowMapWidth: number
  /** Samples that a soft edge takes. 0 draws every soft edge crisp. */
  softSamples: number
  /** Share of the stage resolution that the light is worked out at. Always 1 with `pixelArt`. */
  lightScale: number
  maximumGroundShadows: number
}
export declare const lightQualityPresets2D: Readonly<Record<QualityLevel, LightQuality2D>>
export declare function setLightQuality2D(renderer: Renderer, level: QualityLevel): void

/** What the last frame drew, and what it turned down. For the budget page and for development. */
export type LightReport2D = {
  quality: QualityLevel
  lights: number
  shadowLights: number
  segments: number
  groundShadows: number
  lowered: readonly { readonly setting: string; readonly reason: string }[]
}
export declare function lightReport2D(renderer: Renderer): LightReport2D
```

A game opts in with one line.

```ts
createEngine().add(module2D({ scene: 'cellar', pixelArt: true, shading: 'lit' }), lightModule2D())
```

### The component `light2D`

```ts
type LightBase2D = {
  /** Names the light for the action `light2D`, for `groundShadow2D` and for the report. */
  id: string
  /** `#rrggbb`. */
  colour: string
  /** Multiplies the colour. 1 when left out. */
  intensity?: number
  /** The fields of `flicker` of `light3D`, with the same meaning. */
  flicker?: { amount: number; speed: number; seed?: number }
}
type RadialLight2D = LightBase2D & {
  /** Pixels of the stage. The light ends there. */
  radius: number
  /** How the light fades from its middle to `radius`. `smooth` when left out. `none` is one flat disc. */
  falloff?: 'smooth' | 'linear' | 'none'
  /** Cuts the fade into this many flat steps, for pixel art. Left out, the fade has no steps. */
  bands?: number
  /** False lets the light pass every occluder. True when left out. */
  castsShadow?: boolean
  /** Pixels. The radius of the lamp as a source of light. 0 when left out, which is a crisp edge (D2). */
  softness?: number
  /** `plane` lights the cards of the light's own plane. `scene` lights every plane that receives light. `plane` when left out. */
  reach?: 'plane' | 'scene'
  /** Pixels above the floor. A ground shadow and a look read it. 32 when left out. */
  height?: number
}
export type Light2D =
  /** Light with no place and no direction. It sets how dark the unlit part of the scene is. */
  | (LightBase2D & { type: 'ambient' })
  /** Light from far away. It lights like `ambient` and aims every ground shadow. */
  | (LightBase2D & {
      type: 'sun'
      /** Clockwise degrees, the way that the light travels across the floor. 0 points right. */
      direction: number
      /** Degrees above the floor, over 0 and at most 90. Lower gives a longer ground shadow. */
      elevation: number
    })
  | (RadialLight2D & { type: 'point' })
  | (RadialLight2D & {
      type: 'spot'
      /** Clockwise degrees, added to `rotation` of the object. 0 points right. */
      direction: number
      /** Degrees, the whole angle of the full-strength cone. */
      innerAngle: number
      /** Degrees, the whole angle where the light ends. At least `innerAngle` and under 360. */
      outerAngle: number
    })
```

- **Units are those of the 2D stage.** A length is in pixels and an angle is in clockwise degrees, as `position2D` and `rotation` of `Object2D` are. `light3D` keeps lumens, metres and cosines, because a look works in them.
- **The place of a light is the place of its object.** A torch that is a child of a character moves with it. A flashlight turns with `rotation` of its object.
- **A scene with no `ambient` light is fully lit.** So a game that adds the module and names no light draws the bytes that it drew before.
- **Each field carries its note for tools,** with `label`, `unit` and `control`, as the fields of `occluder2D` do. `tests/content-annotations.test.ts` holds that.

### The component `occluder2D`

Its type and its schema do not change. Its meaning gains one line for each field.

- `polygon` is a closed shape in pixels round the place of the object. Each of its edges blocks every radial light on the same plane.
- `oneWay: true` blocks with the edges that face away from the light alone. The shape itself then stays lit and the floor behind it is dark. It is the setting for a wall that is seen from above. Left out, every edge blocks, and the inside of the shape is dark too.

**S2. Walls of a tilemap block light through one component.** A dungeon of tiles has hundreds of wall edges, and nobody draws a polygon round each. The component `tilemapOccluder2D` of the light module names a tilemap, and the `solid` tiles of that tilemap become occluder edges.

```ts
export type TilemapOccluder2D = {
  /** A `tilemap2D` id. */
  tilemap: string
  /** Layer ids. Every layer when left out. */
  layers?: readonly string[]
  oneWay?: boolean
}
```

Edges between two solid tiles are dropped and edges in one line are joined. The result is kept for each block of 32 by 32 tiles and made again only when a cell of that block changes. The edges count against `maximumSegments`. `Tilemap2D` does not change.

### The component `groundShadow2D`

```ts
export type GroundShadow2D = {
  /** The point of the picture that stands on the floor, from 0 to 1 across and down. `[0.5, 1]` when left out. */
  anchor?: readonly [number, number]
  /** A `light2D` id. Left out, the `sun` of the scene, or else the strongest radial light that reaches the anchor. */
  light?: string
  /** `light` turns the figure to its light before it is projected. `card` projects the flat card as it stands. `light` when left out. */
  facing?: 'light' | 'card'
  /** Share by which the floor is squashed along the view, from 0 to 1. 1 is a floor that is seen from straight above. 0.5 when left out. */
  flatten?: number
  /** `#rrggbb`. `#000000` when left out. */
  colour?: string
  /** From 0 to 1. 0.35 when left out. */
  opacity?: number
  /** A share of alpha. A texel below it throws no shadow. Left out, `cutout` of the sprite, or 0.5 when that is 0. */
  cutout?: number
  /** Pixels. The longest that the shadow may grow. Left out, twice the height of the picture. */
  maximumLength?: number
}
```

It stands beside `sprite2D` or `clip2D` on one object, or on an object with `group2D`. It draws the picture that the object shows in that frame, with its flips.

### Drawing by hand

A game that draws by hand has a call for each component, as `drawGroup2D` stands beside `group2D`. Each call lasts one frame.

```ts
export declare function drawLight2D(renderer: Renderer, light: Light2D, thing: Drawn2D): void
export declare function drawOccluder2D(renderer: Renderer, occluder: Occluder2D, thing: Drawn2D): void
/** Call it right before the sprite, with the picture and the place of that sprite. */
export declare function drawGroundShadow2D(renderer: Renderer, picture: string, thing: Drawn2D, shadow?: GroundShadow2D): void
```

### The action `light2D`

The module registers the action `light2D`. It takes the parameters of the action `light` in `sceneActionParams` and changes `intensity` and `colour` of a `light2D` by its id. It changes the object through `changeObject2D` and writes the flicker of a sequence into the shared table `sceneLighting`, as `light` does for a `light3D`. A sequence that never calls it changes no state.

### Existing files keep their meaning

| A file of today | Without `lightModule2D` | With `lightModule2D` |
| --- | --- | --- |
| A `scene2D` with `light3D`, a look and no `light2D`, as `A-25c` made | Equal bytes | Equal bytes. `light3D` is read by the look alone. |
| A `scene2D` with `occluder2D` and a look, as `A-25i` made | Equal bytes | Equal bytes until the scene names a `light2D`. The sun shadow of the look stays. |
| A `scene2D` with `group2D`, `backBuffer2D` or `waterShader2D` | Equal bytes | Equal bytes until the scene names a `light2D` |
| A `scene2D` with `light2D` or `groundShadow2D` | `automata check` writes a note with the fix. The picture is the unlit one. | Lit |
| A game with `module2D` alone | Equal bytes, an equal bundle | Not applicable |

No format number changes. `scene2D` stays at `format: 1` and gains no field.

## Rendering architecture

### Four ways to throw a radial shadow

| | A. Radial shadow map | B. Visibility polygon | C. Shadow geometry | D. Distance field |
| --- | --- | --- | --- | --- |
| How | For each light, a strip of texels holds the distance to the nearest edge in each direction. One screen step compares each pixel with it. | The processor sweeps round each light and builds the lit polygon as a mesh. | Each edge draws a quad that is stretched away from each light into a mask. | A picture holds the distance to the nearest edge. Each pixel marches towards each light. |
| Work for each frame | One small target, then one screen step. Two target changes for any number of lights. | A sort of every edge for every light in JavaScript, and a new buffer for each light. | One mask for each light, so one target change for each light. | A flood pass, then a loop of steps for each pixel and light. |
| Phone | The cost is fixed and small. Tile-based graphics chips like few target changes. | The processor time grows with lights times edges, and the buffers are garbage. | Much overdraw, and a target change for each light. | The loop for each pixel is the costly part of a phone. |
| Crisp edge | Exact to one texel of the strip. The texel is under a stage pixel inside the bound of [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid). | Exact | Exact | Soft by nature. A crisp edge needs a fine field. |
| Soft edge | A few more samples of the same strip | Extra fins on the mesh, with faults where two overlap | Penumbra quads, with the same faults | Free |
| Equal pictures on both backends | Depth compare of one sample. No sort and no branch on float order. | The sort order of nearly equal angles depends on float rounding. | Depends on fill rules at the edges of quads | Depends on the count of steps |
| Under a look | The look reads the same strip in its light loop. | The look would need a mesh for each light. | The look would need a mask for each light. | The look would need the field and the loop. |

**S3. This spec picks A, the radial shadow map.** It is the only one with a fixed cost for each frame, two target changes and one sample for a crisp edge. Its picture does not depend on the order of a sort. It is also the only one that a look reads with a few lines of shader. B gives an exact edge at any radius, and it is the fallback that the review should ask for if the proof of `RL-1` fails on a backend.

### The radial shadow map

*Planned.* The first commit of `RL-1` proves it on WebGPU, WebGL2 and Apple WebKit before anything builds on it.

- **Four faces, not an angle.** A light looks along `+x`, `+y`, `-x` and `-y`. Each face sees a quarter of the circle, as a cube shadow map does with one dimension fewer. A pixel finds its face by the larger of `|dx|` and `|dy|`. Its place in the face is the smaller one divided by the larger. So neither the map pass nor the screen step calls a trigonometric function. A map by angle would need `atan` for each pixel and light, which is slow on a phone and rounds differently on each graphics chip.
- **A face is an ordinary perspective view.** An occluder edge is a straight line, and a straight line stays straight under a perspective projection. The map pass draws each edge as one thin quad and lets the depth test keep the nearest. The depth of a perspective view is exact along a straight edge, so no shader writes a depth by hand.
- **One strip for each light, all strips in one target.** A light with a shadow has one row of `shadowMapWidth` texels. A quarter of the row is one face. The rows of all lights are one depth target, the radial shadow map. It is cleared and filled once for each frame.
- **Edges come as instances.** The processor turns each `occluder2D` into edges in stage pixels, with the turn and the scale of its object. It drops each edge that is outside the radius of a light. Each pair of a light and an edge that is left is one instance of the quad. The buffer is made once at the size of the caps, and a frame creates none.
- **A spot light fills only the faces that its cone touches.** A cone of 90° or less touches two faces at most.
- **`oneWay`** drops the edges that face the light, by the winding of the polygon. The processor works the winding out once for each shape.
- **A pixel is in shadow** when it lies more than half a stage pixel behind the nearest edge of its direction. The half pixel keeps the edge of the wall itself lit.

### One frame of a standalone game

1. The stage draws its cards as today, plane by plane, into its picture. Not one byte of that step changes.
2. **The map pass** fills the radial shadow map. It is skipped when no light of the frame casts a shadow.
3. **The receiver pass** draws the cards once more into a small target, with a flat shader. For each pixel it writes whether the top card is `lit`, and the number of its plane. It is skipped when every card of the frame is `lit` and every light has `reach: 'scene'`, or when no card is `lit`.
4. **The light step** is one full-screen step. For each pixel it adds the `ambient` and `sun` lights and each radial light that reaches it, multiplies the sum into the picture where the receiver target says `lit`, and leaves every other pixel as it is.
5. The screen filters of the game run on the result, in their order, and the stage presents it.

A scene with no `light2D` skips steps 2 to 4 and draws the bytes of today.

**S4. The light is worked out for each pixel in one step, and not on each card.** A stage draws its planes over each other, so a pixel is often drawn two to four times. Light on each card would pay for every one of them, with a loop over every light each time. One step pays once for each pixel of the screen. Its cost is the pixel count times the light count, and both have a cap.

**S5. The light pass adds nothing to the shared quad.** The receiver pass reads the cards of the frame, as the look reads them through `stageCards2D` today, and draws them with the batch of `core/render` and a shader of its own. The quad shader of `core/render` and the plain card program keep their text, so `shaders.snap` shows them unchanged. The stage needs one new call site, which runs a step between the cards and the first filter. `RL-1` names that seam after it reads the runner for full-screen steps. The seam may add at most 256 bytes to the 2D starter.

### One frame under a look

1. The stage hands its cards to the look through `stageCards2D`, as today.
2. The map pass fills the radial shadow map, as above. The target belongs to the one render owner of the canvas (rule S29 of Spec A), so the look reads it with no copy.
3. The stage hands each `point` and `spot` light to the look as a lamp of the look, with the number of its row.
4. The look draws every card in its scene pass. Its light loop multiplies the light of each such lamp by what the radial shadow map says for the pixel.
5. Tone, bloom and the filters follow, as today. Steps 3 and 4 of the standalone frame do not run.

The function that reads the map is one TSL function in `core/src/render/shaders`, the home of the functions that 2D and 3D share. The light step of `2d` and the light loop of a look both call it, and neither package imports the other. A look builds the program with that function only when a frame carries a radial light. A scene with none builds no new program, and no frame of the record changes.

### Backends

| | WebGPU | WebGL2 | Apple WebKit |
| --- | --- | --- | --- |
| Source | One TSL source for each program | The same source | The same source, on WebGPU where the browser has it and on WebGL2 otherwise |
| Radial shadow map | A depth target, read as one number with no filter | The same. A depth texture is read with `texelFetch`. | The same. *Planned:* the proof of `RL-1` reads it on a Mac and on a phone. |
| Fallback if a depth target cannot be read | Not needed | The distance is packed into two channels of `rgba8unorm`, the format that groups use today, and the depth test still picks the nearest | The same fallback |
| Receiver target and half-size light target | `rgba8unorm` | `rgba8unorm` | `rgba8unorm` |
| Several targets in one pass | Not used | Not used | Not used |
| Float targets | Not used | Not used, so no extension decides the picture | Not used |
| Loop over lights | A loop with a fixed bound of `maximumLights` | The same | The same |
| Light uniforms | Four vectors for each light | At most 128 vectors at 32 lights, under the 224 that WebGL2 guarantees | The same |

`rendererName2D` still answers `'webgpu'` or `'webgl'`. No setting of the light depends on the backend. The same scene gives equal pictures on both within the tolerance that the 3D tests use.

### Where the code and the shaders live

| What | Where | Reaches `three` |
| --- | --- | --- |
| `lightModule2D`, the types, the schemas, the caps, the action | `packages/2d/src/light/`, exported by `@automataframework/2d/light` | No |
| Edges from polygons and tilemaps, culling, ranking, and the ground shadow corners | `packages/2d/src/light/`, as pure functions of plain numbers | No |
| The map pass, the receiver pass and the light step | `packages/2d/src/light/draw/`, loaded by `await import(...)` in `openRenderer` | Yes |
| `radialShadowShader2D`, `lightReceiverShader2D`, `lightShader2D`, `groundShadowShader2D` | `packages/2d/src/light/shaders/`, exported by `@automataframework/2d/shaders` beside `waterShader2D` | Yes |
| The function that reads the radial shadow map | `packages/core/src/render/shaders/` | Yes |
| The lamp of a look with a radial shadow | `packages/3d/src/stage/cards/` and the light of each look | Yes |

The root `@automataframework/2d` gains no export. Its `.d.ts` names no file and no type of `three`. `@automataframework/2d/light` passes the same test. The four shaders are `ShaderSource` values, so `shaders.snap` and the pipeline manifest list them, and a studio may wrap one.

## Shadow edges and the pixel grid

**The crisp edge is the default (D2).** A light with `softness` left out or at 0 takes one sample of the radial shadow map for each pixel. The pixel is lit or it is not. No filter touches the edge.

These rules keep a crisp edge on the grid when `pixelArt` is on.

1. **The light is worked out at the size of the game.** A pixel-art stage is drawn at its own size and grown by a whole number. The light step runs at that size, so one decision is made for each pixel of the game, at the middle of that pixel. `lightScale` is 1 there at every level.
2. **A light stands on a whole pixel.** The place of each light is rounded after the camera and the parallax of its plane, as the stage rounds each plane.
3. **An edge joins whole pixels.** Each corner of an occluder is rounded after the turn and the scale of its object.
4. **The strip is fine enough.** A face of `shadowMapWidth / 4` texels is exact to a stage pixel up to a radius of `shadowMapWidth / 8` pixels. That is 128 pixels at `medium`. Past it the edge is still crisp, and its steps grow with the radius. `lightReport2D` lists each light that is past the bound.
5. **`bands`** cuts the fade of a light into flat steps. A palette snap filter then gives each step one colour of the palette, because the filters run after the light.
6. **A ground shadow** has whole-pixel corners and nearest sampling. Its silhouette is one flat colour.

**The soft edge is a choice of one light.** `softness` is the radius of the lamp in pixels. A larger lamp gives a wider penumbra, and the penumbra widens with the distance behind the occluder. For a pixel at the distance `r` from the light, behind an edge at the distance `d`, the width of the penumbra is `softness * (r - d) / d`.

- The light step first takes `softSamples / 2` samples round the direction of the pixel and averages the distance of the edges that block it. It then takes `softSamples / 2` samples across the width that follows from the formula, and the share of them that is lit is the light of the pixel.
- With `pixelArt` on, a soft edge is still one value for each pixel of the game. It is a ramp of whole pixels, and `bands` gives it steps.
- At a level with `softSamples: 0` a soft light is drawn crisp, and `lowered` says so.

**With `pixelArt` off** nothing is rounded. A crisp edge is blended across one pixel of the output from two neighbouring samples, so that a slow light does not crawl.

## Spot lights

A `spot` is a `point` with a cone. It has every field of a radial light and three of its own.

- **Direction.** `direction` is in clockwise degrees and is added to `rotation` of the object, so a flashlight in the hand of a character turns with the hand. 0 points right.
- **The cone.** `innerAngle` and `outerAngle` are whole angles in degrees. Inside `innerAngle` the light has its full strength. Between the two it fades by a smooth step. Outside `outerAngle` there is none. `innerAngle` equal to `outerAngle` is a hard cone, for pixel art.
- **The fade along the beam** is `falloff` over `radius`, with `bands`, as for a point light. The strength of a pixel is the product of the fade along the beam and the fade across the cone.
- **Occlusion** is that of a point light. A spot uses the same radial shadow map, the same crisp or soft edge and the same `oneWay`.
- **Cost.** The map pass fills the faces that the cone touches and no others. The light step compares the direction of the pixel with the direction of the cone by one dot product, with the two cosines worked out once for each light on the processor.
- **A cone of sight** is a spot light with a pale colour. It shows what a guard may see. What the guard does see is a ray of the physics in `onTick`, and never this picture.

## Grounded sprite shadows

A ground shadow is the picture of a sprite, drawn once more as a flat silhouette on the floor. It needs no shadow map.

**Where it stands.** `anchor` is the point of the picture that touches the floor. The shadow is pinned there. The anchor does not move when the light does. Left out, it is the middle of the bottom edge, which is the feet of a standing figure.

**Its angle and its length.** Each ground shadow has one light.

| Its light | Direction on the floor | Length for each pixel of height |
| --- | --- | --- |
| A `sun` | `direction` of the sun | `1 / tan(elevation)` |
| A `point` or `spot` | From the light to the anchor | The distance to the light divided by `height` of the light |
| No light reaches the anchor | No shadow is drawn | |

The length is cut at `maximumLength`. The opacity of the shadow of a radial light follows the fade of that light at the anchor, so a figure that walks out of the light loses its shadow smoothly and never at once.

**Its shape.** Let `a` be the anchor in stage pixels, `u` the unit direction on the floor, `s` the length for each pixel of height and `f` the value of `flatten`. A point of the picture that lies `x` pixels beside the anchor and `h` pixels above it is drawn at this place.

```
facing: 'light'   a + x * (-u.y, u.x * f) + h * s * (u.x, u.y * f)
facing: 'card'    a + (x, 0)              + h * s * (u.x, u.y * f)
```

`card` is the true shadow of a flat upright card. It is right for a fence or a sign. It shrinks to a line when the light comes from the side, because a card has no thickness. `light` turns the figure to its light first, so the shadow always has the width of the figure. It is the default, because a character is not flat.

**How it is drawn.** The shadow is the one quad with the stock shader `groundShadowShader2D`, which moves the four corners. The four corners come from a pure function of plain numbers, which the tests call with no renderer. A texel under `cutout` is left out, and every other texel has the colour and the opacity of the shadow.

**Its depth.** The ground shadows of one plane are drawn as one picture, in one place of the draw order of that plane. With a scene file that place is after the tilemaps of the scene and before its objects. A game that draws by hand calls `drawGroundShadow2D` right before each sprite. So a shadow lies on the floor and under every figure of its plane, and a nearer plane covers it.

**Two shadows never add up.** The stage draws the shadows of a plane into one target and lays that target down once, as `drawGroup2D` does. Where two shadows overlap, the floor has the darkness of one.

**With `group2D`.** A figure of several sprites in a group is one picture. `groundShadow2D` on the object of the group throws the shadow of the whole figure. On a child of a group it does nothing, and `automata check` writes a note.

**In a side view** the floor is a line. A low `flatten`, such as 0.15, lays the silhouette along that line as a thin shape at the feet.

## Composition

**Who lights a card.** A card that says `lit` takes the light of the game. A card that says `unlit` or `raw` takes none, with a look and without one. Shapes, words and tiles take `shading` of `module2D`, as today.

| With | A standalone game | A game with a look |
| --- | --- | --- |
| `group2D` | A group takes light as one card, with `shading` of the stage. `shading` of a child inside a group is not read, and `automata check` writes a note for a child that names one. | The rule of `A-25i` holds. The first group starts the display pass, and a card that needs light comes before it. |
| `backBuffer2D` | The copy holds the unlit picture, because light comes after the cards. | The rule of `A-25i` holds. The copy holds the finished look. |
| `waterShader2D` | The water mirrors the unlit picture and then takes light as any card does. A torch at the shore lights the water under it. A water quad that says `unlit` mirrors and takes no light. | As `A-25i` made it |
| Planes | A radial light lights its own plane, or every plane with `reach: 'scene'`. Only occluders of its own plane block it. `receivesLight: false` keeps every card of a plane unlit. The light and the edges move with the parallax of their plane. | The same. `castsShadow` of a plane still decides the sun shadow of the look. |
| `paletteSnapFilter` | It runs after the light step, so the lit colours snap to the palette. | As today, in the list of the look |
| `crtFilter`, `lcdFilter`, `gradeFilter` | They run after the light step, on the lit picture. | As today |
| Less motion | Flicker of a component follows the tick and the progress of the tick, never the clock of the wall, so a replay films the same frames. With less motion the amount of a flicker is halved. With less flashing it is 0 and the light holds its mean strength. The action `light2D` writes the `normal` and the `reduced` value of `sceneLighting`, and the stage reads the one that the player chose. | The look reads the same table, as today |
| `feel` | The shake of the camera moves the picture after the light is in it. The light is worked out at the rest place. | As today |

**No frame is darkened twice.** These rules hold in a game with a look.

1. The standalone light step does not run. The look is the only code that adds light.
2. An `ambient` light adds nothing. The `atmosphere3D` owns the sky. `automata check` writes a note.
3. A `sun` light adds nothing. The `sun` of a `light3D` lights the scene. The `sun` of a `light2D` still aims the ground shadows.
4. A `point` or a `spot` becomes one lamp of the look. One pure function of the light entry makes it. `range` is `radius` divided by `pixelsPerUnit`. The place is the place of the object at the depth of its plane and `height` in front of it. The flux is `intensity` times a number that the unit fits once to a fixture.
5. Each light has one shadow system. A `light3D` sun keeps the shadow maps of the look, which shade one plane with another. A `light2D` has the radial shadow map, which shades inside a plane. An `occluder2D` may be in both, and the two never darken a pixel for the same light.
6. A ground shadow is drawn as an `unlit` card before the first group. *Planned:* `RL-5` proves that two overlapping ground shadows darken the floor once under a look, with a strict depth test at one shared depth of the plane.

**The physical light.** Spec A has unit `A-26` teach the physical light the orthographic camera before Gate A. `RL-5` proves the retro light first, which is the light for a phone. It then proves the physical light on the same fixture, once `M4A.0` has made the one flat `look3D`. Where a look cannot draw a lit stage, a radial light is drawn `unlit` with it, and `lowered` has one entry that says so.

## Determinism and bundle invariants

- **Nothing here is state.** The module adds no trait, no saved shared thing and no system of `onTick`. `light2D`, `groundShadow2D`, `tilemapOccluder2D` and `occluder2D` are components in a content file. The renderer reads them in `onPrepare` and `onDraw`.
- **Every hash is equal.** Every state hash of `A-01` and every recorded replay gives its hash with the module in the engine. A test adds `lightModule2D()` to the 2D starter and to a recorded platformer run and compares each hash.
- **The action `light2D` is the one path into state.** It uses `changeObject2D` and `sceneLighting`, which exist. A recorded sequence with a flicker replays to one hash in Node, Chromium and WebKit.
- **No clock and no chance.** A flicker reads the tick. No function of the light entry calls `Math.random` or reads the time. `tests/no-ambient-state.test.ts` covers the new folder.
- **Node loads no graphics.** Importing `@automataframework/2d/light` in Node loads no file of `three`. A test imports it, reads its `.d.ts`, and finds no import and no type of `three` in either. `tests/package-boundaries.test.ts` holds `2d` and `3d` apart in both directions.
- **Equal frames for one replay.** One replay films the same frames each time, on one backend, with light. Two backends agree within the tolerance of the 3D tests.
- **No cost when unused.** The 2D starter imports nothing of the entry. Its list of modules is the list of the baseline. Its size is at most the size of the baseline plus the 256 bytes of the seam, and at most the 3,605,000 bytes that `packages/physics/tests/bundles.test.ts` allows. A unit that cannot stay under that number stops and asks the owner. It does not raise the number.
- **What a lit game pays** is measured and recorded in `RL-2`: the bytes that the entry adds to the 2D starter, raw and with gzip. *Planned:* under 25,000 bytes raw. A game with the entry holds no module of `@automataframework/3d`.
- **No texture is left behind.** After 600 frames with lights that come and go, the count of textures and buffers of the render owner is the count after frame 60.

## Mobile frame-time budget and caps

### The caps

*Planned.* `lightQualityPresets2D` starts with these numbers. They are data, and a game replaces any of them in `presets` of the module. The owner's phone decides whether `medium` keeps them (unit `RL-7`).

| | `low` | `medium` | `high` | `ultra` |
| --- | ---: | ---: | ---: | ---: |
| `maximumLights`, on screen | 8 | 16 | 24 | 32 |
| `maximumShadowLights` | 4 | 8 | 16 | 24 |
| `maximumSegments`, edges of occluders | 128 | 256 | 512 | 1,024 |
| `shadowMapWidth`, texels of one light | 512 | 1,024 | 1,024 | 2,048 |
| Radial shadow map, texels | 512 × 4 | 1,024 × 8 | 1,024 × 16 | 2,048 × 24 |
| Radius with an exact pixel edge | 64 | 128 | 128 | 256 |
| `softSamples` | 0 | 8 | 12 | 16 |
| `lightScale` with `pixelArt` off | 0.5 | 1 | 1 | 1 |
| `maximumGroundShadows` | 32 | 64 | 128 | 256 |

The largest radial shadow map holds 49,152 texels. The instance buffer of the map pass holds `maximumShadowLights` times `maximumSegments` pairs at most, which is 2,048 at `medium`.

### What happens over a cap

The order is fixed, so that one scene gives one picture on every run.

1. Lights are ranked. A light that reaches the view comes first. Then the larger `intensity` times `radius` squared comes first. Then the smaller `id` comes first.
2. Lights past `maximumLights` are not drawn.
3. Lights past `maximumShadowLights` keep their light and lose their shadow.
4. Edges are ranked by their distance to the nearest light that is drawn. Edges past `maximumSegments` are dropped, the farthest first.
5. Ground shadows past `maximumGroundShadows` are dropped, the farthest from the middle of the view first.
6. `lightReport2D` lists each thing that was dropped, and in development the console says each kind once. `automata check` writes a note for a scene file that goes over a cap of `low` by itself.

**The level never changes by the time of a frame.** A level that followed the frame time would give two pictures for one replay. A level changes when the game calls `setLightQuality2D`, or once at the start, when the device cannot make a target of the level. `lowered` then says what was turned down and why.

**The low level stays playable.** At `low` a soft edge is crisp and the light is worked out at half size. A test for each lit example checks that the player and the hazards are visible at `low`, as section 3.6 of Spec A asks for a lit scene.

### The budget

The reference scene has three planes, one `ambient` and one `sun`, six point lights and two spot lights, two of the eight with a soft edge, 64 occluder edges, twelve ground shadows and the palette snap filter. It is drawn at `medium`.

| Measure | Limit |
| --- | --- |
| Middle frame over 600 frames in a row | At most 16.7 ms |
| Slowest frame in twenty | At most 20 ms |
| Map pass, receiver pass and light step together, on the graphics processor, where the device can measure it | At most 2 ms |
| Preparing edges and lights on the processor, middle frame | At most 0.5 ms |
| Textures and buffers made after frame 60 | None |

- **A real device makes the measurement.** The owner runs the budget page on the phone that the owner names, as for `A-25c`. The report names the device, its system and browser versions and its screen resolution. An emulated phone never counts.
- **Until then** the desktop numbers stand in, under the label `Real-device performance not measured`.
- **If the phone says no,** `RL-7` lowers the numbers of `medium` until it holds: first `softSamples`, then `maximumShadowLights`, then `lightScale`. It shows the lowered picture beside the first one. The owner signs the numbers off at Gate RL.

## The A-25i shadow picture

**At Gate A.** This spec changes nothing before Gate A. It recommends that the owner signs `shadow.png` off as what unit `A-25i` set out to prove. An unseen shape casts a sharp shadow into the shadow maps of a look, on both backends, and the key O takes it away. It is a proof of a mechanism and not a target for the look of a lit 2D scene. The gate record should carry the three defects of [Why the A-25i shadow picture looks wrong](#why-the-a-25i-shadow-picture-looks-wrong) as known limits, with a link to this spec. `A-25i` and the 16 units that remain do not wait for anything here.

**After Gate A, in unit `RL-8`.** Lantern Bay keeps its group view and its water view. Its shadow view changes.

- The gull goes. A stone pillar with `occluder2D` stands on the island beside the lantern, on the plane of the tower. The lantern becomes a `light2D` point light. The pillar throws a crisp shadow away from the lantern, and the shadow turns as the lantern is switched.
- The lamp posts move from the picture `pines` to sprites of their own on the plane of the path, each with `groundShadow2D`. Each bar then starts at the foot of its post.
- `ambientStrength: 0.23` and `lux: 115000` go. The shadow view uses the dusk values of the other views.
- The browser test keeps its shape. It reads a pixel in the shadow of the pillar and one beside it, presses O and reads them again.
- The picture is recorded again under rule P3, after an independent visual review and with the owner's sign-off at Gate RL.

The owner's rule prefers separate public examples that each show one thing. So `RL-8` also adds three small standalone examples with no look. Each one teaches one capability: a torch-lit cellar, a flashlight corridor and a yard at dusk with ground shadows.

## Units

### Rules for every unit

- The rules of section 10.1 of Spec A hold. Each unit is green by itself, answers the checklist of `REVIEW.md` and names its rollback.
- **Mockups first.** The owner approves the target frames of a visual unit before its first commit. Opus draws them and Opus reviews every new picture against them. The frames are at 640 × 360 with whole-number enlargements. They are posted on the pull request and are not committed.
- **Real pictures on real devices.** Each visual unit shows screenshots from a small phone, a tablet and a computer, upright and sideways wherever the manifest of the example allows both, inline in the pull request. Each one names its device, browser and screen size. Emulated pictures are labelled and never stand in for a device.
- **Motion, not stills.** A unit that changes a shadow shows a light that moves slowly for 600 frames and the flicker measurement that `REVIEW.md` names.
- **The Mac gate.** Before `RL-2`, `RL-4`, `RL-5` and `RL-6` merge, their browser specs pass on Apple WebKit on a Mac.
- **Undo.** Units are reverted in the reverse of their order, so that no example names a component whose module is gone. No unit writes a save, a format or a hash, so no revert needs a migration.

### The units

| Unit | Needs | What | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **RL-0** The amendment | The owner's approval of `[!]` Gate A | Writes the table of [How this spec amends Spec A](#how-this-spec-amends-spec-a) into Spec A as `A26`. Adds the units to `docs/queue.md` and the roadmap. Gives the name search its allow list. | S | The search passes with the allow list and still fails on every other withdrawn name. No code changes. The owner has approved the three target frames of `RL-2`, `RL-3` and `RL-4`. | Revert |
| **RL-1** The entry, the data and the proof | `RL-0` | *First the proof:* a depth target that is filled by a perspective view and read with no filter, on WebGPU, WebGL2 and Apple WebKit. Then `@automataframework/2d/light` with `lightModule2D`, the types and schemas, `lightQualityPresets2D`, the pure functions for edges, culling and ranking, a reference of the radial shadow in plain TypeScript, and the seam of S5. | M | The proof reads equal distances on all three. Importing the entry in Node loads no file of `three`. Every state hash is equal with the module added. The bundle of the 2D starter is within 256 bytes of the baseline and has the same list of modules. Edges of a polygon with a turn and a scale match the corners that the test names. The ranking is one order for one scene in Node and in Bun. | Revert |
| **RL-2** Point lights and crisp shadows | `RL-1`, the frame "torch-lit cellar" | The map pass, the receiver pass and the light step. `ambient`, `sun` and `point`. `falloff`, `bands`, `castsShadow`, `reach` and `oneWay`. The six rules of the pixel grid. `shading: 'lit'` in a standalone game. `drawLight2D` and `drawOccluder2D`. | L | A game with no `light2D` draws the bytes of the baseline. One lit scene equals the plain TypeScript reference on both backends within the tolerance of the 3D tests. The pixel behind a pillar is dark and its neighbour is lit, for eight places of the light. An `unlit` card and a `raw` card keep their bytes under a light. A light with `reach: 'plane'` leaves another plane alone. A slow light shows no shimmer over 600 frames. The bytes that the entry adds are recorded. Opus compares the picture with its frame. | Revert |
| **RL-3** Spot lights, soft edges and flicker | `RL-2`, the frame "flashlight corridor" | `spot` with `direction`, `innerAngle` and `outerAngle`. `softness`. `flicker` with the less-motion rules. The action `light2D`. | M | A spot lights inside its cone and nothing outside it, for four directions and for a turned object. The penumbra behind an edge has the width of the formula within one pixel, at three distances. A hard cone has no blended pixel with `pixelArt`. A recorded sequence with a flicker replays to one hash in Node, Chromium and WebKit, and films equal frames twice. With less flashing the light is steady. | Revert |
| **RL-4** Ground shadows | `RL-2`, the frame "yard at dusk" | `groundShadow2D`, `drawGroundShadow2D` and `groundShadowShader2D`. The corner function. The one picture for each plane. | M | The four corners equal the formula for a sun and for a point light, with both values of `facing`. The anchor pixel stays under the feet while the light circles. Two overlapping shadows darken the floor once. A clear texel throws no shadow. With `pixelArt` every corner is on a whole pixel. A group throws one shadow. A figure that leaves a light loses its shadow over the fade and not in one frame. | Revert |
| **RL-5** Under a look | `RL-3`, `RL-4`, `M4A.0` | The frame under a look. The shared function that reads the map. The lamp of a look from a `light2D`. The six rules against double darkening. The retro light first, then the physical light. | L | No frame of the record, no golden picture and no program hash changes for a scene with no `light2D`. A pillar shades the floor behind it under `vintageLook3D`. The same scene, standalone and under the look, agrees at the reference pixels within the tolerance that the unit records with its fixture. `ambient` and `sun` add no light under a look. Two ground shadows darken once. `pnpm test:browser:3d` passes locally, and the Mac gate passes. | Revert |
| **RL-6** Walls of a tilemap | `RL-2` | `tilemapOccluder2D`. Edges of `solid` tiles, joined and kept for each block. | M | A room of 40 by 30 solid tiles gives the edge count that the test names. A changed cell makes the edges of one block again. A torch in a tiled room lights the room and not the next one. The budget holds with the edges of the reference scene. | Revert |
| **RL-7** Levels, caps and the budget page | `RL-3`, `RL-4`, `RL-6` | `setLightQuality2D`, `lightReport2D` and `lowered`. The order over a cap. The budget page with the reference scene. | M | A scene over each cap drops the things that the fixed order names, and the report lists them. `low` draws every soft edge crisp and keeps the player and the hazards visible. The desktop numbers are recorded with their label. The owner's phone numbers are recorded, or the page that measures them is ready to open. | Revert |
| **RL-8** The examples | `RL-5`, `RL-7` | Lantern Bay as [The A-25i shadow picture](#the-a-25i-shadow-picture) says. Three standalone examples, each in all six languages. The feature map, the skill `author-2d-scene` and the audit pictures. | M | Each example plays on touch, keyboard, mouse and gamepad. `automata check` passes on every message file. Real-device screenshots are inline for each supported orientation. Opus reviews each picture beside its frame. No approved picture other than `shadow.png` changes. | Revert. Lantern Bay goes back to the gull. |
| **Gate RL** | `RL-8` | The owner reads the phone numbers and plays the four examples on a phone, a tablet and a computer. | | The owner signs off the pictures, the numbers of `medium` and the new `shadow.png`. The public 2D sample game may then use the entry. | |

`RL-2` and `RL-5` are the two units of size L. If either grows past L in its plan audit, the audit splits it, as the audits of Spec A split `A-21` and `A-24a`.

**Where the units stand in the roadmap.** `RL-0` to `RL-4`, `RL-6` and `RL-7` need Gate A alone and run beside M4. `RL-5` waits for `M4A.0`, which makes the one flat `look3D`, so that the lamp of a look is written once. `RL-8` runs with the examples of M5 and follows their rule of six languages. Gate RL closes before the spec of the public 2D sample game is approved.

## Risks

| Id | Risk | Chance | Cost | What holds it |
| --- | --- | --- | --- | --- |
| R1 | A depth target cannot be read on one backend. | Low | Medium | The first commit of `RL-1` proves it. The fallback packs the distance into `rgba8unorm`. If both fail, the review picks way B. |
| R2 | The seam of S5 needs more than 256 bytes of the starter. | Medium | Medium | `RL-1` measures it before anything else is built. The unit stops and asks the owner. It never raises the ceiling. |
| R3 | A crisp edge shimmers when a light moves. | Medium | Medium | Lights and corners stand on whole pixels. The flicker measurement over 600 frames is part of `RL-2`. |
| R4 | Two ground shadows darken twice under a look. | Medium | Low | `RL-5` proves the shared depth first. If the proof fails, the owner sees the picture with the overlap and decides. |
| R5 | The flux of a lamp of a look does not match the standalone light. | Medium | Low | One number, fitted once to a fixture and recorded. The two pictures are compared at named pixels. |
| R6 | The phone misses the budget at `medium`. | Medium | Medium | The caps are data. `RL-7` lowers them in a fixed order and the owner signs the result off. |
| R7 | The light entry grows into the pipeline that `A17` withdrew. | Low | High | The non-goals, the cap of 1,200 lines and the allow list of the name search. A feature past them needs a new owner decision. |
| R8 | A new picture merges before the owner has seen it. | Medium | Medium | Target frames before the first commit of each visual unit. Opus reviews each picture. Every picture is provisional until Gate RL. |

## Open questions for the owner

Three questions remain beyond D1 to D3. Each has a recommendation, and no unit before `RL-6` waits for an answer.

1. **Walls of a tilemap.** `RL-6` lets the `solid` tiles of a tilemap block light. The public 2D sample game is made of tiles and has torches, so it needs this or a polygon round every wall. *Recommended:* keep `RL-6`. The other choice is to cut it and let the sample game draw its polygons by hand.
2. **A setting for the player.** A standalone 2D stage has no `LookPort`, so the shell shows no quality setting for it. This spec ships `setLightQuality2D` and no new row in the settings. A row for the player is a new screen and needs a mockup. *Recommended:* no row now. Ask again when the public 2D sample game has its settings mockup.
3. **The devices of the budget.** The budget names "the phone that the owner names", as `A-25c` does. *Recommended:* the two phones of decision K17, an iPhone SE and an iPhone Pro Max, and one tablet that the owner names at `RL-7`.

## Sources

- [Spec A](2026-12-22-framework-architectural-refactor-design.md): decisions `A8.2`, `A12`, `A17` and `A23`, sections 3.5 to 3.10, 5.1, 5.7, 10.1, 10.2 and 10.5, and the unit rows `A-25c`, `A-25g` and `A-25i`.
- [The A-25i record](../audits/a-25i-frames/README.md) with `shadow.png`, and the example in `examples/lit2d/src`.
- `packages/2d/src` and `packages/3d/src/stage/cards` at the baseline, as [What exists at the baseline](#what-exists-at-the-baseline) names them.
- `AGENTS.md` and `REVIEW.md` for the names, the review bar, the mockup rule and the real-device rule.
- `xikhar/pixelcore` at `8c77ab40` stays the reference for the art and the craft of a lit 2D scene, as ideas and not as copied code (`A22`).

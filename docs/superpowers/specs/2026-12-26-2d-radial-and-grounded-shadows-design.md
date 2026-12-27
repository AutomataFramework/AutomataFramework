# 2D radial lights and grounded sprite shadows

- **Status:** Approved by the owner on 2026-12-26, as the third revision with the six polish fixes of the third review. An independent design review of the first revision gave 22 findings, and a second review gave eight more. A third review passed the third revision with six findings of polish, and this text has them. [What the design review changed](#what-the-design-review-changed) maps each one to its section. The owner closed all three open questions with their recommendations, as `D4` to `D6` of [Locked owner decisions](#locked-owner-decisions). The work still starts only after `[!]` Gate A. No code is written before Gate A.
- **Repository baseline:** `main` at `d050f785`. Every symbol, file and number below was read at that commit unless a line says otherwise.
- **Amends:** [Spec A](2026-12-22-framework-architectural-refactor-design.md), decision `A17`, as a documented amendment that takes effect after `[!]` Gate A. [How this spec amends Spec A](#how-this-spec-amends-spec-a) lists each place.
- **Starts after:** the owner approves `[!]` Gate A. No unit of this spec merges before that.
- **Ends before:** the public 2D sample game of M6, which uses torches, dynamic lights and character shadows.

**Evidence labels.** *Measured* means a command or a file at the baseline shows it. *Inferred* means it follows from code that was read. *Planned* means this spec proposes it and nothing has tested it yet. Every table of results is planned.

**Decision labels.** `D1` to `D6` are owner decisions and are fixed. `S1` onward are choices this spec makes to carry them out. The design review may reject any `S` choice. All three questions for the owner are closed, as `D4` to `D6` of [Locked owner decisions](#locked-owner-decisions).

**Pixels.** A *stage pixel* is a pixel of the 2D stage, the unit of `position2D`. An *output pixel* is a pixel of the picture that the stage draws: a stage pixel times the zoom of the camera, and times the resolution of the stage when `pixelArt` is off. With `pixelArt` on and a zoom of 1 the two are equal.

## Outcome

A 2D game adds one module and lights its stage. A torch, a lamp or a campfire is a point light that shines in every direction. A wall or a pillar with `occluder2D` throws a shadow behind itself, in the plane of the stage, away from the light. A flashlight or a headlamp is a spot light with a direction and a cone. A character stands on a shadow that is pinned to its feet and that leans away from the light.

The game needs no look and no file of `@automataframework/3d`. A game that does not import the new entry ships none of it, and its picture stays as it is. A game that mounts `vintageLook3D` or `modernLook3D` keeps one light model. The look draws the light, and this spec gives the look the radial shadows.

A shadow edge is crisp and sits on the pixel grid unless a light asks for a soft edge. Nothing here is game state. No hash, no save and no replay changes.

## Locked owner decisions

The owner answered the design questions on 2026-12-26, which gave `D1` to `D3`. On the same day the owner approved this spec and closed its three open questions with their recommendations, which gave `D4` to `D6`. This spec does not reopen them.

| Id | Owner decision |
| --- | --- |
| D1 | **Placement.** The work is scheduled after `[!]` Gate A, beside M4 and M5 and before the public 2D sample game. It changes nothing in the M3b units that remain before Gate A, which numbered 16 when the owner decided. It is a documented amendment of `A17` that takes effect after Gate A. |
| D2 | **Shadow edges.** Each light chooses its edge. The default is a crisp pixel-art edge. A light may give a soft penumbra radius instead. |
| D3 | **Four capabilities.** Point lights that shine through 360° with radial shadows behind `occluder2D`. Spot lights with a direction, a cone, a falloff and the same occlusion. Radial light with no 3D look, opt-in and at no bundle cost when unused, with clean composition when a look is mounted. Grounded sprite shadows that are pinned to the feet of a sprite. |
| D4 | **Walls of a tilemap, and its slopes (`RL-6`).** `RL-6` stays. A `solid` tile blocks as its square. A `slope-up` or a `slope-down` tile blocks as its triangle, with its slanted edge as one more occluder edge. A `one-way` tile blocks nothing. |
| D5 | **A setting for the player.** `setLightQuality2D` ships now, with no new row in the settings. The question is asked again when the public 2D sample game of M6 has its settings mockup. A game with a look already uses the quality row of the look. |
| D6 | **The devices of the budget (`RL-7`).** The budget is measured on an iPhone SE and an iPhone Pro Max, the two phones of decision `K17`, and on one mid-range Android phone. Each is measured sideways, and upright as well where an example allows it. A tablet that the owner names follows later, at `RL-7`. |

## What exists at the baseline

*Measured* in the files that each row names.

| Fact | Where |
| --- | --- |
| A light on a 2D stage is the component `light3D`. `stageLights` throws `Add module3D with a look to use light3D in a 2D scene.` when no look is mounted. | `packages/2d/src/stage/cards.ts` |
| `occluder2D` holds `polygon` and `oneWay`. The stage hands it to the look as an unseen mesh, and the mesh is drawn into the shadow maps of the look alone. | `packages/2d/src/scene/components.ts`, `packages/3d/src/stage/cards/occluders.ts` |
| `oneWay` already has a meaning. The look draws the flat shape into its shadow maps from the front alone, with `shadowOnly: item.oneWay ? 'front' : 'both'`. Its note for tools is `Block from the front only`. | `packages/3d/src/stage/cards/occluders.ts`, line 42, and `packages/2d/src/scene/components.ts`, line 80 |
| A scene file that names a component which no module registered does not load. `sceneKind2D` rejects the key and explains it as `Nothing in this game reads "<key>".` The fix is `Remove this component.`, or `Add physicsModule2D or remove this component.` for the two components of the physics. | `packages/2d/src/scene/scene.ts`, lines 109 to 119 |
| A sprite that says `lit` with no look is drawn `unlit`, and the console warns once with `Drawing a lit sprite unlit. Add module3D with a look to light the stage.` | `packages/2d/src/renderer/renderer.ts`, line 273 |
| The cards of a frame are sorted by plane and then by `order`. Equal ones keep the order of their calls. A scene file is drawn in `onPrepare`, so its calls come before every call of `onDraw`. | `packages/2d/src/composition/order.ts`, `packages/2d/src/stage/stage.ts` |
| A program has one of four blend states: `none`, `over`, `premultiplied` and `add`. | `packages/core/src/render/programs/program.ts` |
| The root of `2d` reaches no file of `three`. `module2D` loads the renderer with `await import(...)`. `waterShader2D` is exported by `@automataframework/2d/shaders` alone. | `packages/2d/src/index.ts`, `packages/2d/src/shaders.ts`, `packages/2d/package.json` |
| A module adds 2D components through `offers.components2D`. | `packages/core/src/engine/types.ts` |
| `packages/2d/modules.json` lists eight modules: `objects`, `scene`, `camera`, `composition`, `renderer`, `draw`, `stage` and `editor`. | `packages/2d/modules.json` |
| `packages/2d/src` holds 3,496 of its 3,500 source lines. The nine rows of `2d` in `bun scripts/check-line-budgets.ts` add up to 3,521, and the 25 lines of `src/shaders.ts` are a shader and are not counted. The module `scene` holds 700 of the 700 lines that the script allows one module. `renderer` holds 673, `draw` 666 and `stage` 564. | `scripts/check-line-budgets.ts`, section 3.10 of Spec A |
| The 2D starter may hold at most 3,605,000 bytes of JavaScript. | `packages/physics/tests/bundles.test.ts` |
| A group and a back-buffer copy are drawn into `rgba8unorm` targets of the shared renderer on both backends. | `packages/2d/src/composition/pictures.ts` |
| A look draws at most `passes.lights` lamps: 4 at `low`, 16 at `medium`, 64 at `high` and 256 at `ultra`. The retro light cuts its list of lamps at that number, in the order in which the lamps were given. | `packages/3d/src/appearance/passes.ts`, `packages/3d/src/vintage/settings/adapter.ts` |
| A tile of a `tilemap2D` has one of four surfaces: `solid`, `one-way`, `slope-up` and `slope-down`. | `packages/2d/src/scene/tilemap.ts` |

*Inferred* from `packages/3d/src/vintage/settings/adapter.ts` and `packages/3d/src/shaders/vintage/light/light.ts`: under the retro light only the sun has a shadow map. A point lamp casts no shadow, so its light passes through every `occluder2D`. The fade of a retro lamp is `(1 - d² / r²)²`, and its cone is a smooth step between two half-angle cosines.

*Inferred* from `packages/3d/src/modern/lights/lights.ts` and `packages/3d/src/shaders/modern/lighting/light.ts`: the light loop of the physical light packs a place, a range, a colour and a shadow slot for each lamp, and no cone. Its fade is `(1 - d² / r²)² / (d² + 0.48)`.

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
| `A17`, `2d` never depends on `3d`, and a game that lights nothing ships no shader of a look | Holds. | Holds. The light entry imports nothing of `3d`. A game that does not import the entry ships no file of it. |
| `A8.2`, "opt-in render nodes for 2D light and shadow", replaced in part by `A17` | Replaced. | Restored in a narrow form. The opt-in part is the entry `@automataframework/2d/light`. Bloom, haze, palette snap and water stay where `A17` put them. |
| Section 3.6, a `lit` sprite with no look is drawn `unlit` with a note | Holds. | A `lit` sprite takes the light of the game. That is the light of a look when one is mounted, and the light of `lightModule2D` otherwise. With neither it is drawn `unlit`, and the note names both fixes. |
| Section 3.6, an `occluder2D` casts into the shadow maps of the look | Holds. | Still true, with no change, for every `light3D`. It also casts a radial shadow for every `light2D` on its plane. |
| Section 3.6, the type `Occluder2D` and its field `oneWay` | Holds. | `oneWay` keeps its one meaning and its note. It is read by the shadow maps of a look alone, and no radial light reads it. The type gains the field `litInside`, which only a radial light reads. [The component `occluder2D`](#the-component-occluder2d) has both. |
| Section 3.6, "Quality is the look's. There is no second table of presets." | Holds. | Holds in a game with a look. Its one level is the level of the look. `lightQualityPresets2D` is read at that level and gives only the numbers that a look has none for: the radial shadow map, the soft samples and the ground shadows. Both tables cap the count of lights, and the smaller cap wins, as [What happens over a cap](#what-happens-over-a-cap) says. In a game with no look `lightQualityPresets2D` is the one table. |
| Section 3.6, "A lit 2D scene at `low` may turn every shadow off" | Holds. | Holds for the shadow maps of a look. A radial light keeps its shadow at `low`, for up to four lights. |
| Section 3.10 and acceptance 22 of section 10.3, the search for 2D names of lights | Holds. Unit `A-25c` and Gate A run it as written. | `RL-0` gives the search an allow list of exactly the names in [Public API and content schema](#public-api-and-content-schema). Every other withdrawn name still fails it. |
| Section 3.10, size of `packages/2d` | Holds. | **A26, amended by the owner on 2026-12-27.** The root still reaches at most eight modules and at most 3,500 non-shader source lines. [Every edit of the root, with its budget](#every-edit-of-the-root-with-its-budget) accounts for 3,496 lines. The opt-in `packages/2d/src/light/*` may contain up to four non-shader modules, each with at most 700 source lines and together at most 2,200. They are `light`, `light/draw`, `light/geometry` and at most one more submodule for `RL-4`, `RL-5` or `RL-7`. The shader module `light/shaders` is excluded from both counts. |
| Risk `K-56`, a lit 2D game ships the 3D package | Certain. | True only for a game that wants the light of a look. A game with radial light alone ships no file of `3d`. |
| Unit `A-25i`, "an occluder in a game with no look does nothing and gets a note of `automata check`" | Holds. | True in a game with neither a look nor `lightModule2D`. The note then names both fixes. |
| Unit `A-25i`, the picture `shadow.png` | Provisional until Gate A. | [The A-25i shadow picture](#the-a-25i-shadow-picture) gives the disposition at Gate A and the later change of the example. |

**No M3b unit changes.** This spec adds no unit before Gate A and edits no unit row of Spec A. `A-25c`, `A-25g` and `A-25i` stay as they are. The files that they made keep their meaning, as [Existing files keep their meaning](#existing-files-keep-their-meaning) shows.

## Non-goals

- **No normal maps without a look.** A standalone light is flat. A sprite that needs a normal map takes the light of a look, as `A17` says.
- **No bloom, fog or haze here.** `bloom` stays a pass of a look. Haze stays a mix on the card.
- **No light that a rule of the game reads.** A guard that sees the player uses a ray of `@automataframework/physics/2d` in `onTick`. The radial shadow map is a picture and never answers a question of the simulation.
- **No global light bounce and no light shafts.** They stay in the examples (section 3.7 of Spec A).
- **No editor handles.** A light and a ground shadow carry the field notes that a tool needs. A handle for a cone or a radius comes with the example loop of the queue, when a scene needs it.
- **No second sprite and no second material.** A ground shadow is the one quad with a stock shader.
- **No tinted ground shadow.** A ground shadow is black and only darkens. A tint that can never brighten a floor needs a multiply blend, and a program has no such state at the baseline. The palette snap filter gives a shadow its hue, as it does for every dark step of a pixel-art scene.

## Public API and content schema

Every name is a full word. A name that has or may have a 3D form ends in `2D`. A light is a component of an object in a `scene2D` file, as `light3D` and `occluder2D` are. It is not a trait, so it is not saved state.

### The entry and the module

**S1. One new entry, `@automataframework/2d/light`.** It follows `@automataframework/physics/2d` and its `physicsModule2D` (`A23`). The entry holds plain data, schemas and one module. Its import graph reaches no file of `three`, so `automata play` and `automata replay` load it in Node. The module loads its drawing code with `await import(...)` inside `openRenderer`, as `module2D` does.

```ts
// @automataframework/2d/light
import type { Module, QualityLevel, Renderer } from '@automataframework/core'
import type { Drawn2D, Occluder2D, Scene2D, Tilemap2D } from '@automataframework/2d'

export type LightModuleOptions2D = {
  /** The level that the game starts at. `medium` when left out. A game with a look has the level of the look. */
  quality?: QualityLevel
  /** Replaces single numbers of `lightQualityPresets2D`. A game changes a cap here and nowhere else. */
  presets?: Partial<Record<QualityLevel, Partial<LightQuality2D>>>
}
/** Needs `module2D`. Adds the components `light2D`, `groundShadow2D` and `tilemapOccluder2D`, and the action `light2D`. */
export declare function lightModule2D(options?: LightModuleOptions2D): Module

/** Report shadow-casting radial lights inside solid tiles on their plane. */
export declare function tilemapNotes2D(scene: Scene2D, maps: readonly Tilemap2D[]): string[]

/** The caps of one level. The table in "Mobile frame-time budget and caps" has the starting numbers. */
export type LightQuality2D = {
  maximumLights: number
  maximumShadowLights: number
  /** Edges of occluders, after the edges outside every light are left out. */
  maximumSegments: number
  /** Texels of one light in the radial shadow map, over all four faces. */
  shadowMapWidth: number
  /** Samples that a soft edge takes. 0 draws every soft edge crisp. */
  softSamples: number
  /** Output pixels. No penumbra and no blocker search is wider. */
  maximumPenumbra: number
  /** Share of the stage resolution that the light is worked out at. Always 1 with `pixelArt`. */
  lightScale: number
  /** Sprites with a ground shadow. */
  maximumGroundShadows: number
}
export declare const lightQualityPresets2D: Readonly<Record<QualityLevel, LightQuality2D>>
/** Does nothing in a game with a look, and `lowered` then says that the level is the look's. */
export declare function setLightQuality2D(renderer: Renderer, level: QualityLevel): void

/** What the last frame drew, and what it turned down. For the budget page and for development. */
export type LightReport2D = {
  quality: QualityLevel
  lights: number
  shadowLights: number
  segments: number
  /** Pieces of edges in the instance buffer of the map pass. */
  instances: number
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
  /** Stage pixels, over 0. The light ends there. */
  radius: number
  /** How the light fades from its middle to `radius`. `smooth` when left out. `none` is one flat disc. */
  falloff?: 'smooth' | 'linear' | 'none'
  /** Cuts the fade into this many flat steps, for pixel art. Left out, the fade has no steps. */
  bands?: number
  /** False lets the light pass every occluder. True when left out. */
  castsShadow?: boolean
  /** Stage pixels. The radius of the lamp as a source of light. 0 when left out, which is a crisp edge (D2). */
  softness?: number
  /** `plane` lights the cards of the light's own plane. `scene` lights every plane that receives light. `plane` when left out. */
  reach?: 'plane' | 'scene'
  /** Stage pixels above the floor, over 0. A ground shadow and a look read it. 32 when left out. */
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
      /** Degrees, the whole angle of the full-strength cone. At least 0. */
      innerAngle: number
      /** Degrees, the whole angle where the light ends. At least `innerAngle`, over 0 and under 360. */
      outerAngle: number
    })
```

- **Units are those of the 2D stage.** A length is in stage pixels and an angle is in clockwise degrees, as `position2D` and `rotation` of `Object2D` are. `light3D` keeps lumens, metres and cosines, because a look works in them.
- **The place of a light is the place of its object.** A torch that is a child of a character moves with it. A flashlight turns with `rotation` of its object.
- **The fade has three forms.** For a pixel at the distance `d` from the light, `smooth` is `(1 - (d / radius)²)²`, the curve of the retro lamp. `linear` is `1 - d / radius`. `none` is 1. Each is 0 from `radius` outward. `bands` then replaces the fade `t` by `ceil(t * bands) / bands`.
- **A scene with no `ambient` light is fully lit.** So a game that adds the module and names no light draws the bytes that it drew before.
- **Each field carries its note for tools,** with `label`, `unit` and `control`, as the fields of `occluder2D` do. `tests/content-annotations.test.ts` holds that.

### The component `occluder2D`

**S6. A radial light reads its own field, and `oneWay` keeps its one meaning.** The first revision gave `oneWay` a second meaning for radial light. The two do not fit together. Under a look `oneWay` picks the side of a flat sheet that faces the sun. A radial light lies inside the plane of the shape and has no such side. So the type gains one field, and each field has one reader.

```ts
/** In the root of `2d`, as today, with one new field. */
export type Occluder2D = {
  polygon: readonly Vector2D[]
  /** Read by the shadow maps of a look alone: the flat shape blocks from the front only. No radial light reads it. */
  oneWay?: boolean
  /** Read by radial lights alone. True keeps the inside of the shape lit. False when left out. */
  litInside?: boolean
}
```

- `polygon` is a closed shape in stage pixels round the place of the object. Each of its edges blocks every radial light on the same plane.
- `litInside` left out, every edge blocks. The floor behind the shape is dark, and the inside of the shape is dark too.
- `litInside: true` blocks with the edges that face away from the light alone. The shape itself stays lit and the floor behind it is dark. It is the setting for a wall that is seen from above. An edge faces away from a light when the light lies on its inner side, by the winding of the polygon. The processor works the winding out once for each shape.
- A shape may be convex or not. A shape that is not convex follows the same rule, edge by edge. [Lights on walls and odd shapes](#lights-on-walls-and-odd-shapes) says what a shape that crosses itself does.
- The schema of `occluder2D` gains the field with the note `Lit inside`. The note of `oneWay` stays `Block from the front only`.

**S2. Walls of a tilemap block light through one component.** A dungeon of tiles has hundreds of wall edges, and nobody draws a polygon round each. The component `tilemapOccluder2D` of the light module names a tilemap, and the `solid` tiles of that tilemap become occluder edges.

```ts
export type TilemapOccluder2D = {
  /** A `tilemap2D` id. */
  tilemap: string
  /** Layer ids. Every layer when left out. */
  layers?: readonly string[]
  /** As `litInside` of `occluder2D`: true keeps the tops of the walls lit. */
  litInside?: boolean
}
```

Edges between two solid tiles are dropped and edges in one line are joined. The result is kept for each block of 32 by 32 tiles and made again only when a cell of that block changes. The edges count against `maximumSegments`. `Tilemap2D` does not change. A tile whose surface is `one-way` blocks no light. A `slope-up` or a `slope-down` tile blocks as its triangle, and its slanted edge is one more occluder edge, as decision `D4` of [Locked owner decisions](#locked-owner-decisions) says.

### The component `groundShadow2D`

```ts
export type GroundShadow2D = {
  /** The point of the picture that stands on the floor, from 0 to 1 across and down. `[0.5, 1]` when left out. */
  anchor?: readonly [number, number]
  /** A `light2D` id. Left out, the `sun` of the scene, or else the two radial lights with the largest weight at the feet. */
  light?: string
  /** `light` turns the figure to its light before it is projected. `card` projects the flat card as it stands. `light` when left out. */
  facing?: 'light' | 'card'
  /** Share by which the floor is squashed along the view, over 0 and at most 1. 1 is a floor that is seen from straight above. 0.5 when left out. */
  flatten?: number
  /** From 0 to 1, how far the shadow darkens the floor. 0.35 when left out. */
  opacity?: number
  /** A share of alpha. A texel below it throws no shadow. Left out, `cutout` of the sprite, or 0.5 when that is 0. */
  cutout?: number
  /** Stage pixels. The longest that the shadow may grow. Left out, twice the height of the picture. */
  maximumLength?: number
  /** The place of the shadow in the draw order of its plane, on the scale of `order` of a sprite. 0 when left out. */
  order?: number
  /** Share of the width of the picture as drawn that the contact blob at the feet spans, from 0 to 1. 0 draws none. 0.5 when left out. */
  contact?: number
}
```

It stands beside `sprite2D` or `clip2D` on one object, or on an object with `group2D`. It draws the picture that the object shows in that frame, with its flips. It has no colour, as the [non-goals](#non-goals) say.

### Drawing by hand

A game that draws by hand has a call for each component, as `drawGroup2D` stands beside `group2D`. Each call lasts one frame.

```ts
export declare function drawLight2D(renderer: Renderer, light: Light2D, thing: Drawn2D): void
export declare function drawOccluder2D(renderer: Renderer, occluder: Occluder2D, thing: Drawn2D): void
/** Call it after the floor of the plane is drawn and before the first figure of the plane, with the picture and the place of the sprite. */
export declare function drawGroundShadow2D(renderer: Renderer, picture: string, thing: Drawn2D, shadow?: GroundShadow2D): void
```

[Where a ground shadow is drawn](#where-a-ground-shadow-is-drawn) has the one rule for the order of these calls.

### The action `light2D`

The module registers the action `light2D`. It takes the parameters of the action `light` in `sceneActionParams` and changes `intensity` and `colour` of a `light2D` by its id. It changes the object through `changeObject2D` and writes the flicker of a sequence into the shared table `sceneLighting`, as `light` does for a `light3D`. A sequence that never calls it changes no state.

### A scene without the module

**S9. A scene that names a light and a game that has no `lightModule2D` do not fit, and the scene is rejected.** The three components `light2D`, `groundShadow2D` and `tilemapOccluder2D` reach `sceneKind2D` through `offers.components2D` of the module, as `body2D` reaches it through `physicsModule2D`. Without the module the schema does not know the keys. The file then fails as every file with an unknown component fails today: it does not load, and `automata check` names the key. The first revision said that such a scene is drawn unlit with a note. That does not match `sceneKind2D`, and this spec does not make it so. The other way, the schemas in the root, would cost the 2D starter their bytes and the module `scene` lines that it does not have.

The one change is the fix that the message gives. `explain` of `sceneKind2D` answers a rejected `light2D`, `groundShadow2D` or `tilemapOccluder2D` with this text.

```
Nothing in this game reads "light2D".
Add lightModule2D() from "@automataframework/2d/light" or remove this component.
```

The first line is the message of today. The second is the new fix. [Every edit of the root, with its budget](#every-edit-of-the-root-with-its-budget) counts its line and its bytes.

### Notes of `automata check`

Each note is one sentence with a fix. The checks are pure functions of the light entry, and `packages/tools` calls them.

| The scene has | The note says | Unit |
| --- | --- | --- |
| A `lit` sprite in a game with neither a look nor `lightModule2D` | It is drawn `unlit`. Add `lightModule2D()`, or `module3D` with a look. | `RL-2b` |
| An `occluder2D` in a game with neither | It does nothing. The same two fixes. | `RL-2b` |
| A `light2D` whose place is inside an `occluder2D` of its plane, or inside a solid tile | That shape does not block this light. Move the light out of the shape if it should. | `RL-2a`, `RL-6` |
| An `occluder2D` with `litInside` whose polygon crosses itself | It is drawn as if `litInside` were left out. Split the shape. | `RL-2a` |
| A `groundShadow2D` on a child of a group | It does nothing. Put it on the object of the group. | `RL-4` |
| A sprite with `groundShadow2D` whose `order` is under `order` of its shadow | The shadow lies over its own figure. | `RL-4` |
| A child of a group that names `shading` in a standalone game | It is not read. The group takes `shading` of the stage. | `RL-2b` |
| A `light2D` of the type `ambient`, or a field that [the look does not keep](#what-a-look-keeps-of-a-light2d), in a game with a look | The look does not read it. | `RL-5` |
| More lights, edges or ground shadows than a cap of `low` | Which cap, and by how much. | `RL-7` |

### Existing files keep their meaning

| A file of today | Without `lightModule2D` | With `lightModule2D` |
| --- | --- | --- |
| A `scene2D` with `light3D`, a look and no `light2D`, as `A-25c` made | Equal bytes | Equal bytes. `light3D` is read by the look alone. |
| A `scene2D` with `occluder2D` and a look, as `A-25i` made | Equal bytes | Equal bytes until the scene names a `light2D`. The sun shadow of the look stays, and `oneWay` means what it meant. |
| A `scene2D` with `group2D`, `backBuffer2D` or `waterShader2D` | Equal bytes | Equal bytes until the scene names a `light2D` |
| A `scene2D` with `light2D`, `groundShadow2D` or `tilemapOccluder2D` | The scene does not load. `automata check` names the component and the fix, as [A scene without the module](#a-scene-without-the-module) says. | Lit |
| A game with `module2D` alone | Equal bytes | Not applicable |

No format number changes. `scene2D` stays at `format: 1`. The file gains no field. Its component `occluder2D` gains the one optional field `litInside`, which no file of today names.

## Rendering architecture

### Four ways to throw a radial shadow

| | A. Radial shadow map | B. Visibility polygon | C. Shadow geometry | D. Distance field |
| --- | --- | --- | --- | --- |
| How | For each light, a strip of texels holds the distance to the nearest edge in each direction. One screen step compares each pixel with it. | The processor sweeps round each light and builds the lit polygon as a mesh. | Each edge draws a quad that is stretched away from each light into a mask. | A picture holds the distance to the nearest edge. Each pixel marches towards each light. |
| Work for each frame | One small target, then one screen step. The same target changes for any number of lights. | A sort of every edge for every light in JavaScript, and a new buffer for each light. | One mask for each light, so one target change for each light. | A flood pass, then a loop of steps for each pixel and light. |
| Phone | The cost is fixed and small. Tile-based graphics chips like few target changes. | The processor time grows with lights times edges, and the buffers are garbage. | Much overdraw, and a target change for each light. | The loop for each pixel is the costly part of a phone. |
| Crisp edge | Exact to one texel of the strip. The texel is under an output pixel inside the bound of [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid). | Exact | Exact | Soft by nature. A crisp edge needs a fine field. |
| Soft edge | A few more samples of the same strip | Extra fins on the mesh, with faults where two overlap | Penumbra quads, with the same faults | Free |
| Equal pictures on both backends | Depth compare of one sample. No sort and no branch on float order. | The sort order of nearly equal angles depends on float rounding. | Depends on fill rules at the edges of quads | Depends on the count of steps |
| Under a look | The look reads the same strip in its light loop. | The look would need a mesh for each light. | The look would need a mask for each light. | The look would need the field and the loop. |

**S3. This spec picks A, the radial shadow map.** It is the only one with a fixed cost for each frame, a fixed count of target changes and one sample for a crisp edge. Its picture does not depend on the order of a sort. It is also the only one that a look reads with a few lines of shader. B gives an exact edge at any radius, and it is the fallback that the review should ask for if the proof of `RL-1` fails on a backend.

### The radial shadow map

*Planned.* The first commit of `RL-1` proves it on WebGPU, WebGL2 and Apple WebKit before anything builds on it.

- **Four faces, not an angle.** A light looks along `+x`, `+y`, `-x` and `-y`. Each face sees a quarter of the circle, as a cube shadow map does with one dimension fewer. So neither the map pass nor the screen step calls a trigonometric function. A map by angle would need `atan` for each pixel and light, which is slow on a phone and rounds differently on each graphics chip.
- **One rule picks the face.** Let `(dx, dy)` be the way from the light to a point, in output pixels. When `|dx|` is at least `|dy|`, the point is in an `x` face: `+x` when `dx` is over 0 and `-x` when it is under 0. Otherwise it is in a `y` face, by the sign of `dy`. So a point on a diagonal, where `|dx|` equals `|dy|`, is always in an `x` face. A point with `dx` and `dy` both 0 is the light itself. It is lit, and nothing is looked up. The map pass and every lookup use this one rule.
- **One rule finds the texel.** In its face a point has the depth `max(|dx|, |dy|)` and the place `t`, which is the other of the two numbers divided by the depth, with its sign, from -1 to 1. A face is `shadowMapWidth / 4` texels wide. The texel is `min(width - 1, floor((t + 1) / 2 * width))`. The `min` keeps `t` of exactly 1 in the last texel of its own face, so no lookup reads the face beside it.
- **Every sample picks its face again.** A soft edge and the blended edge of `pixelArt` off read the map at more than one point. Each of those points is a place on the stage. Its face and its texel come from the two rules above, from its own `(dx, dy)`. No sample is made by a step along the row of texels, so no sample walks into the next face or the next light.
- **A face is an ordinary perspective view.** An occluder edge is a straight line, and a straight line stays straight under a perspective projection. The depth of a perspective view is exact along a straight edge, so no shader of the map pass writes a depth by hand. The near plane of a face is 1 output pixel from the light and its far plane is the radius of the light.
- **One strip for each light, all strips in one target.** A light with a shadow has one row of `shadowMapWidth` texels. A quarter of the row is one face. The rows of all lights are one depth target, the radial shadow map. It is cleared and filled once for each frame.
- **One instance for each light, edge and face.** A straight edge that does not pass through the light spans less than half a turn, so it is seen in three faces at most. The processor turns each occluder into edges in output pixels, with the turn and the scale of its object. It drops each edge that is outside the radius of a light. It clips each edge that is left against each face, to the quarter of the circle that the face sees and to its near plane. Each piece that the clip leaves is one instance of a thin quad: a light, a face and the two clipped ends. A piece with no width in its face is discarded.
- **No quad leaves its face or its row.** The ends of a piece are clipped to the face, so its quad ends at the bounds of the face. The quad is exactly one row of texels high. It is widened to the bounds of the texels that its two ends fall in, so that no narrow edge falls between two texel middles and lets light through, and that widening stops at the bounds of the face. *Planned:* the proof of `RL-1` draws a wall that crosses three faces of one light and reads the fourth face and the rows of the lights beside it. Each still holds the cleared depth.
- **The buffer has room for the worst case.** It holds `maximumShadowLights` times `maximumSegments` times 3 instances, which is 6,144 at `medium`. It is made once, and a frame creates none. [The caps](#the-caps) has the number for each level.
- **A spot light fills only the faces that its cone touches.** A cone of 90° or less touches two faces at most.
- **A pixel is in shadow** when it lies more than half an output pixel behind the nearest edge of its texel, measured along the axis of its face. The half pixel keeps the edge of the wall itself lit.
- **A shadow stays in its plane.** The map of a light holds the occluders of the plane of that light. It darkens pixels of that plane alone. A light with `reach: 'scene'` lights the other planes with no shadow, because their parallax moves them against the map.

### Lights on walls and odd shapes

**A light close to an edge.** The near plane of a face is 1 output pixel from the light. The part of an edge inside the square of 2 by 2 output pixels round the light is cut away and blocks nothing. Every distance that the light step divides by is at least that 1 pixel.

**A light inside a closed shape, such as a torch on a wall.** A light whose place is inside the polygon of an `occluder2D`, by the even-odd rule, or within 1 output pixel of one of its edges, ignores that whole shape. The shape blocks nothing for that light, with `litInside` and without it. Every other shape still blocks. So a torch that is drawn on a wall lights the room, and the wall on which it hangs does not swallow it. The test is made on the processor, once for each light and shape of a frame.

**A light inside a solid tile.** A light whose place is in a `solid` cell of a `tilemapOccluder2D` ignores the edges of that one cell. Its light leaves through the open sides of the cell. In a wall that is one tile thick that is both sides of the wall. An author who wants one room lit puts the light one pixel in front of the wall.

`automata check` writes a note for each of the two cases, from the places in the scene file.

**A shape that crosses itself, such as a bow-tie.** A polygon is *simple* when no two of its edges cross. A simple polygon may be convex or not, and both are valid. A polygon that crosses itself is still a set of edges, so with `litInside` left out it is well defined: every edge blocks. With `litInside: true` it has no winding that names an inner side. It is then drawn as if `litInside` were left out. `automata check` writes a note, and in development the console says so once. A polygon whose area is 0 follows the same rule. The schema of `occluder2D` rejects neither, because a look triangulates both today.

### One frame of a standalone game

1. **Gather.** The scene file is drawn in `onPrepare`, as today. The light module hears of each visible object before it is drawn and keeps its `light2D`, its occluder and its `groundShadow2D`. The hand calls of `onDraw` add theirs.
2. **The map pass** fills the radial shadow map. It is skipped when no light of the frame casts a shadow.
3. **The shadow slots.** The ground shadows of the frame are drawn into one small target for each slot, as [Grounded sprite shadows](#grounded-sprite-shadows) says. It is skipped when the frame has none.
4. **The cards.** The stage draws its cards as today, plane by plane, into its picture. A slot is one card among them.
5. **The receiver pass** draws the cards once more into the receiver target, with a flat shader. [The receiver target](#the-receiver-target) says what it writes. It is skipped when no card of the frame is `lit`.
6. **The light step** is one full-screen step. For each pixel it adds the `ambient` and `sun` lights and each radial light that reaches it, multiplies the sum into the picture where the receiver target says `lit`, and leaves every other pixel as it is.
7. The screen filters of the game run on the result, in their order, and the stage presents it.

A frame with no `light2D` runs none of steps 2, 3, 5 and 6 and draws the bytes of today. A ground shadow needs a light, so such a frame has none.

**S4. The light is worked out for each pixel in one step, and not on each card.** A stage draws its planes over each other, so a pixel is often drawn two to four times. Light on each card would pay for every one of them, with a loop over every light each time. One step pays once for each pixel of the screen. Its cost is the pixel count times the light count, and both have a cap.

**S5. The light pass adds nothing to the shared quad.** The receiver pass reads the cards of the frame, as the look reads them through `stageCards2D` today, and draws them with the batch of `core/render` and a shader of its own. The quad shader of `core/render` and the plain card program keep their text, so `shaders.snap` shows them unchanged. The stage gains one seam with two ends: a call before the cards are drawn, for steps 2 and 3, and a call between the cards and the first filter, for steps 5 and 6. The module sets the seam only in a frame that carries a `light2D`. [Every edit of the root, with its budget](#every-edit-of-the-root-with-its-budget) names it line by line.

### The receiver target

The receiver target is `rgba8unorm` at the size of the picture. One channel holds whether the pixel is `lit`. One holds the number of its plane. It is cleared to "not lit", so the background of the stage takes no light.

- **The threshold is 0.5.** A texel *covers* the receiver when its alpha times the alpha of its card is at least 0.5. A card with a `cutout` covers with the texels that survive the cutout, which are solid. A covering texel replaces both channels with the `shading` and the plane of its card. A texel under the threshold writes nothing, and the receiver keeps what lies beneath.
- **A blended `unlit` card under the threshold is lit with the floor beneath it.** Smoke at an alpha of 0.3 over a lit floor leaves the receiver at `lit`. The light step multiplies the whole pixel, smoke and floor together. So thin smoke takes the light of the floor and punches no hole in it, neither a bright one in a dark room nor a dark one beside a strong lamp.
- **A blended `unlit` card at or over the threshold owns the pixel.** Glass at an alpha of 0.6 writes `unlit`, and the pixel takes no light. An author who wants such a thing lit says `lit`, or keeps its alpha under 0.5.
- **A group writes as one card,** with the alpha of its finished picture and `shading` of the stage.
- **A ground shadow never writes.** The receiver pass skips every card of a shadow slot, at every level. The floor under a shadow keeps its `shading` and its plane, so it takes light as the floor beside it does.
- **`raw` is as `unlit` here.** With no look nothing tones the picture, and both keep their bytes under a light.

### One frame under a look

1. The stage hands its cards to the look through `stageCards2D`, as today.
2. The map pass fills the radial shadow map, as above. The target belongs to the one render owner of the canvas (rule S29 of Spec A), so the look reads it with no copy.
3. The stage hands each `point` and `spot` light to the look as a lamp of the look, after the lamps of `light3D`, in the order of their rank. Each carries the number of its row and the number of its plane.
4. The look draws every card in its scene pass. Its light loop multiplies the light of each such lamp by what the radial shadow map says for the pixel, on the cards of the lamp's own plane.
5. Tone, bloom and the filters follow, as today. Steps 3 to 6 of the standalone frame do not run.

The function that reads the map is one TSL function in `core/src/render/shaders`, the home of the functions that 2D and 3D share. The light step of `2d` and the light loop of a look both call it, and neither package imports the other. A look builds the program with that function only when a frame carries a radial light. A scene with none builds no new program, and no frame of the record changes.

### What a look keeps of a `light2D`

A look has its own light. It keeps some fields of a `light2D`, changes some and does not read others. The first two columns of looks are *inferred* from the code that [What exists at the baseline](#what-exists-at-the-baseline) names. `RL-5` turns each cell into a test or corrects it.

| Field of `light2D` | Under `vintageLook3D` | Under `modernLook3D` |
| --- | --- | --- |
| The place of the object | Kept. The lamp stands at the place, at the depth of its plane and `height` in front of it. | Kept, the same |
| `colour`, `intensity` | Kept. The strength of the lamp is `intensity` times one number that `RL-5` fits to a fixture and records. | Kept. The flux in lumens is `intensity` times a second such number. |
| `radius` | Kept. `range` is `sqrt(radius² + height²) / pixelsPerUnit`, so the light ends `radius` stage pixels from the lamp in its plane. | Kept, the same |
| `falloff: 'smooth'` | Kept in shape. The retro lamp fades by the same `(1 - d² / r²)²`, with `d` measured in three dimensions. It also weighs the light by the face of the card and by its upward direction, so the picture is close and not equal. | Changed. The lamp fades by the inverse square with a window. |
| `falloff: 'linear'` and `'none'` | Not read. The lamp fades as `smooth` does. | Not read |
| `bands` | Not read. The palette snap filter gives the steps. | Not read |
| `castsShadow`, the radial shadow | Kept. The light loop reads the row of the lamp for cards of its plane. | Kept, once `RL-5` has proved the physical light on the fixture |
| `softness` | Kept, with the samples of the level | Kept, the same |
| `reach: 'plane'` | Kept, as a filter by plane number. The lamp is switched off for cards of every other plane. Its range is not shortened. | Kept, the same |
| `reach: 'scene'` | Kept. The lamp lights every card inside its range in three dimensions. A plane that is deeper than that range takes none. | Kept, the same |
| `height` | Kept. It is the distance of the lamp in front of its plane, divided by `pixelsPerUnit`. | Kept |
| `flicker` | Kept. It becomes `flicker` of the lamp, with the less-motion rules of the look. | Kept |
| `direction` of a `spot` | Kept. `direction3D` is `(cos a, -sin a, 0)`, where `a` is `direction` plus `rotation` of the object. The sign turns because `y` grows downwards on the stage. | Not drawn. *Inferred:* the light loop has no cone, so a `spot` would shine as a point. The stage does not hand a `spot` to this look, and `lowered` says so, until a later unit gives the loop a cone. |
| `innerAngle`, `outerAngle` | Kept. `cone.inner` is `cos(innerAngle / 2)` and `cone.outer` is `cos(outerAngle / 2)`, with the angles in radians. `inner` is then at least `outer`, as the schema of `light3D` asks. The look tests the cone in three dimensions from a lamp that stands in front of the plane, so the lit shape differs from the standalone cone within `2 * height` of the lamp. | Not drawn, as above |
| `ambient` | Not read. The `atmosphere3D` owns the sky. | Not read |
| `sun` | Not read as light. It still aims the ground shadows. | The same |

**The plane filter needs the plane of a card in the light loop.** *Planned:* `RL-5` proves first that the scene pass of a look can read the plane number of the card that it draws. If it cannot, `reach: 'plane'` is not kept under that look, the radial shadow is applied by distance alone, and `lowered` has one entry for each. The table and the tests of `RL-5` are then corrected before the unit merges.

**Any other look.** `RL-5` proves the two looks above. Under a look that it has not proved, a radial light is handed over as a lamp with no radial shadow, and `lowered` has one entry that says so.

### Backends

| | WebGPU | WebGL2 | Apple WebKit |
| --- | --- | --- | --- |
| Source | One TSL source for each program | The same source | The same source, on WebGPU where the browser has it and on WebGL2 otherwise |
| Radial shadow map | A depth target, read as one number with no filter | The same. A depth texture is read with `texelFetch`. | The same. *Planned:* the proof of `RL-1` reads it on a Mac and on a phone. |
| Fallback if a depth target cannot be read | Not needed | The distance is packed into two channels of `rgba8unorm`, the format that groups use today, and the depth test still picks the nearest | The same fallback |
| Receiver target, shadow slots and half-size light target | `rgba8unorm` | `rgba8unorm` | `rgba8unorm` |
| Several targets in one pass | Not used | Not used | Not used |
| Float targets | Not used | Not used, so no extension decides the picture | Not used |
| Loop over lights | A loop with a fixed bound of `maximumLights` | The same | The same |
| Light uniforms | Five vectors for each light | At most 160 vectors at 32 lights, under the 224 that WebGL2 guarantees | The same |

`rendererName2D` still answers `'webgpu'` or `'webgl'`. No setting of the light depends on the backend. The same scene gives equal pictures on both within the tolerance that the 3D tests use.

### Where the code and the shaders live

| What | Where | Reaches `three` |
| --- | --- | --- |
| `lightModule2D`, the types, the schemas, the caps, the action | `packages/2d/src/light/`, exported by `@automataframework/2d/light` | No |
| Edges from polygons and tilemaps, clipping to faces, culling, ranking, the checks of `automata check` and the ground shadow corners | `packages/2d/src/light/`, as pure functions of plain numbers | No |
| The map pass, the shadow slots, the receiver pass and the light step | `packages/2d/src/light/draw/`, loaded by `await import(...)` in `openRenderer` | Yes |
| `radialShadowShader2D`, `lightReceiverShader2D`, `lightShader2D`, `groundShadowShader2D` | `packages/2d/src/light/shaders/`, exported by `@automataframework/2d/shaders` beside `waterShader2D` | Yes |
| The function that reads the radial shadow map | `packages/core/src/render/shaders/` | Yes |
| The lamp of a look with a radial shadow | `packages/3d/src/stage/cards/` and the light of each look | Yes |

The root `@automataframework/2d` gains no export. Its `.d.ts` names no file and no type of `three`. `@automataframework/2d/light` passes the same test. The four shaders are `ShaderSource` values, so `shaders.snap` and the pipeline manifest list them, and a studio may wrap one.

### Every edit of the root, with its budget

The eight modules that the root reaches hold 3,496 of 3,500 lines, and `scene` holds 700 of its 700. So each line that this spec adds to them is paid for by a line that it takes out. The table is the whole list. A unit that needs an edit which is not in it stops and asks.

| # | File, and its module | The edit | Lines | Starter bytes | Unit |
| --- | --- | --- | ---: | ---: | --- |
| 1 | `renderer/cards.ts`, `renderer` | The seam of S5. The card view gains one optional `step` with two ends. `draw` calls `before()` first and hands the picture to `after(picture)` between the cards and the first filter. A frame with a step is never drawn straight to the canvas. | +4 | +60 | `RL-1` |
| 2 | `renderer/renderer.ts`, `renderer` | `Live` gains one optional call, `beforeObject(item)`. | +1 | 0 | `RL-1` |
| 3 | `draw/objects.ts`, `draw` | `drawObjects` calls `beforeObject` for each visible object, before it draws the object. This is the seam of the ground shadows and of the lights of a scene file. `drawScene` itself does not change. | +1 | +20 | `RL-1` |
| 4 | `scene/components.ts`, `scene` | The schema of `occluder2D` gains `litInside` with its note. | +1 | +60 | `RL-1` |
| 5 | `composition/types.ts`, `composition` | `Occluder2D` gains `litInside?: boolean`, on its one line. | 0 | 0 | `RL-1` |
| 6 | `scene/scene.ts`, `scene` | `explain` gives the fix of [A scene without the module](#a-scene-without-the-module) for the three components. | +1 | +100 | `RL-1` |
| 7 | `scene/scene.ts`, `scene` | **Shrinks.** `sceneKind2D` has two loops that look for two equal ids, one for filters and one for planes, in 16 lines (lines 56 to 71). They become one loop over two rows. The two messages and their paths stay. | -5 | -50 | `RL-1` |
| 8 | `stage/cards.ts`, `stage` | **Shrinks.** `stageLights` looks the plane of an object up twice, for an occluder and for a light (lines 153 to 155 and 170 to 172). One helper does both. The message `Unknown plane` stays. | -3 | -30 | `RL-1` |
| 9 | `renderer/renderer.ts`, `renderer` | The note for a `lit` sprite reads `Drawing a lit sprite unlit. Add lightModule2D, or module3D with a look, to light the stage.` The condition does not change: the light module sets the mark `warned` when it opens, so the note is never said in a game that has it. | 0 | +19 | `RL-2b` |
| | **Sum** | | **0** | **+179** | |

- **Lines.** The sum is 0, so `packages/2d` stays at 3,496 of 3,500. By module: `renderer` goes from 673 to 678, `draw` from 666 to 667, `scene` from 700 to 697, `stage` from 564 to 561, and `composition` stays at 147. Each is under its 700. Nothing moves out of the root.
- **Bytes.** The byte column is *planned*, from the length of the text that each edit adds or takes out. The sum must be at most 256 bytes, raw, in the bundle of the 2D starter. `RL-1` measures rows 1 to 8 in its first commit, before anything else is built, and `RL-2b` measures the sum again with row 9.
- **If a number does not hold.** If the count of lines after `RL-1` is over 3,496, or the sum of bytes is over 256, the unit stops and asks the owner. It raises neither number.
- **Not source lines of the root.** `packages/2d/modules.json` lists the opt-in modules separately and `packages/2d/package.json` gains the export `./light`. `src/shaders.ts` gains the four exports of the shaders, and a shader file is not counted. The entry file is `src/light/index.ts`, in the module `light`.
- **Outside `packages/2d`.** `RL-5` adds an optional field to the lights of `CardFrame2D` in `packages/core/src/shared/stage-cards.ts`, for the row and the plane. It is a type and adds no byte. The notes of `automata check` are in `packages/tools`.

## Shadow edges and the pixel grid

**The crisp edge is the default (D2).** A light with `softness` left out or at 0 takes one sample of the radial shadow map for each pixel. The pixel is lit or it is not. No filter touches the edge.

**Everything here is in output pixels.** A camera may zoom. The light step first turns each length of a light into output pixels: `radius`, `softness`, `height` and `maximumLength` are each multiplied by the zoom of the camera, and by the resolution of the stage when `pixelArt` is off. The place of a light and each corner of an occluder go through the camera, the parallax and the zoom. Every rule below is about the numbers after that.

These rules keep a crisp edge on the grid when `pixelArt` is on.

1. **The light is worked out at the size of the game.** A pixel-art stage is drawn at its own size and grown by a whole number. The light step runs at that size, so one decision is made for each output pixel, at the middle of that pixel. `lightScale` is 1 there at every level.
2. **A light stands on a whole output pixel.** The place of each light is rounded after the camera, the parallax of its plane and the zoom, as the stage rounds each plane.
3. **An edge joins whole output pixels.** Each corner of an occluder is rounded after the turn and the scale of its object and after the zoom.
4. **The strip is fine enough.** A face of `shadowMapWidth / 4` texels is exact to an output pixel up to a radius of `shadowMapWidth / 8` output pixels. That is 128 at `medium`. At a zoom of 2 it is 64 stage pixels. Past it the edge is still crisp, and its steps grow with the radius. `lightReport2D` lists each light that is past the bound at the zoom of the frame.
5. **`bands`** cuts the fade of a light into flat steps. A palette snap filter then gives each step one colour of the palette, because the filters run after the light.
6. **A ground shadow** has whole-pixel corners and nearest sampling. Each texel of its silhouette is in or out, and no edge of it is blended. Its darkness follows the fade of its light, and `bands` cuts that fade into flat steps as it cuts the light.

**What a whole-pixel light costs.** Rule 2 makes a light move in steps of one output pixel. An occluder turns each step into a larger step of its shadow. For a pixel at the distance `r` from the light, behind an edge at the distance `d`, one step of the light moves the edge of the shadow by `(r - d) / d` output pixels. An edge 16 pixels from the light moves the shadow 64 pixels away by 3 pixels at once. This is the limit of a snapped light, and this spec states it and does not hide it.

- **The measured threshold.** The motion proof of `RL-2a` moves a light past a pillar at a quarter of an output pixel for each frame, for 600 frames, with `d` of 16 and probes at `r` of 32, 64 and 128. Between two frames the edge at a probe may move by at most `ceil((r - d) / d) + 1` output pixels. In every frame in which the rounded place of the light did not change, the picture has the bytes of the frame before.
- **What an author does about it.** A light that must glide past a close edge keeps a distance from the edge, or the game turns `pixelArt` off. `lightReport2D` names no light for this, because the step is a property of the grid and not a fault of a scene.

**The soft edge is a choice of one light.** `softness` is the radius of the lamp, so the lamp is `2 * softness` across. A larger lamp gives a wider penumbra, and the penumbra widens with the distance behind the occluder. For a pixel at the distance `r` from the light, behind an edge at the distance `d`, the width of the penumbra follows from two like triangles.

```
near    = 1 output pixel
dc      = max(d, near)
width   = clamp(2 * softness * (r - dc) / dc, 1, maximumPenumbra)
```

1. **The blocker search.** The light step takes `softSamples / 2` samples at points that are spread evenly along a line through the pixel, at a right angle to the way to the light. The line is `min(2 * softness, maximumPenumbra)` output pixels long, the width of the lamp. A sample is a blocker when its edge lies more than half an output pixel in front of it. `d` is the mean distance of the blockers.
2. **No blocker is full light.** When no sample is a blocker, the pixel is fully lit, and the second half is not run. The same holds when `d` is at least `r` minus the half pixel.
3. **The penumbra.** Otherwise the step takes `softSamples / 2` samples along the same line, over `width` output pixels round the pixel. The share of them that is lit is the light of the pixel.
4. **The guards.** `dc` is never under the near distance, so nothing divides by 0 beside a lamp. `width` is never over `maximumPenumbra`, so a far wall behind a close edge does not ask for a search across the screen.

- With `pixelArt` on, a soft edge is still one value for each output pixel. It is a ramp of whole pixels, and `bands` gives it steps.
- At a level with `softSamples: 0` a soft light is drawn crisp, and `lowered` says so.

**With `pixelArt` off** nothing is rounded. A crisp edge is blended across one output pixel from two neighbouring points, each with its own face and texel, so that a slow light does not crawl. The edge of a shadow then moves by at most `(r - d) / d` times the move of the light, plus one pixel. A pixel may lie exactly on the light. The light step never divides by that distance. The way from the pixel to the light is divided by `max(length, 0.0001)`, and a pixel closer than half an output pixel to the light is fully lit and inside every cone.

## Spot lights

A `spot` is a `point` with a cone. It has every field of a radial light and three of its own.

- **Direction.** `direction` is in clockwise degrees and is added to `rotation` of the object, so a flashlight in the hand of a character turns with the hand. 0 points right.
- **The cone.** `innerAngle` and `outerAngle` are whole angles in degrees. Inside `innerAngle` the light has its full strength. Outside `outerAngle` there is none. Between the two it fades. Let `c` be the cosine of the angle between the beam and the way to the pixel, and `ci` and `co` the cosines of half of `innerAngle` and half of `outerAngle`. The fade is `t * t * (3 - 2 * t)` with `t = clamp((c - co) / (ci - co), 0, 1)`.
- **A hard cone.** `innerAngle` equal to `outerAngle` is a hard cone, for pixel art. `ci` then equals `co`, and a smooth step between two equal edges has no defined value in a shader. So the processor marks such a light as hard, and the shader takes `step(co, c)` for it and never works the fade out. A cone that is not hard has `ci` over `co`, so its division is safe.
- **The fade along the beam** is `falloff` over `radius`, with `bands`, as for a point light. The strength of a pixel is the product of the fade along the beam and the fade across the cone.
- **Occlusion** is that of a point light. A spot uses the same radial shadow map, the same crisp or soft edge and the same `litInside`.
- **Cost.** The map pass fills the faces that the cone touches and no others. The light step compares the direction of the pixel with the direction of the cone by one dot product, with the two cosines worked out once for each light on the processor.
- **A cone of sight** is a spot light with a pale colour. It shows what a guard may see. What the guard does see is a ray of the physics in `onTick`, and never this picture.

## Grounded sprite shadows

A ground shadow is the picture of a sprite, drawn once more as a flat dark silhouette on the floor, with a small blob at the feet. It needs no shadow map of its own.

**Where it stands.** `anchor` is the point of the picture that touches the floor. The shadow is pinned there. The anchor does not move when the light does. Left out, it is the middle of the bottom edge, which is the feet of a standing figure.

### Which lights throw it

**S8. A ground shadow is thrown by one light or blended from two, and the blend has no memory.** The first revision took the strongest light at the anchor. A figure that walked from one torch to the next then had its shadow turn round in one frame. Every number below follows from the frame alone, so a replay films the same frames and nothing is state.

| The scene and the component | The shadow |
| --- | --- |
| `light` names a `light2D` | One silhouette, from that light |
| `light` is left out, and the scene has a `sun` | One silhouette, from the sun |
| `light` is left out, and the scene has no `sun` | One silhouette from each of the two radial lights with the largest weight at the feet |
| No light reaches the feet | Nothing is drawn, the blob included |

**A light that is switched off throws nothing.** A light counts for a ground shadow only while its `intensity` is over 0, for a silhouette and for the blob alike. `intensity` is here the number that the light holds in the tick: the number of the file, or the number that the action `light2D` wrote last. It is read before the flicker, so a torch whose flicker dips to 0 keeps its shadow. A light at 0 is treated as a light that the scene does not have. A `sun` at 0 leaves the ground shadows to the radial lights. A radial light at 0 is in no rank, throws no silhouette and holds no blob. A figure whose `light` names a light at 0 has no ground shadow, the blob included.

Three numbers say what a radial light `i` does at a figure. `a` is the anchor, and `x` is any point of the floor.

- **`fade(i, x)`** is the strength of the light at `x` with no occluder and no flicker, as the light step works it out. It is the fade along `radius`, with `falloff` and `bands`. For a `spot` it is that fade times the fade across the cone, as [Spot lights](#spot-lights) says. So it is 0 from `radius` outward, and 0 outside `outerAngle`.
- **`seen(i, x)`** is what the radial shadow map says about the light at `x`, as one crisp sample: 1 where the light arrives and 0 where an occluder blocks it. It is 0 wherever `fade(i, x)` is 0, and that test is made before the lookup. So it is 0 past `radius`. It is also 0 in a face that the map pass did not fill for a `spot`. Such a face lies outside the cone and holds the cleared depth, which a lookup alone would read as light. A light with no row in the map passes every occluder, and so does its ground shadow: `seen` is 1 inside its radius and its cone. The same holds for a light of another plane, whose map does not hold this plane.
- **`stand(i)`** is the share of the feet that the light reaches. The feet are the level line through the anchor, from one side of the picture as drawn to the other. The processor takes 16 points on that line, spread evenly, with both ends among them. `stand(i)` is the mean of `seen(i, q)` over those points `q`. It reads the plain TypeScript reference of the map that `RL-1` makes, so nothing is read back from the graphics processor. `stand` is 1 for a figure in the open and 0 for a figure whose feet a pillar hides from the light.

The weight of a radial light at a figure is `W(i) = intensity(i) * fade(i, a) * stand(i)`. `intensity` is the number that the light holds in the tick, after the action `light2D` and before the flicker. A flicker does not change it, so a flickering torch never changes which lights are picked. Lights are put in order by their weight, the largest first, and two equal weights by the smaller `id` first. `W(1)`, `W(2)` and `W(third)` are the first three weights of that order. Only a light with an `intensity` over 0 that reaches the plane of the figure counts.

```
k(i)           = max(W(i) - W(third), 0)      W(third) is 0 with fewer than three lights
base(i)        = opacity * away(i) * stand(i) * k(i) / (W(1) + W(2))
strength(i, p) = base(i) * min(fade(i, a), fade(i, p)) * seen(i, p)
```

`p` is a pixel of the silhouette. `base` is 0 where the divisor is 0. The processor works `base` out once for a silhouette, and no number of a pixel is in it. The shader works out the last two factors for each pixel. With one light `base` is `opacity * away * stand`, and a light that `light` names is that one light. A `sun` has the strength `opacity` at every pixel.

- **No frame has a pop.** A figure that walks from torch 1 to torch 2 has two silhouettes whose strengths cross over smoothly. `k` takes the weight of the third light away, so the second silhouette is at 0 in the frame in which a third light overtakes it, and the new one starts at 0. The first silhouette does not move in that frame either. Its `base` reads the two largest weights and the third, and none of the three changes when two lights of equal weight change places. So a change of rank moves the strength of no pixel, by any amount. The second revision divided by `seen` of the two lights at each pixel, and a change of rank then moved the first silhouette wherever the two lights disagreed.
- **A light with a step gives its shadow that step.** A figure that leaves a light loses its silhouette over the fade of that light. With `falloff: 'none'` the light itself ends at one line, and the shadow ends there with it. `bands` and a hard cone step the shadow as they step the light. Two lights of very unequal `intensity` cross over in fewer frames than two equal ones, because the weight of the stronger light grows faster. The limit of `RL-4` is therefore measured with smooth lights of one `intensity`, and with a figure of 32 pixels. `stand` moves in sixteenths, also with no occluder, as the ends of the feet cross the end of a light. A figure of 192 pixels between lights with a radius of 128 can step by more than a tenth there.
- **A light that goes out takes its shadow in one frame.** A silhouette follows the share of its light among the two, and the blob asks only whether `intensity` is over 0. So the silhouette of a figure under one light, and its blob, keep their strength while the action `light2D` dims that light, and both are gone in the frame in which it reaches 0. Between two radial lights the silhouette of the dimmed one fades out with its weight, and the blob steps down to what the other light holds. This spec states that step and does not hide it.
- **A blocked light throws nothing, at every `flatten`.** A figure that stands behind a pillar has `stand` of 0 for the light that the pillar blocks. Its `base` for that light is 0, so no pixel of that silhouette is drawn. Its weight is 0 too, so the silhouette from the other light takes its full share. The second revision tested each pixel alone. That fails with a low `flatten`, such as 0.15. The silhouette is then squashed towards the floor line and no longer lies along the ray of the light, so a part of it left the shadow of the pillar and was drawn there, apart from the feet.
- **A figure walks out of a shadow as fast as it walks.** While the feet cross the edge of a radial shadow, `stand` rises by the share of the feet that crossed in the frame, to the nearest sixteenth. A figure of 32 pixels that moves 2 pixels for each frame gains its silhouette over 16 frames.
- **`seen` cuts what is left.** The silhouette of a figure that its light reaches may still cross the radial shadow of another shape. `seen(i, p)` cuts it along that edge, against the very map that draws the radial shadow. So no silhouette darkens a floor that its own light does not reach.
- **A shadow ends where its light ends.** `min(fade(i, a), fade(i, p))` keeps the strength of a pixel at or under the light that the pixel takes. A silhouette that reaches past `radius`, or out of the cone of a `spot`, fades out with the light and is 0 beyond it. Towards the light it is never stronger than at the feet.
- **Three or more equal lights** leave `k` at 0 for all. The figure then has its blob alone.
- **What `stand` costs.** It is 16 tests for each ground shadow and each radial light that counts and reaches its anchor. A test works `fade` out at one point of the feet, and for a light with a row it then reads one distance. The reference keeps one strip of distances for each light with a row, the nearest occluder for each texel of that row. It fills the strip once for each frame, from the clipped pieces that the map pass draws. So that read is one lookup. A light with no row has no strip. Its 16 tests of `fade` are made all the same, because `seen` is 0 wherever `fade` is 0. At `medium` that is at most 64 times 16 times 16, which is 16,384 tests of `fade` in a frame, and 64 times 8 times 16, which is 8,192 lookups among them. They count in the row for the processor of [The budget](#the-budget), and so does the filling of the strips.

### Its angle, its length and its shape

| Its light | Direction `u` on the floor | Length `s` for each pixel of height |
| --- | --- | --- |
| A `sun` | `direction` of the sun, a unit vector | `1 / tan(elevation)`, which is 0 at 90° |
| A `point` or `spot` | From the light to the anchor, a unit vector | The distance from the light to the anchor, divided by `height` of the light |

`s` is cut so that the silhouette is at most `maximumLength` long. Let `a` be the anchor, and `f` the value of `flatten`. A point of the picture that lies `x` pixels beside the anchor and `h` pixels above it is drawn at this place.

```
facing: 'light'   a + x * (-u.y, u.x * f) + h * s * (u.x, u.y * f)
facing: 'card'    a + (x, 0)              + h * s * (u.x, u.y * f)
```

- **`card`** is the true shadow of a flat upright card. It is right for a fence or a sign. It shrinks to a line when the light comes from the side, because a card has no thickness. When the shadow falls towards the viewer it is the picture turned over top to bottom, and when it falls away it is not.
- **`light`** turns the figure to its light first, so the shadow always has the width of the figure. It is the default, because a character is not flat. It is a turn of the picture round the anchor and never a mirror of it. The silhouette goes round smoothly as the light circles, and no frame flips it. The price is that left and right of the figure change sides in the shadow when the shadow falls towards the viewer. The target frame of `RL-4` shows a figure with a staff in one hand and the light at eight places round it, so that the owner sees that swap and approves `light` as the default, or picks `card`.
- **Close to the light the silhouette fades out.** A radial light straight above the feet gives no direction. So `away(i)` is `clamp((distance - 4) / 28, 0, 1)`, with the distance from the light to the anchor in output pixels. Inside 4 pixels there is no silhouette, and `u` is never worked out there. From 4 to 32 pixels it fades in. Nothing divides by the distance under 4. The second revision faded in over 4 pixels, so a figure that walked past a torch at 2 pixels for each frame gained half of its silhouette in one frame. Over 28 pixels that step is 2 / 28, which is 0.071 of `opacity` and under the tenth that `RL-4` allows. The silhouette that fades there is short. At 32 pixels from a light of the default `height` it is as long as the figure is tall, and it shrinks to nothing under the lamp.
- **A silhouette that is too short is not drawn.** When `s` times the height of the picture is under 1 output pixel, as under a sun at 90°, the silhouette is left out.
- **The contact blob keeps the figure on the floor.** It is an ellipse round the anchor. Its width is `contact` times the width of the picture as drawn, after the scale of its object and of its sprite, and its height is that width times `flatten`. It has no direction, so it does not turn or flip. It has one strength for all of its pixels. That is `opacity` times the largest `fade(i, a) * stand(i)` of every radial light with an `intensity` over 0 that reaches the plane of the figure, or `opacity` under a `sun`. With `light` naming a radial light it is `opacity * fade * stand` of that light. The blob does not ask which two lights throw the silhouettes. `intensity` is in it only as that one test: a light at 0 holds no blob, and a light over 0 holds it by `fade * stand` alone. So no change of rank moves it, and a weak torch close by holds it when a strong one far away takes the first rank. Under a lamp straight above, or under a sun at noon, the blob is the whole shadow.

### How a ground shadow is drawn

Each silhouette and each blob is the one quad with the stock shader `groundShadowShader2D`, which moves the four corners. The corners and the strengths come from a pure function of plain numbers, which the tests call with no renderer.

- **A quad is drawn from both sides.** With `facing: 'card'` the four corners go round one way when the shadow falls away from the viewer and the other way when it falls towards the viewer. The program has no face culling, so neither is left out. The corner function gives its corners in one fixed order and makes no promise about the way that they go round.
- **A texel under `cutout` is left out.** Every other texel is black, with the strength of its pixel.
- **It only darkens.** A slot holds black, with the strength of each pixel as its alpha. Black times any alpha is black, so that picture is premultiplied as it stands. The card of a slot is laid over the floor with the blend state `premultiplied`, the state of every card of the stage (`quadState` in `packages/core/src/render/shaders/quad-card.ts`, line 5). A floor pixel `c` under a shadow of the strength `g` becomes `c * (1 - g)`, before the light step. `g` is from 0 to 1, so no channel of any floor ever grows. The alpha `α` of the picture beneath becomes `g + α * (1 - g)`, so a solid floor stays solid. The state `over` is not used. It writes `α * (1 - g)` into the alpha (`packages/core/src/render/programs/program.ts`, lines 166 to 172), which would cut a hole into the picture of a group or of the stage under each shadow.
- **It is never brighter than the floor beside it.** A ground shadow never writes to the receiver target. The floor under it stays `lit`, and the light step multiplies it by the same light as the floor beside it. The pixel is `c * (1 - g) * light`, against `c * light` beside it. On a floor that is `unlit` it is `c * (1 - g)` against `c`. So a shadow in a dark room is darker than the dark floor, and never a pale patch on it.

### Where a ground shadow is drawn

**S7. A ground shadow has a slot in the draw order of its plane, and the slot is one picture.** The first revision drew the shadows "after the tilemaps and before the objects". A floor that is a sprite is an object, so it covered them.

- **A slot is a plane and an `order`.** All ground shadows of a frame with the same plane and the same `order` are drawn into one target, and that target is laid down once, as one card with that `order`. `order` of `groundShadow2D` is on the scale of `order` of a sprite and is 0 when left out. It does not follow `order` of its sprite. A game that sorts its figures by their height on the screen still has one slot for all of them.
- **The card of a slot stands where its first caster stands.** Cards of one plane with equal `order` keep the order of their calls. The card of a slot takes the place of the call that draws the first sprite of the frame with a shadow in that slot, right before that sprite. So it lies over everything of its `order` that was drawn before that sprite, and under that sprite and everything after it.
- **The one rule for an author.** The floor comes before the figures, or it has a lower `order`. That is the rule by which a figure already stands on its floor. A floor that is drawn after the first caster with the same `order` covers the shadows, as it covers that caster.
- **A scene file.** Objects are drawn in the order of the file. A floor of tiles is drawn before every object. A floor that is a sprite is listed before the figures, or has a lower `order`.
- **A game that draws by hand.** The first call of `drawGroundShadow2D` in a frame for a plane and an `order` opens the slot at that place of the draw order. Each later call of the frame for the same plane and `order` adds to the same picture, wherever it is made. So a game may call it right before each sprite, or for all of its figures at once.
- **A game that does both, as Lantern Bay does.** A scene file is drawn in `onPrepare`, before every call of `onDraw`. A floor that `onDraw` paints therefore comes after the figures of the file, and with an equal `order` it would cover them and their shadows. The rule is one line: a floor that `onDraw` paints takes an `order` under the `order` of the ground shadows on it. [The A-25i shadow picture](#the-a-25i-shadow-picture) applies it.
- **A nearer plane covers a slot,** as it covers every card of a farther plane.
- **A frame has at most four slots.** They are counted by plane from the back and then by `order`. The ground shadows of a fifth slot are dropped whole, and `lightReport2D` says so.

**Two shadows never add up.** Where two silhouettes of one slot overlap, the floor has the darkness of the stronger one. *Planned:* the slot target has a depth buffer, each texel of a shadow writes its strength as its depth, and the depth test keeps the stronger. The first commit of `RL-4` proves that on both backends, with two shadows of the strengths 0.2 and 0.35 whose overlap reads 0.35. If the proof fails, the later quad of two wins, in the order of the ids of their objects, and `RL-4` shows the owner that picture.

**With `group2D`.** A figure of several sprites in a group is one picture. `groundShadow2D` on the object of the group throws the shadow of the whole figure. On a child of a group it does nothing, and `automata check` writes a note.

**In a side view** the floor is a line. A low `flatten`, such as 0.15, lays the silhouette along that line as a thin shape at the feet.

## Composition

**Who lights a card.** A card that says `lit` takes the light of the game. A card that says `unlit` or `raw` takes none, with a look and without one. Shapes, words and tiles take `shading` of `module2D`, as today. [The receiver target](#the-receiver-target) has the rule for a card that is blended.

| With | A standalone game | A game with a look |
| --- | --- | --- |
| `group2D` | A group takes light as one card, with `shading` of the stage. `shading` of a child inside a group is not read, and `automata check` writes a note for a child that names one. | The rule of `A-25i` holds. The first group starts the display pass, and a card that needs light comes before it. |
| `backBuffer2D` | The copy holds the unlit picture, because light comes after the cards. | The rule of `A-25i` holds. The copy holds the finished look. |
| `waterShader2D` | The water mirrors the unlit picture and then takes light as any card does. A torch at the shore lights the water under it. A water quad that says `unlit` mirrors and takes no light. | As `A-25i` made it |
| Planes | A radial light lights its own plane, or every plane with `reach: 'scene'`. Only occluders of its own plane block it, and its shadow falls on its own plane alone. `receivesLight: false` keeps every card of a plane unlit. The light and the edges move with the parallax of their plane. | As [What a look keeps of a `light2D`](#what-a-look-keeps-of-a-light2d) says. `castsShadow` of a plane still decides the sun shadow of the look. |
| `paletteSnapFilter` | It runs after the light step, so the lit colours snap to the palette. | As today, in the list of the look |
| `crtFilter`, `lcdFilter`, `gradeFilter` | They run after the light step, on the lit picture. | As today |
| Less motion | Flicker of a component follows the tick and the progress of the tick, never the clock of the wall, so a replay films the same frames. With less motion the amount of a flicker is halved. With less flashing it is 0 and the light holds its mean strength. The action `light2D` writes the `normal` and the `reduced` value of `sceneLighting`, and the stage reads the one that the player chose. | The look reads the same table, as today |
| `feel` | The shake of the camera moves the picture after the light is in it. The light is worked out at the rest place. | As today |

**No frame is darkened twice.** Rules 1 to 5 hold in a game with a look. Rules 6 to 9 are about ground shadows.

1. The standalone light step does not run. The look is the only code that adds light.
2. An `ambient` light adds nothing. The `atmosphere3D` owns the sky. `automata check` writes a note.
3. A `sun` light adds nothing. The `sun` of a `light3D` lights the scene. The `sun` of a `light2D` still aims the ground shadows.
4. A `point` or a `spot` becomes one lamp of the look. One pure function of the light entry makes it, by the table of [What a look keeps of a `light2D`](#what-a-look-keeps-of-a-light2d).
5. Each light has one shadow system. A `light3D` sun keeps the shadow maps of the look, which shade one plane with another. A `light2D` has the radial shadow map, which shades inside a plane. An `occluder2D` may be in both, and the two never darken a pixel for the same light.
6. **A ground shadow inside a radial shadow of its own light adds nothing.** The strength of a silhouette is multiplied by `stand` of its light, and at each pixel by `seen` of its light, as [Which lights throw it](#which-lights-throw-it) says. A figure whose feet its light does not reach has no silhouette from that light. Where the radial shadow of that light already covers the floor, `seen` is 0, and the floor has the darkness of the radial shadow alone. A silhouette that crosses the edge of a radial shadow is cut along that edge. The blob has one strength and is not cut. It is 0 when no light reaches the feet. Only while the edge of a radial shadow crosses the blob, or the feet beside it, does the part of the blob inside that shadow darken it once more, by at most `opacity * stand`. This holds standalone. Under a look `stand` holds as it is, because the processor works it out. The cut by `seen` holds when the look gives `groundShadowShader2D` the radial shadow map, which `RL-5` proves first. If a look cannot, `seen` is 1 inside the radius and the cone, a silhouette is drawn whole, at a strength scaled by `stand`, and `lowered` has one entry.
7. **A sprite with `groundShadow2D` has one shadow.** Under a look its card is handed over with `castsShadow: false`, also on a plane that says `castsShadow: true`. So it throws no silhouette into the shadow maps of the look, and its ground shadow is its only one. The other cards of the plane cast as before. The cards of a ground shadow are `unlit` and never cast.
8. **Two ground shadows darken the floor once,** as [Where a ground shadow is drawn](#where-a-ground-shadow-is-drawn) says. Under a look a ground shadow is an `unlit` card before the first group, and the cards of one slot are handed over with the strongest first. *Planned:* `RL-5` proves that two that overlap darken the floor once, with a strict depth test at one shared depth of the plane.
9. **One overlap is accepted, and it is stated.** A ground shadow under a look does not read the shadow maps of the look. Where the silhouette of another plane already shades the floor under the sun of the look, a ground shadow darkens that floor once more, by its `opacity`. The approved frame of `RL-5` shows this case, so the owner sees it before it merges.

**The physical light.** Spec A has unit `A-26` teach the physical light the orthographic camera before Gate A. `RL-5` proves the retro light first, which is the light for a phone. It then proves the physical light on the same fixture, once `M4A.0` has made the one flat `look3D`. Where a look cannot draw a lit stage, a radial light is drawn `unlit` with it, and `lowered` has one entry that says so.

## Determinism and bundle invariants

- **Nothing here is state.** The module adds no trait, no saved shared thing and no system of `onTick`. `light2D`, `groundShadow2D`, `tilemapOccluder2D` and `occluder2D` are components in a content file. The renderer reads them in `onPrepare` and `onDraw`.
- **Every hash is equal.** Every state hash of `A-01` and every recorded replay gives its hash with the module in the engine. A test adds `lightModule2D()` to the 2D starter and to a recorded platformer run and compares each hash.
- **The action `light2D` is the one path into state.** It uses `changeObject2D` and `sceneLighting`, which exist. A recorded sequence with a flicker replays to one hash in Node, Chromium and WebKit.
- **No clock, no chance and no memory.** A flicker reads the tick. No function of the light entry calls `Math.random` or reads the time. No picture depends on the frame before it: the ranking, the blend of two ground shadows and each fade follow from the frame alone. `tests/no-ambient-state.test.ts` covers the new folder.
- **One order for one scene.** Lights, shapes, edges and ground shadows are put in order by numbers of the file and by ids, as [What happens over a cap](#what-happens-over-a-cap) says. No order depends on a flicker or on the order of a map of JavaScript.
- **Node loads no graphics.** Importing `@automataframework/2d/light` in Node loads no file of `three`. A test imports it, reads its `.d.ts`, and finds no import and no type of `three` in either. `tests/package-boundaries.test.ts` holds `2d` and `3d` apart in both directions.
- **Equal frames for one replay.** One replay films the same frames each time, on one backend, with light. Two backends agree within the tolerance of the 3D tests.
- **Next to no cost when unused.** The 2D starter imports nothing of the entry. Its list of modules is the list of the baseline. Its size is at most the size of the baseline plus the 256 bytes of [Every edit of the root, with its budget](#every-edit-of-the-root-with-its-budget), and at most the 3,605,000 bytes that `packages/physics/tests/bundles.test.ts` allows. A unit that cannot stay under that number stops and asks the owner. It does not raise the number.
- **What a lit game pays** is measured and recorded in `RL-2b`: the bytes that the entry adds to the 2D starter, raw and with gzip. *Planned:* under 25,000 bytes raw. A game with the entry holds no module of `@automataframework/3d`.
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
| Radius with an exact pixel edge, output pixels | 64 | 128 | 128 | 256 |
| Instances of the map pass, worst case | 1,536 | 6,144 | 24,576 | 73,728 |
| `softSamples` | 0 | 8 | 12 | 16 |
| `maximumPenumbra`, output pixels | 0 | 16 | 24 | 32 |
| `lightScale` with `pixelArt` off | 0.5 | 1 | 1 | 1 |
| `maximumGroundShadows` | 32 | 64 | 128 | 256 |

The largest radial shadow map holds 49,152 texels. The instance buffer of the map pass holds `maximumShadowLights` times `maximumSegments` times 3 instances, because one edge is seen in three faces at most. An instance is six numbers: the two clipped ends, the row and the face. That is 147,456 bytes at `medium`. A ground shadow is at most three quads, two silhouettes and a blob.

### What happens over a cap

The order is fixed, so that one scene gives one picture on every run. Every number in it is a number of the file. No flicker and no value of a frame before changes an order.

1. **Lights are ranked.** A light that reaches the view comes first. Then the larger `intensity` times `radius` squared comes first, with `intensity` as the file gives it and no flicker, and `radius` in stage pixels. Then the smaller `id` comes first.
2. **Lights past `maximumLights` are not drawn.**
3. **Shadows are given out among the lights that cast one.** A light with `castsShadow: false` takes no row and is not counted. Of the drawn lights that cast a shadow, the first `maximumShadowLights` in the rank keep it. The rest keep their light and lose their shadow.
4. **Whole shapes are dropped, never single edges.** A *shape* is one `occluder2D`, or one block of 32 by 32 tiles of one `tilemapOccluder2D`. A shape with a missing edge would let light through one gap in a wall, so a shape blocks with all of its edges or with none. Shapes are ranked by the distance from their bounds to the nearest drawn light that casts a shadow, the nearest first. Equal distances go by the id of the object, the smaller first, and then by the number of the block. Shapes are taken in that order while their edges fit into `maximumSegments`. The first shape that does not fit is dropped, and so is every shape after it.
5. **Edges have one order in the buffer:** by the rank of the light, then the rank of the shape, then the index of the edge in its polygon, then the face.
6. **Ground shadows past `maximumGroundShadows` are dropped,** the farthest from the middle of the view first, and equal distances by the id of the object.
7. `lightReport2D` lists each thing that was dropped, and in development the console says each kind once. `automata check` writes a note for a scene file that goes over a cap of `low` by itself.

**Under a look two caps meet, and the smaller wins.** A look draws at most `passes.lights` lamps, 4 at `low`, and this spec allows 8 lights at `low`. The stage first cuts the radial lights at `maximumLights` of the level of the look. It then hands them to the look after the lamps of `light3D`, in the order of their rank. The look cuts the whole list at `passes.lights`. So a look at `low` draws 4 lamps in all. A scene with one `light3D` lamp and six radial lights keeps that lamp and the three radial lights of the highest rank. `lightReport2D` lists the lights that the look cut, with the reason `passes.lights`. `maximumShadowLights` is then counted among the lights that are left.

**The level never changes by the time of a frame.** A level that followed the frame time would give two pictures for one replay. A level changes when the game calls `setLightQuality2D`, or once at the start, when the device cannot make a target of the level. `lowered` then says what was turned down and why. In a game with a look the level is the level of the look.

**The low level stays playable.** At `low` a soft edge is crisp, and with `pixelArt` off the light is worked out at half size. A test for each lit example checks that the player and the hazards are visible at `low`, as section 3.6 of Spec A asks for a lit scene.

### The budget

Two scenes are measured, each at `medium`, each with a camera zoom of 1.

| | The reference scene | The cap-stress scene |
| --- | --- | --- |
| What it is | A room as a game would build it | Every cap of `medium` at its limit |
| Planes | 3 | 3 |
| Lights | One `ambient`, one `sun`, six `point` and two `spot`, all eight with a shadow, two of them soft | One `ambient` and 16 radial lights on screen, eight with a shadow, four of them soft |
| Occluder edges after culling | 64 | 256 |
| Ground shadows | 12 | 64 |
| Filter | Palette snap | Palette snap |

Each scene is measured in two pinned modes, and a report names its mode.

| Mode | `pixelArt` | The picture that the light step works on |
| --- | --- | --- |
| Pixel art | On | 640 × 360 output pixels, whatever the screen. The stage grows it by a whole number. `lightScale` is 1. |
| Smooth | Off | 1,280 × 720 output pixels: the game of 640 × 360 at a stage resolution of 2. `lightScale` is 1 at `medium`. |

| Measure | Reference scene | Cap-stress scene |
| --- | --- | --- |
| Middle frame over 600 frames in a row | At most 16.7 ms | At most 16.7 ms |
| Slowest frame in twenty | At most 20 ms | At most 20 ms |
| Map pass, shadow slots, receiver pass and light step together, on the graphics processor | At most 2 ms | At most 4 ms |
| Preparing lights, shapes and ground shadows on the processor, middle frame | At most 0.5 ms | At most 1 ms |
| Textures and buffers made after frame 60 | None | None |

- **A real device makes the measurement.** The owner runs the budget page on the devices of decision `D6` of [Locked owner decisions](#locked-owner-decisions): an iPhone SE, an iPhone Pro Max and one mid-range Android phone, and later a tablet that the owner names at `RL-7`. The report names each device, its system and browser versions, its screen resolution, its orientation, the scene and the mode. An emulated phone never counts.
- **How the time of the graphics processor is read.** A device with a timer query reports it. A phone browser often has none. The budget page then draws the four passes 1, 2, 4 and 8 times in one frame and reports the slope of the frame time over that count, with the label `fitted`. A number is reported with its method, and two methods are never compared.
- **Until then** the desktop numbers stand in, under the label `Real-device performance not measured`.
- **If the phone says no,** `RL-7` lowers the numbers of `medium` until both scenes hold in both modes, one lever at a time and in this order. It shows the lowered picture beside the first one, and the owner signs the numbers off at Gate RL.

| Order | Lever | Works in pixel art | What it saves |
| --- | --- | --- | --- |
| 1 | `softSamples`, from 8 to 4 and then to 0 | Yes, in a scene with a soft light | Samples of the light step |
| 2 | `maximumShadowLights`, from 8 to 6 and then to 4 | Yes | Rows of the map and lookups |
| 3 | `maximumLights`, from 16 to 12 and then to 8 | Yes. The cost of the light step is the pixel count times this number. | The loop of the light step |
| 4 | `shadowMapWidth`, from 1,024 to 512 | Yes. The exact radius falls from 128 to 64 output pixels. | Half of the map pass |
| 5 | `lightScale`, from 1 to 0.5 | No. It is always 1 with `pixelArt`. | Three quarters of the light step |

**The row for the processor has a lever of its own.** The tests of `stand` grow with the count of ground shadows, and no lever of the table lowers that count. When the row for the processor is the one that does not hold, `RL-7` lowers `maximumGroundShadows` first, from 64 to 48 and then to 32, and then goes on with the table. The cap-stress scene then has that many ground shadows.

## The A-25i shadow picture

**At Gate A.** This spec changes nothing before Gate A. It recommends that the owner signs `shadow.png` off as what unit `A-25i` set out to prove. An unseen shape casts a sharp shadow into the shadow maps of a look, on both backends, and the key O takes it away. It is a proof of a mechanism and not a target for the look of a lit 2D scene. The gate record should carry the three defects of [Why the A-25i shadow picture looks wrong](#why-the-a-25i-shadow-picture-looks-wrong) as known limits, with a link to this spec. `A-25i` and the 16 units that remain do not wait for anything here.

**After Gate A, in unit `RL-8`.** Lantern Bay keeps its group view and its water view. Its shadow view changes.

- The gull goes. A stone pillar with `occluder2D` stands on the island beside the lantern, on the plane of the tower. The lantern becomes a `light2D` point light. The pillar throws a crisp shadow away from the lantern, and the shadow turns as the lantern is switched.
- The lamp posts move from the picture `pines` to sprites of their own in the scene file, on the plane of the path, each with `groundShadow2D`. Each bar then starts at the foot of its post.
- Lantern Bay paints the pictures of its planes by hand in `onDraw`, after its scene file is drawn. So the painted picture of the plane of the path is drawn with `order: -1`. The posts and the slot of their shadows keep `order: 0` and lie on it. This is the rule of [Where a ground shadow is drawn](#where-a-ground-shadow-is-drawn) for a game that does both.
- `ambientStrength: 0.23` and `lux: 115000` go. The shadow view uses the dusk values of the other views.
- The browser test keeps its shape. It reads a pixel in the shadow of the pillar and one beside it, presses O and reads them again.
- The picture is recorded again under rule P3, after an independent visual review and with the owner's sign-off at Gate RL.

The owner's rule prefers separate public examples that each show one thing. So `RL-8` also adds three small standalone examples with no look. Each one teaches one capability: a torch-lit cellar, a flashlight corridor and a yard at dusk with ground shadows.

## Units

### Rules for every unit

- The rules of section 10.1 of Spec A hold. Each unit is green by itself, answers the checklist of `REVIEW.md` and names its rollback.
- **Mockups first, at the sizes of real devices.** The owner approves the target frames of a visual unit before its first commit. Opus draws them and Opus reviews every new picture against them. Each frame is drawn at the size of the game, 640 × 360, and as it is shown on a small phone and on a tablet, each upright and sideways wherever the manifest of the example allows both. A frame at 640 × 360 alone is not enough. The frames are posted on the pull request and are not committed.
- **Real pictures on real devices.** Each visual unit shows screenshots from a small phone, a tablet and a computer, inline in the pull request. The phone and the tablet are each captured upright and sideways, in every orientation that the manifest of the example allows. Each picture names its device, browser, screen size and orientation. Emulated pictures are labelled and never stand in for a device.
- **Motion, not stills.** A unit that changes a shadow shows a light that moves slowly for 600 frames and the flicker measurement that `REVIEW.md` names.
- **The Mac gate.** Before `RL-2a`, `RL-2b`, `RL-3`, `RL-4`, `RL-5`, `RL-6` and `RL-8` merge, their browser specs pass on Apple WebKit on a Mac, as the Mac gate of `REVIEW.md` asks of a rendering change.
- **Undo.** Units are reverted in the reverse of their order, so that no example names a component whose module is gone. No unit writes a save, a format or a hash, so no revert needs a migration.

### The units

| Unit | Needs | What | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **RL-0** The amendment | The owner's approval of `[!]` Gate A | Writes the table of [How this spec amends Spec A](#how-this-spec-amends-spec-a) into Spec A as `A26`. Adds the units to `docs/queue.md` and the roadmap. Gives the name search its allow list. | S | The search passes with the allow list and still fails on every other withdrawn name. No code changes. The owner has approved the target frames of `RL-2a`, `RL-2b`, `RL-3` and `RL-4`. | Revert |
| **RL-1** The entry, the data and the proof | `RL-0` | *First the proof:* a depth target that is filled by a perspective view and read with no filter, on WebGPU, WebGL2 and Apple WebKit. *Then the root:* rows 1 to 8 of [Every edit of the root, with its budget](#every-edit-of-the-root-with-its-budget), measured. Then `@automataframework/2d/light` with `lightModule2D`, the types and schemas, `litInside`, `lightQualityPresets2D`, the pure functions for edges, clipping to faces, culling and ranking, and a reference of the radial shadow in plain TypeScript. | M | The proof reads equal distances on all three. **The diagonal seam:** with an edge that crosses a diagonal of a light, the reference and the map agree at eight points where `abs(dx)` equals `abs(dy)`, two on each diagonal, and at the pixel on each side of each. None shows a lit line in a shadow or a dark line in the light. **No spill:** a wall across three faces leaves the fourth face and the rows beside it at the cleared depth. `packages/2d` holds 3,496 lines or fewer, each module is under 700, and the 2D starter grew by at most 256 bytes and has the same list of modules. A scene with `light2D` and no module is rejected with the fix that names `lightModule2D()`. Importing the entry in Node loads no file of `three`. Every state hash is equal with the module added. Edges of a polygon with a turn and a scale match the corners that the test names. The ranking is one order for one scene in Node and in Bun. | Revert |
| **RL-2a** The radial map and a crisp point light | `RL-1`, the frame "torch-lit cellar" | The map pass and the light step. `ambient`, `sun` and `point`. `falloff`, `castsShadow` and `litInside`. The six rules of the pixel grid, in output pixels, with a zoom. A light near an edge, inside a shape and beside a shape that crosses itself. Until `RL-2b` the light step lights every pixel, so the module draws light only for a scene of one plane whose cards are all `lit` and fill the view. For any other scene it draws none, and `lowered` says `receiver`. | M | A game with no `light2D` draws the bytes of the baseline. One lit scene equals the plain TypeScript reference on both backends within the tolerance of the 3D tests. The pixel behind a pillar is dark and its neighbour is lit, for eight places of the light and for a zoom of 1 and of 2. A torch inside a wall shape lights the room, and the note is written. A bow-tie with `litInside` is drawn as one without, and the note is written. **Motion:** the proof of [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid) holds its threshold at the three probes, and a frame with an unmoved light has the bytes of the frame before. Opus compares the picture with its frame. | Revert |
| **RL-2b** The receiver, reach, bands and drawing by hand | `RL-2a`, the frame "cellar with a far wall" | The receiver pass and its threshold. `reach` and the shadow that stays in its plane. `bands`. `shading: 'lit'` in a standalone game, with `unlit`, `raw`, groups and water. `drawLight2D` and `drawOccluder2D`. Row 9 of the root edits. | M | An `unlit` card and a `raw` card keep their bytes under a light. **Blended cards:** over a lit floor in a dark room, an `unlit` card at an alpha of 0.3 gives the pixel of the blend times the light, and one at 0.6 gives the bytes of the blend. Neither pixel is brighter than the same pixel with full light. A light with `reach: 'plane'` leaves another plane alone, and one with `reach: 'scene'` lights it with no shadow. A hand-drawn light equals the same light of a scene file. The note for a `lit` sprite names both fixes and is not said with the module. The bytes that the entry adds are recorded, and the root is measured again. Opus compares the picture with its frame. | Revert |
| **RL-3** Spot lights, soft edges and flicker | `RL-2b`, the frame "flashlight corridor" | `spot` with `direction`, `innerAngle` and `outerAngle`. `softness` and `maximumPenumbra`. `flicker` with the less-motion rules. The action `light2D`. | M | A spot lights inside its cone and nothing outside it, for four directions and for a turned object. A hard cone has no blended pixel with `pixelArt`, and its program never works out a smooth step with equal edges. The penumbra behind an edge has the width of `2 * softness * (r - d) / d` within one pixel, at three distances, and never more than `maximumPenumbra`. A soft light with no blocker in its search is fully lit. A soft edge that crosses a diagonal shows no seam. With `pixelArt` off, the pixel on the light is lit and is a number. A recorded sequence with a flicker replays to one hash in Node, Chromium and WebKit, and films equal frames twice. With less flashing the light is steady. | Revert |
| **RL-4** Ground shadows | `RL-2b`, `RL-3`, the frame "yard at dusk" | *First the proof:* the stronger of two shadows in one slot. `groundShadow2D`, `drawGroundShadow2D` and `groundShadowShader2D`. The corner and strength function, with `stand`. Slots and their place in the draw order. The blend of two lights. The contact blob. | M | The four corners equal the formula for a sun and for a point light, with both values of `facing`, and a quad that goes round either way is drawn. **It only darkens:** on a floor under an `ambient` of 0.1, and on an `unlit` floor, each shadow pixel is darker than the floor pixel beside it in every channel. **Order:** a floor that is a sprite and is listed before the figures lies under the shadows. A floor that `onDraw` paints with `order: -1` lies under the shadows of a scene file. **Two lights:** a figure whose picture is 32 output pixels wide walks from one torch to the next, past a third and straight under one of them, at 2 output pixels for each frame. The three torches have one `intensity`, `falloff: 'smooth'`, no `bands` and a radius of 128 output pixels or more, and the yard has no occluder. No `base(i) * fade(i, a)` and no strength of the blob changes by more than a tenth of `opacity` between two frames, which is 0.035 at the default `opacity`. The test reads the strengths from the pure function. **Rank:** with two lights of equal weight, the pure function gives every light and the blob the same strength for both orders of the two. A blob between a weak torch close by and a strong one far away has `opacity` times the larger `fade`. **Switched off:** a light with `intensity: 0` throws no silhouette and holds no blob, as the only light, as the light that `light` names and as a `sun`. Beside a second torch, that torch throws the one silhouette and holds the blob. A torch that the action `light2D` sets to 0 loses both in the frame of that tick, and a torch with a flicker keeps both in every frame. **Blocked:** a figure whose feet are behind a pillar has `stand` of 0 and no silhouette from the blocked light, with `flatten` of 0.5 and of 0.15, and no pixel of that silhouette is drawn beside the shadow of the pillar. As it walks out, `stand` never falls, and it rises by at most the share of the feet that crossed the edge in the frame plus a sixteenth. **Ends:** a silhouette that reaches past `radius`, or out of the cone of a `spot`, is 0 there, also in a face that the map pass did not fill. Two equal lights are picked by `id`. A sun at 90° and a lamp straight above draw the blob alone, and nothing is divided by 0. Two overlapping shadows darken the floor once. A clear texel throws no shadow. With `pixelArt` every corner is on a whole pixel. A group throws one shadow. | Revert |
| **RL-5** Under a look | `RL-3`, `RL-4`, `M4A.0`, the frame "the cellar under a look" | *First the proofs:* the plane of a card in the light loop, and the radial shadow map in `groundShadowShader2D`. The frame under a look. The shared function that reads the map. The lamp of a look from a `light2D`. The nine rules against double darkening. The retro light first, then the physical light. | L | No frame of the record, no golden picture and no program hash changes for a scene with no `light2D`. A pillar shades the floor behind it under `vintageLook3D`. **Agreement, field by field:** each cell of [What a look keeps of a `light2D`](#what-a-look-keeps-of-a-light2d) that says "Kept" has a test, and no other cell is compared. The edge of the radial shadow and the end of the light at `radius` agree with the standalone picture within one output pixel. The cone of a spot agrees outside `2 * height` of the lamp. Strength is compared at named pixels within the tolerance that the unit records with its fixture. `falloff: 'linear'`, `'none'` and `bands` are not compared. A sprite with `groundShadow2D` on a plane that says `castsShadow` throws no silhouette. A look at `low` draws four lamps, and the report lists the rest. `pnpm test:browser:3d` passes locally, and the Mac gate passes. Opus compares the picture with its frame. | Revert |
| **RL-6** Walls of a tilemap | `RL-2a`, the frame "tiled dungeon room" | `tilemapOccluder2D`. Edges of `solid` tiles, joined and kept for each block. The triangle of a `slope-up` and of a `slope-down` tile, with its slanted edge as one more occluder edge (`D4`). A light in a solid cell. | M | A room of 40 by 30 solid tiles gives the edge count that the test names. A changed cell makes the edges of one block again. A torch in a tiled room lights the room and not the next one. A `slope-up` tile and a `slope-down` tile each block as their triangle: the floor behind the slanted edge is dark, and the open half of the cell is lit. A `one-way` tile blocks nothing. A block that does not fit under the cap is dropped whole. The budget holds with the edges of the reference scene. Opus compares the picture with its frame. | Revert |
| **RL-7** Levels, caps and the budget page | `RL-3`, `RL-4`, `RL-6` | `setLightQuality2D`, `lightReport2D` and `lowered`. The order over a cap. The budget page with the reference scene and the cap-stress scene, in both modes. | M | A scene over each cap drops the things that the fixed order names, whole shapes and never single edges, and the report lists them. A flickering light changes no rank. `low` draws every soft edge crisp and keeps the player and the hazards visible. The desktop numbers of both scenes and both modes are recorded with their label. The owner's device numbers are recorded, or the page that measures them is ready to open. | Revert |
| **RL-8** The examples | `RL-5`, `RL-7`, the frame "Lantern Bay, the shadow view" | Lantern Bay as [The A-25i shadow picture](#the-a-25i-shadow-picture) says. Three standalone examples, each in all six languages. The feature map, the skill `author-2d-scene` and the audit pictures. | M | Each example plays on touch, keyboard, mouse and gamepad. `automata check` passes on every message file. Real-device screenshots of a phone and a tablet are inline for each supported orientation. Opus reviews each picture beside its frame. No approved picture other than `shadow.png` changes. The Mac gate passes. | Revert. Lantern Bay goes back to the gull. |
| **Gate RL** | `RL-8` | The owner reads the device numbers and plays the four examples on a phone, a tablet and a computer. | | The owner signs off the pictures, the numbers of `medium` and the new `shadow.png`. The public 2D sample game may then use the entry. | |

`RL-5` is the one unit of size L. The first revision had a second, `RL-2`, and the review split it into `RL-2a` and `RL-2b`. If `RL-5` grows past L in its plan audit, the audit splits it between the retro light and the physical light, as the audits of Spec A split `A-21` and `A-24a`.

**Where the units stand in the roadmap.** `RL-0` to `RL-4`, `RL-6` and `RL-7` need Gate A alone and run beside M4. `RL-5` waits for `M4A.0`, which makes the one flat `look3D`, so that the lamp of a look is written once. `RL-8` runs with the examples of M5 and follows their rule of six languages. Gate RL closes before the spec of the public 2D sample game is approved.

## Risks

| Id | Risk | Chance | Cost | What holds it |
| --- | --- | --- | --- | --- |
| R1 | A depth target cannot be read on one backend. | Low | Medium | The first commit of `RL-1` proves it. The fallback packs the distance into `rgba8unorm`. If both fail, the review picks way B. |
| R2 | The edits of the root need more than 256 bytes of the starter or more than the 3,496 lines. | Medium | Medium | The table of the edits is the whole list, with two named shrinks. `RL-1` measures it before anything else is built. The unit stops and asks the owner. It raises neither number. |
| R3 | A crisp edge shimmers when a light moves. | Medium | Medium | Lights and corners stand on whole output pixels. The step of a snapped light is stated, and `RL-2a` holds it to a measured threshold over 600 frames. |
| R4 | Two ground shadows darken twice. | Medium | Low | `RL-4` proves the stronger of two in a slot first, and `RL-5` the shared depth under a look. Each has a named fallback that the owner sees. |
| R5 | The strength of a lamp of a look does not match the standalone light. | Medium | Low | One number for each look, fitted once to a fixture and recorded. Only the cells that say "Kept" are compared. |
| R6 | A device misses the budget at `medium`. | Medium | Medium | The caps are data. `RL-7` lowers them in a fixed order with a lever that works in pixel art, and the owner signs the result off. |
| R7 | The light entry grows into the pipeline that `A17` withdrew. | Low | High | The owner amended `A26` on 2026-12-27. The opt-in entry may have at most four non-shader modules, 700 source lines per module and 2,200 in total. Exceeding these limits, changing the non-goals or extending the name allow list requires a new owner decision. |
| R8 | A new picture merges before the owner has seen it. | Medium | Medium | Target frames at device sizes before the first commit of each visual unit. Opus reviews each picture. Every picture is provisional until Gate RL. |
| R9 | A look cannot read the plane of a card or give the map to a card shader. | Medium | Medium | `RL-5` proves both first. Each has a stated fallback and an entry in `lowered`, and the table of the look is corrected before the unit merges. |
| R10 | Authors expect a tinted ground shadow. | Medium | Low | The non-goal says why it is black. The palette snap filter gives it a hue. A multiply blend state is a later owner decision, with its bytes. |
| R11 | `stand` costs too much time on the processor in the cap-stress scene. | Medium | Low | At `medium` it is at most 16,384 tests of `fade` and 8,192 lookups in a frame, and eight strips to fill. The reference keeps one strip of distances for each light with a row, so that a lookup is one read. `RL-7` measures it inside the processor row of the budget. If that row does not hold, `RL-7` lowers `maximumGroundShadows`, from 64 to 48 and then to 32, as [The budget](#the-budget) says. |

## Open questions for the owner

The owner closed all three questions on 2026-12-26, each with its recommendation. They are decisions `D4` to `D6` of [Locked owner decisions](#locked-owner-decisions), and no unit waits for an answer. One name remains: the tablet, which the owner names later, at `RL-7`.

1. **Walls of a tilemap, and its slopes.** Closed as `D4`. `RL-6` lets the `solid` tiles of a tilemap block light. The public 2D sample game is made of tiles and has torches, so it needs this or a polygon round every wall. A tilemap also has `slope-up` and `slope-down` tiles, and the first revision did not say what they do. *Decided:* `RL-6` stays. A `solid` tile blocks as its square. A slope tile blocks as its triangle, with its slanted edge as one more occluder edge. A `one-way` tile blocks nothing. The choices that were not taken are a slope that blocks as a full square, which is cheaper and leaves a dark corner above each ramp, and a cut of `RL-6`, which would let the sample game draw its polygons by hand.
2. **A setting for the player.** Closed as `D5`. A standalone 2D stage has no `LookPort`, so the shell shows no quality setting for it. This spec ships `setLightQuality2D` and no new row in the settings. A row for the player is a new screen and needs a mockup. In a game with a look the question does not arise: the level is the level of the look, and its row exists. *Decided:* no row now. The question is asked again when the public 2D sample game of M6 has its settings mockup.
3. **The devices of the budget.** Closed as `D6`. The budget names real devices, as `A-25c` does. *Decided:* the two phones of decision `K17`, an iPhone SE and an iPhone Pro Max, and one mid-range Android phone, so that the numbers do not rest on Apple graphics chips alone. A tablet that the owner names follows later, at `RL-7`. Each is measured sideways, and upright as well where an example allows it. Until the devices are measured the desktop numbers stand in under their label.

## What the design review changed

The independent review of the first revision gave nine blocking findings, twelve of medium weight and one of low weight. Each is answered in the section that the table names.

| # | Finding | Where it is answered |
| ---: | --- | --- |
| 1 | The receiver mask, blended `unlit` cards and the shading of a ground shadow | [The receiver target](#the-receiver-target), [How a ground shadow is drawn](#how-a-ground-shadow-is-drawn), the non-goal on tints, and the tests of `RL-2b` and `RL-4` |
| 2 | An edge spans up to three faces | [The radial shadow map](#the-radial-shadow-map) and [The caps](#the-caps): one instance for each light, edge and face, clipped to the face, and 6,144 instances at `medium` |
| 3 | The diagonal seam of the face lookup | [The radial shadow map](#the-radial-shadow-map): one rule for the face, a clamp in the face, a new face for every sample. The seam test is in `RL-1`. |
| 4 | Two meanings of `oneWay` | [The component `occluder2D`](#the-component-occluder2d): the new field `litInside`, and a row of the amendment table |
| 5 | A scene without the module | [A scene without the module](#a-scene-without-the-module): rejection, with a fix that names `lightModule2D()` |
| 6 | Under a look, field by field | [What a look keeps of a `light2D`](#what-a-look-keeps-of-a-light2d) and the narrowed test of `RL-5` |
| 7 | The draw order of a ground shadow | [Where a ground shadow is drawn](#where-a-ground-shadow-is-drawn): `order`, slots, the rule for hand drawing and for Lantern Bay |
| 8 | The cap of 3,500 lines | [Every edit of the root, with its budget](#every-edit-of-the-root-with-its-budget): nine edits, two named shrinks, a sum of 0 lines and 179 bytes |
| 9 | The penumbra | [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid): the factor of 2, the near guard, `maximumPenumbra`, the search width and the full-light cases |
| 10 | A light on or inside a closed occluder | [Lights on walls and odd shapes](#lights-on-walls-and-odd-shapes) |
| 11 | A polygon that crosses itself | [Lights on walls and odd shapes](#lights-on-walls-and-odd-shapes) |
| 12 | Camera zoom in the grid rules | [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid): output pixels |
| 13 | The step of a moving light | [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid): the stated limit and the threshold of `RL-2a` |
| 14 | The hard cone and a vector with no length | [Spot lights](#spot-lights) and the last paragraph of [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid) |
| 15 | Edge cases of the ground shadow | [Its angle, its length and its shape](#its-angle-its-length-and-its-shape) and [How a ground shadow is drawn](#how-a-ground-shadow-is-drawn) |
| 16 | Which light throws a ground shadow | [Which lights throw it](#which-lights-throw-it) |
| 17 | Double darkening | Rules 6 to 9 of [Composition](#composition) |
| 18 | The preset table under a look | The row for section 3.6 in [How this spec amends Spec A](#how-this-spec-amends-spec-a), and [What happens over a cap](#what-happens-over-a-cap) |
| 19 | A stable order over a cap | [What happens over a cap](#what-happens-over-a-cap) |
| 20 | A budget that can be repeated | [The budget](#the-budget): two pinned modes, the cap-stress scene, the fitted time and the levers |
| 21 | Gates and devices | [Rules for every unit](#rules-for-every-unit) and the frames in [The units](#the-units) |
| 22 | `RL-2` is too large | [The units](#the-units): `RL-2a` and `RL-2b` |

Three things changed that no finding asked for by name. Each follows from one. `colour` of `groundShadow2D` is gone, because a shadow that can only darken is black (finding 1). `contact` and the blob are new, because a light straight above gives a silhouette no direction (finding 15). `maximumPenumbra` is a new cap (finding 9).

**The second review** read the second revision and gave eight findings: two blocking, three of medium weight and three of low weight. Seven are about this file. The eighth asked that the description of the pull request says what this file says.

| # | Finding of the second review | Where it is answered |
| ---: | --- | --- |
| 1 | A figure behind a pillar still threw a piece of its silhouette at a low `flatten` | [Which lights throw it](#which-lights-throw-it): `stand`, the share of the feet that a light reaches, and the test of `RL-4` at a `flatten` of 0.15 |
| 2 | A silhouette past the radius or the cone of its light | [Which lights throw it](#which-lights-throw-it): `min(fade(i, a), fade(i, p))`, `fade` with the cone of a `spot`, and `seen` at 0 wherever `fade` is 0 |
| 3 | A change of rank moved a strength | [Which lights throw it](#which-lights-throw-it): the weight `W` with `stand`, and a divisor with no number of a pixel |
| 4 | The step of a figure that walks past a torch | [Its angle, its length and its shape](#its-angle-its-length-and-its-shape): `away` over 28 pixels, and the fixture of `RL-4` |
| 5 | The blob changed with the rank | [Its angle, its length and its shape](#its-angle-its-length-and-its-shape): the largest `fade * stand` of every light |
| 6 | The blend state of a slot | [How a ground shadow is drawn](#how-a-ground-shadow-is-drawn): `premultiplied` |
| 7 | The width of the blob | [Its angle, its length and its shape](#its-angle-its-length-and-its-shape): the picture as drawn |

Three things changed with them that no finding of the second review asked for by name. Rule 6 of [Shadow edges and the pixel grid](#shadow-edges-and-the-pixel-grid) no longer calls a silhouette one flat darkness, because a silhouette now fades with its light (finding 2). Rule 6 of [Composition](#composition) says what the blob does at the edge of a radial shadow and what a look keeps without the map, because the blob has one strength and `stand` needs no map on the graphics processor (findings 1 and 5). Risk `R11` is new (finding 1).

**The third review** read the third revision and passed it. It gave six findings of polish: three of medium weight and three of low weight. Five are about this file. The sixth asked that the description of the pull request gives the numbers of the full formula, with `stand`.

| # | Finding of the third review | Where it is answered |
| ---: | --- | --- |
| 1 | A light that is switched off | [Which lights throw it](#which-lights-throw-it): only a light with an `intensity` over 0 counts, for a silhouette and for the blob, and the case of `RL-4` |
| 2 | `RL-4` tests a `spot` and did not need `RL-3` | [The units](#the-units): `RL-4` needs `RL-3` |
| 3 | The strip of `stand` and risk `R11` | [Which lights throw it](#which-lights-throw-it), [The budget](#the-budget) and [Risks](#risks): the strip is kept, the tests of a light with no row are counted, the chance is medium and `maximumGroundShadows` is the lever |
| 4 | When the blob darkens a radial shadow once more | Rule 6 of [Composition](#composition): while the edge of a radial shadow crosses the blob, or the feet beside it |
| 5 | A silhouette under a look that cannot read the map | Rule 6 of [Composition](#composition): drawn whole, at a strength scaled by `stand` |

Two things changed with them that no finding of the third review asked for by name. A light that goes out takes its shadow in one frame, and [Which lights throw it](#which-lights-throw-it) states that step (finding 1). The fixture of `RL-4` names the width of its figure. The numbers of the full formula showed that `stand` steps as the feet cross the end of a light, and that this step grows with the width of the figure (finding 6).

## Sources

- [Spec A](2026-12-22-framework-architectural-refactor-design.md): decisions `A8.2`, `A12`, `A17` and `A23`, sections 3.5 to 3.10, 5.1, 5.7, 10.1, 10.2 and 10.5, and the unit rows `A-25c`, `A-25g` and `A-25i`.
- [The A-25i record](../audits/a-25i-frames/README.md) with `shadow.png`, and the example in `examples/lit2d/src`.
- `packages/2d/src`, `packages/3d/src/stage/cards`, `packages/3d/src/appearance/passes.ts`, the light of each look and `scripts/check-line-budgets.ts` at the baseline, as [What exists at the baseline](#what-exists-at-the-baseline) names them.
- `AGENTS.md` and `REVIEW.md` for the names, the review bar, the mockup rule, the real-device rule and the Mac gate.
- `xikhar/pixelcore` at `8c77ab40` stays the reference for the art and the craft of a lit 2D scene, as ideas and not as copied code (`A22`).

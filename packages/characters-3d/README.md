# Character recipes

Use `@automataframework/characters-3d/author` in Node to prepare or check an appearance.
The play and draw entries expose the `Appearance3D` type without loading the authoring commands.

```ts
import { defaultAppearance3D, validateAppearance3D } from '@automataframework/characters-3d/author'

const keeper = defaultAppearance3D('automata-girl')
keeper.outfit[0]!.fabric.shell = '#227788'
const result = validateAppearance3D(keeper)
if (!result.ok) console.error(result.problems)
```

The [example recipe](../../docs/examples/appearance3D.json) shows the required body and face controls.
Omitted extra controls use their neutral values. Height runs from 140 to 210 cm, with a neutral
height of 176 cm for the boy and 164 cm for the girl. Head tilt runs from −30 to 30 degrees.
Every other body and face control runs from 0 to 1. Values outside those limits fail validation.

Colours default to `custom`. Set `"colours": "resurrect64"` to require Resurrect 64. The old `automata`
name still works. To use your own palette, set `"colours": { "palette": "content/ink.json" }` and list
1 to 256 distinct `#rrggbb` colours in `public/content/ink.json`. The checker suggests the nearest
swatch for each colour outside the palette. The compiler converts the whole atlas, including source skin.

```sh
automata figure limits --base automata-girl
automata figure check public/content/keeper.json
automata figure check
```

Without a path, the last command checks every `appearance3D` file listed in `public/automata.json`.
You can also pass a listed id or a game folder. Pass JSON text and a filename to
`validateAppearance3D(text, file)` to get line numbers. For a recipe defined in code,
`appearance3D(data)` returns the checked appearance or throws an error with the same `problems`.

## Sculpt a skinned mesh in Node

```ts
import { defaultAppearance3D, shapeBody3D, shapeFace3D } from '@automataframework/characters-3d/author'

const { base, body, face } = defaultAppearance3D('automata-boy')
const figure = shapeBody3D(base, { ...body, height: 174, shoulders: 0.65 })
const mesh = shapeFace3D(figure, { ...face, jaw: 0.6, eyeTilt: 0.4 })
```

Each body edit starts from the packaged GLB and checks its published SHA-256. Reuse the body
for separate face edits. The result contains positions in metres, normals, triangle indices,
texture coordinates, the source material and a rig with four joint and weight slots per vertex.
Neutral controls preserve the prepared positions and joint transforms exactly.

## Fit clothing and hair in Node

Use the same checked recipe and sculpted mesh for all four calls.

```ts
import { bindCloth3D, buildAtlas3D, buildHair3D, buildOutfit3D } from '@automataframework/characters-3d/author'

const recipe = defaultAppearance3D(base)
const garment = buildOutfit3D(mesh, recipe.outfit)
const hair = buildHair3D(mesh, recipe.hair)
const cloth = bindCloth3D(garment, hair)
const atlas = buildAtlas3D(mesh, garment, hair, recipe)
```

An appearance uses format 2. List garments from the skin out in `outfit`. Each panel wraps a
body region between two turns, starting from the front at zero. Stations along the spine or limb
set the gap in metres. Named seams weld matching rows or columns and can carry trim. A free edge
can form a cuff, hem or open front. Static drape runs 120 iterations with seams and first rows pinned.
Check new poses for clipping.

### Tailored garments

Set `"cut": "tailored"` on a garment to cut it on a smooth form around the body instead of the skin itself.
`hang` limits how fast cloth narrows below a wide part of the body. A lower value hangs straighter.
`weave` paints `plain`, `canvas`, `twill`, `knit` or `leather`. A tailored panel also accepts these fields.

- `crotch` as a torso station, to join trousers at a fork.
- `drop` on a station, to move it down in metres. A negative value moves it up.
- `turn` on a station, to open or close the front at that height.
- `sling-left` or `sling-right` as `on`, for a strap over that shoulder. Set its `width` in metres.
- `foot-left` or `foot-right` as `on`, for a closed boot. The panel runs from the shaft to the toe.

Set `"stitched": false` on a seam to weld it without painting stitches. Add details in `trims`.

| Trim | What it adds |
| --- | --- |
| `collar` | A stand and a fall around the necklines of three panels. `spread` turns it up. The points rest on the front and move with it. |
| `placket`, `button`, `buckle` | A closing strip with buttons, one button or a framed buckle. |
| `cuff` | A rolled band at the end of a sleeve or leg, with an optional buttoned `tab`. |
| `pocket` | A `welt`, `patch`, `flap` or `cargo` pocket. |
| `seam` | A stitched line between two points on a panel. |
| `sole`, `toe-cap`, `laces` | A sole and welt, a toe cap with a stitched heel counter, and a tongue with laces. |

A strap rests on the worn garments listed before it, so list it after the coat and its collar.
Use the lowest `nu` and `nv` that keep an outline smooth, because `weave` and stitches are painted.
Each example figure draws fewer than 20,000 triangles.

Leather stays rigid while cloth moves. The [watchman](../examples-3d/figure/public/content/watchman.json)
and [keeper](../examples-3d/figure/public/content/keeper.json) recipes use every one of these parts.

### Hair

Hair starts with a cap on the scalp that ends on a natural hairline. Dark strips line it. Two layers of
folded locks then run from the part to the guide. `lift` raises the roots, `sweep` opens the
forehead beside the part, `wave` bends the locks, `flick` turns the tips and `shag` varies their length.
Optional pieces follow cubic curves in head space.

### Layers

The mesh has one primitive per layer. Body and hair use layers 0 and 31. Garments use layers
1 through 30 in list order. The default mask shows the body, hair and each `worn` garment.
Only one garment per `slot` can be worn. To swap layer 2 for layer 3 in a draw, pass
`{ layerMask: ((mask & ~(1 << 2)) | (1 << 3)) >>> 0 }` to `drawFigure3D`.

Skin that worn tailored garments hide moves to layer 30, which is off by default. This keeps it from
showing through a bent sleeve or knee. Turn on `1 << 30` when you take such a garment off without
putting a similar one on. Splat bakes skip it. A recipe with 30 garments keeps all its skin on layer 0.

Use the four indices and weights in each of `cloth.garment` and `cloth.hair` with the shared
node list. Each entry describes a spring or a joint envelope. Use `atlas.coordinates.body`,
`atlas.coordinates.garment` and `atlas.coordinates.hair` with the same 2,048 × 2,048 `atlas.png`.
The builders leave the input UVs unchanged. Use `garmentColour3D(recipe.outfit[0]!, u, v)`
to sample the fabric before the atlas remaps its coordinates.

## Author a figure

List the [keeper recipe](../examples-3d/figure/public/content/keeper.json) as `appearance3D`
with id `keeper` and path `content/keeper.json` in `public/automata.json`. Put the file at
that path under `public`. With the character and 3D packages beside the game, run

```sh
automata figure author keeper
automata figure record keeper
automata check
automata bake keeper-figure
```

Omit the id to author all recipes. The command registers `keeper-body` and `keeper-figure`
and writes `built/keeper.glb` and `built/keeper.json` under `public`. The figure starts on
the mesh. Baking adds `built/keeper.splat.glb`. Choose `"surface": "splat"` in a separate
figure file using the same model to keep both surfaces available after rebuilding.

The generated figure requests 48,000 splats with extra face detail. Its `bake.interpolateBindings`
setting keeps samples inside triangles and blends the four strongest influences. At joint seams this
can differ from the exact deformed triangle. Omit the setting to constrain samples to compatible
bindings. Copy the bake settings to any separate splat figure using the same model.

Each vertex carries one unsigned byte in `_REGION`. Body, skull, left hand, right hand, face and hair
use 0 through 5 respectively. Eyes use 8, lips 9 and brows 10. Clothing and footwear use 16 plus the
outfit layer. Each splat inherits its strongest corner’s region. Custom skin tones retain texture
shading and facial paint.

In Node, call `authorFigure3D(recipe.base, recipe)` from the author entry. You can also pass
`{ id: recipe.base, bytes }` as the first argument. The bytes must match the published base.
On success, `result.value.bytes` holds the mesh. Pass those bytes or `result.value` to
`authorRecord3D` to read the base id, SHA-256 hashes, format and mesh counts. The recipe hash
covers the validated recipe with defaults applied. The game check rebuilds the mesh in memory
to catch changes to its inputs or output.

In the [figure example](../examples-3d/figure/), switch between Bare and Authored with B or
gamepad button 2. Use V to change surfaces and Space to cycle views. A format 2 bake stores the source
triangle, barycentric weights and four particle influences for each splat. Figures without a binding
still bake as format 1. Older bakes draw in the fitted pose. Run `automata bake` to add motion.

## Draw cloth in Vintage

Create one controller per stage. Set its clock to the game tick being drawn. Use a distinct owner
for each figure. The controller samples the solved joint rows and advances once per tick.

```ts
import { clothDraw3D } from '@automataframework/characters-3d/draw'
import { vintageLook3D } from '@automataframework/vintage-3d'

const motion = clothDraw3D(() => state.tick)
const look = vintageLook3D({ cloth: motion.cloth })
```

Call `motion.reset()` after loading, seeking or switching looks. A discontinuous tick resets
automatically. Springs start at rest. Keep the controller outside `state.game`.
Plain and Automata continue to draw with joint transforms alone.

The compiler binds hair, free hems and soft fabric to springs. Joint envelopes lift cloth as
elbows, knees, shoulders and hips bend. Both kinds share a limit of 128 nodes per figure.
Lower the named panel resolution or hair lock count if the figure exceeds it.
`secondaryMotion3D` visits each node once per tick. Vintage and Modern read the same
128 × 1 floating-point offset texture for mesh vertices and splats.

Format 2 splats carry their skeleton and bindings, so an actor using only that bake can
draw without loading a separate triangle mesh. A bake captures the default outfit as one surface. Where corner joint weights differ, a sample can use only compatible
corners to keep its baked centre attached to the posed surface.

## Walk and pose a figure

Add `motion3D` to the entity returned by `spawnFigure3D`. Each tick, set the intent's world position,
facing and travel vectors, speed in metres per second and phase in cycles. Advance phase by one per
stride. Supply a ground function returning the floor height in metres or `null` over empty space.

```ts
const { intent } = actor.get(motion3D)!
intent.position3D = position3D
intent.speed = 1
intent.phase = secondsFromTicks(tick)
stepFigures3D(world, (entity, figure) => [proceduralLayer3D(entity, figure, ground)])
```

Keep the feet with the entity when saving. They hold the world-space plants, tick and resolved face
channels. The base rigs turn the head and neck. A face renderer can read gaze, blink, brows and mouth
from `feet.face`. Set a hand's `target3D` in world space and `grip` from zero (open) to one (closed).

After authoring, run `automata figure pose keeper` or call `figure_pose` with the appearance id.
It reports joint positions every 30 ticks during a two-second walk and wave.

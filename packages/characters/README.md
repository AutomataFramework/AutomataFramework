# Character recipes

Use `@automataframework/characters/author` in a browser, Node or Bun to prepare or check an appearance.
The play and draw entries expose the `Appearance` type without loading the authoring commands.

```ts
import { defaultAppearance, validateAppearance } from '@automataframework/characters/author'

const keeper = defaultAppearance('automata-girl')
keeper.body.neckLength = 0.6
keeper.face.cheekHeight = 0.65
keeper.outfit[0]!.fabric.shell = '#227788'
const result = await validateAppearance(keeper)
if (!result.ok) console.error(result.problems)
```

The [example recipe](../../docs/examples/appearance3D.json) shows the required body and face controls.
Omitted extra controls use their neutral values. Height runs from 140 to 210 cm, with a neutral
height of 176 cm for the boy and 164 cm for the girl. Head tilt runs from −30 to 30 degrees.
Every other body and face control runs from 0 to 1. Values outside those limits fail validation.

The body controls include `fat`, `bulk`, `bust`, `seat`, `neckLength`, `hunch`, `faceForward` and `bodyAsymmetry`.
Use `cheekHeight`, `cheekWidth`, `browWeight`, `eyelidCrease` and `eyelidHood` for local face changes.
These controls default to 0.5.

## Choose a base figure

The `base` in an appearance is the id of a [base figure template](../../docs/examples/baseFigureTemplate3D.json).
List the template under `content` in `public/automata.json` and its GLB under `assets` with kind `model3D`
and role `figure`. The template's `model` names that asset. A project template takes precedence over a
supplied template with the same id. Changing the base keeps the recipe's controls, clothing and hair.

Use one skinned surface with a humanoid rest pose, up to 20,000 triangles and a height of 140 to 210 cm.
Give the model's origin and licence. If joint names differ, set `boneMap` to the model's names for hips,
spine, head, each upper and lower arm, hand, upper and lower leg and foot. Each part needs its own joint.
Use `humanJoints` from `@automataframework/3d/scene` as a starting point. Keep the spine and neck
stations that the garment patterns use. Omit `faceLandmarks` to measure the head in millimetres or
`skinPaint` to use neutral paint.

Run `automata validate-template harbour` before dressing a new template named `harbour`. The report
measures the model, checks the rig and skin under the test shirt, then fits that shirt and a hairstyle.
Call `await validateTemplate(template, bytes)`, then `defaultAppearance(template)` and
`await authorFigure({ id: template.id, template, bytes }, recipe, files)`.

The report includes `layerLeaks` for the test outfit. After `authorFigure` succeeds,
`result.value.layerLeaks` describes the [mesh check](../3d/README.md#check-clothing-layers).
A finding leaves the bake and validation successful.

## Share an outfit

To share clothes and hair, list an [outfit](../../docs/examples/outfit3D.json) and a
[hairstyle](../../docs/examples/hair3D.json) in the manifest. Use their ids in the recipe, for example
`"outfit": "signal"` and `"hair": "crest"`. Either field can still hold the inline data. A format 1
outfit or hairstyle gains stable ids for unnamed trims, panel stations and hair pieces on upgrade.
`await validateAppearance(text, file, files.project)` reads the listed files and returns an inline recipe
ready for authoring. The content schema keeps the references for editing and renaming.

Format 3 of `outfit3D` requires a nonnegative whole `layer` on each garment. Zero sits next
to the skin. Higher numbers cover lower ones. The upgrade numbers garments from 1 in list order,
including unworn alternatives. Inline garments can omit `layer` and keep that order.
The layer check uses this rank. Visibility masks and splat sampling still use the original slots.

Colours default to `custom`. Set `"colours": "resurrect64"` to require Resurrect 64. The old `automata`
name still works. To use your own palette, set `"colours": { "palette": "content/ink.json" }` and list
1 to 256 distinct `#rrggbb` colours in `public/content/ink.json`. The checker suggests the nearest
swatch for each colour outside the palette. If you list the [palette](../../docs/examples/palette.json)
in the manifest, you can use its id with `"colours": { "palette": "ink" }`. The compiler converts the whole atlas, including source skin.

```sh
automata figure limits --base automata-girl
automata figure check public/content/keeper.json
automata figure check
```

Without a path, the last command checks every `appearance3D` file listed in `public/automata.json`.
You can also pass a listed id or a game folder. Pass JSON text and a filename to
`await validateAppearance(text, file)` to get line numbers. For a recipe defined in code,
`appearance(data)` returns the checked appearance or throws an error with the same `problems`.

## Prepare figure files

Pass two folders to `authorFigure`. The project folder starts at the game's `public/` directory.
The supplied folder starts at the root of `@automataframework/base-figures`. In a browser,
serve that package's files at `/base-figures/` and fetch just the template, model and source record
for the base you use.

```ts
import { memoryFolder } from '@automataframework/core'
import { authorFigure, defaultAppearance } from '@automataframework/characters/author'

const recipe = defaultAppearance('automata-boy')
const supplied = memoryFolder()
const files = { project: memoryFolder(), supplied }
const paths = ['SOURCE.md', 'templates/automata-boy.json', 'models/automata-boy.glb']
await Promise.all(paths.map(async path => {
  const response = await fetch('/base-figures/' + path)
  if (!response.ok) throw Error('Cannot load ' + path)
  await supplied.writeWhole(path, new Uint8Array(await response.arrayBuffer()))
}))
const result = await authorFigure(recipe.base, recipe, files)
if (!result.ok) throw Error(result.problems[0]!.message)
```

For a project with shared resources, load `automata.json` and the referenced files into
`files.project`. In Node, use `nodeFolder` from `@automataframework/tools` for each directory.
The six CLI commands open both folders for you.

## Sculpt a skinned mesh

```ts
import { defaultAppearance, defaultTemplate, shapeBody, shapeFace } from '@automataframework/characters/author'

const { base, body, face } = defaultAppearance('automata-boy')
const bytes = await files.supplied.read('models/automata-boy.glb')
const figure = shapeBody({ id: base, template: defaultTemplate(base), bytes }, { ...body, height: 174, shoulders: 0.65 })
const mesh = shapeFace(figure, { ...face, jaw: 0.6, eyeTilt: 0.4 })
```

Each body edit starts from the prepared GLB. `authorFigure` checks the published SHA-256 when loading a supplied base. Reuse the body
for separate face edits. The result contains positions in metres, normals, triangle indices,
texture coordinates, the source material and a rig with four joint and weight slots per vertex.
Neutral controls preserve the prepared positions and joint transforms exactly.

## Fit clothing and hair

Use the same checked recipe and sculpted mesh for all four calls.

```ts
import { defaultAppearance } from '@automataframework/characters/author'
import { bindCloth, buildAtlas, buildHair, buildOutfit } from '@automataframework/characters/author'

const recipe = defaultAppearance(base)
const garment = buildOutfit(mesh, recipe.outfit)
const hair = buildHair(mesh, recipe.hair)
const cloth = bindCloth(garment, hair)
const atlas = buildAtlas(mesh, garment, hair, recipe)
```

Set `"format": 4` and replace the `garment` field of format 1 with an `outfit` array. Recipes in formats 2 and 3 still
open. Format 3 dropped `automata` as a second name for the `resurrect64` colours. Format 4 gives an `id` to each trim, each
row of `along` and each hair piece. Names change no figure, so a figure made from an older recipe stays valid.
List garments from the skin out. Each panel wraps a body region between two turns, starting from the front at zero. Stations along the spine or limb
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

`authorFigure` fits hair to worn garments above layer 0. It bends strands over the neckline and both
folds of a collar. A `hat` panel tucks the cap and locks inside the crown. The locks follow the brim
and regain their width as they fall over the ears, nape and collar. Lashes keep their fit to the
eyelids. Rebuild the figure and its splats when you change the outfit. Changing the visibility mask
alone keeps the baked hairstyle.

`buildHair` keeps the cap, lining, both sets of locks and optional pieces in solid layer 0.
Layer 1 adds fine wisps that share the guide weights of the outer locks beneath them.
Covered roots and exposed roots use separate guides even when they face the same direction.
The mesh author traces each painted
upper and lower eyelid on the reference face and fits the four lash strips to the sculpted face.
Only the wisps and lashes blend over the finished picture and fade as they turn edge-on.
The solid layer supplies the shadow, outline, pick and baked splat surface.

### Layers

The visibility mask uses bit 0 for the body and bit 31 for all hair and lash primitives. Garments use bits
1 through 30 in list order. The default mask shows the body, hair and each `worn` garment.
Only one garment per `slot` can be worn. To swap layer 2 for layer 3 in a draw, pass
`{ layerMask: ((mask & ~(1 << 2)) | (1 << 3)) >>> 0 }` to `drawFigure`.

Skin that worn tailored garments hide moves to layer 30, which is off by default. This keeps it from
showing through a bent sleeve or knee. Turn on `1 << 30` when you take such a garment off without
putting a similar one on. Splat bakes skip it. A recipe with 30 garments keeps all its skin on layer 0.

Use the four indices and weights in each of `cloth.garment` and `cloth.hair` with the shared
node list. Each entry describes a spring or a flexion node. Use `atlas.coordinates.body`,
`atlas.coordinates.garment` and `atlas.coordinates.hair` with the same 2,048 × 2,048 `atlas.png`.
For wisps and lashes, use `atlas.cards.uv` with `atlas.cards.wisp` or `atlas.cards.lash`.
Each 64 × 64 PNG uses one hair colour and a soft alpha mask. The sampler clamps both axes
so the cards stay dark as the camera pulls back.
The builders leave the input UVs unchanged. Use `garmentColour(recipe.outfit[0]!, u, v)`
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

Call `await authorFigure(recipe.base, recipe, files)` from the author entry. You can also pass
`{ id: recipe.base, bytes }` as the first argument. The bytes must match the published base.
On success, `result.value.bytes` holds the mesh. Pass those bytes or `result.value` to
`authorRecord` to read the base id, SHA-256 hashes, format and mesh counts. The recipe hash
covers the validated recipe with defaults applied. The game check rebuilds the mesh in memory
to catch changes to its inputs or output.

In the [figure example](../examples-3d/figure/), switch between Dressed and Bare with B or
gamepad button 2. Use V to change surfaces and Space to cycle views. A format 2 bake stores the source
triangle, barycentric weights and four particle influences for each splat. Figures without a binding
still bake as format 1. Older bakes draw in the fitted pose. Run `automata bake` to add motion.

## Draw cloth in Vintage and Modern

Create one controller per stage. Set its clock to the game tick being drawn. Use a distinct owner
for each figure. The controller samples the solved joint rows and advances once per tick.

```ts
import { clothDraw } from '@automataframework/characters/draw'
import { modernLook } from '@automataframework/3d/modern'
import { vintageLook } from '@automataframework/3d/vintage'

const motion = clothDraw(() => state.tick)
const vintage = vintageLook({ cloth: motion.cloth })
const modern = modernLook({ cloth: motion.cloth })
```

Pass both adapters to the same [stage](../3d/README.md#switch-presets).
Call `motion.reset()` after loading or seeking. Springs start at rest. The controller catches up
after gaps of up to eight ticks and restarts on a larger gap or a backward jump.
Keep the controller outside `state.game`. Plain and Automata use joint transforms alone.

The compiler binds hair, free hems and soft fabric to springs. A `flexion` node lifts fabric
as a joint bends relative to its parent. Turning both together leaves the bend unchanged.
The lattice holds at most 128 nodes per figure across hair and garments. If it overflows,
lower the named panel resolution or hair lock count.

At runtime, `simulateCloth` visits each node once per simulated tick. Contact tests run during
authoring. Vintage and Modern read offsets from a 128 × 1 floating-point texture shared by the
actor's layers. Compare meshes and splats on `/figure/` or scrub the cast on `/troupe/`.

Format 2 splats carry their skeleton and bindings, so an actor using only that bake can
draw without loading a separate triangle mesh. A bake captures the default outfit as one surface. Where corner joint weights differ, a sample can use only compatible
corners to keep its baked centre attached to the posed surface.

## Walk and pose a figure

Add `motion` to the entity returned by `spawnFigure`. Each tick, set the intent's world position,
facing and travel vectors, speed in metres per second and phase in cycles. Advance phase by one per
stride. Supply a ground function returning the floor height in metres or `null` over empty space.

```ts
import { motion, proceduralLayer } from '@automataframework/characters'
import { secondsFromTicks } from '@automataframework/core'
import { stepFigures } from '@automataframework/3d/scene'
const { intent } = actor.get(motion)!
intent.position3D = position3D
intent.speed = 1
intent.phase = secondsFromTicks(tick)
stepFigures(world, (entity, figure) => [proceduralLayer(entity, figure, ground)])
```

Save `motion3D` with the world to keep the planted feet, tick and resolved face channels.
Set a hand's `target3D` in world space and `grip` from 0 (open) to 1 (closed).
Override individual curls with `intent.right.fingers = { index: 0, pinky: 1 }`.
The other fingers follow grip. Set `spread` from −1 (together) to 1 (fanned).

On `intent.face`, set `eyeLead` from 0 to 1 for the eyes' share of gaze. Set `lids` from 0 (open)
to 1 (closed) and `browLift` from −1 (lowered) to 1 (raised) for each side.
For example, `intent.face.lids = { left: 1, right: 0 }` closes the left eye.
Omit the pairs to use `blink` and `brows` on both sides. Rigs with mapped joints apply these
rotations directly. Read the solved values on `feet.face` for other rigs.
The [wave on `/pose/`](../examples-3d/pose/src/main.ts) spreads the fingers and sets the channels
for a sideways glance, a wink and uneven brows. The example rigs lack separate face joints.

After authoring, run `automata figure pose keeper` or call `figure_pose` with the appearance id.
It reports joint positions every 30 ticks during a two-second walk and wave.

## Load a character during play

Pass a JSON file id or path to `loadCharacter(assets, id)`. It names three existing files.

```json
{ "figure": "keeper", "appearance": "keeper-look", "sockets": "keeper-pack" }
```

The figure names its model and clip sources. The appearance can contain the outfit and hair
or name separate files. The sockets come from a `prop3D` file. Use the returned rig, bound clips,
appearance and sockets together. Call `release()` when the character leaves play.
## Hold a prop

Add a grip layer after posing the wrist and before drawing the hand. This example holds a ball with a radius of 21 mm.

```ts
import { gripPose } from '@automataframework/characters'

export const holdBall = gripPose('right', { joints: ['base', 'top'], reach: () => 0.021 })
```

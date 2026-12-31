# @automataframework/2d

Add `module2D()` to the game's modules. It draws entities with `position2D` and a shape, sprite or label.
In `onPrepare`, pass the renderer first and then an entity, a point or two coordinates.
Start the game with `startGame` from `@automataframework/shell`.

The stage at `renderer.shared(stage2D)` exposes `background()`, the current renderer background
as a hex colour. Whole screen captures fill the space around a fixed-aspect canvas with this colour.
Pixel art grows by whole steps up to the displayed scale, limiting the longer side to 1920 pixels
when the original fits that limit.

## Draw a sprite at its feet

```ts
import { drawSprite2D } from '@automataframework/2d'
drawSprite2D(renderer, 'runner', player, {
  pivot: [0.5, 1],
  flipX: player.facingLeft,
  filter: 'nearest',
  order: 2,
})
```

The pivot stays at the player's position as the picture turns or flips. Without a pivot, the position
is the top left and the picture turns about its centre. Lower orders draw first. Shapes and words have order zero.
For an entity, add `spriteStyle2D({ pivot: [0.5, 1], filter: 'nearest' })` beside `sprite2D({ id: 'runner' })`.

List a [`clip2D` file](../../docs/examples/clip2D.json) in the manifest and call `playClip2D(simulation, player, 'run')` when the run begins.
The entity draws the current picture automatically. Hand-drawn sprites can read `clipPicture2D(simulation, player)`.
A looping clip repeats. A clip that ends holds its last picture.

To tint a sprite with a material shader, register its source in `module2D({ shaders: [ink] })` and list its
`shader` file with `use: 'material'`. Set `shader` to the file id and `params` to its field values.
The quad multiplies the sampled picture by the shader's colour. Omitted fields use their starting values.

## Light a stage

[Lantern Bay](../../examples/lit2d/src/main.ts) uses the 2D camera for three planes. Tap or press space to change
the lamp. Press B to switch the example's [light-bounce filter](../3d/examples/bounce.ts).

```ts
import { module2D } from '@automataframework/2d'
import { paletteSnapFilter } from '@automataframework/core/render'
import { module3D } from '@automataframework/3d'
import { createLook, vintage } from '@automataframework/3d/look'
engine.add(
  module2D({ scene: 'harbour', pixelsPerUnit: 16, shading: 'lit', filters: [paletteSnapFilter] }),
  module3D({ looks: [createLook(vintage)] }),
)
```

Put a `light3D` component on a scene object. At 16 pixels per metre a range of 3 covers 48 pixels.
A point light's `position3D` offsets its object's stage position and plane depth in metres. Use positive z to
bring it towards the camera. A plane with `receivesLight: false` stays unlit. To cast a silhouette, use a positive
`cutout` and set `castsShadow` on the sprite or its plane. A lit sprite named `wall` looks for `wall-normal`
unless you supply `normalMap`. Without either it faces the camera with a flat normal.

With a look, the default is `unlit`, which takes fog and tone. Set `shading: 'raw'` on a sprite or the module
to keep its display colours. Modern also lights stage sprites. Open Lantern Bay with `?look=modern` to see the same harbour under physical light.
With the 2D module alone, sprites draw unlit and asking for light produces one development warning.

Set the scene's `atmosphere` to an atmosphere file id. To snap colours, import `paletteSnapFilter` from
`@automataframework/core/render` and list a palette file in the manifest. The filter stays off until enabled
in the scene's `filters` list, for example `{ id: 'ink', name: 'paletteSnap', settings: { palette: 'dusk' }, on: true }`.
It chooses the closest colour in Oklab.

## Place things from a file

A content file with `"kind": "scene2D"` says which things a place holds and where they stand:

```json
{ "format": 1, "id": "yard", "kind": "scene2D", "objects": [{ "id": "coin", "position2D": { "x": 260, "y": 60 } }] }
```

List it in `automata.json`, and pass `module2D({ scene: 'yard' })` to find and move its things by name.

- `placeOf2D(simulation.content(scene2D, 'yard'), 'coin')` returns the place in the file.
- `findSubject(simulation, 'coin')` returns the place in this run.
- `placeSubject(simulation, 'coin', { x: 40, y: 90 })` and `changeObject2D(simulation, 'coin', { position2D })` move the
  thing in this run only. The move is saved with the game, and the file stays as it is.

The file does not draw anything. A game draws its things itself, as the [starter](../create-automata/template/src/game.ts) does.

## Filling the screen

A game fills the screen it is on, sideways and upright, with nothing stretched. `size` in `automata.json` is the part
of the world always seen, whole and as big as it fits; `grows` says which ways a screen of another shape shows more
of the world (see core's README). Everything a game draws keeps 0, 0 at the top left of the part always seen.

- `screenSize(renderer)`: the game's `size`, `[width, height]`.
- `view2D(renderer)`: what this screen shows, `{ left, top, right, bottom }` in the game's own pixels. `left` and `top` are 0
  or less, `right` and `bottom` the size or more.
- `uncoveredView2D(renderer)` returns the largest clear rectangle inside the safe part of the displayed canvas.
  Its edges have the same names as `view2D(renderer)` and round inward to whole game pixels. Before the first
  layout and without the shell, it returns the full view.

Draw the background and ground across the view, not the size, so a wide or tall screen has no empty strip:

```ts
import { view2D, clear2D, drawRect2D } from '@automataframework/2d'
import type { SimulationView, Renderer } from '@automataframework/core'
function ground(simulation: SimulationView, renderer: Renderer) {
  const view = view2D(renderer)
  clear2D(renderer, '#87ceeb')
  drawRect2D(renderer, view.left, 150, view.right - view.left, view.bottom - 150, '#3a7d44')
}
```

For a map, fit its contents between the edges returned by `uncoveredView2D(renderer)`. Read it again in each
`onPrepare` so the map follows a change in screen size, text or controls.

```ts
import { uncoveredView2D } from '@automataframework/2d'
const { left, top, right, bottom } = uncoveredView2D(renderer)
const tileSize = Math.floor(Math.min((right - left) / columns, (bottom - top) / rows))
if (tileSize > 0) drawMap(left, top, tileSize)
```

The shell keeps 8 CSS pixels clear of standing HUD chips and visible controls at their resting places.
The top row, including Pause or the replay buttons, counts as one full-width band. If no space at
least 44 CSS pixels wide and tall fits, the result is the safe part of the picture even if covered.
A temporary bar may overlap the rectangle. It shows for two seconds after its last change and stays
visible while its value is at or below 25%. The bar appearing alone does not move the rectangle.
The shell still measures changes to standing chips and slots while the bar shows.
On touch, games with a `use` action reserve the action row even with nothing in reach.
A row over the corner controls reserves no extra space.

Read either view only in `onPrepare`, never in `update`: a game's rules must not see the screen, so a replay plays the same
on every screen.

## Follow a runner through a valley

List the [valley](../../docs/examples/scene2D.json), [trail camera](../../docs/examples/cameras2D.json)
and [ground map](../../docs/examples/tilemap2D.json) in the manifest. Add images named `grass` and `runner`.
Use `module2D({ scene: 'valley', pixelArt: true, pixelsPerUnit: 16 })`. Move the runner with
`placeSubject(simulation, 'runner', position2D)` on a tick. The stage follows it and draws the scene's maps.

```ts
import { type SimulationView, type Renderer, findSubject } from '@automataframework/core'
import { drawOnPlane2D, drawCircle2D, drawSprite2D } from '@automataframework/2d'
function drawValley(simulation: SimulationView, renderer: Renderer) {
  drawOnPlane2D(renderer, 'ridge', () => drawCircle2D(renderer, 220, 88, 60, '#425f65'))
  const runner = findSubject(simulation, 'runner')!
  drawSprite2D(renderer, 'runner', runner.place)
}
```

Register `drawValley` in `onPrepare`. The ridge moves a quarter as far as the camera.
The stage mixes half the scene's haze colour into each ridge pixel. Omit `hazeColour` for clear air.
Planes draw in file order, then by sprite `order` within each plane. Give an entity `plane2D({ id: 'ridge' })`
to put all its drawings there. Unassigned drawings use the first plane with parallax 1.

The empty ground map starts with no blocks. To paint its first tile, set `blocks["0,0"]` to an array of
1,024 zeros and change the first number to 1. Each block has 32 rows of 32 tiles.
Tile 0 is empty. Tile 1 starts at the top left of the sheet. Read across, then down.
For maps outside the scene list, call `drawTilemap2D(renderer, 'ground')` in a draw system.

By default, limits constrain the camera centre. Call
`cameraRig2D(simulation, 'trail', { width: 320, height: 180 })` each tick to keep the visible edges
inside the level at the current zoom. Use the game's logical size so replays agree across devices.
If the view exceeds the level on either axis, the camera centres that axis. A nonpositive or nonfinite
dimension constrains only the centre on that axis.

To show the bridge, save the id returned by
`useCamera2D(simulation, { shot: 'bridge', blendTicks: 20 })`. Call
`releaseCamera2D(simulation, id, { blendTicks: 12 })` to follow the runner again.
The highest priority wins. The latest request wins a tie.

Use `renderer.shared(stage2D).stageToWorld({ x: 32, y: 16 }, -2)` to get `{ x: 2, y: -1, z: -2 }`.
Use `worldToStage` on the same stage for the reverse trip. The stage defaults to one pixel per world unit.
With `editorModule2D()`, give a pane `view: { type: 'layers', view: { position2D: { x: 160, y: 90 }, zoom: 1 }, spread: 2 }`.
The pane tilts the sheets and doubles their depth separation. A plane's depth defaults to its parallax minus 1.

For a timing run, visit the example with `?budget` and leave it in the foreground. After 60 warm-up frames,
the console and the canvas's `data-budget` report 600 frame intervals in milliseconds. Where the browser
supports GPU timestamps, the report also includes the latest timings of the shadow and forward passes.

## Paint a meadow

In the [meadow map](../../docs/examples/terrain-map.json), each grass tile names the sides where grass continues.
Call `paintTerrain2D(meadow, 'field', 'grass', [{ x: 31, y: 5 }, { x: 32, y: 5 }])`.
This gives tile 3 on the left and tile 9 on the right. Group the returned writes by block and apply one
`setCells` per block, creating missing blocks first. The map still stores ordinary tile numbers.

For `sides`, add 1 for up, 2 for right, 4 for down and 8 for left. For `corners`, also add 16 for
upper right, 32 for lower right, 64 for lower left and 128 for upper left when both adjoining sides
and that diagonal match. Supply all 16 or 47 cases. Tiles with equal bits vary by cell position.
Keep tile numbers distinct across terrains so a later stroke can repair the old terrain too.

## Follow a patrol

List the [patrol](../../docs/examples/path2D.json) in the manifest. On each tick, move the runner one
sixtieth of a segment. The last segment of a closed path leads back to the first point.

```ts
import { path2D, pathPoint2D } from '@automataframework/2d'
import { placeSubject } from '@automataframework/core'
const patrol = simulation.content(path2D, 'patrol')
const at = (simulation.state.tick / 60) % patrol.points.length
placeSubject(simulation, 'runner', pathPoint2D(patrol, at))
```

Use `pathLength2D(patrol, at)` for the distance travelled in pixels, or omit `at` for the full length.
Smooth curves use sixteen straight pieces per segment to estimate distance.

### Place a prefab and move a light

[Lantern Bay](../../examples/lit2d/src/main.ts) places one path lamp several times. Each copy gives its bulb a
different light id. Changing the light colour in the prefab updates every copy. The object path for the first
bulb is `step-0/bulb`. Parents rotate clockwise in degrees. Positions in the file are local to their parent.
`placeOf2D` gives the world position in the file. During play, use `findSubject` and `placeSubject` for world positions
or `changeObject2D` for a local change saved with the run.

A module registers its component schemas through `offers.components2D`. For example, `physicsModule2D` registers
`body2D` so a sensor on a prefab appears at each copy?s world position. To check the same file outside a running
game, use `sceneKind2D({ components: physicsComponents2D })` with the schemas from `@automataframework/physics/kinds`.

For a moving picture, put `{ "sprite2D": { "picture": "bud", "scale": 2 }, "clip2D": { "clip": "bloom" } }`
in an object's `components`. The clip starts at tick zero. The object draws its shape, picture and label in that order.

In a tool, register `editorModule2D({ move })` and send an `outline` mark with the object path as `thing`.
Dragging its ring calls `move(name, position2D)` in world pixels. The tool can queue a command to call
`placeSubject` on the next tick or write an edit to the scene. Looking around never edits the simulation.

## Inspect a sprite

Give a sprite a stable owner number. A cutout skips transparent texels. Blended and raw sprites use their whole quad.
In an editor with `editorModule2D()`, draw a handle for one frame and pick it in canvas CSS pixels.

```ts
import { drawSprite2D, drawGizmoBox2D } from '@automataframework/2d'
drawSprite2D(renderer, 'coin', 12, 12, { owner: 42, cutout: 0.5 })
drawGizmoBox2D(renderer, { x: 12, y: 12 }, { x: 28, y: 28 }, { id: 'coin-handle' })
```

After drawing, use `await renderer.shared(picking).at(16, 16, { layers: ['object'] })` to inspect the coin beneath the handle.
For a pane, pass its string id as `pane` and measure from its top left. In a layers pane, the nearest plane wins.
If blended and raw sprites overlap on that plane, the last one drawn wins. Use a recorded command for gameplay changes.

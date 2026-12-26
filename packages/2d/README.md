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
function ground(simulation, renderer) {
  const view = view2D(renderer)
  clear2D(renderer, '#87ceeb')
  drawRect2D(renderer, view.left, 150, view.right - view.left, view.bottom - 150, '#3a7d44')
}
```

For a map, fit its contents between the edges returned by `uncoveredView2D(renderer)`. Read it again in each
`onPrepare` so the map follows a change in screen size, text or controls.

```ts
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

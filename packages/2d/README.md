# @automataframework/2d

Drawing for 2D games. Draw calls are immediate: call them from `draw` and what you called is on the screen that
frame. A game starts with `startGame` from `@automataframework/shell`. Formats may change.

The stage returned by `openStage2D` exposes `background()`, the current renderer background
as a hex colour. Whole screen captures fill the space around a fixed-aspect canvas with this colour.
Pixel art grows by whole steps up to the displayed scale, limiting the longer side to 1920 pixels
when the original fits that limit.

## Filling the screen

A game fills the screen it is on, sideways and upright, with nothing stretched. `size` in `automata.json` is the part
of the world always seen, whole and as big as it fits; `grows` says which ways a screen of another shape shows more
of the world (see core's README). Everything a game draws keeps 0, 0 at the top left of the part always seen.

- `screenSize()`: the game's `size`, `[width, height]`.
- `view2D()`: what this screen shows, `{ left, top, right, bottom }` in the game's own pixels. `left` and `top` are 0
  or less, `right` and `bottom` the size or more.
- `uncoveredView2D()` returns the largest clear rectangle inside the safe part of the displayed canvas.
  Its edges have the same names as `view2D()` and round inward to whole game pixels. Before the first
  layout and without the shell, it returns the full view.

Draw the background and ground across the view, not the size, so a wide or tall screen has no empty strip:

```ts
draw(state) {
  const view = view2D()
  clear2D('#87ceeb')
  drawRect2D(view.left, 150, view.right - view.left, view.bottom - 150, '#3a7d44')
}
```

For a map, fit its contents between the edges returned by `uncoveredView2D()`. Read it again in each
`draw` so the map follows a change in screen size, text or controls.

```ts
const { left, top, right, bottom } = uncoveredView2D()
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

Read either view only in `draw`, never in `update`: a game's rules must not see the screen, so a replay plays the same
on every screen. With no shell, `run(game)` fills its window the same way.

# @automataframework/2d

Drawing for 2D games. Draw calls are immediate: call them from `draw` and what you called is on the screen that
frame. A game starts with `startGame` from `@automataframework/shell`. Formats may change.

## Filling the screen

A game fills the screen it is on, sideways and upright, with nothing stretched. `size` in `automata.json` is the part
of the world always seen, whole and as big as it fits; `grows` says which ways a screen of another shape shows more
of the world (see core's README). Everything a game draws keeps 0, 0 at the top left of the part always seen.

- `screenSize()`: the game's `size`, `[width, height]`.
- `view2D()`: what this screen shows, `{ left, top, right, bottom }` in the game's own pixels. `left` and `top` are 0
  or less, `right` and `bottom` the size or more.

Draw the background and ground across the view, not the size, so a wide or tall screen has no empty strip:

```ts
draw(state) {
  const view = view2D()
  clear2D('#87ceeb')
  drawRect2D(view.left, 150, view.right - view.left, view.bottom - 150, '#3a7d44')
}
```

Read the view only in `draw`, never in `update`: a game's rules must not see the screen, so a replay plays the same
on every screen. With no shell, `run(game)` fills its window the same way.

# Changelog

## Unreleased

### A-08 · Breaking changes to 2D games and stage quality

- Replace `openStage2D` and the bare 2D `run` loop with `defineGame({ modules: [module2D()] })`.
  Import `defineGame` from `@automataframework/core` and `module2D` from `@automataframework/2d`.
  Start the game with `startGame(game)` from `@automataframework/shell`. Pass `pixelArt` or
  `canvas` to `module2D` if needed. Read the stage with `renderer.shared(stage2D)`.
  If you call `openRenderer` directly and the manifest lists images, supply `options.read`.
- Move drawing into `systems.onPrepare` callbacks that receive `(simulation, renderer)`.
  Pass the renderer first, as in `drawRect2D(renderer, x, y, width, height, color)` and
  `view2D(renderer)`. You can pass an entity or a point in place of the two coordinates.
  The module draws entities automatically. Remove manual registrations of `drawSet2D`.
- Replace `stage.quality(2)` with `stage.looks?.setQuality('medium')`. Custom stages expose
  supported names through `stage.looks.qualities()`. The names are `low`, `medium`, `high`
  and `ultra`. Saved levels 1, 2 and 3 still load as low, medium and high.
- Call `orderProblemDetails(game)` to check system order across the game and its modules.
  It returns problems by schedule. The two-argument form still checks a single group.

<!-- Public API: 8b256d8852c55f2e53ab6a458de1ee1dbb73335ab2cd3f1706c59a4f2d6b3056 -->

### Palette selection

- Replace `toPalette(picture)` with `toPalette(picture, palette)`. Pass a list of hex colours
  or import the `resurrect64` preset from `@automataframework/art`.
